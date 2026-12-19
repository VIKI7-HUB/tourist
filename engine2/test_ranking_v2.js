'use strict';

require('dotenv').config();
const assert = require('node:assert/strict');
const db = require('./backend_db_connection');

const {
  validateWeights,
  getEffectiveWeights,
  DEFAULT_WEIGHTS,
  LEGACY_DEFAULT_WEIGHTS
} = require('./ranking/weights');

const {
  computeBayesianRating,
  computeLogPopularity,
  computeBudgetFit,
  computeDistanceDecay,
  haversineKm,
  computeTextRelevanceMap,
  computeSeasonMatch,
  computePersonalisation
} = require('./ranking/factors');

const { mmrRerank, stableTieBreak } = require('./ranking/mmr');
const { computeScore, rankPlaces } = require('./engine2_core');

let places = [];
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

(async () => {
  places = await db.getAllPlaces();
  try {

console.log('\n=== YATRA Ranking Engine v2 Tests ===');

test('Bayesian rating shrinks low-review-count places toward global mean', () => {
  const lowVotes = computeBayesianRating(5.0, 5, 4.2, 50);
  const highVotes = computeBayesianRating(5.0, 5000, 4.2, 50);
  assert.ok(lowVotes.raw < 4.5, 'Low-vote 5.0 should shrink toward mean 4.2');
  assert.ok(highVotes.raw > 4.98, 'High-vote 5.0 should stay close to 5.0');
  assert.ok(lowVotes.norm >= 0 && lowVotes.norm <= 1);
});

test('Log popularity scaling handles bounds and missing values without NaN', () => {
  const full = computeLogPopularity(10000, 10000);
  const mid = computeLogPopularity(8000, 10000);
  const zero = computeLogPopularity(null, 10000);
  assert.ok(Math.abs(full.norm - 1.0) < 1e-9);
  assert.ok(mid.norm > 0.9 && mid.norm < 1.0);
  assert.equal(zero.norm, 0);
});

test('Budget fit returns 1 when fee <= budget and decays smoothly above budget', () => {
  assert.equal(computeBudgetFit(50, 100, 500).norm, 1);
  assert.equal(computeBudgetFit(100, 100, 500).norm, 1);
  const over = computeBudgetFit(200, 100, 500).norm;
  assert.ok(Math.abs(over - Math.exp(-1)) < 1e-6);
  const noBudget = computeBudgetFit(100, -1, 500).norm;
  assert.ok(Math.abs(noBudget - 0.8) < 1e-6);
});

test('Distance decay uses smooth exp(-d/tau) and Haversine computes accurate km', () => {
  assert.equal(computeDistanceDecay(0, 150).norm, 1);
  assert.ok(Math.abs(computeDistanceDecay(150, 150).norm - Math.exp(-1)) < 1e-6);
  const d = haversineKm(15.3647, 75.1240, 14.5194, 74.3228); // Hubballi -> Gokarna Om Beach
  assert.ok(d > 110 && d < 145, `Expected ~127km aerial distance, got ${d}`);
});

test('BM25 text relevance boosts name matches over description matches', () => {
  const sample = [
    { place_id: 1, place_name: 'Om Beach', city: 'Gokarna', category_name: 'Beach', tags: ['sunset'], description: 'Popular coastline.' },
    { place_id: 2, place_name: 'Cliff Point', city: 'Karwar', category_name: 'Nature', tags: ['view'], description: 'View overlooking a beach.' }
  ];
  const rel = computeTextRelevanceMap(sample, 'beach');
  assert.ok(rel.normMap.get('1') > rel.normMap.get('2'));
  assert.equal(rel.normMap.get('1'), 1);
});

test('Season match returns 1.0 in-season and 0.1 out-of-season', () => {
  const p = { best_season: 'November to February' };
  assert.equal(computeSeasonMatch(p, 'December').norm, 1.0);
  assert.equal(computeSeasonMatch(p, 'July').norm, 0.1);
});

test('Weights validation enforces non-negative sum == 1.00 and redistributes inactive weights', () => {
  assert.doesNotThrow(() => validateWeights(DEFAULT_WEIGHTS));
  assert.doesNotThrow(() => validateWeights(LEGACY_DEFAULT_WEIGHTS));
  assert.throws(() => validateWeights({ ...DEFAULT_WEIGHTS, wRating: 0.99 }));
  assert.throws(() => validateWeights({ ...DEFAULT_WEIGHTS, wCost: -0.1 }));

  const eff = getEffectiveWeights(DEFAULT_WEIGHTS, { hasQuery: false, hasPersonalisation: false, hasSeason: false });
  assert.equal(eff.wRelevance, 0);
  assert.equal(eff.wPersonalisation, 0);
  assert.equal(eff.wSeason, 0);
  const sum = Object.values(eff).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1.0) < 1e-9);
});

test('MMR promotes diversity over duplicate category/tag items when scores are close', () => {
  const candidates = [
    { place_id: 1, place_name: 'Beach A', category_id: 1, tags: ['beach', 'sunset'], composite_score: 4.50, bayesian_rating: 4.6 },
    { place_id: 2, place_name: 'Beach B', category_id: 1, tags: ['beach', 'sunset'], composite_score: 4.48, bayesian_rating: 4.5 },
    { place_id: 3, place_name: 'Temple C', category_id: 4, tags: ['spiritual', 'heritage'], composite_score: 4.42, bayesian_rating: 4.6 }
  ];
  const diverse = mmrRerank(candidates, 2, 0.7);
  assert.equal(diverse[0].place_id, 1);
  assert.equal(diverse[1].place_id, 3, 'MMR should pick diverse Temple C ahead of near-duplicate Beach B');
});

test('New user with no favorites or opt-out gets exact default ranking (no personalisation term)', () => {
  const baseRun = rankPlaces(places, { keyword: '', topK: 10, weights: DEFAULT_WEIGHTS });
  const newUserRun = rankPlaces(places, {
    keyword: '',
    topK: 10,
    weights: DEFAULT_WEIGHTS,
    userContext: { optIn: true, favoriteIds: [], clickCounts: {} }
  });
  assert.deepEqual(
    baseRun.results.map(r => r.place_id),
    newUserRun.results.map(r => r.place_id)
  );
  assert.equal(newUserRun.results[0].breakdown.personalisation.contribution, 0);
});

test('Deterministic tie-breaking produces identical order across repeated runs', () => {
  const run1 = rankPlaces(places, { keyword: 'temple', categoryId: 4, topK: 10 });
  const run2 = rankPlaces(places, { keyword: 'temple', categoryId: 4, topK: 10 });
  assert.deepEqual(run1.results.map(r => r.place_id), run2.results.map(r => r.place_id));
  const tiedA = { place_id: 10, place_name: 'Alpha', composite_score: 4.2, bayesian_rating: 4.5 };
  const tiedB = { place_id: 11, place_name: 'Beta', composite_score: 4.2, bayesian_rating: 4.5 };
  assert.ok(stableTieBreak(tiedA, tiedB) < 0);
});

test('Worked Example: Beach place (rating 4.5, pop 8000/10000, category match, 160 km) — Old vs New score', () => {
  const beach = {
    place_id: 99,
    place_name: 'Demo Om Beach',
    city: 'Gokarna',
    category_id: 1,
    category_name: 'Beach',
    entry_fee: 0,
    distance_km: 160,
    rating: 4.5,
    review_count: 1500,
    popularity: 8000,
    tags: ['beach', 'sunset'],
    best_season: 'November to February',
    status: 'ACTIVE'
  };

  // Legacy 5-factor formula: 0.40*(4.5/5) + 0.30*(8000/10000) + 0.20*1 + 0.10*(1 - 160/500) + 0.00*1
  const oldExpectedComposite = 0.40 * (4.5 / 5) + 0.30 * (8000 / 10000) + 0.20 * 1 + 0.10 * (1 - 160 / 500);
  const oldExpectedFinal = 1 + oldExpectedComposite * 4;
  const oldResult = computeScore(beach, 1, LEGACY_DEFAULT_WEIGHTS, -1, {
    legacyMode: true,
    maxPopularity: 10000,
    maxFee: 500
  });
  assert.ok(Math.abs(oldResult.raw_composite - oldExpectedComposite) < 1e-3);
  assert.ok(Math.abs(oldResult.composite_score - oldExpectedFinal) < 1e-2);

  // New v2 8-factor formula (no query, no personalisation, no season -> weights redistributed)
  const newResult = computeScore(beach, 1, DEFAULT_WEIGHTS, -1, {
    maxPopularity: 10000,
    maxFee: 500,
    globalMeanRating: 4.55,
    bayesM: 50,
    distanceTauKm: 150,
    hasQuery: false
  });
  assert.ok(newResult.composite_score >= 1 && newResult.composite_score <= 5);
  assert.ok(typeof newResult.whyRecommended === 'string' && newResult.whyRecommended.length > 0);
  console.log(`    Worked Example -> Legacy: composite=${oldResult.raw_composite.toFixed(4)}, final=${oldResult.composite_score.toFixed(4)}/5 | New v2: composite=${newResult.raw_composite.toFixed(4)}, final=${newResult.composite_score.toFixed(4)}/5`);
  console.log(`    whyRecommended: "${newResult.whyRecommended}"`);
});

console.log(`\nALL ${passed} RANKING V2 TESTS PASSED (loaded ${places.length} places from MySQL).\n`);
  } finally {
    await db.pool.end();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
