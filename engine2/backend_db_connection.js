'use strict';

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number.parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'tourist_db1',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true
});

const PLACE_SELECT_COLS = `
  p.place_id, p.place_name, p.city, p.state, p.category_id,
  c.category_name, p.entry_fee, p.distance_km, p.rating,
  p.review_count, p.popularity, p.lat, p.lng, p.tags,
  p.best_time_to_visit, p.best_season, p.visit_duration_hours,
  p.description, p.status,
  p.image_url, p.image_source, p.image_verification_status
`;

function normalizePlaceRow(row) {
  if (!row) return row;
  const tags = Array.isArray(row.tags)
    ? row.tags
    : (typeof row.tags === 'string' && row.tags.trim()
      ? row.tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
      : []);
  return {
    ...row,
    entry_fee: Number(row.entry_fee ?? 0),
    distance_km: row.distance_km === null || row.distance_km === undefined ? null : Number(row.distance_km),
    rating: Number(row.rating ?? 0),
    review_count: Number(row.review_count ?? 0),
    popularity: Number(row.popularity ?? 0),
    lat: row.lat === null || row.lat === undefined ? null : Number(row.lat),
    lng: row.lng === null || row.lng === undefined ? null : Number(row.lng),
    visit_duration_hours: Number(row.visit_duration_hours ?? 2.0),
    tags
  };
}

const numOr = (v, fb) => {
  if (v === '' || v === null || v === undefined) return fb;
  const n = Number(v);
  return Number.isFinite(n) ? n : fb;
};

async function testConnection() {
  const connection = await pool.getConnection();
  try { await connection.ping(); } finally { connection.release(); }
  return true;
}

// ============================================================
// PLACES & CATEGORIES
// ============================================================
async function getAllActivePlaces() {
  const [rows] = await pool.execute(`
    SELECT ${PLACE_SELECT_COLS}
    FROM tourist_places p
    INNER JOIN categories1 c ON c.category_id = p.category_id
    WHERE p.status = 'ACTIVE'
    ORDER BY p.place_id ASC
  `);
  return rows.map(normalizePlaceRow);
}

async function getAllPlaces() {
  const [rows] = await pool.execute(`
    SELECT ${PLACE_SELECT_COLS}
    FROM tourist_places p
    INNER JOIN categories1 c ON c.category_id = p.category_id
    ORDER BY p.place_id ASC
  `);
  return rows.map(normalizePlaceRow);
}

async function getFilteredPlaces({ city = '', categoryId = 0, maxBudget = -1, maxDistance = -1, minRating = 0 } = {}) {
  const where = ["p.status = 'ACTIVE'"];
  const params = [];
  if (city) { where.push('p.city = ?'); params.push(city); }
  if (Number(categoryId) > 0) { where.push('p.category_id = ?'); params.push(Number(categoryId)); }
  if (Number(maxBudget) >= 0) { where.push('p.entry_fee <= ?'); params.push(Number(maxBudget)); }
  if (Number(maxDistance) >= 0) { where.push('p.distance_km <= ?'); params.push(Number(maxDistance)); }
  if (Number(minRating) > 0) { where.push('p.rating >= ?'); params.push(Number(minRating)); }
  const [rows] = await pool.execute(`
    SELECT ${PLACE_SELECT_COLS}
    FROM tourist_places p
    INNER JOIN categories1 c ON c.category_id = p.category_id
    WHERE ${where.join(' AND ')}
    ORDER BY p.rating DESC, p.popularity DESC
  `, params);
  return rows.map(normalizePlaceRow);
}

async function getCategories() {
  const [rows] = await pool.execute(`
    SELECT c.category_id, c.category_name
    FROM categories1 c
    ORDER BY c.category_id ASC
  `);
  return rows;
}

