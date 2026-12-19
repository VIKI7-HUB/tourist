'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };
const COMMON_WEAK_PASSWORDS = new Set([
  'admin123', 'admin1234', 'admin@123', 'admin@123456', 'password123',
  'password1234', '123456789012', 'qwerty123456', 'letmein12345',
  'welcome12345', 'changeme1234', 'tourist12345', 'yatra1234567'
]);

const SEQUENTIAL_PATTERNS = [
  '0123', '1234', '2345', '3456', '4567', '5678', '6789',
  'abcd', 'bcde', 'cdef', 'defg', 'efgh', 'qwerty', 'asdfgh', 'zxcvbn'
];

function hashAdminPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64, SCRYPT_OPTIONS).toString('hex');
  return `${salt}:${derived}`;
}

function verifyAdminHash(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(String(password), salt, 64, SCRYPT_OPTIONS);
  return keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived);
}

function validateAdminPasswordStrength(password, username = 'admin') {
  const raw = String(password || '');
  const lower = raw.toLowerCase();
  const reasons = [];

  if (raw.length < 12) {
    reasons.push('Must be at least 12 characters (16+ recommended).');
  }
  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    reasons.push('Cannot be a common or easily guessed password.');
  }
  if (/(.)\1{3,}/.test(raw)) {
    reasons.push('Cannot contain 4 or more repeated identical characters.');
  }
  if (SEQUENTIAL_PATTERNS.some(seq => lower.includes(seq))) {
    reasons.push('Cannot contain sequential keyboard or numeric patterns (e.g. 1234, qwerty).');
  }
  const forbiddenTerms = ['yatra', 'karnataka', 'tourist', 'admin', 'password', 'vivek', 'gouri', 'shrilakshmi'];
  if (Array.isArray(username)) {
    for (const u of username) {
      if (u && String(u).trim().length >= 3) forbiddenTerms.push(String(u).trim().toLowerCase());
    }
  } else if (username && String(username).trim().length >= 3) {
    forbiddenTerms.push(String(username).trim().toLowerCase());
  }
  if (forbiddenTerms.some(term => lower.includes(term))) {
    reasons.push('Cannot contain the admin username, project name, or words like "admin"/"password".');
  }
  const classes = [/[a-z]/.test(raw), /[A-Z]/.test(raw), /[0-9]/.test(raw), /[^a-zA-Z0-9]/.test(raw)].filter(Boolean).length;
  if (classes < 3) {
    reasons.push('Must include at least 3 of: uppercase, lowercase, numbers, and symbols.');
  }

  return {
    valid: reasons.length === 0,
    recommended: raw.length >= 16 && reasons.length === 0,
    reasons
  };
}

