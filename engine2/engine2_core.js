'use strict';

/**
 * YATRA Engine 2 — Core Ranking & Search Pipeline (v2)
 * Uses modular factors (engine2/ranking/) while keeping the 1–5 score scale
 * and REST API contract backwards compatible.
 */

const {
  WEIGHT_KEYS,
  LEGACY_WEIGHT_KEYS,
  DEFAULT_WEIGHTS,
  LEGACY_DEFAULT_WEIGHTS,
  validateWeights,
  getEffectiveWeights
} = require('./ranking/weights');

const {
  DEFAULT_BAYES_M,
  DEFAULT_DISTANCE_TAU_KM,
  DEFAULT_ORIGIN,
  MAX_REFERENCE_DISTANCE,
  MAX_REFERENCE_FEE,
  finiteOr,
  clamp01,
  normalizeTags,
  computeBayesianRating,
  computeLogPopularity,
  computeCategoryMatch,
  haversineKm,
  resolveDistanceKm,
  computeDistanceDecay,
  computeBudgetFit,
  computeTextRelevanceMap,
  computeSeasonMatch,
  computePersonalisation,
  buildWhyRecommended
} = require('./ranking/factors');

const { DEFAULT_MMR_LAMBDA, computeSimilarity, stableTieBreak, mmrRerank } = require('./ranking/mmr');
const { RankingCache } = require('./ranking/cache');

const defaultCache = new RankingCache();

function matchesKeyword(place, keyword) {
  const raw = String(keyword || '').trim().toLocaleLowerCase();
  if (!raw) return true;
  const tokens = raw.split(/\s+/).filter(Boolean);
  const tags = normalizeTags(place.tags).join(' ');
  const searchable = [place.place_name, place.city, place.category_name, tags, place.description].join(' ').toLocaleLowerCase();
  return tokens.every(token => searchable.includes(token));
}

/**
 * Compute score for a single place using the 8-factor v2 model (or legacy 5-factor when legacyMode=true).
 */