async function addPlace(place) {
  const tagsStr = Array.isArray(place.tags)
    ? place.tags.map(t => String(t).trim().toLowerCase()).filter(Boolean).join(',')
    : String(place.tags || '').trim() || null;
  const imgUrl = String(place.image_url || '').trim() || null;
  const [result] = await pool.execute(`
    INSERT INTO tourist_places (
      place_name, city, state, category_id, description,
      entry_fee, distance_km, rating, review_count, popularity,
      lat, lng, tags, best_time_to_visit, best_season, visit_duration_hours,
      image_url, image_source, image_verification_status, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    place.place_name,
    place.city,
    place.state || 'Karnataka',
    numOr(place.category_id, 3),
    place.description || null,
    numOr(place.entry_fee, 0),
    numOr(place.distance_km, 0),
    numOr(place.rating, 4.5),
    numOr(place.review_count, 0),
    numOr(place.popularity, 80),
    place.lat === null || place.lat === undefined || place.lat === '' ? null : numOr(place.lat, null),
    place.lng === null || place.lng === undefined || place.lng === '' ? null : numOr(place.lng, null),
    tagsStr,
    place.best_time_to_visit || place.best_season || 'October to March',
    place.best_season || place.best_time_to_visit || 'October to March',
    numOr(place.visit_duration_hours, 2.0),
    imgUrl,
    place.image_source || (imgUrl ? 'Admin Verified' : null),
    place.image_verification_status || (imgUrl ? 'VERIFIED' : 'MISSING_IMAGE'),
    place.status || 'ACTIVE'
  ]);
  const [rows] = await pool.execute(`
    SELECT ${PLACE_SELECT_COLS}
    FROM tourist_places p
    INNER JOIN categories1 c ON c.category_id = p.category_id
    WHERE p.place_id = ?
  `, [result.insertId]);
  return normalizePlaceRow(rows[0]);
}

async function updatePlace(placeId, updates) {
  const allowed = [
    'place_name', 'city', 'state', 'category_id', 'description',
    'entry_fee', 'distance_km', 'rating', 'review_count', 'popularity',
    'lat', 'lng', 'tags', 'best_time_to_visit', 'best_season',
    'visit_duration_hours', 'image_url', 'image_source',
    'image_verification_status', 'status'
  ];
  const fields = [];
  const values = [];
  for (const [key, val] of Object.entries(updates)) {
    if (!allowed.includes(key)) continue;
    if (key === 'tags' && Array.isArray(val)) {
      fields.push(`${key} = ?`);
      values.push(val.map(t => String(t).trim().toLowerCase()).filter(Boolean).join(','));
    } else {
      fields.push(`${key} = ?`);
      values.push(val);
    }
  }
  if (!fields.length) return false;
  values.push(placeId);
  const [result] = await pool.execute(`UPDATE tourist_places SET ${fields.join(', ')} WHERE place_id = ?`, values);
  return result.affectedRows > 0;
}

async function deletePlace(placeId) {
  const [result] = await pool.execute('DELETE FROM tourist_places WHERE place_id = ?', [placeId]);
  return result.affectedRows > 0;
}

async function getPlaceImages() {
  const [rows] = await pool.execute(`
    SELECT p.place_id, p.place_name, p.city, p.state,
           p.image_url, p.image_source, p.image_verification_status AS verification_status
    FROM tourist_places p
    ORDER BY p.place_id ASC
  `);
  return rows;
}

// ============================================================
// RANKING CONFIG (8-factor v2 weights)
// ============================================================
async function getActiveRankingWeights() {
  const [rows] = await pool.execute(`
    SELECT weight_relevance, weight_rating, weight_popularity, weight_distance,
           weight_cost, weight_preference, weight_personalisation, weight_season
    FROM ranking_config
    WHERE is_active = TRUE
    ORDER BY config_id ASC
    LIMIT 1
  `);
  if (!rows.length) throw new Error('ranking_config has no active weight profile.');
  const row = rows[0];
  return {
    wRelevance: Number(row.weight_relevance),
    wRating: Number(row.weight_rating),
    wPopularity: Number(row.weight_popularity),
    wPreference: Number(row.weight_preference),
    wDistance: Number(row.weight_distance),
    wCost: Number(row.weight_cost),
    wPersonalisation: Number(row.weight_personalisation),
    wSeason: Number(row.weight_season)
  };
}

async function updateRankingWeights(weights) {
  const [result] = await pool.execute(`
    UPDATE ranking_config
    SET weight_relevance = ?, weight_rating = ?, weight_popularity = ?,
        weight_distance = ?, weight_cost = ?, weight_preference = ?,
        weight_personalisation = ?, weight_season = ?
    WHERE is_active = TRUE
    ORDER BY config_id ASC
    LIMIT 1
  `, [
    Number(weights.wRelevance ?? 0),
    Number(weights.wRating),
    Number(weights.wPopularity),
    Number(weights.wDistance),
    Number(weights.wCost),
    Number(weights.wPreference),
    Number(weights.wPersonalisation ?? 0),
    Number(weights.wSeason ?? 0)
  ]);
  return result.affectedRows > 0;
}

// ============================================================
// USERS & FAVORITES
// ============================================================
async function attachFavorites(userRow) {
  if (!userRow) return null;
  const [favRows] = await pool.execute(
    'SELECT place_id FROM user_favorites WHERE user_id = ? ORDER BY created_at ASC',
    [userRow.user_id]
  );
  let recent = [];
  if (Array.isArray(userRow.recent_searches)) recent = userRow.recent_searches;
  else if (typeof userRow.recent_searches === 'string') {
    try { recent = JSON.parse(userRow.recent_searches) || []; } catch { recent = []; }
  }
  return {
    user_id: userRow.user_id,
    name: userRow.name,
    email: userRow.email,
    city: userRow.city || '',
    phone: userRow.phone || '',
    status: userRow.status || 'ACTIVE',
    password_hash: userRow.password_hash,
    created_at: userRow.created_at instanceof Date ? userRow.created_at.toISOString() : String(userRow.created_at || ''),
    last_login_at: userRow.last_login_at instanceof Date ? userRow.last_login_at.toISOString() : (userRow.last_login_at || null),
    favorites: favRows.map(f => String(f.place_id)),
    preferences: {
      category_id: Number(userRow.pref_category_id ?? 0),
      max_budget: Number(userRow.pref_max_budget ?? -1),
      min_rating: Number(userRow.pref_min_rating ?? 0),
      max_distance: Number(userRow.pref_max_distance ?? -1)
    },
    recent_searches: recent
  };
}

async function getAllUsers() {
  const [rows] = await pool.execute('SELECT * FROM users ORDER BY created_at DESC');
  return Promise.all(rows.map(attachFavorites));
}

async function getUserByEmail(email) {
  const [rows] = await pool.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [String(email || '').toLowerCase()]);
  return rows.length ? attachFavorites(rows[0]) : null;
}

async function getUserById(userId) {
  const [rows] = await pool.execute('SELECT * FROM users WHERE user_id = ? LIMIT 1', [String(userId || '')]);
  return rows.length ? attachFavorites(rows[0]) : null;
}

async function createUser(u) {
  await pool.execute(
    `INSERT INTO users
      (user_id, name, email, city, phone, status, password_hash,
       pref_category_id, pref_max_budget, pref_min_rating, pref_max_distance,
       recent_searches, created_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, 0, -1, 0, -1, ?, NOW(), NOW())`,
    [u.user_id, u.name, u.email.toLowerCase(), u.city || '', u.phone || '', u.password_hash, JSON.stringify([])]
  );
  return getUserById(u.user_id);
}

async function updateUser(userId, updates) {
  const fields = [];
  const params = [];
  if (updates.name !== undefined) { fields.push('name = ?'); params.push(updates.name); }
  if (updates.city !== undefined) { fields.push('city = ?'); params.push(updates.city); }
  if (updates.phone !== undefined) { fields.push('phone = ?'); params.push(updates.phone); }
  if (updates.status !== undefined) { fields.push('status = ?'); params.push(updates.status); }
  if (updates.last_login_at !== undefined) { fields.push('last_login_at = NOW()'); }
  if (updates.preferences) {
    fields.push('pref_category_id = ?', 'pref_max_budget = ?', 'pref_min_rating = ?', 'pref_max_distance = ?');
    params.push(
      Number(updates.preferences.category_id ?? 0),
      Number(updates.preferences.max_budget ?? -1),
      Number(updates.preferences.min_rating ?? 0),
      Number(updates.preferences.max_distance ?? -1)
    );
  }
  if (updates.recent_searches !== undefined) {
    fields.push('recent_searches = ?');
    params.push(JSON.stringify(updates.recent_searches));
  }
  if (fields.length) {
    params.push(String(userId));
    await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE user_id = ?`, params);
  }
  return getUserById(userId);
}