async function checkBreachedPasswordHIBP(password, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') {
    return { checked: false, breached: false, count: 0, offline: true };
  }
  const sha1 = crypto.createHash('sha1').update(String(password || ''), 'utf8').digest('hex').toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { 'Add-Padding': 'true', 'User-Agent': 'YATRA-Security-Audit/1.0' },
      signal: controller.signal
    });
    if (!res.ok) return { checked: false, breached: false, count: 0, offline: true };
    const text = await res.text();
    for (const line of text.split(/\r?\n/)) {
      const [lineSuffix, countStr] = line.split(':');
      if (lineSuffix && lineSuffix.trim().toUpperCase() === suffix) {
        const count = Number.parseInt(countStr, 10) || 1;
        return { checked: true, breached: true, count, offline: false };
      }
    }
    return { checked: true, breached: false, count: 0, offline: false };
  } catch {
    return { checked: false, breached: false, count: 0, offline: true };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeTeamAdmins(listOrString, fallbackUsername = 'admin') {
  const raw = Array.isArray(listOrString)
    ? listOrString
    : String(listOrString || '').split(',');
  const cleaned = raw.map(s => String(s || '').trim()).filter(Boolean);
  if (!cleaned.length && fallbackUsername) cleaned.push(String(fallbackUsername).trim());
  const byLower = new Map();
  for (const name of cleaned) {
    const key = name.toLowerCase();
    if (!byLower.has(key)) byLower.set(key, name);
  }
  return byLower;
}

function createAdminStore({ storePath, initialState = null, onSave = null, envPassword, envUsername = 'admin', envUsernames = 'Vivek,Gouri,Shrilakshmi', resetFlag = false }) {
  const allowedMap = normalizeTeamAdmins(envUsernames, envUsername);
  let state = {
    username: String(envUsername || 'admin').trim().toLowerCase(),
    allowed_usernames: [...allowedMap.values()],
    password_hash: '',
    strength_status: 'UNCONFIGURED',
    breach_status: 'UNKNOWN',
    password_change_required: false,
    updated_at: null,
    last_login_at: null,
    last_login_by: null,
    failed_attempts_total: 0
  };

  const save = () => {
    if (typeof onSave === 'function') {
      Promise.resolve(onSave({ ...state })).catch(err => console.warn('Could not persist admin security state to SQL:', err.message));
      return;
    }
    if (!storePath) return;
    try {
      fs.writeFileSync(storePath, JSON.stringify(state, null, 2) + '\n', 'utf8');
    } catch (err) {
      console.warn('Could not persist admin_store.json:', err.message);
    }
  };

  if (initialState && typeof initialState === 'object' && !resetFlag) {
    state = { ...state, ...initialState, allowed_usernames: [...allowedMap.values()] };
  } else if (storePath && fs.existsSync(storePath) && !resetFlag) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        state = { ...state, ...parsed, allowed_usernames: [...allowedMap.values()] };
      }
    } catch { /* re-initialize below if corrupt */ }
  }

  // Migrate or recover from .env ADMIN_PASSWORD when store has no hash or ADMIN_PASSWORD_RESET=true
  if ((!state.password_hash || resetFlag) && envPassword) {
    const strength = validateAdminPasswordStrength(envPassword, [...allowedMap.keys()]);
    state.password_hash = hashAdminPassword(envPassword);
    state.strength_status = strength.valid ? (strength.recommended ? 'STRONG' : 'ACCEPTABLE') : 'WEAK';
    state.password_change_required = !strength.valid;
    state.updated_at = new Date().toISOString();
    save();
  }

  return {
    isConfigured: () => Boolean(state.password_hash),
    getUsername: () => state.username,
    getAllowedUsernames: () => [...allowedMap.values()],
    resolveAuthorizedUsername: input => {
      const key = String(input || '').trim().toLowerCase();
      if (!key) return null;
      return allowedMap.get(key) || null;
    },
    verifyPassword: password => Boolean(state.password_hash && verifyAdminHash(password, state.password_hash)),
    recordSuccessLogin: actorName => {
      state.last_login_at = new Date().toISOString();
      if (actorName) state.last_login_by = actorName;
      save();
    },
    recordFailedLogin: () => {
      state.failed_attempts_total = (state.failed_attempts_total || 0) + 1;
      save();
    },
    updateBreachStatus: (breached, checked) => {
      if (!checked) state.breach_status = 'OFFLINE';
      else if (breached) {
        state.breach_status = 'BREACHED';
        state.password_change_required = true;
      } else {
        state.breach_status = 'CLEAR';
      }
      save();
    },
    setNewPassword: newPassword => {
      const strength = validateAdminPasswordStrength(newPassword, [...allowedMap.keys()]);
      state.password_hash = hashAdminPassword(newPassword);
      state.strength_status = strength.recommended ? 'STRONG' : 'ACCEPTABLE';
      state.breach_status = 'CLEAR';
      state.password_change_required = false;
      state.updated_at = new Date().toISOString();
      save();
    },
    getSecurityStatus: () => ({
      configured: Boolean(state.password_hash),
      username: state.username,
      allowed_usernames: [...allowedMap.values()],
      strength_status: state.strength_status,
      breach_status: state.breach_status,
      password_change_required: Boolean(state.password_change_required),
      updated_at: state.updated_at,
      last_login_at: state.last_login_at,
      last_login_by: state.last_login_by || null,
      failed_attempts_total: state.failed_attempts_total || 0
    })
  };
}

module.exports = {
  hashAdminPassword,
  verifyAdminHash,
  validateAdminPasswordStrength,
  checkBreachedPasswordHIBP,
  createAdminStore
};