function computeScore(place, preferredCategoryId, weightsInput, maxBudget = -1, context = {}) {
  const weights = validateWeights(weightsInput);
  const legacyMode = Boolean(context.legacyMode);
  const maxPop = finiteOr(context.maxPopularity, legacyMode ? 100 : 100);
  const maxFee = finiteOr(context.maxFee, MAX_REFERENCE_FEE);
  const globalMean = finiteOr(context.globalMeanRating, 4.2);
  const bayesM = finiteOr(context.bayesM, DEFAULT_BAYES_M);
  const tauKm = finiteOr(context.distanceTauKm, DEFAULT_DISTANCE_TAU_KM);

  const ratingRaw = Math.max(0, Math.min(5, finiteOr(place.rating, 0)));
  const reviewCount = Math.max(0, finiteOr(place.review_count, 0));
  const popularityRaw = Math.max(0, finiteOr(place.popularity, 0));
  const distanceKm = resolveDistanceKm(place, context.origin || null);
  const feeRaw = Math.max(0, finiteOr(place.entry_fee, 0));

  // Factor calculations
  const ratingFactor = legacyMode
    ? { raw: ratingRaw, norm: clamp01(ratingRaw / 5) }
    : computeBayesianRating(ratingRaw, reviewCount, globalMean, bayesM);

  const popFactor = legacyMode
    ? { raw: popularityRaw, norm: clamp01(popularityRaw / Math.max(1, maxPop)) }
    : computeLogPopularity(popularityRaw, maxPop);

  const catFactor = computeCategoryMatch(place.category_id, preferredCategoryId);
  const distFactor = computeDistanceDecay(distanceKm, tauKm, legacyMode);

  const costFactor = legacyMode
    ? (maxBudget >= 0
      ? (maxBudget === 0 ? { raw: feeRaw, norm: feeRaw === 0 ? 1 : 0 } : { raw: feeRaw, norm: clamp01(1 - feeRaw / maxBudget) })
      : { raw: feeRaw, norm: clamp01(1 - feeRaw / MAX_REFERENCE_FEE) })
    : computeBudgetFit(feeRaw, maxBudget, maxFee);

  const relNorm = clamp01(finiteOr(context.relevanceNorm, 0));
  const relRaw = Math.max(0, finiteOr(context.relevanceRaw, 0));
  const hasQuery = Boolean(context.hasQuery);

  const seasonFactor = legacyMode
    ? { raw: 'none', norm: 0, active: false }
    : computeSeasonMatch(place, context.seasonMonth);

  const persFactor = legacyMode
    ? { raw: 0, norm: 0, active: false }
    : computePersonalisation(place, context.allPlaces || [place], context.userContext || null);

  const effectiveWeights = legacyMode
    ? weights
    : getEffectiveWeights(weights, {
      hasQuery,
      hasPersonalisation: persFactor.active,
      hasSeason: seasonFactor.active
    });

  const cRel = effectiveWeights.wRelevance * relNorm;
  const cRat = effectiveWeights.wRating * ratingFactor.norm;
  const cPop = effectiveWeights.wPopularity * popFactor.norm;
  const cCat = effectiveWeights.wPreference * catFactor.norm;
  const cDist = effectiveWeights.wDistance * distFactor.norm;
  const cCost = effectiveWeights.wCost * costFactor.norm;
  const cPers = effectiveWeights.wPersonalisation * persFactor.norm;
  const cSeason = effectiveWeights.wSeason * seasonFactor.norm;

  const rawComposite = cRel + cRat + cPop + cCat + cDist + cCost + cPers + cSeason;
  const clampedComposite = clamp01(rawComposite);
  const finalScore = Math.max(1, Math.min(5, 1 + clampedComposite * 4));

  const breakdown = {
    // Detailed per-factor objects (v2 explainability)
    relevance:       { raw: Number(relRaw.toFixed(4)), norm: Number(relNorm.toFixed(4)), weight: Number(effectiveWeights.wRelevance.toFixed(4)), contribution: Number(cRel.toFixed(4)) },
    bayesian_rating: { raw: Number(ratingFactor.raw.toFixed(4)), norm: Number(ratingFactor.norm.toFixed(4)), weight: Number(effectiveWeights.wRating.toFixed(4)), contribution: Number(cRat.toFixed(4)), review_count: reviewCount },
    popularity:      { raw: popularityRaw, norm: Number(popFactor.norm.toFixed(4)), weight: Number(effectiveWeights.wPopularity.toFixed(4)), contribution: Number(cPop.toFixed(4)) },
    category:        { raw: catFactor.raw, norm: catFactor.norm, weight: Number(effectiveWeights.wPreference.toFixed(4)), contribution: Number(cCat.toFixed(4)) },
    distance:        { raw: distanceKm === null ? null : Number(distanceKm.toFixed(2)), norm: Number(distFactor.norm.toFixed(4)), weight: Number(effectiveWeights.wDistance.toFixed(4)), contribution: Number(cDist.toFixed(4)) },
    budget_fit:      { raw: feeRaw, norm: Number(costFactor.norm.toFixed(4)), weight: Number(effectiveWeights.wCost.toFixed(4)), contribution: Number(cCost.toFixed(4)) },
    personalisation: { raw: Number(persFactor.raw.toFixed(4)), norm: Number(persFactor.norm.toFixed(4)), weight: Number(effectiveWeights.wPersonalisation.toFixed(4)), contribution: Number(cPers.toFixed(4)) },
    season:          { raw: seasonFactor.raw, norm: Number(seasonFactor.norm.toFixed(4)), weight: Number(effectiveWeights.wSeason.toFixed(4)), contribution: Number(cSeason.toFixed(4)) },

    // Backwards-compatible flat keys expected by older Engine 3 / test code
    norm_rating: ratingFactor.norm,
    raw_rating: ratingRaw,
    raw_bayesian_rating: ratingFactor.raw,
    weighted_rating: cRat,
    norm_popularity: popFactor.norm,
    raw_popularity: popularityRaw,
    weighted_popularity: cPop,
    preference_match: catFactor.raw,
    weighted_preference: cCat,
    norm_proximity: distFactor.norm,
    raw_distance_km: distanceKm,
    weighted_proximity: cDist,
    norm_cost: costFactor.norm,
    raw_fee: feeRaw,
    weighted_cost: cCost,
    norm_relevance: relNorm,
    raw_relevance: relRaw,
    norm_personalisation: persFactor.norm,
    norm_season: seasonFactor.norm
  };

  const whyRecommended = buildWhyRecommended({ ...place, category_name: place.category_name }, breakdown, preferredCategoryId);

  return {
    composite_score: Number(finalScore.toFixed(4)),
    raw_composite: Number(clampedComposite.toFixed(4)),
    bayesian_rating: Number(ratingFactor.raw.toFixed(4)),
    distance_km: distanceKm === null ? null : Number(distanceKm.toFixed(2)),
    distance_type: 'straight-line (Haversine)',
    whyRecommended,
    breakdown,
    effective_weights: effectiveWeights
  };
}

