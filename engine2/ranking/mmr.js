'use strict';

/**
 * Deterministic Maximal Marginal Relevance (MMR) Diversity Re-ranking.
 * Formula: MMR = lambda * score - (1 - lambda) * maxSimilarityToSelected
 * Similarity is based on category match + Jaccard overlap of tags.
 */

const { normalizeTags } = require('./factors');

const DEFAULT_MMR_LAMBDA = 0.8;

function computeSimilarity(a, b) {
  const catSim = Number(a.category_id) === Number(b.category_id) ? 0.5 : 0;
  const tagsA = new Set(normalizeTags(a.tags));
  const tagsB = new Set(normalizeTags(b.tags));
  let tagSim = 0;
  if (tagsA.size > 0 || tagsB.size > 0) {
    let intersection = 0;
    for (const t of tagsA) if (tagsB.has(t)) intersection++;
    const union = new Set([...tagsA, ...tagsB]).size;
    tagSim = union > 0 ? (intersection / union) * 0.5 : 0;
  }
  return Math.max(0, Math.min(1, catSim + tagSim));
}

function stableTieBreak(a, b) {
  const aScore = Math.round(Number(a.composite_score || 0) * 10000);
  const bScore = Math.round(Number(b.composite_score || 0) * 10000);
  if (aScore !== bScore) return bScore - aScore;

  const aBayes = Math.round(Number(a.bayesian_rating ?? a.rating ?? 0) * 10000);
  const bBayes = Math.round(Number(b.bayesian_rating ?? b.rating ?? 0) * 10000);
  if (aBayes !== bBayes) return bBayes - aBayes;

  const aPop = Number(a.popularity || 0);
  const bPop = Number(b.popularity || 0);
  if (aPop !== bPop) return bPop - aPop;

  const nameCmp = String(a.place_name || '').localeCompare(String(b.place_name || ''), 'en', { sensitivity: 'base' });
  if (nameCmp !== 0) return nameCmp;

  return String(a.place_id || '').localeCompare(String(b.place_id || ''));
}

function mmrRerank(sortedCandidates, topK = 10, lambda = DEFAULT_MMR_LAMBDA) {
  const k = Math.min(Math.max(0, Number(topK) || 0), sortedCandidates.length);
  if (k <= 1) return sortedCandidates.slice(0, k);

  const safeLambda = Math.max(0, Math.min(1, Number.isFinite(Number(lambda)) ? Number(lambda) : DEFAULT_MMR_LAMBDA));
  const remaining = sortedCandidates.slice();
  const selected = [remaining.shift()];

  while (selected.length < k && remaining.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      // Normalise score from [1, 5] back to [0, 1] so similarity penalty is on the same scale.
      const normScore = Math.max(0, Math.min(1, (Number(cand.composite_score || 1) - 1) / 4));
      let maxSim = 0;
      for (const s of selected) {
        const sim = computeSimilarity(cand, s);
        if (sim > maxSim) maxSim = sim;
      }
      const mmr = safeLambda * normScore - (1 - safeLambda) * maxSim;
      const roundedMmr = Math.round(mmr * 1e6);
      const roundedBest = Math.round(bestMmr * 1e6);

      if (roundedMmr > roundedBest || (roundedMmr === roundedBest && stableTieBreak(cand, remaining[bestIdx]) < 0)) {
        bestMmr = mmr;
        bestIdx = i;
      }
    }

    selected.push(remaining.splice(bestIdx, 1)[0]);
  }
  return selected;
}

module.exports = {
  DEFAULT_MMR_LAMBDA,
  computeSimilarity,
  stableTieBreak,
  mmrRerank
};
