'use strict';

/**
 * Modular Scoring Factors for YATRA Ranking Engine v2.
 * Each function is pure, clamps outputs to [0, 1], and guards against NaN/missing data.
 */

const MAX_RATING = 5;
const DEFAULT_BAYES_M = 50;
const DEFAULT_DISTANCE_TAU_KM = 150;
const DEFAULT_ORIGIN = Object.freeze({ name: 'Hubballi', lat: 15.3647, lng: 75.1240 });
const MAX_REFERENCE_DISTANCE = 500;
const MAX_REFERENCE_FEE = 500;

const MONTH_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

function finiteOr(value, fallback = 0) {
  if (value === '' || value === null || value === undefined) return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clamp01(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1, num));
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map(t => String(t || '').trim().toLowerCase()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  }
  return [];
}

/**
 * 1. Bayesian Rating:
 *    bayes = (v / (v + m)) * R + (m / (v + m)) * C
 *    Normalised to [0, 1] by dividing by 5.
 */
function computeBayesianRating(rating, reviewCount, globalMean, minVotes = DEFAULT_BAYES_M) {
  const R = Math.max(0, Math.min(MAX_RATING, finiteOr(rating, 0)));
  const v = Math.max(0, finiteOr(reviewCount, 0));
  const C = Math.max(0, Math.min(MAX_RATING, finiteOr(globalMean, R || 4.0)));
  const m = Math.max(0, finiteOr(minVotes, DEFAULT_BAYES_M));
  const denom = v + m;
  const bayes = denom > 0 ? ((v / denom) * R) + ((m / denom) * C) : C;
  return {
    raw: bayes,
    norm: clamp01(bayes / MAX_RATING)
  };
}

/**
 * 2. Popularity (log-scaled against active dataset max):
 *    norm = log(1 + pop) / log(1 + maxPop)
 */
function computeLogPopularity(popularity, maxPopularity = 100) {
  const pop = Math.max(0, finiteOr(popularity, 0));
  const maxPop = Math.max(1, finiteOr(maxPopularity, 100));
  const denom = Math.log(1 + maxPop);
  const norm = denom > 0 ? Math.log(1 + pop) / denom : 0;
  return {
    raw: pop,
    norm: clamp01(norm)
  };
}

/**
 * 3. Category Preference Match: 1 if preferred category matches, else 0.
 */
function computeCategoryMatch(placeCategoryId, preferredCategoryId) {
  const pref = Number(preferredCategoryId);
  const match = Number.isFinite(pref) && pref > 0 && pref === Number(placeCategoryId) ? 1 : 0;
  return { raw: match, norm: match };
}

/**
 * 4. Haversine distance in km between two lat/lng coordinates.
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return R * c;
}

/**
 * Resolve effective straight-line (Haversine) distance in km from origin (default Hubballi).
 * Returns null if coordinates are missing/invalid when a custom origin is requested.
 */
function resolveDistanceKm(place, origin = null) {
  const useCustom = origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lng));
  const pLat = finiteOr(place.lat ?? place.latitude, NaN);
  const pLng = finiteOr(place.lng ?? place.longitude, NaN);
  const validPlaceCoords = Number.isFinite(pLat) && Number.isFinite(pLng) && pLat >= -90 && pLat <= 90 && pLng >= -180 && pLng <= 180;
  if (useCustom) {
    if (!validPlaceCoords) return null;
    return haversineKm(Number(origin.lat), Number(origin.lng), pLat, pLng);
  }
  if (validPlaceCoords) {
    return haversineKm(DEFAULT_ORIGIN.lat, DEFAULT_ORIGIN.lng, pLat, pLng);
  }
  const stored = finiteOr(place.distance_km, NaN);
  if (Number.isFinite(stored) && stored >= 0) return stored;
  return null;
}

/**
 * 5. Smooth Distance Decay: exp(-d / tau)
 *    If legacyMode is true, uses 1 - d / 500 for worked-example comparison.
 */
function computeDistanceDecay(distanceKm, tauKm = DEFAULT_DISTANCE_TAU_KM, legacyMode = false) {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(Number(distanceKm))) {
    return { raw: null, norm: 0 };
  }
  const d = Math.max(0, Number(distanceKm));
  if (legacyMode) {
    return { raw: d, norm: clamp01(1 - d / MAX_REFERENCE_DISTANCE) };
  }
  const tau = Math.max(1, finiteOr(tauKm, DEFAULT_DISTANCE_TAU_KM));
  return { raw: d, norm: clamp01(Math.exp(-d / tau)) };
}