function comparePlaces(a, b) {
  // Deterministic tie-breaking: score -> bayesian rating -> place name -> place ID
  return stableTieBreak(a, b) < 0;
}

/**
 * NOTE: At 34 Karnataka destinations, Array.prototype.sort() would also be fast enough
 * (sub-millisecond). CustomMaxHeap is intentionally kept for O(n + k log n) scalability
 * as the catalogue grows and to demonstrate heap-based top-K selection.
 */
class CustomMaxHeap {
  constructor() { this.heap = []; }
  parent(i) { return Math.floor((i - 1) / 2); }
  leftChild(i) { return 2 * i + 1; }
  rightChild(i) { return 2 * i + 2; }
  isGreater(a, b) { return comparePlaces(a, b); }
  swap(a, b) { [this.heap[a], this.heap[b]] = [this.heap[b], this.heap[a]]; }
  heapifyDown(i) {
    let max = i;
    const left = this.leftChild(i), right = this.rightChild(i);
    if (left < this.heap.length && this.isGreater(this.heap[left], this.heap[max])) max = left;
    if (right < this.heap.length && this.isGreater(this.heap[right], this.heap[max])) max = right;
    if (max !== i) { this.swap(i, max); this.heapifyDown(max); }
  }
  heapifyUp(i) {
    while (i > 0 && this.isGreater(this.heap[i], this.heap[this.parent(i)])) {
      const parent = this.parent(i); this.swap(i, parent); i = parent;
    }
  }
  buildHeap(items) {
    this.heap = items.slice();
    for (let i = Math.floor(this.heap.length / 2) - 1; i >= 0; i--) this.heapifyDown(i);
  }
  insert(item) { this.heap.push(item); this.heapifyUp(this.heap.length - 1); }
  extractMax() {
    if (!this.heap.length) return null;
    const max = this.heap[0], last = this.heap.pop();
    if (this.heap.length) { this.heap[0] = last; this.heapifyDown(0); }
    return max;
  }
  getTopK(k) {
    const result = [];
    const count = Math.min(k, this.heap.length);
    for (let i = 0; i < count; i++) result.push(this.extractMax());
    return result;
  }
}

