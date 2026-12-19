'use strict';

/**
 * Offline Evaluation Script (npm run eval) — SQL-only (MySQL tourist_db1)
 * Computes Precision@K, NDCG@K, and CTR from MySQL ranking_events,
 * comparing Legacy (5-factor) vs v2 (8-factor) ranking weights side-by-side.
 */

require('dotenv').config();
const db = require('./backend_db_connection');
const { rankPlaces, DEFAULT_WEIGHTS, LEGACY_DEFAULT_WEIGHTS } = require('./engine2_core');

const BENCHMARK_QUERIES = [
  { name: 'Gokarna Beaches', keyword: 'beach', categoryId: 1, relevantIds: new Set(['5', '6', '7', '15']) },
  { name: 'Hampi Heritage', keyword: 'hampi', categoryId: 2, relevantIds: new Set(['16', '17']) },
  { name: 'Waterfalls', keyword: 'falls', categoryId: 3, relevantIds: new Set(['9', '10', '23', '32']) },
  { name: 'Wildlife & Safari', keyword: 'wildlife', categoryId: 5, relevantIds: new Set(['12', '27', '34']) },
  { name: 'Temples & Spiritual', keyword: 'temple', categoryId: 4, relevantIds: new Set(['2', '7', '11', '13', '14', '16', '17', '18', '28', '29', '31']) }
];

function precisionAtK(results, relevantIds, k) {
  const top = results.slice(0, k);
  if (!top.length) return 0;
  const hits = top.filter(r => relevantIds.has(String(r.place_id))).length;
  return hits / k;
}

function ndcgAtK(results, relevantIds, k) {
  const top = results.slice(0, k);
  let dcg = 0;
  top.forEach((r, idx) => {
    const rel = relevantIds.has(String(r.place_id)) ? 1 : 0;
    dcg += rel / Math.log2(idx + 2);
  });
  const idealHits = Math.min(k, relevantIds.size);
  let idcg = 0;
  for (let i = 0; i < idealHits; i++) idcg += 1 / Math.log2(i + 2);
  return idcg > 0 ? dcg / idcg : 0;
}

function evaluateConfig(label, places, weights, legacyMode, k = 5) {
  let sumP = 0;
  let sumN = 0;
  for (const q of BENCHMARK_QUERIES) {
    const ranked = rankPlaces(places, {
      keyword: q.keyword,
      categoryId: q.categoryId,
      weights,
      topK: k,
      legacyMode,
      applyMmr: !legacyMode
    });
    sumP += precisionAtK(ranked.results, q.relevantIds, k);
    sumN += ndcgAtK(ranked.results, q.relevantIds, k);
  }
  const n = BENCHMARK_QUERIES.length;
  return { label, precisionAtK: sumP / n, ndcgAtK: sumN / n };
}

async function run() {
  const K = Number.parseInt(process.argv[2] || '5', 10) || 5;
  const places = await db.getAllActivePlaces();
  const ctr = await db.getEventSummary();
  const legacy = evaluateConfig('Legacy (5-factor)', places, LEGACY_DEFAULT_WEIGHTS, true, K);
  const v2 = evaluateConfig('v2 (8-factor + BM25 + MMR)', places, DEFAULT_WEIGHTS, false, K);

  console.log(`\n=== YATRA Ranking Evaluation — SQL-only (${places.length} active MySQL places, K=${K}) ===`);
  console.log(`${legacy.label.padEnd(32)} | P@${K}: ${legacy.precisionAtK.toFixed(3)} | NDCG@${K}: ${legacy.ndcgAtK.toFixed(3)}`);
  console.log(`${v2.label.padEnd(32)} | P@${K}: ${v2.precisionAtK.toFixed(3)} | NDCG@${K}: ${v2.ndcgAtK.toFixed(3)}`);
  console.log(`Logged Events -> Impressions: ${ctr.impressions}, Clicks: ${ctr.clicks}, Favorites: ${ctr.favorites}, CTR: ${ctr.ctr === null ? 'N/A (no impressions yet)' : (ctr.ctr * 100).toFixed(2) + '%'}\n`);
  await db.pool.end();
}

run().catch(err => {
  console.error('Eval failed:', err.message);
  process.exit(1);
});
