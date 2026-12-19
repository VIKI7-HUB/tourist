'use strict';

/**
 * Ranking Weights Configuration & Validation (v2 - 8 factors)
 * All weights must be finite, non-negative numbers summing to 1.000 (within 0.005).
 */

const WEIGHT_KEYS = [
  'wRelevance',
  'wRating',
  'wPopularity',
  'wPreference',
  'wDistance',
  'wCost',
  'wPersonalisation',
  'wSeason'
];

const LEGACY_WEIGHT_KEYS = ['wRating', 'wPopularity', 'wPreference', 'wDistance', 'wCost'];

const DEFAULT_WEIGHTS = Object.freeze({
  wRelevance: 0.20,
  wRating: 0.25,
  wPopularity: 0.15,
  wPreference: 0.15,
  wDistance: 0.10,
  wCost: 0.05,
  wPersonalisation: 0.05,
  wSeason: 0.05
});

const LEGACY_DEFAULT_WEIGHTS = Object.freeze({
  wRelevance: 0.00,
  wRating: 0.40,
  wPopularity: 0.30,
  wPreference: 0.20,
  wDistance: 0.10,
  wCost: 0.00,
  wPersonalisation: 0.00,
  wSeason: 0.00
});

/**
 * Validate weights object. Accepts either the full 8-factor contract or a
 * legacy 5-factor payload (filling the 3 new factors with 0 for backward compat).
 */
function validateWeights(input = {}) {
  if (!input || typeof input !== 'object') {
    throw new Error('RULE VIOLATION (B2): weights must be an object.');
  }
  const hasNewKeys = ['wRelevance', 'wPersonalisation', 'wSeason'].some(k => input[k] !== undefined);
  const hasAnyKey = WEIGHT_KEYS.some(k => input[k] !== undefined);
  const base = !hasAnyKey
    ? DEFAULT_WEIGHTS
    : (hasNewKeys ? DEFAULT_WEIGHTS : LEGACY_DEFAULT_WEIGHTS);

  const weights = {};
  for (const key of WEIGHT_KEYS) {
    const raw = input[key] === undefined ? base[key] : Number(input[key]);
    if (!Number.isFinite(raw) || raw < 0) {
      throw new Error(`RULE VIOLATION (B2): ${key} must be a finite, non-negative number.`);
    }
    weights[key] = raw;
  }

  const sum = Object.values(weights).reduce((total, value) => total + value, 0);
  if (Math.abs(sum - 1) > 0.005) {
    throw new Error(`RULE VIOLATION (B2): Ranking weights must sum to 1.000 (current sum = ${sum.toFixed(3)}).`);
  }
  return weights;
}

/**
 * Redistribute weights of inactive factors (e.g. wRelevance when there is no query,
 * or wPersonalisation when a new user / opted-out user has no signals) proportionally
 * across the remaining active factors so effective weights still sum to 1.000.
 */
function getEffectiveWeights(weights, { hasQuery = true, hasPersonalisation = true, hasSeason = true } = {}) {
  const active = { ...weights };
  if (!hasQuery) active.wRelevance = 0;
  if (!hasPersonalisation) active.wPersonalisation = 0;
  if (!hasSeason) active.wSeason = 0;

  const activeSum = Object.values(active).reduce((acc, v) => acc + v, 0);
  if (activeSum <= 0) {
    return { ...LEGACY_DEFAULT_WEIGHTS };
  }
  const normalized = {};
  for (const key of WEIGHT_KEYS) {
    normalized[key] = active[key] / activeSum;
  }
  return normalized;
}

module.exports = {
  WEIGHT_KEYS,
  LEGACY_WEIGHT_KEYS,
  DEFAULT_WEIGHTS,
  LEGACY_DEFAULT_WEIGHTS,
  validateWeights,
  getEffectiveWeights
};
