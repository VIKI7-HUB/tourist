'use strict';

/**
 * Lightweight in-memory cache for ranking weights and active-set normalisation maxima.
 * Invalidated whenever places or weights are modified.
 */

const { finiteOr } = require('./factors');

class RankingCache {
  constructor() {
    this.weights = null;
    this.stats = null;
    this.statsVersion = 0;
  }

  getWeights() {
    return this.weights ? { ...this.weights } : null;
  }

  setWeights(weights) {
    this.weights = weights ? { ...weights } : null;
  }

  getStats(places) {
    if (this.stats && this.stats.count === places.length) {
      return this.stats;
    }
    const active = places.filter(p => String(p.status || 'ACTIVE').toUpperCase() === 'ACTIVE');
    const source = active.length ? active : places;
    let maxPopularity = 100;
    let maxFee = 500;
    let ratingSum = 0;
    let ratingCount = 0;

    for (const p of source) {
      const pop = finiteOr(p.popularity, 0);
      if (pop > maxPopularity) maxPopularity = pop;
      const fee = finiteOr(p.entry_fee, 0);
      if (fee > maxFee) maxFee = fee;
      const r = finiteOr(p.rating, NaN);
      if (Number.isFinite(r) && r > 0) {
        ratingSum += r;
        ratingCount++;
      }
    }

    this.stats = {
      count: places.length,
      activeCount: active.length,
      maxPopularity: Math.max(1, maxPopularity),
      maxFee: Math.max(1, maxFee),
      globalMeanRating: ratingCount > 0 ? ratingSum / ratingCount : 4.2,
      version: this.statsVersion
    };
    return this.stats;
  }

  invalidateWeights() {
    this.weights = null;
  }

  invalidateData() {
    this.stats = null;
    this.statsVersion++;
  }

  invalidateAll() {
    this.invalidateWeights();
    this.invalidateData();
  }
}

module.exports = { RankingCache };