/**
 * 6. Budget Fit:
 *    - If user supplied a budget >= 0:
 *      - budget === 0: 1 if fee === 0 else exp(-fee / 100)
 *      - budget > 0: 1 if fee <= budget else exp(-(fee - budget) / budget)
 *    - If no budget (< 0): 1 - fee / maxFee
 */
function computeBudgetFit(entryFee, maxBudget = -1, maxFee = MAX_REFERENCE_FEE) {
  const fee = Math.max(0, finiteOr(entryFee, 0));
  const budget = finiteOr(maxBudget, -1);
  if (budget >= 0) {
    if (fee <= budget) return { raw: fee, norm: 1 };
    const denom = budget > 0 ? budget : Math.max(1, finiteOr(maxFee, MAX_REFERENCE_FEE));
    return { raw: fee, norm: clamp01(Math.exp(-(fee - budget) / denom)) };
  }
  const ref = Math.max(1, finiteOr(maxFee, MAX_REFERENCE_FEE));
  return { raw: fee, norm: clamp01(1 - fee / ref) };
}

/**
 * 7. Text Relevance (BM25-inspired with field boosts):
 *    name x3, city x2, category/tags x2, description x1
 */
function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function buildFieldTerms(place) {
  return {
    name: tokenize(place.place_name),
    city: tokenize(place.city),
    catTags: tokenize([place.category_name, ...normalizeTags(place.tags)].join(' ')),
    desc: tokenize(place.description)
  };
}

function computeRawBM25Score(place, queryTokens, idfMap, avgDocLen = 20) {
  if (!queryTokens.length) return 0;
  const k1 = 1.2;
  const b = 0.75;
  const fields = buildFieldTerms(place);
  const boostWeights = [
    [fields.name, 3],
    [fields.city, 2],
    [fields.catTags, 2],
    [fields.desc, 1]
  ];

  // Weighted term frequency across fields
  const weightedTF = new Map();
  let docLen = 0;
  for (const [tokens, boost] of boostWeights) {
    docLen += tokens.length;
    for (const tok of tokens) {
      weightedTF.set(tok, (weightedTF.get(tok) || 0) + boost);
    }
  }

  let score = 0;
  const safeAvgLen = Math.max(1, avgDocLen);
  for (const q of queryTokens) {
    let tf = weightedTF.get(q) || 0;
    // Partial prefix/substring credit so "fall" matches "falls" smoothly
    if (tf === 0 && q.length >= 3) {
      for (const [tok, count] of weightedTF.entries()) {
        if (tok.includes(q)) tf += count * 0.75;
      }
    }
    if (tf <= 0) continue;
    const idf = idfMap.get(q) || 1.0;
    const denom = tf + k1 * (1 - b + b * (docLen / safeAvgLen));
    score += idf * ((tf * (k1 + 1)) / denom);
  }
  return score;
}

function computeTextRelevanceMap(places, keyword) {
  const queryTokens = tokenize(keyword);
  const rawMap = new Map();
  if (!queryTokens.length) return { queryTokens, rawMap, normMap: new Map(), maxRaw: 0 };

  const N = Math.max(1, places.length);
  const docLengths = places.map(p => {
    const f = buildFieldTerms(p);
    return f.name.length + f.city.length + f.catTags.length + f.desc.length;
  });
  const avgDocLen = docLengths.reduce((a, b) => a + b, 0) / N;

  const idfMap = new Map();
  for (const q of queryTokens) {
    let df = 0;
    for (const p of places) {
      const f = buildFieldTerms(p);
      const all = [...f.name, ...f.city, ...f.catTags, ...f.desc];
      if (all.some(t => t === q || (q.length >= 3 && t.includes(q)))) df++;
    }
    idfMap.set(q, Math.log(1 + (N - df + 0.5) / (df + 0.5)));
  }

  let maxRaw = 0;
  for (const p of places) {
    const raw = computeRawBM25Score(p, queryTokens, idfMap, avgDocLen);
    rawMap.set(String(p.place_id), raw);
    if (raw > maxRaw) maxRaw = raw;
  }

  const normMap = new Map();
  for (const [id, raw] of rawMap.entries()) {
    normMap.set(id, maxRaw > 0 ? clamp01(raw / maxRaw) : 0);
  }
  return { queryTokens, rawMap, normMap, maxRaw };
}

/**
 * 8. Season Match Factor:
 *    Returns 1 if requested month/season falls inside best_season / best_time_to_visit,
 *    0.5 if year-round or unspecified, 0.1 otherwise.
 */
