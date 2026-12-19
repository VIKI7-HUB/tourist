'use strict';

const MAX_RATING = 5;
const MAX_POPULARITY = 100;
const MAX_REFERENCE_DISTANCE = 500;
const WEIGHT_KEYS = ['wRating', 'wPopularity', 'wPreference', 'wDistance', 'wCost'];
const MAX_REFERENCE_FEE = 500;

function validateWeights(input = {}) {
  const defaults = { wRating: 0.4, wPopularity: 0.3, wPreference: 0.2, wDistance: 0.1, wCost: 0 };
  const weights = {};
  for (const key of WEIGHT_KEYS) {
    const value = input[key] === undefined ? defaults[key] : Number(input[key]);
    if (!Number.isFinite(value) || value < 0) throw new Error(`RULE VIOLATION (B2): ${key} must be a finite, non-negative number.`);
    weights[key] = value;
  }
  const sum = Object.values(weights).reduce((total, value) => total + value, 0);
  if (Math.abs(sum - 1) > 0.005) throw new Error(`RULE VIOLATION (B2): Ranking weights must sum to 1.000 (current sum = ${sum.toFixed(3)}).`);
  return weights;
}

function finiteOr(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function matchesKeyword(place, keyword) {
  const raw = String(keyword || '').trim().toLocaleLowerCase();
  if (!raw) return true;
  const tokens = raw.split(/\s+/).filter(Boolean);
  const searchable = [place.place_name, place.city, place.category_name, place.description].join(' ').toLocaleLowerCase();
  return tokens.every(token => searchable.includes(token));
}

function computeScore(place, preferredCategoryId, weights, maxBudget = -1) {
  const rating = finiteOr(place.rating, 0);
  const popularity = finiteOr(place.popularity, 0);
  const distance = finiteOr(place.distance_km, MAX_REFERENCE_DISTANCE);
  const fee = finiteOr(place.entry_fee, 0);
  const normRating = Math.max(0, Math.min(1, rating / MAX_RATING));
  const normPopularity = Math.max(0, Math.min(1, popularity / MAX_POPULARITY));
  const preferenceMatch = Number(preferredCategoryId) > 0 && Number(preferredCategoryId) === Number(place.category_id) ? 1 : 0;
  const normProximity = Math.max(0, Math.min(1, 1 - distance / MAX_REFERENCE_DISTANCE));
  const normCost = maxBudget >= 0
    ? (maxBudget === 0 ? (fee === 0 ? 1 : 0) : Math.max(0, Math.min(1, 1 - fee / maxBudget)))
    : Math.max(0, Math.min(1, 1 - fee / MAX_REFERENCE_FEE));
  const weightedRating = weights.wRating * normRating;
  const weightedPopularity = weights.wPopularity * normPopularity;
  const weightedPreference = weights.wPreference * preferenceMatch;
  const weightedProximity = weights.wDistance * normProximity;
  const weightedCost = weights.wCost * normCost;
  const rawComposite = weightedRating + weightedPopularity + weightedPreference + weightedProximity + weightedCost;
  const clampedComposite = Math.max(0, Math.min(1, rawComposite));
  const finalScore = Math.max(1, Math.min(5, 1 + clampedComposite * 4));
  return {
    composite_score: finalScore,
    breakdown: {
      norm_rating: normRating,
    raw_rating: rating,
      weighted_rating: weightedRating,
      norm_popularity: normPopularity,
    raw_popularity: popularity,
      weighted_popularity: weightedPopularity,
      preference_match: preferenceMatch,
      weighted_preference: weightedPreference,
      norm_proximity: normProximity,
      raw_distance_km: distance,
      weighted_proximity: weightedProximity,
      norm_cost: normCost,
      raw_fee: fee,
      weighted_cost: weightedCost
    }
  };
}

function comparePlaces(a, b) {
  // Rounding first makes near-equal score ties transitive and deterministic.
  const aScore = Math.round(Number(a.composite_score) * 10000);
  const bScore = Math.round(Number(b.composite_score) * 10000);
  if (aScore !== bScore) return aScore > bScore;
  if (Number(a.rating) !== Number(b.rating)) return Number(a.rating) > Number(b.rating);
  if (Number(a.popularity) !== Number(b.popularity)) return Number(a.popularity) > Number(b.popularity);
  return String(a.place_name).localeCompare(String(b.place_name), 'en', { sensitivity: 'base' }) < 0;
}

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
  if (!allowedSorts.has(sortBy)) throw new Error('RULE VIOLATION: sort_by must be score, rating, distance, fee, or popularity.');

  const candidates = [];
  for (const place of places) {
    if (String(place.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') continue;
    if (maxBudget >= 0 && Number(place.entry_fee) > maxBudget) continue;
    if (maxDistance >= 0 && Number(place.distance_km) > maxDistance) continue;
    if (Number(place.rating) < minRating) continue;
    if (!matchesKeyword(place, keyword)) continue;
    const scored = computeScore(place, categoryId, weights, maxBudget);
    candidates.push({ ...place, ...scored });
  }

  const start = process.hrtime.bigint();
  let results;
  if (sortBy === 'score') {
    const heap = new CustomMaxHeap();
    heap.buildHeap(candidates);
    results = heap.getTopK(topK);
  } else {
    const sorters = {
      rating: (a, b) => Number(b.rating) - Number(a.rating),
      distance: (a, b) => Number(a.distance_km) - Number(b.distance_km),
      fee: (a, b) => Number(a.entry_fee) - Number(b.entry_fee),
      popularity: (a, b) => Number(b.popularity) - Number(b.popularity)
    };
    results = candidates.slice().sort((a, b) => sorters[sortBy](a, b) || (comparePlaces(a, b) ? -1 : (comparePlaces(b, a) ? 1 : 0))).slice(0, topK);
  }
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
  return { weights, candidates, results, elapsedMs, topK, sortBy };
}

module.exports = { CustomMaxHeap, validateWeights, computeScore, comparePlaces, matchesKeyword, rankPlaces };
