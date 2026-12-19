'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { CustomMaxHeap, computeScore, comparePlaces, matchesKeyword, rankPlaces, validateWeights } = require('./engine2_core');
const { makeServer, parseRankOptions } = require('./server');
const { hashAdminPassword, verifyAdminHash, validateAdminPasswordStrength, checkBreachedPasswordHIBP } = require('./admin_security');

const places = [
  { place_id: 1, place_name: 'Lake', city: 'Hubballi', state: 'Karnataka', category_id: 3, category_name: 'Nature', entry_fee: 10, distance_km: 6, rating: 4.3, popularity: 82, description: 'Calm lake', status: 'ACTIVE' },
  { place_id: 2, place_name: 'Temple', city: 'Hubballi', state: 'Karnataka', category_id: 4, category_name: 'Temple', entry_fee: 0, distance_km: 8, rating: 4.5, popularity: 78, description: 'Old stone temple', status: 'ACTIVE' },
  { place_id: 3, place_name: 'Inactive Fort', city: 'Hampi', state: 'Karnataka', category_id: 2, category_name: 'Historical', entry_fee: 50, distance_km: 165, rating: 4.9, popularity: 99, description: 'Fort', status: 'INACTIVE' }
];

async function run() {
  console.log('Engine 2 unit and API tests');

  const heap = new CustomMaxHeap();
  heap.buildHeap([
    { place_name: 'A', composite_score: 2.6, rating: 4, popularity: 50 },
    { place_name: 'B', composite_score: 4.6, rating: 4, popularity: 50 },
    { place_name: 'C', composite_score: 3.8, rating: 4, popularity: 50 }
  ]);
  assert.equal(heap.extractMax().place_name, 'B');
  assert.deepEqual(heap.getTopK(5).map(item => item.place_name), ['C', 'A']);
  assert.equal(heap.extractMax(), null);
  console.log('PASS heap build, extraction, and empty behavior');

  assert.deepEqual(validateWeights(), {
    wRelevance: 0.2,
    wRating: 0.25,
    wPopularity: 0.15,
    wPreference: 0.15,
    wDistance: 0.1,
    wCost: 0.05,
    wPersonalisation: 0.05,
    wSeason: 0.05
  });
  assert.throws(() => validateWeights({ wRating: -0.1 }), /non-negative/);
  assert.throws(() => validateWeights({ wRating: 'abc' }), /finite/);
  assert.throws(() => validateWeights({ wRating: 0.5, wPopularity: 0.5, wPreference: 0.5, wDistance: 0.5 }), /sum to 1.000/);
  console.log('PASS weight invariants and malformed-weight rejection');

  const legacyWeights = validateWeights({ wRating: 0.4, wPopularity: 0.3, wPreference: 0.2, wDistance: 0.1, wCost: 0 });
  const minimum = computeScore({ rating: 0, popularity: 0, distance_km: 500, entry_fee: 0, category_id: 1 }, 0, legacyWeights, -1, { legacyMode: true });
  const perfect = computeScore({ rating: 5, popularity: 100, distance_km: 0, entry_fee: 0, category_id: 1 }, 1, legacyWeights, -1, { legacyMode: true });
  const noPreference = computeScore({ rating: 5, popularity: 100, distance_km: 0, entry_fee: 0, category_id: 1 }, 0, legacyWeights, -1, { legacyMode: true });
  assert.ok(Math.abs(minimum.composite_score - 1) < 1e-12);
  assert.ok(Math.abs(perfect.composite_score - 5) < 1e-12);
  assert.ok(Math.abs(noPreference.composite_score - 4.2) < 1e-12);
  assert.ok(perfect.composite_score >= 1 && perfect.composite_score <= 5);
  console.log('PASS 1-5 score bounds (min=1, max=5), normalization, preferred category, and no-preference behavior');

  const costWeights = validateWeights({ wRating: 0, wPopularity: 0, wPreference: 0, wDistance: 0, wCost: 1 });
  const costScore = computeScore({ rating: 4, popularity: 60, distance_km: 20, entry_fee: 50, category_id: 1 }, 0, costWeights, 100, { legacyMode: true });
  assert.equal(costScore.composite_score, 3);
  assert.equal(computeScore({ rating: 4, popularity: 60, distance_km: 20, entry_fee: 0, category_id: 1 }, 0, costWeights, 0, { legacyMode: true }).composite_score, 5);
  console.log('PASS cost-factor scoring (1-5 scale) with and without a budget limit');

  const ranked = rankPlaces(places, { keyword: 'hubballi', categoryId: 4, maxBudget: 20, maxDistance: -1, minRating: 4, topK: 5 });
  assert.equal(ranked.candidates.length, 2);
  assert.equal(ranked.results[0].place_name, 'Temple');
  assert.ok(ranked.results.every(place => place.composite_score >= 1 && place.composite_score <= 5));
  assert.ok(ranked.results[0].composite_score > ranked.results[1].composite_score);
  assert.throws(() => parseRankOptions({ max_budget: 'free' }), /finite number/);
  assert.throws(() => parseRankOptions({ top_k: 501 }), /between 1 and 500/);
  assert.throws(() => parseRankOptions({ sort_by: 'random' }), /sort_by/);
  console.log('PASS filters, ranking order, result bounds, and request validation');

  assert.equal(matchesKeyword(places[1], 'temple hubballi'), true);
  assert.equal(matchesKeyword(places[1], 'temple hampi'), false);
  const tieA = { place_name: 'Alpha Falls', composite_score: 4.00001, rating: 4.5, popularity: 80 };
  const tieB = { place_name: 'Beta Falls', composite_score: 4.00002, rating: 4.5, popularity: 90 };
  const tieC = { place_name: 'Gamma Falls', composite_score: 4.00000, rating: 4.8, popularity: 60 };
  assert.equal(comparePlaces(tieC, tieB), true);
  assert.equal(comparePlaces(tieB, tieA), true);
  console.log('PASS multi-word keyword matching and deterministic tie-breaking');

  // Admin password security unit tests
  assert.equal(validateAdminPasswordStrength('Short1!').valid, false);
  assert.equal(validateAdminPasswordStrength('YatraAdmin12345!').valid, false);
  assert.equal(validateAdminPasswordStrength('Abcd1234!@#$efgh').valid, false);
  assert.equal(validateAdminPasswordStrength('aaaaBBBB1111!!!!').valid, false);
  assert.equal(validateAdminPasswordStrength('K9$mVz!7qLp#2xRt').valid, true);
  assert.equal(validateAdminPasswordStrength('K9$mVz!7qLp#2xRt').recommended, true);
  const hashed = hashAdminPassword('K9$mVz!7qLp#2xRt');
  assert.ok(!hashed.includes('K9$mVz!7qLp#2xRt'));
  assert.equal(verifyAdminHash('K9$mVz!7qLp#2xRt', hashed), true);
  assert.equal(verifyAdminHash('WrongPassword123!', hashed), false);

  // HIBP k-anonymity prefix-only test + offline resilience
  const sampleSha1 = crypto.createHash('sha1').update('P@ssw0rd!2024Strong').digest('hex').toUpperCase();
  let capturedUrl = '';
  const mockHibpFetch = async (url) => {
    capturedUrl = url;
    return { ok: true, text: async () => `${sampleSha1.slice(5)}:42\nFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:1\n` };
  };
  const breachedRes = await checkBreachedPasswordHIBP('P@ssw0rd!2024Strong', mockHibpFetch);
  assert.equal(capturedUrl, `https://api.pwnedpasswords.com/range/${sampleSha1.slice(0, 5)}`);
  assert.equal(breachedRes.breached, true);
  assert.equal(breachedRes.count, 42);
  const offlineRes = await checkBreachedPasswordHIBP('K9$mVz!7qLp#2xRt', async () => { throw new Error('offline'); });
  assert.deepEqual(offlineRes, { checked: false, breached: false, count: 0, offline: true });
  console.log('PASS admin scrypt hashing, strength rules, and HIBP k-anonymity range check');

  const mockUsers = [];
  const mockDb = {
    getAllActivePlaces: async () => places.filter(place => place.status === 'ACTIVE'),
    getAllPlaces: async () => places.slice(),
    getCategories: async () => [{ category_id: 3, category_name: 'Nature' }, { category_id: 4, category_name: 'Temple' }],
    getActiveRankingWeights: async () => ({ wRelevance: 0.2, wRating: 0.25, wPopularity: 0.15, wPreference: 0.15, wDistance: 0.1, wCost: 0.05, wPersonalisation: 0.05, wSeason: 0.05 }),
    getAuditLogs: async () => [],
    getPlaceImages: async () => places.map(p => ({ place_id: p.place_id, place_name: p.place_name, city: p.city, image_url: p.image_url || null, image_source: 'Mock', verification_status: p.image_url ? 'VERIFIED' : 'MISSING_IMAGE' })),
    updatePlace: async (id, updates) => {
      const p = places.find(item => String(item.place_id) === String(id));
      if (!p) return false;
      Object.assign(p, updates);
      return true;
    },
    getAllUsers: async () => mockUsers.slice(),
    getUserByEmail: async email => mockUsers.find(u => u.email === String(email).toLowerCase()) || null,
    getUserById: async id => mockUsers.find(u => String(u.user_id) === String(id)) || null,
    createUser: async u => {
      const created = { ...u, status: 'ACTIVE', favorites: [], preferences: { category_id: 0, max_budget: -1, min_rating: 0, max_distance: -1 }, recent_searches: [], created_at: new Date().toISOString() };
      mockUsers.push(created);
      return created;
    },
    updateUser: async (id, updates) => {
      const u = mockUsers.find(item => String(item.user_id) === String(id));
      if (!u) return null;
      if (updates.name !== undefined) u.name = updates.name;
      if (updates.city !== undefined) u.city = updates.city;
      if (updates.phone !== undefined) u.phone = updates.phone;
      if (updates.status !== undefined) u.status = updates.status;
      if (updates.preferences) u.preferences = updates.preferences;
      if (updates.recent_searches !== undefined) u.recent_searches = updates.recent_searches;
      return u;
    },
    toggleUserFavorite: async (userId, placeId) => {
      const u = mockUsers.find(item => String(item.user_id) === String(userId));
      const idx = u.favorites.indexOf(String(placeId));
      let favorited = false;
      if (idx >= 0) { u.favorites.splice(idx, 1); favorited = false; }
      else { u.favorites.push(String(placeId)); favorited = true; }
      return { favorited, favorites: u.favorites.slice() };
    }
  };
  const tempAdminStore = path.join(os.tmpdir(), `yatra_test_admin_${Date.now()}.json`);
  const mockHibpServerCheck = async (pw) => pw === 'Breached!9xQz#7Lm'
    ? { checked: true, breached: true, count: 99, offline: false }
    : { checked: true, breached: false, count: 0, offline: false };
  const server = makeServer(mockDb, {
    adminStorePath: tempAdminStore,
    adminPassword: 'WeakInitialPassword1!',
    checkHibp: mockHibpServerCheck
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    let response = await fetch(`${base}/api/health`);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).dataset_size, 2);
    response = await fetch(`${base}/api/categories`);
    assert.equal((await response.json()).categories.length, 2);
    response = await fetch(`${base}/api/places/search?q=lake`);
    assert.equal((await response.json()).places.length, 1);
    response = await fetch(`${base}/api/places/autocomplete?q=hub`);
    assert.equal((await response.json()).suggestions.length, 2);
    response = await fetch(`${base}/api/benchmark?n=500&k=10`);
    const bench = await response.json();
    assert.equal(response.status, 200);
    assert.equal(bench.benchmark_parameters.verified_same_top_k, true);
    response = await fetch(`${base}/api/rank`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ keyword: 'lake', category_id: 3, top_k: 5 }) });
    const ranking = await response.json();
    assert.equal(response.status, 200);
    assert.equal(ranking.results[0].place_name, 'Lake');
    response = await fetch(`${base}/api/rank`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ max_distance: 'nearby' }) });
    assert.equal(response.status, 400);
    response = await fetch(`${base}/api/rank`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad json' });
    assert.equal(response.status, 400);
    response = await fetch(`${base}/admin/places`);
    assert.equal(response.status, 401);
    response = await fetch(`${base}/api/audit-logs`);
    assert.equal(response.status, 401);
    // Team admin login tests (Vivek, Gouri, Shrilakshmi) - valid, invalid password, and unauthorized username
    for (const member of ['Vivek', 'Gouri', 'Shrilakshmi']) {
      const okRes = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: member, password: 'WeakInitialPassword1!' })
      });
      assert.equal(okRes.status, 200);
      const okData = await okRes.json();
      assert.equal(okData.username, member);
      assert.ok(okData.token);

      const badRes = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: member, password: 'wrong-password' })
      });
      assert.equal(badRes.status, 401);
    }
    const unknownUserRes = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'unauthorized_user', password: 'WeakInitialPassword1!' })
    });
    assert.equal(unknownUserRes.status, 401);

    response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'wrong-password' }) });
    assert.equal(response.status, 401);
    {
      response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'WeakInitialPassword1!' }) });
      assert.equal(response.status, 200);
      const authData = await response.json();
      assert.equal(authData.password_change_required, true);
      assert.ok(authData.token);
      response = await fetch(`${base}/auth/session`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 200);

      // Admin Dashboard protected endpoints
      response = await fetch(`${base}/api/admin/overview`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 200);
      const overview = await response.json();
      assert.ok(overview.total_places >= 2);

      response = await fetch(`${base}/api/admin/images`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 200);

      response = await fetch(`${base}/api/admin/users`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 200);
      const usersRes = await response.json();
      assert.ok((usersRes.users || []).every(u => u.password_hash === undefined));

      response = await fetch(`${base}/api/admin/weights`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 200);
      response = await fetch(`${base}/api/admin/weights`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${authData.token}` },
        body: JSON.stringify({ wRating: 0.9, wPopularity: 0.9, wPreference: 0, wDistance: 0, wCost: 0 })
      });
      assert.equal(response.status, 400);

      response = await fetch(`${base}/api/admin/export?format=csv`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 200);
      assert.ok((await response.text()).includes('place_name'));

      response = await fetch(`${base}/api/audit-logs`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 200);

      response = await fetch(`${base}/api/admin/security`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 200);
      const secStatus = await response.json();
      assert.equal(secStatus.configured, true);
      assert.equal(secStatus.password_hash, undefined);

      // Change password: wrong current -> 401, weak new -> 400, breached new -> 400, strong unique -> 200 + old token invalidated
      response = await fetch(`${base}/api/admin/change-password`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${authData.token}` },
        body: JSON.stringify({ current_password: 'wrong', new_password: 'K9$mVz!7qLp#2xRt', confirm_password: 'K9$mVz!7qLp#2xRt' })
      });
      assert.equal(response.status, 401);

      response = await fetch(`${base}/api/admin/change-password`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${authData.token}` },
        body: JSON.stringify({ current_password: 'WeakInitialPassword1!', new_password: 'short', confirm_password: 'short' })
      });
      assert.equal(response.status, 400);

      response = await fetch(`${base}/api/admin/change-password`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${authData.token}` },
        body: JSON.stringify({ current_password: 'WeakInitialPassword1!', new_password: 'Breached!9xQz#7Lm', confirm_password: 'Breached!9xQz#7Lm' })
      });
      assert.equal(response.status, 400);

      response = await fetch(`${base}/api/admin/change-password`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${authData.token}` },
        body: JSON.stringify({ current_password: 'WeakInitialPassword1!', new_password: 'K9$mVz!7qLp#2xRt', confirm_password: 'K9$mVz!7qLp#2xRt' })
      });
      assert.equal(response.status, 200);
      const cpData = await response.json();
      assert.ok(cpData.token && cpData.token !== authData.token);

      // Old token must be invalidated
      response = await fetch(`${base}/auth/session`, { headers: { Authorization: `Bearer ${authData.token}` } });
      assert.equal(response.status, 401);

      // New token must work
      response = await fetch(`${base}/auth/session`, { headers: { Authorization: `Bearer ${cpData.token}` } });
      assert.equal(response.status, 200);

      response = await fetch(`${base}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${cpData.token}` } });
      assert.equal(response.status, 200);
      response = await fetch(`${base}/auth/session`, { headers: { Authorization: `Bearer ${cpData.token}` } });
      assert.equal(response.status, 401);
    }

    // Brute-force lockout check (5 wrong logins -> 6th attempt blocked with 429)
    for (let i = 0; i < 5; i++) {
      const failRes = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'wrong-password' }) });
      assert.equal(failRes.status, 401);
    }
    const lockedRes = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'wrong-password' }) });
    assert.equal(lockedRes.status, 429);
    response = await fetch(`${base}/api/users/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Test', email: 'bad-email', password: 'secret1' }) });
    assert.equal(response.status, 400);
    response = await fetch(`${base}/api/users/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Test', email: 'valid@example.com', password: 'weak' }) });
    assert.equal(response.status, 400);
    response = await fetch(`${base}/api/users/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Test', email: 'valid@example.com', password: 'Password1', confirm_password: 'Password2' }) });
    assert.equal(response.status, 400);
    response = await fetch(`${base}/api/places/1/fee`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entry_fee: 0 }) });
    assert.equal(response.status, 404);
    console.log('PASS HTTP health, categories, search, autocomplete, benchmark, ranking, auth, validation, and 404 routes');
  } finally {
    try { fs.unlinkSync(tempAdminStore); } catch {}
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }

  console.log('All Engine 2 tests passed.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