async function toggleUserFavorite(userId, placeId) {
  const pid = Number(placeId);
  const [existing] = await pool.execute(
    'SELECT 1 FROM user_favorites WHERE user_id = ? AND place_id = ? LIMIT 1',
    [String(userId), pid]
  );
  let favorited = false;
  if (existing.length) {
    await pool.execute('DELETE FROM user_favorites WHERE user_id = ? AND place_id = ?', [String(userId), pid]);
    favorited = false;
  } else {
    await pool.execute('INSERT INTO user_favorites (user_id, place_id) VALUES (?, ?)', [String(userId), pid]);
    favorited = true;
  }
  const [favRows] = await pool.execute(
    'SELECT place_id FROM user_favorites WHERE user_id = ? ORDER BY created_at ASC',
    [String(userId)]
  );
  return { favorited, favorites: favRows.map(f => String(f.place_id)) };
}

// ============================================================
// ADMIN SECURITY STORE
// ============================================================
async function getAdminSecurityState() {
  const [rows] = await pool.execute('SELECT * FROM admin_security_store WHERE id = 1 LIMIT 1');
  if (!rows.length) return null;
  const r = rows[0];
  return {
    username: r.username,
    allowed_usernames: String(r.allowed_usernames || 'Vivek,Gouri,Shrilakshmi').split(',').map(s => s.trim()).filter(Boolean),
    password_hash: r.password_hash,
    strength_status: r.strength_status,
    breach_status: r.breach_status,
    password_change_required: Boolean(r.password_change_required),
    last_login_at: r.last_login_at,
    last_login_by: r.last_login_by,
    failed_attempts_total: Number(r.failed_attempts_total || 0),
    updated_at: r.updated_at
  };
}

