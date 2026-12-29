'use strict';

require('dotenv').config();

const http = require('node:http');
const { URL } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const db = require('./backend_db_connection');
const { CustomMaxHeap, rankPlaces, validateWeights, comparePlaces, matchesKeyword, DEFAULT_WEIGHTS, DEFAULT_ORIGIN, haversineKm, RankingCache } = require('./engine2_core');
const rankingCache = new RankingCache();
const { validateAdminPasswordStrength, checkBreachedPasswordHIBP, createAdminStore } = require('./admin_security');

const PORT = Number.parseInt(process.env.PORT || '5000', 10);
const MAX_BODY_BYTES = 64 * 1024;
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || '').trim();
const ADMIN_USERNAME = String(process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
const ADMIN_USERNAMES = String(process.env.ADMIN_USERNAMES || 'Vivek,Gouri,Shrilakshmi').trim();
const ADMIN_SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_FAILED_ADMIN_ATTEMPTS = 5;
const ADMIN_LOCKOUT_MS = 5 * 60 * 1000;

// SQL-only persistence: all places, images, users, favorites, weights, events, and admin state live in MySQL (tourist_db1).
const activeAdminTokens = new Map();
const failedAdminLogins = new Map();
const adminAuditEvents = [];
let customWeightsOverride = null;

function recordAudit(actionType, details = {}) {
  adminAuditEvents.unshift({
    audit_id: `evt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    action_type: actionType,
    place_id: details.place_id ?? null,
    target_name: details.target_name ?? null,
    performed_by: details.performed_by || 'admin',
    summary: details.summary || actionType,
    performed_at: new Date().toISOString()
  });
  if (adminAuditEvents.length > 250) adminAuditEvents.length = 250;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(String(password), salt, 64);
  return keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived);
}

const activeUserTokens = new Map();

async function getAuthenticatedUser(req, database = db) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const userId = activeUserTokens.get(token);
  if (!userId) return null;
  if (!database.getUserById) return null;
  const user = await database.getUserById(userId);
  if (!user || String(user.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') return null;
  return user;
}

function publicUser(user) {
  return {
    user_id: user.user_id,
    name: user.name,
    email: user.email,
    city: user.city || '',
    phone: user.phone || '',
    status: String(user.status || 'ACTIVE').toUpperCase(),
    created_at: user.created_at,
    last_login_at: user.last_login_at || null,
    favorites: Array.isArray(user.favorites) ? user.favorites : [],
    preferences: user.preferences || { category_id: 0, max_budget: -1, min_rating: 0, max_distance: -1 },
    recent_searches: Array.isArray(user.recent_searches) ? user.recent_searches : []
  };
}

function sendJSON(res, statusCode, body) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(body));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body is too large.'), { statusCode: 413 }));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('JSON body must be an object.');
        resolve(parsed);
      } catch (error) { reject(Object.assign(new Error(`Invalid JSON body: ${error.message}`), { statusCode: 400 })); }
    });
    req.on('error', reject);
  });
}

function finiteNumber(value, name, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`RULE VIOLATION: ${name} must be a finite number.`);
  return number;
}

function parseOrigin(rawOrigin) {
  if (!rawOrigin || typeof rawOrigin !== 'object') return { ...DEFAULT_ORIGIN };
  const rawLat = rawOrigin.latitude ?? rawOrigin.lat;
  const rawLng = rawOrigin.longitude ?? rawOrigin.lng;
  if (rawLat === undefined && rawLng === undefined) return { ...DEFAULT_ORIGIN };
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new Error('RULE VIOLATION: Starting location latitude must be between -90 and 90.');
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new Error('RULE VIOLATION: Starting location longitude must be between -180 and 180.');
  }
  return { name: String(rawOrigin.name || 'Custom Location').trim().slice(0, 80), lat, lng };
}

function parseRankOptions(body, defaultWeights = null) {
  const categoryId = finiteNumber(body.category_id ?? body.preferredCategory, 'category_id', 0);
  const maxBudget = finiteNumber(body.max_budget ?? body.budget, 'max_budget', -1);
  const maxDistance = finiteNumber(body.max_distance ?? body.distance, 'max_distance', -1);
  const minRating = finiteNumber(body.min_rating ?? body.minRating, 'min_rating', 0);
  const topK = finiteNumber(body.top_k ?? body.limit, 'top_k', 10);
  const sortBy = String(body.sort_by ?? body.sortBy ?? 'score').toLowerCase();
  if (!Number.isInteger(categoryId) || categoryId < 0) throw new Error('RULE VIOLATION: category_id must be a non-negative integer.');
  if (maxBudget < -1 || maxDistance < -1) throw new Error('RULE VIOLATION: max_budget and max_distance must be -1 (no limit) or non-negative.');
  if (minRating < 0 || minRating > 5) throw new Error('RULE VIOLATION: min_rating must be between 0 and 5.');
  if (!Number.isInteger(topK) || topK < 1 || topK > 500) throw new Error('RULE VIOLATION: top_k must be an integer between 1 and 500.');
  if (!['score', 'rating', 'distance', 'fee', 'popularity'].includes(sortBy)) throw new Error('RULE VIOLATION: sort_by must be score, rating, distance, fee, or popularity.');
  const weights = validateWeights(body.weights || defaultWeights || {});
  const origin = parseOrigin(body.startLocation || body.origin || null);
  const seasonMonth = body.season_month ?? body.seasonMonth ?? null;
  const personalise = Boolean(body.personalise);
  const applyMmr = body.apply_mmr !== undefined ? Boolean(body.apply_mmr) : true;
  const mmrLambda = finiteNumber(body.mmr_lambda ?? body.mmrLambda, 'mmr_lambda', 0.8);
  const distanceTauKm = finiteNumber(body.distance_tau_km ?? body.distanceTauKm, 'distance_tau_km', 150);
  const bayesM = finiteNumber(body.bayes_m ?? body.bayesM, 'bayes_m', 50);
  return {
    keyword: String(body.keyword || '').trim(),
    categoryId,
    maxBudget,
    maxDistance,
    minRating,
    topK,
    sortBy,
    weights,
    origin,
    seasonMonth,
    personalise,
    applyMmr,
    mmrLambda,
    distanceTauKm,
    bayesM,
    cache: rankingCache
  };
}

function checkAdminAuth(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const session = activeAdminTokens.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    activeAdminTokens.delete(token);
    return false;
  }
  return true;
}

function makeServer(database = db, serverOptions = {}) {
  const adminStore = serverOptions.adminStore || createAdminStore({
    storePath: serverOptions.adminStorePath || null,
    initialState: serverOptions.adminInitialState || null,
    onSave: serverOptions.onAdminSave || (database.saveAdminSecurityState ? s => database.saveAdminSecurityState(s) : null),
    envPassword: serverOptions.adminPassword !== undefined ? serverOptions.adminPassword : ADMIN_PASSWORD,
    envUsername: serverOptions.adminUsername || ADMIN_USERNAME,
    envUsernames: serverOptions.adminUsernames || ADMIN_USERNAMES,
    resetFlag: String(process.env.ADMIN_PASSWORD_RESET || '').toLowerCase() === 'true'
  });
  const hibpChecker = serverOptions.checkHibp || checkBreachedPasswordHIBP;

  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      });
      return res.end();
    }

    let pathname;
    let query;
    try {
      const requestURL = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      pathname = requestURL.pathname;
      query = requestURL.searchParams;
    } catch { return sendJSON(res, 400, { error: 'Invalid request URL.' }); }

    // Helper to retrieve places strictly from MySQL
    async function getPlaces(activeOnly = true) {
      const places = activeOnly
        ? await database.getAllActivePlaces()
        : (database.getAllPlaces ? await database.getAllPlaces() : await database.getAllActivePlaces());
      return Array.isArray(places) ? places : [];
    }

    // Helper to retrieve categories strictly from MySQL
    async function getCategoriesList() {
      const categories = await database.getCategories();
      return Array.isArray(categories) ? categories : [];
    }

    // Helper to retrieve cached weights
    async function getWeights() {
      const cached = rankingCache.getWeights();
      if (cached) return cached;
      if (customWeightsOverride) {
        rankingCache.setWeights(customWeightsOverride);
        return customWeightsOverride;
      }
      try {
        const dbWeights = await database.getActiveRankingWeights();
        rankingCache.setWeights(dbWeights);
        return dbWeights;
      } catch (e) {
        rankingCache.setWeights(DEFAULT_WEIGHTS);
        return { ...DEFAULT_WEIGHTS };
      }
    }

    try {
      if (req.method === 'GET' && pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tourist ranking API</title><body style="font:16px system-ui;max-width:760px;margin:4rem auto;padding:0 1rem;color:#163b39"><h1>Tourist Place Search · Backend</h1><p>Logic, Heap Ranking &amp; Admin API. Frontend connects at this server.</p><ul><li><a href="/api/health">Health Status</a></li><li><a href="/api/categories">Categories</a></li><li><a href="/api/places?active=true">Places</a></li><li><a href="/api/benchmark?n=2000&k=10">Heap benchmark</a></li></ul></body></html>');
      }

      // ========================================================
      // HEALTH CHECK ENDPOINT
      // ========================================================
      if (req.method === 'GET' && pathname === '/api/health') {
        let dbStatus = 'DISCONNECTED';
        try {
          if (await database.testConnection?.()) dbStatus = 'CONNECTED';
        } catch (e) { dbStatus = 'DISCONNECTED'; }

        const places = await getPlaces(true);
        const weights = await getWeights();
        return sendJSON(res, 200, {
          status: 'ONLINE',
          engine: 'Engine 2: Logic & Rule',
          course_area: 'Data Structures & Programming',
          institution: 'KLE Technological University, Hubballi',
          database: dbStatus,
          data_source: dbStatus === 'CONNECTED' ? 'MySQL / Engine 1' : 'In-Memory Fallback Catalogue',
          dataset_size: places.length,
          hand_built_structure: 'Custom Binary Max-Heap',
          algorithm: 'O(N) Floyd heap construction + O(K log N) top-K extraction',
          active_weights: weights,
          formula: '1 + 4 * (weighted rating + weighted popularity + weighted category match + weighted proximity + weighted affordability)',
          score_scale: '1 to 5',
          admin_feature: 'ACTIVE (Authentication, Place CRUD & Audit Log Enabled)',
          non_violable_rules: [
            'Weights are non-negative and sum to 1.000 within 0.005',
            'Composite scores remain between 1 and 5',
            'Budget and distance are -1 (no limit) or non-negative',
            'Scores tie-break deterministically by rating, popularity, then place name'
          ]
        });
      }

      // ========================================================
      // PUBLIC SEARCH & RANKING ENDPOINTS
      // ========================================================
      if (req.method === 'GET' && pathname === '/api/categories') {
        const categories = await getCategoriesList();
        return sendJSON(res, 200, { categories });
      }

      if (req.method === 'GET' && (pathname === '/api/places' || pathname === '/api/places/search')) {
        const places = await getPlaces(true);
        const term = String(query.get('q') || '').trim();
        const filtered = term ? places.filter(place => matchesKeyword(place, term)) : places;
        return sendJSON(res, 200, { count: filtered.length, places: filtered });
      }

      if (req.method === 'GET' && pathname === '/api/places/images') {
        const images = database.getPlaceImages ? await database.getPlaceImages() : [];
        return sendJSON(res, 200, { count: images.length, images });
      }

      if (req.method === 'GET' && pathname === '/api/places/autocomplete') {
        const term = String(query.get('q') || '').trim();
        if (!term) return sendJSON(res, 200, { suggestions: [] });
        const places = await getPlaces(true);
        const suggestions = places
          .filter(place => matchesKeyword(place, term))
          .slice(0, 8)
          .map(({ place_id, place_name, city, category_name }) => ({ place_id, place_name, city, category_name }));
        return sendJSON(res, 200, { suggestions });
      }

      if (req.method === 'POST' && pathname === '/api/rank') {
        const body = await parseBody(req);
        const databaseWeights = await getWeights();
        const options = parseRankOptions(body, databaseWeights);
        const authUser = await getAuthenticatedUser(req, database);
        if (options.personalise && authUser) {
          const clickCounts = database.getUserClickCounts ? await database.getUserClickCounts(authUser.user_id) : {};
          options.userContext = {
            optIn: true,
            favoriteIds: Array.isArray(authUser.favorites) ? authUser.favorites : [],
            clickCounts
          };
        } else {
          options.userContext = null;
        }
        const places = database.getFilteredPlaces
          ? await database.getFilteredPlaces({
            maxBudget: options.maxBudget,
            maxDistance: options.maxDistance,
            minRating: options.minRating
          })
          : await getPlaces(true);
        const ranked = rankPlaces(places, options);
        return sendJSON(res, 200, {
          metadata: {
            algorithm: options.sortBy === 'score' ? 'CustomMaxHeap + MMR (v2 8-factor)' : `Deterministic sort by ${options.sortBy}`,
            ranking_version: 'v2',
            candidate_pool_size: ranked.candidates.length,
            top_k_requested: options.topK,
            returned_count: ranked.results.length,
            execution_time_ms: Number(ranked.elapsedMs.toFixed(3)),
            mmr_applied: ranked.mmrApplied,
            mmr_lambda: ranked.mmrLambda,
            personalisation_active: Boolean(options.userContext && options.userContext.optIn),
            start_location: options.origin,
            distance_type: 'straight-line (Haversine)',
            weights_applied: ranked.weights
          },
          results: ranked.results
        });
      }

      // Interaction Event Logging (impressions, clicks, favorites) — SQL-only
      if (req.method === 'POST' && pathname === '/api/events') {
        const body = await parseBody(req);
        const authUser = await getAuthenticatedUser(req, database);
        const eventType = String(body.event_type || '').toLowerCase();
        const placeId = String(body.place_id || '').trim();
        if (!['impression', 'click', 'favorite'].includes(eventType) || !placeId) {
          return sendJSON(res, 400, { error: 'Invalid event payload. event_type must be impression, click, or favorite and place_id is required.' });
        }
        const payload = {
          event_type: eventType,
          place_id: placeId,
          user_id: authUser ? authUser.user_id : (body.user_id || null),
          query: String(body.query || '').trim().slice(0, 120),
          rank_position: Number.isFinite(Number(body.rank_position)) ? Number(body.rank_position) : null,
          score: Number.isFinite(Number(body.score)) ? Number(body.score) : null
        };
        const saved = database.recordEvent ? await database.recordEvent(payload) : payload;
        return sendJSON(res, 201, { success: true, event: saved });
      }

      if (req.method === 'GET' && pathname === '/api/audit-logs') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const limit = Math.max(1, Math.min(500, Number.parseInt(query.get('limit'), 10) || 100));
        let dbLogs = [];
        let dbAvailable = true;
        try {
          dbLogs = await database.getAuditLogs(limit);
        } catch (e) {
          dbAvailable = false;
        }
        const combined = [...adminAuditEvents, ...dbLogs].slice(0, limit);
        return sendJSON(res, 200, {
          count: combined.length,
          audit_logs: combined,
          ...(dbAvailable ? {} : { note: 'Showing Engine 2 activity logs (MySQL audit log unavailable in standalone mode)' })
        });
      }

      if (req.method === 'GET' && pathname === '/api/benchmark') {
        const n = finiteNumber(query.get('n'), 'n', 2000);
        const k = finiteNumber(query.get('k'), 'k', 10);
        if (!Number.isInteger(n) || n < 1 || n > 100000 || !Number.isInteger(k) || k < 1 || k > n) {
          return sendJSON(res, 400, { error: 'RULE VIOLATION: n must be 1..100000 and k must be 1..n.' });
        }
        let seed = 0x2f6e2b1;
        const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0x100000000; };
        const synthetic = Array.from({ length: n }, (_, index) => ({ place_id: index + 1, place_name: `Place_${String(index).padStart(6, '0')}`, composite_score: 1 + random() * 4, rating: random() * 5, popularity: Math.floor(random() * 101) }));
        let start = process.hrtime.bigint();
        const heap = new CustomMaxHeap(); heap.buildHeap(synthetic); const heapTop = heap.getTopK(k);
        const heapMs = Number(process.hrtime.bigint() - start) / 1e6;
        start = process.hrtime.bigint();
        const sortTop = synthetic.slice().sort((a, b) => (comparePlaces(a, b) ? -1 : (comparePlaces(b, a) ? 1 : 0))).slice(0, k);
        const sortMs = Number(process.hrtime.bigint() - start) / 1e6;
        const sameTopIds = heapTop.map(item => item.place_id).join(',') === sortTop.map(item => item.place_id).join(',');
        return sendJSON(res, 200, {
          benchmark_parameters: { elements_count_N: n, top_k_requested_K: k, verified_same_top_k: sameTopIds },
          custom_max_heap: { algorithm: 'Floyd Build + K extractions', time_complexity: 'O(N + K log N)', elapsed_time_ms: Number(heapMs.toFixed(3)) },
          standard_full_sort: { algorithm: 'Full Array Sort', time_complexity: 'O(N log N)', elapsed_time_ms: Number(sortMs.toFixed(3)) },
          note: 'Runtime measurements vary by machine and run; compare repeated runs and use complexity as the theoretical guarantee.'
        });
      }

      // ========================================================
      // AUTHENTICATION & ADMIN ENDPOINTS
      // ========================================================
      // Login
      if (req.method === 'POST' && (pathname === '/auth/login' || pathname === '/api/auth/login')) {
        if (!adminStore.isConfigured()) {
          return sendJSON(res, 503, {
            role: null,
            message: 'Admin authentication is not configured on the server.'
          });
        }
        const clientIp = String(req.socket?.remoteAddress || 'unknown');
        const rateEntry = failedAdminLogins.get(clientIp);
        if (rateEntry && rateEntry.count >= MAX_FAILED_ADMIN_ATTEMPTS && Date.now() < rateEntry.resetAt) {
          const retrySec = Math.ceil((rateEntry.resetAt - Date.now()) / 1000);
          return sendJSON(res, 429, {
            role: null,
            retry_after_seconds: retrySec,
            message: `Too many failed login attempts. Please wait ${retrySec}s before trying again.`
          });
        }
        if (rateEntry && Date.now() >= rateEntry.resetAt) {
          failedAdminLogins.delete(clientIp);
        } else if (rateEntry && rateEntry.count >= 3) {
          const delayMs = Math.min(2500, (rateEntry.count - 2) * 800);
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }

        const body = await parseBody(req);
        const rawUsername = String(body.username || body.email || '').trim();
        const password = String(body.password || body.adminPassword || '').trim();
        const resolvedTeamAdmin = rawUsername ? adminStore.resolveAuthorizedUsername(rawUsername) : null;
        const usernameOk = !rawUsername || Boolean(resolvedTeamAdmin);
        const authenticatedActor = resolvedTeamAdmin || adminStore.getUsername();
        const passwordMatch = usernameOk && password.length > 0 && adminStore.verifyPassword(password);
        if (passwordMatch) {
          failedAdminLogins.delete(clientIp);
          adminStore.recordSuccessLogin(authenticatedActor);
          const hibp = await hibpChecker(password);
          adminStore.updateBreachStatus(hibp.breached, hibp.checked);
          const sec = adminStore.getSecurityStatus();

          const token = `yatra_adm_${crypto.randomBytes(16).toString('hex')}`;
          const expiresAt = Date.now() + ADMIN_SESSION_TTL_MS;
          activeAdminTokens.set(token, { expiresAt, username: authenticatedActor });
          recordAudit('ADMIN_LOGIN_SUCCESS', { performed_by: authenticatedActor, summary: `${authenticatedActor} signed in as administrator` });
          return sendJSON(res, 200, {
            role: 'admin',
            username: authenticatedActor,
            token,
            expires_at: new Date(expiresAt).toISOString(),
            password_change_required: sec.password_change_required,
            security_warning: sec.password_change_required
              ? 'Your admin password is weak or flagged in breach checks. Please update it in Security Settings.'
              : null,
            message: `Admin access granted for ${authenticatedActor}.`
          });
        }
        const prev = failedAdminLogins.get(clientIp) || { count: 0, resetAt: Date.now() + ADMIN_LOCKOUT_MS };
        failedAdminLogins.set(clientIp, { count: prev.count + 1, resetAt: Date.now() + ADMIN_LOCKOUT_MS });
        adminStore.recordFailedLogin();
        recordAudit('ADMIN_LOGIN_FAILED', { performed_by: rawUsername || 'unknown', summary: `Failed admin login attempt for ${rawUsername || 'unknown'} (${prev.count + 1}/${MAX_FAILED_ADMIN_ATTEMPTS})` });
        return sendJSON(res, 401, {
          role: null,
          message: 'Invalid admin credentials. Please try again.'
        });
      }

      // Admin Security Status & Password Change (Protected)
      if (req.method === 'GET' && pathname === '/api/admin/security') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const token = (req.headers.authorization || '').slice(7).trim();
        const sess = activeAdminTokens.get(token);
        const sec = adminStore.getSecurityStatus();
        return sendJSON(res, 200, {
          ...sec,
          session_expires_at: sess ? new Date(sess.expiresAt).toISOString() : null,
          active_sessions_count: activeAdminTokens.size
        });
      }

      if (req.method === 'POST' && pathname === '/api/admin/change-password') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const body = await parseBody(req);
        const currentPassword = String(body.current_password || '').trim();
        const newPassword = String(body.new_password || '').trim();
        const confirmPassword = String(body.confirm_password || '').trim();

        if (!currentPassword || !adminStore.verifyPassword(currentPassword)) {
          return sendJSON(res, 401, { error: 'Current admin password is incorrect.' });
        }
        if (newPassword !== confirmPassword) {
          return sendJSON(res, 400, { error: 'New password and confirmation do not match.' });
        }
        if (newPassword === currentPassword) {
          return sendJSON(res, 400, { error: 'New password must be different from the current password.' });
        }
        const strength = validateAdminPasswordStrength(newPassword, adminStore.getUsername());
        if (!strength.valid) {
          return sendJSON(res, 400, { error: strength.reasons.join(' '), reasons: strength.reasons });
        }
        const hibp = await hibpChecker(newPassword);
        if (hibp.breached) {
          return sendJSON(res, 400, { error: `This password appeared in known data breaches (${hibp.count.toLocaleString()} times). Please choose a unique passphrase.` });
        }

        adminStore.setNewPassword(newPassword);
        // Invalidate ALL previous admin sessions/tokens and issue one fresh token
        activeAdminTokens.clear();
        const freshToken = `yatra_adm_${crypto.randomBytes(16).toString('hex')}`;
        const expiresAt = Date.now() + ADMIN_SESSION_TTL_MS;
        activeAdminTokens.set(freshToken, { expiresAt, username: adminStore.getUsername() });
        recordAudit('ADMIN_PASSWORD_CHANGED', { performed_by: adminStore.getUsername(), summary: 'Admin password updated and prior sessions invalidated' });
        return sendJSON(res, 200, {
          success: true,
          token: freshToken,
          expires_at: new Date(expiresAt).toISOString(),
          security: adminStore.getSecurityStatus(),
          message: 'Admin password updated securely. All previous sessions were invalidated.'
        });
      }

      // Logout
      if (req.method === 'POST' && (pathname === '/auth/logout' || pathname === '/api/auth/logout')) {
        const authHeader = req.headers.authorization || '';
        if (authHeader.startsWith('Bearer ')) {
          const tok = authHeader.slice(7).trim();
          const sess = activeAdminTokens.get(tok);
          activeAdminTokens.delete(tok);
          if (sess) recordAudit('ADMIN_LOGOUT', { performed_by: sess.username, summary: 'Administrator signed out' });
        }
        return sendJSON(res, 200, { message: 'Successfully signed out.' });
      }

      // Session Verification
      if (req.method === 'GET' && (pathname === '/auth/session' || pathname === '/api/auth/session')) {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Invalid or expired session.' });
        const token = (req.headers.authorization || '').slice(7).trim();
        const sess = activeAdminTokens.get(token);
        return sendJSON(res, 200, { role: 'admin', username: sess?.username || ADMIN_USERNAME, expires_at: sess ? new Date(sess.expiresAt).toISOString() : null });
      }

      // ========================================================
      // USER AUTHENTICATION, DETAILS & FAVORITES ENDPOINTS
      // ========================================================
      if (req.method === 'POST' && pathname === '/api/users/register') {
        const body = await parseBody(req);
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const confirmPassword = body.confirm_password !== undefined ? String(body.confirm_password) : password;
        const city = String(body.city || '').trim();
        const phone = String(body.phone || '').trim();

        if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return sendJSON(res, 400, { message: 'Full name and a valid email address are required.' });
        }
        if (password.length < 6 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
          return sendJSON(res, 400, { message: 'Password must be at least 6 characters and include both letters and numbers.' });
        }
        if (password !== confirmPassword) {
          return sendJSON(res, 400, { message: 'Password and confirm password do not match.' });
        }
        if (await database.getUserByEmail(email)) {
          return sendJSON(res, 409, { message: 'An account with this email already exists. Please sign in.' });
        }

        const newUser = await database.createUser({
          user_id: `usr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          name,
          email,
          city,
          phone,
          password_hash: hashPassword(password)
        });

        const token = `yatra_usr_${crypto.randomBytes(16).toString('hex')}`;
        activeUserTokens.set(token, newUser.user_id);
        return sendJSON(res, 201, { user: publicUser(newUser), token, message: 'Account created successfully.' });
      }

      if (req.method === 'POST' && pathname === '/api/users/login') {
        const body = await parseBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const user = await database.getUserByEmail(email);
        if (!user || !verifyPassword(password, user.password_hash)) {
          return sendJSON(res, 401, { message: 'Invalid email or password.' });
        }
        if (String(user.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') {
          return sendJSON(res, 403, { message: 'This account has been deactivated by an administrator.' });
        }
        const updated = await database.updateUser(user.user_id, { last_login_at: true });
        const token = `yatra_usr_${crypto.randomBytes(16).toString('hex')}`;
        activeUserTokens.set(token, updated.user_id);
        return sendJSON(res, 200, { user: publicUser(updated), token, message: 'Signed in successfully.' });
      }

      if (req.method === 'POST' && pathname === '/api/users/logout') {
        const authHeader = req.headers.authorization || '';
        if (authHeader.startsWith('Bearer ')) {
          activeUserTokens.delete(authHeader.slice(7).trim());
        }
        return sendJSON(res, 200, { message: 'User signed out.' });
      }

      if (req.method === 'GET' && pathname === '/api/users/me') {
        const user = await getAuthenticatedUser(req, database);
        if (!user) return sendJSON(res, 401, { message: 'Please sign in first.' });
        return sendJSON(res, 200, { user: publicUser(user) });
      }

      if (req.method === 'PATCH' && pathname === '/api/users/me') {
        const user = await getAuthenticatedUser(req, database);
        if (!user) return sendJSON(res, 401, { message: 'Please sign in first.' });
        const body = await parseBody(req);
        const updates = {};
        if (body.name !== undefined && String(body.name).trim()) updates.name = String(body.name).trim();
        if (body.city !== undefined) updates.city = String(body.city).trim();
        if (body.phone !== undefined) updates.phone = String(body.phone).trim();
        if (body.preferences && typeof body.preferences === 'object') {
          const cur = user.preferences || { category_id: 0, max_budget: -1, min_rating: 0, max_distance: -1 };
          const catId = finiteNumber(body.preferences.category_id, 'category_id', cur.category_id);
          const maxBud = finiteNumber(body.preferences.max_budget, 'max_budget', cur.max_budget);
          const minRat = finiteNumber(body.preferences.min_rating, 'min_rating', cur.min_rating);
          const maxDist = finiteNumber(body.preferences.max_distance, 'max_distance', cur.max_distance);
          if (catId < 0 || maxBud < -1 || maxDist < -1 || minRat < 0 || minRat > 5) {
            return sendJSON(res, 400, { message: 'Invalid travel preference values.' });
          }
          updates.preferences = { category_id: catId, max_budget: maxBud, min_rating: minRat, max_distance: maxDist };
        }
        if (body.recent_search !== undefined) {
          const term = String(body.recent_search || '').trim();
          if (term) {
            const list = Array.isArray(user.recent_searches) ? user.recent_searches : [];
            updates.recent_searches = [term, ...list.filter(s => s.toLowerCase() !== term.toLowerCase())].slice(0, 6);
          }
        }
        const updated = await database.updateUser(user.user_id, updates);
        return sendJSON(res, 200, { user: publicUser(updated), message: 'Profile and preferences saved.' });
      }

      if (req.method === 'POST' && pathname === '/api/users/favorites/toggle') {
        const user = await getAuthenticatedUser(req, database);
        if (!user) return sendJSON(res, 401, { message: 'Please sign in to save favorite places.' });
        const body = await parseBody(req);
        const placeId = String(body.place_id || '').trim();
        if (!placeId) return sendJSON(res, 400, { message: 'place_id is required.' });
        const result = await database.toggleUserFavorite(user.user_id, placeId);
        return sendJSON(res, 200, result);
      }

      // Admin Dashboard Overview Stats (SQL-only)
      if (req.method === 'GET' && pathname === '/api/admin/overview') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const places = await getPlaces(false);
        const categories = await getCategoriesList();
        const images = database.getPlaceImages ? await database.getPlaceImages() : [];
        const allUsers = database.getAllUsers ? await database.getAllUsers() : [];
        const imageMap = new Map(images.map(i => [String(i.place_id), i]));
        let dbStatus = 'DISCONNECTED';
        try { if (await database.testConnection?.()) dbStatus = 'CONNECTED'; } catch { dbStatus = 'DISCONNECTED'; }

        let activeCount = 0, inactiveCount = 0, missingImages = 0, unverifiedImages = 0;
        for (const p of places) {
          if (String(p.status || 'ACTIVE').toUpperCase() === 'ACTIVE') activeCount++;
          else inactiveCount++;
          const imgRec = imageMap.get(String(p.place_id));
          const url = p.image_url || imgRec?.image_url;
          if (!url) missingImages++;
          else if (imgRec && imgRec.verification_status !== 'VERIFIED') unverifiedImages++;
        }
        const activeUsers = allUsers.filter(u => String(u.status || 'ACTIVE').toUpperCase() === 'ACTIVE').length;
        return sendJSON(res, 200, {
          total_places: places.length,
          active_places: activeCount,
          inactive_places: inactiveCount,
          total_categories: categories.length,
          total_users: allUsers.length,
          active_users: activeUsers,
          missing_images: missingImages,
          unverified_images: unverifiedImages,
          database: dbStatus,
          data_source: 'MySQL / Engine 1 (SQL-only)',
          active_weights: await getWeights(),
          recent_places: places.slice(0, 5).map(p => ({ place_id: p.place_id, place_name: p.place_name, city: p.city, status: p.status })),
          recent_logs: adminAuditEvents.slice(0, 8)
        });
      }

      // Admin Image Management (SQL-only)
      if (req.method === 'GET' && pathname === '/api/admin/images') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const images = await database.getPlaceImages();
        const records = images.map(img => ({
          place_id: img.place_id,
          place_name: img.place_name,
          city: img.city,
          district: img.city,
          image_url: img.image_url || null,
          image_source: img.image_source || (img.image_url ? 'Admin Assigned' : null),
          source_page: img.image_url || null,
          verification_status: img.image_url ? (img.verification_status || 'VERIFIED') : 'MISSING_IMAGE'
        }));
        return sendJSON(res, 200, { count: records.length, images: records });
      }

      const adminImgMatch = pathname.match(/^\/api\/admin\/images\/([^/]+)$/);
      if (req.method === 'PATCH' && adminImgMatch) {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const placeId = adminImgMatch[1];
        const body = await parseBody(req);
        const rawUrl = String(body.image_url || '').trim();
        if (rawUrl && !/^https?:\/\/.+$/i.test(rawUrl)) {
          return sendJSON(res, 400, { error: 'image_url must be a valid http/https URL.' });
        }
        const status = body.verification_status === 'VERIFIED' && rawUrl ? 'VERIFIED' : (rawUrl ? 'NEEDS_MANUAL_VERIFICATION' : 'MISSING_IMAGE');
        const source = String(body.image_source || (rawUrl ? 'Admin Verified URL' : '')).trim() || null;
        const ok = await database.updatePlace(placeId, {
          image_url: rawUrl || null,
          image_source: source,
          image_verification_status: status
        });
        if (!ok) return sendJSON(res, 404, { error: `Place ${placeId} not found.` });
        rankingCache.invalidateData();
        recordAudit('IMAGE_UPDATED', { place_id: placeId, summary: `Updated image for place #${placeId} (${status})` });
        return sendJSON(res, 200, { success: true, image: { place_id: Number(placeId), image_url: rawUrl || null, image_source: source, verification_status: status }, message: 'Destination image updated.' });
      }

      // Admin User Management (SQL-only, never exposes passwords or tokens)
      if (req.method === 'GET' && pathname === '/api/admin/users') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const term = String(query.get('q') || '').trim().toLowerCase();
        const allUsers = await database.getAllUsers();
        const filtered = allUsers
          .filter(u => !term || u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term))
          .map(u => ({
            user_id: u.user_id,
            name: u.name,
            email: u.email,
            city: u.city || '',
            status: String(u.status || 'ACTIVE').toUpperCase(),
            created_at: u.created_at,
            last_login_at: u.last_login_at || null,
            favorites_count: Array.isArray(u.favorites) ? u.favorites.length : 0,
            recent_searches_count: Array.isArray(u.recent_searches) ? u.recent_searches.length : 0
          }));
        return sendJSON(res, 200, { count: filtered.length, users: filtered });
      }

      const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
      if (req.method === 'PATCH' && adminUserMatch) {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const userId = adminUserMatch[1];
        const body = await parseBody(req);
        const user = await database.getUserById(userId);
        if (!user) return sendJSON(res, 404, { error: 'User not found.' });
        const nextStatus = String(body.status || '').toUpperCase();
        if (!['ACTIVE', 'INACTIVE'].includes(nextStatus)) {
          return sendJSON(res, 400, { error: 'status must be ACTIVE or INACTIVE.' });
        }
        const updated = await database.updateUser(userId, { status: nextStatus });
        if (nextStatus === 'INACTIVE') {
          for (const [tok, uid] of activeUserTokens.entries()) {
            if (String(uid) === String(userId)) activeUserTokens.delete(tok);
          }
        }
        recordAudit('USER_STATUS_CHANGED', { target_name: user.email, summary: `Set user ${user.email} status to ${nextStatus}` });
        return sendJSON(res, 200, { success: true, user: publicUser(updated), message: `Account ${nextStatus === 'ACTIVE' ? 'activated' : 'deactivated'}.` });
      }

      // Admin Ranking Configuration
      if (req.method === 'GET' && pathname === '/api/admin/weights') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        return sendJSON(res, 200, { weights: await getWeights(), defaults: DEFAULT_WEIGHTS });
      }

      if (req.method === 'PATCH' && pathname === '/api/admin/weights') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const body = await parseBody(req);
        const nextWeights = validateWeights(body.weights || body);
        customWeightsOverride = nextWeights;
        rankingCache.invalidateWeights();
        rankingCache.setWeights(nextWeights);
        try {
          if (database.updateRankingWeights) await database.updateRankingWeights(nextWeights);
        } catch (err) { /* keep in-memory override when MySQL is offline */ }
        recordAudit('RANKING_WEIGHTS_UPDATED', {
          summary: `Weights updated (Rel:${nextWeights.wRelevance}, R:${nextWeights.wRating}, P:${nextWeights.wPopularity}, Cat:${nextWeights.wPreference}, D:${nextWeights.wDistance}, B:${nextWeights.wCost}, Pers:${nextWeights.wPersonalisation}, S:${nextWeights.wSeason})`
        });
        return sendJSON(res, 200, { success: true, weights: nextWeights, message: 'Ranking weights updated.' });
      }

      if (req.method === 'POST' && pathname === '/api/admin/weights/reset') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const nextWeights = { ...DEFAULT_WEIGHTS };
        customWeightsOverride = nextWeights;
        rankingCache.invalidateWeights();
        rankingCache.setWeights(nextWeights);
        try {
          if (database.updateRankingWeights) await database.updateRankingWeights(nextWeights);
        } catch (err) { /* keep in-memory override when MySQL is offline */ }
        recordAudit('RANKING_WEIGHTS_RESET', { summary: 'Weights reset to v2 default profile.' });
        return sendJSON(res, 200, { success: true, weights: nextWeights, message: 'Ranking weights reset to defaults.' });
      }

      // Admin Data Export (CSV / JSON)
      if (req.method === 'GET' && pathname === '/api/admin/export') {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const format = String(query.get('format') || 'json').toLowerCase();
        const places = await getPlaces(false);
        if (format === 'csv') {
          const cols = ['place_id', 'place_name', 'city', 'state', 'category_name', 'entry_fee', 'distance_km', 'rating', 'popularity', 'best_time_to_visit', 'status'];
          const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
          const csv = [cols.join(','), ...places.map(p => cols.map(c => esc(p[c])).join(','))].join('\n');
          res.writeHead(200, {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="yatra_places_export.csv"',
            'Access-Control-Allow-Origin': '*'
          });
          return res.end(csv);
        }
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="yatra_places_export.json"',
          'Access-Control-Allow-Origin': '*'
        });
        return res.end(JSON.stringify({ exported_at: new Date().toISOString(), count: places.length, places }, null, 2));
      }

      // Admin Places List
      if (req.method === 'GET' && (pathname === '/admin/places' || pathname === '/api/admin/places')) {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const places = await getPlaces(false);
        return sendJSON(res, 200, { count: places.length, places });
      }

      // Admin Add Place
      if (req.method === 'POST' && (pathname === '/admin/places' || pathname === '/api/admin/places')) {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const body = await parseBody(req);
        const placeName = String(body.place_name || '').trim();
        const city = String(body.city || '').trim();
        if (!placeName || !city) return sendJSON(res, 400, { error: 'place_name and city are required.' });

        const catMap = { beach: 1, historical: 2, architecture: 2, heritage: 2, nature: 3, waterfall: 3, lake: 3, temple: 4, wildlife: 5, adventure: 5, 'hill station': 6, hill: 6 };
        const rawCatName = body.categories ? (Array.isArray(body.categories) ? body.categories[0] : String(body.categories).split(',')[0].trim()) : (body.category_name || 'Nature');
        const matchedCatId = Number(body.category_id) || catMap[rawCatName.toLowerCase()] || 3;
        const catNameLookup = { 1: 'Beach', 2: 'Historical', 3: 'Nature', 4: 'Temple', 5: 'Wildlife', 6: 'Hill Station' };

        const entryFee = finiteNumber(body.entry_fee, 'entry_fee', 0);
        const distanceKm = body.distance_km === null ? null : finiteNumber(body.distance_km, 'distance_km', null);
        const rating = finiteNumber(body.rating, 'rating', 4.5);
        const popularity = finiteNumber(body.popularity, 'popularity', 80);
        if (entryFee < 0 || (distanceKm !== null && distanceKm < 0) || rating < 1 || rating > 5 || popularity < 0 || popularity > 100) {
          return sendJSON(res, 400, { error: 'RULE VIOLATION: Invalid numeric range for entry_fee, distance_km, rating (1..5), or popularity (0..100).' });
        }
        const imageUrlRaw = String(body.image_url || '').trim();
        const safeImageUrl = /^https?:\/\/.+$/i.test(imageUrlRaw) ? imageUrlRaw : null;

        const parsedTags = Array.isArray(body.tags)
          ? body.tags.map(t => String(t).trim().toLowerCase()).filter(Boolean)
          : String(body.tags || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
        const latVal = body.lat !== undefined && body.lat !== '' && body.lat !== null ? finiteNumber(body.lat, 'lat', null) : null;
        const lngVal = body.lng !== undefined && body.lng !== '' && body.lng !== null ? finiteNumber(body.lng, 'lng', null) : null;
        if (latVal !== null && (latVal < -90 || latVal > 90)) {
          return sendJSON(res, 400, { error: 'RULE VIOLATION: latitude must be between -90 and 90.' });
        }
        if (lngVal !== null && (lngVal < -180 || lngVal > 180)) {
          return sendJSON(res, 400, { error: 'RULE VIOLATION: longitude must be between -180 and 180.' });
        }
        const computedDist = distanceKm !== null
          ? distanceKm
          : (latVal !== null && lngVal !== null ? Number(haversineKm(DEFAULT_ORIGIN.lat, DEFAULT_ORIGIN.lng, latVal, lngVal).toFixed(2)) : null);
        const newPlace = {
          place_name: placeName,
          city,
          state: String(body.state || 'Karnataka'),
          category_id: matchedCatId,
          category_name: catNameLookup[matchedCatId] || rawCatName,
          entry_fee: entryFee,
          distance_km: computedDist,
          rating,
          review_count: Math.max(0, finiteNumber(body.review_count, 'review_count', 0)),
          popularity,
          lat: latVal,
          lng: lngVal,
          tags: parsedTags,
          description: String(body.description || `${placeName} in ${city}`),
          best_time_to_visit: String(body.best_time_to_visit || body.best_season || 'October to March'),
          best_season: String(body.best_season || body.best_time_to_visit || 'October to March'),
          visit_duration_hours: Math.max(0.5, finiteNumber(body.visit_duration_hours, 'visit_duration_hours', 2.0)),
          status: 'ACTIVE',
          image_url: safeImageUrl
        };

        const created = await database.addPlace(newPlace);
        rankingCache.invalidateData();
        recordAudit('PLACE_CREATED', { place_id: created.place_id, target_name: created.place_name, summary: `Added "${created.place_name}" (${created.city})` });
        return sendJSON(res, 201, { success: true, message: 'Place added and stored in MySQL.', place: created });
      }

      // Admin Update Place (PATCH)
      const patchMatch = pathname.match(/^\/(?:api\/)?admin\/places\/([^/]+)$/);
      if (req.method === 'PATCH' && patchMatch) {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const placeId = patchMatch[1];
        const body = await parseBody(req);
        const allowedFields = new Set(['place_name', 'city', 'state', 'category_id', 'category_name', 'description', 'entry_fee', 'distance_km', 'rating', 'popularity', 'best_time_to_visit', 'status', 'image_url']);
        const sanitizedUpdates = {};
        for (const [key, val] of Object.entries(body)) {
          if (allowedFields.has(key)) sanitizedUpdates[key] = val;
        }
        if (sanitizedUpdates.entry_fee !== undefined) {
          sanitizedUpdates.entry_fee = finiteNumber(sanitizedUpdates.entry_fee, 'entry_fee', 0);
          if (sanitizedUpdates.entry_fee < 0) return sendJSON(res, 400, { error: 'RULE VIOLATION: entry_fee must be non-negative.' });
        }
        if (sanitizedUpdates.distance_km !== undefined) {
          if (sanitizedUpdates.distance_km === null || sanitizedUpdates.distance_km === '') {
            sanitizedUpdates.distance_km = null;
          } else {
            sanitizedUpdates.distance_km = finiteNumber(sanitizedUpdates.distance_km, 'distance_km', 0);
            if (sanitizedUpdates.distance_km < 0) return sendJSON(res, 400, { error: 'RULE VIOLATION: distance_km must be non-negative.' });
          }
        }
        if (sanitizedUpdates.image_url !== undefined) {
          const rawUrl = String(sanitizedUpdates.image_url || '').trim();
          sanitizedUpdates.image_url = /^https?:\/\/.+$/i.test(rawUrl) ? rawUrl : null;
        }
        if (sanitizedUpdates.rating !== undefined) {
          sanitizedUpdates.rating = finiteNumber(sanitizedUpdates.rating, 'rating', 4.5);
          if (sanitizedUpdates.rating < 1 || sanitizedUpdates.rating > 5) return sendJSON(res, 400, { error: 'RULE VIOLATION: rating must be between 1 and 5.' });
        }
        if (sanitizedUpdates.popularity !== undefined) {
          sanitizedUpdates.popularity = finiteNumber(sanitizedUpdates.popularity, 'popularity', 80);
          if (sanitizedUpdates.popularity < 0 || sanitizedUpdates.popularity > 100) return sendJSON(res, 400, { error: 'RULE VIOLATION: popularity must be between 0 and 100.' });
        }
        if (sanitizedUpdates.status !== undefined) {
          const nextStatus = String(sanitizedUpdates.status).toUpperCase();
          if (!['ACTIVE', 'INACTIVE'].includes(nextStatus)) return sendJSON(res, 400, { error: 'RULE VIOLATION: status must be ACTIVE or INACTIVE.' });
          sanitizedUpdates.status = nextStatus;
        }

        const dbUpdated = await database.updatePlace(placeId, sanitizedUpdates);
        if (!dbUpdated) {
          return sendJSON(res, 404, { error: `Place ${placeId} not found.` });
        }
        rankingCache.invalidateData();
        recordAudit('PLACE_UPDATED', { place_id: placeId, target_name: String(placeId), summary: `Updated place #${placeId} (${Object.keys(sanitizedUpdates).join(', ')})` });

        return sendJSON(res, 200, { success: true, message: 'Place updated and stored in MySQL.', place: { place_id: Number(placeId), ...sanitizedUpdates } });
      }

      // Admin Delete / Deactivate Place (SQL-only)
      if (req.method === 'DELETE' && patchMatch) {
        if (!checkAdminAuth(req)) return sendJSON(res, 401, { error: 'Unauthorized. Admin token required.' });
        const placeId = patchMatch[1];
        const hardDelete = query.get('hard') === 'true';

        const dbUpdated = hardDelete
          ? await database.deletePlace(placeId)
          : await database.updatePlace(placeId, { status: 'INACTIVE' });

        if (!dbUpdated) {
          return sendJSON(res, 404, { error: `Place ${placeId} not found.` });
        }
        rankingCache.invalidateData();
        recordAudit(hardDelete ? 'PLACE_DELETED' : 'PLACE_DEACTIVATED', { place_id: placeId, target_name: String(placeId), summary: `${hardDelete ? 'Permanently deleted' : 'Deactivated'} place #${placeId}` });

        return sendJSON(res, 200, { success: true, message: hardDelete ? 'Place permanently deleted from MySQL.' : 'Place deactivated in MySQL.' });
      }

      return sendJSON(res, 404, { error: `Endpoint not found: ${req.method} ${pathname}` });
    } catch (error) {
      const statusCode = error.statusCode || (error.message.startsWith('RULE VIOLATION') ? 400 : 500);
      console.error(`[API Server] ${req.method} ${pathname}:`, error.message);
      return sendJSON(res, statusCode, { error: error.message });
    }
  });
}

if (require.main === module) {
  (async () => {
    try {
      await db.testConnection();
    } catch (err) {
      console.error(`FATAL: MySQL database "${process.env.DB_NAME || 'tourist_db1'}" is required (SQL-only mode). Connection failed:`, err.message);
      process.exit(1);
    }
    const adminInitialState = await db.getAdminSecurityState();
    const server = makeServer(db, {
      adminInitialState,
      onAdminSave: state => db.saveAdminSecurityState(state)
    });
    server.listen(PORT, () => {
      console.log(`API Server listening at http://localhost:${PORT}`);
      console.log(`SQL-only mode ACTIVE — connected to MySQL "${process.env.DB_NAME || 'tourist_db1'}".`);
      console.log('Admin routes available: POST /auth/login');
    });
    const shutdown = async () => {
      server.close(async () => {
        try { await db.pool.end(); } catch (e) {}
        process.exit(0);
      });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  })();
}

module.exports = { makeServer, parseRankOptions };