function rankPlaces(places, options = {}) {
  const weights = validateWeights(options.weights);
  const keyword = String(options.keyword || '').trim().toLocaleLowerCase();
  const categoryId = options.categoryId ?? 0;
  const maxBudget = options.maxBudget ?? -1;
  const maxDistance = options.maxDistance ?? -1;
  const minRating = options.minRating ?? 0;
  const topK = options.topK ?? 10;
  const sortBy = options.sortBy || 'score';
  const allowedSorts = new Set(['score', 'rating', 'distance', 'fee', 'popularity']);
  if (!allowedSorts.has(sortBy)) {
    throw new Error('RULE VIOLATION: sort_by must be score, rating, distance, fee, or popularity.');
  }

  const cache = options.cache || defaultCache;
  const stats = cache.getStats(places);
  const origin = options.origin || null;
  const hasQuery = keyword.length > 0;
  const applyMmr = options.applyMmr !== false && sortBy === 'score' && !options.legacyMode;
  const mmrLambda = options.mmrLambda ?? DEFAULT_MMR_LAMBDA;

  // Hard filter pass first
  const filtered = [];
  for (const place of places) {
    if (String(place.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') continue;
    if (maxBudget >= 0 && finiteOr(place.entry_fee, 0) > maxBudget) continue;
    const dist = resolveDistanceKm(place, origin);
    if (maxDistance >= 0 && (dist === null || dist > maxDistance)) continue;
    if (finiteOr(place.rating, 0) < minRating) continue;
    if (!matchesKeyword(place, keyword)) continue;
    filtered.push(place);
  }

  // BM25 text relevance over matching candidate set
  const relevanceData = hasQuery
    ? computeTextRelevanceMap(filtered, keyword)
    : { rawMap: new Map(), normMap: new Map() };

  const candidates = [];
  for (const place of filtered) {
    const pid = String(place.place_id);
    const scored = computeScore(place, categoryId, weights, maxBudget, {
      legacyMode: Boolean(options.legacyMode),
      maxPopularity: stats.maxPopularity,
      maxFee: stats.maxFee,
      globalMeanRating: stats.globalMeanRating,
      bayesM: options.bayesM ?? DEFAULT_BAYES_M,
      distanceTauKm: options.distanceTauKm ?? DEFAULT_DISTANCE_TAU_KM,
      origin,
      hasQuery,
      relevanceRaw: relevanceData.rawMap.get(pid) || 0,
      relevanceNorm: relevanceData.normMap.get(pid) || 0,
      seasonMonth: options.seasonMonth ?? null,
      userContext: options.userContext || null,
      allPlaces: places
    });
    candidates.push({ ...place, ...scored });
  }

  const start = process.hrtime.bigint();
  let results;
  if (sortBy === 'score') {
    const heap = new CustomMaxHeap();
    heap.buildHeap(candidates);
    if (applyMmr && candidates.length > 1) {
      // Pull full sorted candidate list from heap (stable order), then MMR re-rank top K
      const ordered = heap.getTopK(candidates.length);
      results = mmrRerank(ordered, topK, mmrLambda);
    } else {
      results = heap.getTopK(topK);
    }
  } else {
    const sorters = {
      rating: (a, b) => finiteOr(b.rating, 0) - finiteOr(a.rating, 0),
      distance: (a, b) => finiteOr(a.distance_km, 0) - finiteOr(b.distance_km, 0),
      fee: (a, b) => finiteOr(a.entry_fee, 0) - finiteOr(b.entry_fee, 0),
      popularity: (a, b) => finiteOr(b.popularity, 0) - finiteOr(a.popularity, 0)
    };
    results = candidates.slice().sort((a, b) => sorters[sortBy](a, b) || stableTieBreak(a, b)).slice(0, topK);
  }
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;

  return { weights, candidates, results, elapsedMs, topK, sortBy, mmrApplied: applyMmr, mmrLambda };
}

module.exports = {
  CustomMaxHeap,
  RankingCache,
  defaultCache,
  WEIGHT_KEYS,
  LEGACY_WEIGHT_KEYS,
  DEFAULT_WEIGHTS,
  LEGACY_DEFAULT_WEIGHTS,
  DEFAULT_ORIGIN,
  validateWeights,
  getEffectiveWeights,
  computeScore,
  comparePlaces,
  matchesKeyword,
  rankPlaces,
  mmrRerank,
  computeSimilarity,
  haversineKm
};