async function saveAdminSecurityState(state) {
  const allowed = Array.isArray(state.allowed_usernames)
    ? state.allowed_usernames.join(',')
    : String(state.allowed_usernames || 'Vivek,Gouri,Shrilakshmi');
  await pool.execute(
    `INSERT INTO admin_security_store
      (id, username, allowed_usernames, password_hash, strength_status, breach_status,
       password_change_required, last_login_at, last_login_by, failed_attempts_total, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       username = VALUES(username),
       allowed_usernames = VALUES(allowed_usernames),
       password_hash = VALUES(password_hash),
       strength_status = VALUES(strength_status),
       breach_status = VALUES(breach_status),
       password_change_required = VALUES(password_change_required),
       last_login_at = VALUES(last_login_at),
       last_login_by = VALUES(last_login_by),
       failed_attempts_total = VALUES(failed_attempts_total),
       updated_at = VALUES(updated_at)`,
    [
      state.username || 'admin',
      allowed,
      state.password_hash || '',
      state.strength_status || 'UNCONFIGURED',
      state.breach_status || 'UNCHECKED',
      Boolean(state.password_change_required),
      state.last_login_at || null,
      state.last_login_by || null,
      Number(state.failed_attempts_total || 0),
      state.updated_at || new Date().toISOString()
    ]
  );
}

// ============================================================
// AUDIT LOGS & INTERACTION EVENTS
// ============================================================
async function getAuditLogs(limit = 100) {
  const safeLimit = Math.max(1, Math.min(500, Number.parseInt(limit, 10) || 100));
  const [rows] = await pool.execute(
    `SELECT audit_id, place_id, action_type, old_entry_fee, new_entry_fee,
            old_rating, new_rating, old_status, new_status, performed_by, performed_at
     FROM tourist_places_audit_log ORDER BY performed_at DESC LIMIT ${safeLimit}`
  );
  return rows;
}

async function recordEvent(event) {
  const [result] = await pool.execute(
    `INSERT INTO ranking_events (event_type, place_id, user_id, query_text, rank_position, score)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      event.event_type,
      Number(event.place_id),
      event.user_id || null,
      event.query || null,
      event.rank_position ?? null,
      event.score ?? null
    ]
  );
  return { event_id: result.insertId, ...event, created_at: new Date().toISOString() };
}

async function getUserClickCounts(userId = null) {
  const where = userId ? "WHERE event_type = 'click' AND user_id = ?" : "WHERE event_type = 'click'";
  const params = userId ? [String(userId)] : [];
  const [rows] = await pool.execute(
    `SELECT place_id, COUNT(*) AS cnt FROM ranking_events ${where} GROUP BY place_id`,
    params
  );
  const map = {};
  for (const r of rows) map[String(r.place_id)] = Number(r.cnt);
  return map;
}

async function getEventSummary() {
  const [rows] = await pool.execute(
    'SELECT event_type, COUNT(*) AS cnt FROM ranking_events GROUP BY event_type'
  );
  const summary = { impressions: 0, clicks: 0, favorites: 0 };
  for (const r of rows) {
    if (r.event_type === 'impression') summary.impressions = Number(r.cnt);
    if (r.event_type === 'click') summary.clicks = Number(r.cnt);
    if (r.event_type === 'favorite') summary.favorites = Number(r.cnt);
  }
  summary.ctr = summary.impressions > 0 ? summary.clicks / summary.impressions : null;
  return summary;
}

module.exports = {
  pool,
  testConnection,
  getAllActivePlaces,
  getAllPlaces,
  getFilteredPlaces,
  addPlace,
  updatePlace,
  deletePlace,
  getPlaceImages,
  getCategories,
  getActiveRankingWeights,
  updateRankingWeights,
  getAllUsers,
  getUserByEmail,
  getUserById,
  createUser,
  updateUser,
  toggleUserFavorite,
  getAdminSecurityState,
  saveAdminSecurityState,
  getAuditLogs,
  recordEvent,
  getUserClickCounts,
  getEventSummary
};