function parseSeasonMonths(seasonText) {
  const raw = String(seasonText || '').toLowerCase();
  if (!raw || raw.includes('year') || raw.includes('all')) return null; // year-round
  const match = raw.match(/([a-z]+)\s*(?:to|-|–)\s*([a-z]+)/i);
  if (!match) return null;
  const start = MONTH_MAP[match[1]];
  const end = MONTH_MAP[match[2]];
  if (!start || !end) return null;
  const months = new Set();
  let cur = start;
  for (let i = 0; i < 12; i++) {
    months.add(cur);
    if (cur === end) break;
    cur = (cur % 12) + 1;
  }
  return months;
}

function computeSeasonMatch(place, targetMonth = null) {
  if (targetMonth === null || targetMonth === undefined || targetMonth === '') {
    return { raw: 'none', norm: 0.5, active: false };
  }
  const monthNum = typeof targetMonth === 'number'
    ? Math.max(1, Math.min(12, Math.floor(targetMonth)))
    : (MONTH_MAP[String(targetMonth).trim().toLowerCase()] || null);
  if (!monthNum) return { raw: 'invalid', norm: 0.5, active: false };

  const label = place.best_season || place.best_time_to_visit || '';
  const months = parseSeasonMonths(label);
  if (!months) return { raw: label || 'All year', norm: 0.7, active: true };
  return months.has(monthNum)
    ? { raw: label, norm: 1.0, active: true }
    : { raw: label, norm: 0.1, active: true };
}

/**
 * 9. Personalisation (only active when user opts in AND has saved signals):
 *    - Favorites similarity: share of user's favorites sharing this place's category or tags
 *    - Capped light behavior signal from click/favorite counts (max +0.25)
 */
function computePersonalisation(place, allPlaces, userContext = null) {
  if (!userContext || !userContext.optIn) {
    return { raw: 0, norm: 0, active: false };
  }
  const favIds = Array.isArray(userContext.favoriteIds)
    ? userContext.favoriteIds.map(String)
    : [];
  const clickCounts = userContext.clickCounts || {};
  const totalClicks = Object.values(clickCounts).reduce((a, b) => a + finiteOr(b, 0), 0);

  if (!favIds.length && totalClicks <= 0) {
    return { raw: 0, norm: 0, active: false };
  }

  let favShare = 0;
  if (favIds.length > 0) {
    const placeCat = Number(place.category_id);
    const placeTags = new Set(normalizeTags(place.tags));
    const favPlaces = allPlaces.filter(p => favIds.includes(String(p.place_id)));
    if (favPlaces.length > 0) {
      let similarCount = 0;
      for (const fp of favPlaces) {
        const sameCat = Number(fp.category_id) === placeCat;
        const fpTags = normalizeTags(fp.tags);
        const sharedTag = fpTags.some(t => placeTags.has(t));
        if (sameCat || sharedTag) similarCount++;
      }
      favShare = similarCount / favPlaces.length;
    }
  }

  const placeClicks = Math.max(0, finiteOr(clickCounts[String(place.place_id)], 0));
  const behaviorBoost = totalClicks > 0 ? Math.min(0.25, (placeClicks / totalClicks) * 0.5) : 0;
  const combined = clamp01(favShare * 0.75 + behaviorBoost);
  return { raw: Number(combined.toFixed(4)), norm: combined, active: true };
}

/**
 * Generate a short, human-readable recommendation explanation.
 */
function buildWhyRecommended(place, breakdown, preferredCategoryId = 0) {
  const reasons = [];
  if (breakdown.norm_relevance >= 0.55 && breakdown.raw_relevance > 0) {
    reasons.push('strong search match');
  }
  if (breakdown.raw_bayesian_rating >= 4.4) {
    reasons.push(`high Bayesian rating (${breakdown.raw_bayesian_rating.toFixed(2)})`);
  }
  if (breakdown.preference_match > 0 && Number(preferredCategoryId) > 0) {
    reasons.push(`matches your ${place.category_name || 'category'} preference`);
  }
  if (breakdown.norm_popularity >= 0.85) {
    reasons.push('popular destination');
  }
  if (breakdown.raw_distance_km !== null && breakdown.raw_distance_km !== undefined && Number.isFinite(breakdown.raw_distance_km)) {
    reasons.push(`${Math.round(breakdown.raw_distance_km)} km away (straight-line)`);
  }
  if (breakdown.norm_personalisation >= 0.3) {
    reasons.push('similar to your favorites');
  }
  if (breakdown.norm_season >= 0.95) {
    reasons.push('in best season');
  }
  if (!reasons.length) return 'Well-balanced overall score across Karnataka destinations';
  const sentence = reasons.slice(0, 3).join(', ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

module.exports = {
  MAX_RATING,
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
};
