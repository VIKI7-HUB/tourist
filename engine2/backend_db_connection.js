'use strict';

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number.parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'tourist_db1',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true
});

async function testConnection() {
  const connection = await pool.getConnection();
  try { await connection.ping(); } finally { connection.release(); }
  return true;
}

async function getAllActivePlaces() {
  const [rows] = await pool.execute(`
    SELECT p.place_id, p.place_name, p.city, p.state, p.category_id,
           c.category_name, p.entry_fee, p.distance_km, p.rating,
           p.popularity, p.best_time_to_visit, p.description, p.status
    FROM tourist_places p
    INNER JOIN categories1 c ON c.category_id = p.category_id
    WHERE p.status = 'ACTIVE'
    ORDER BY p.place_id ASC
  `);
  return rows;
}

async function getCategories() {
  const [rows] = await pool.execute(`
    SELECT c.category_id, c.category_name
    FROM categories1 c
    WHERE EXISTS (
      SELECT 1 FROM tourist_places p
      WHERE p.category_id = c.category_id AND p.status = 'ACTIVE'
    )
    ORDER BY c.category_id ASC
  `);
  return rows;
}

async function getActiveRankingWeights() {
  const [rows] = await pool.execute(`
    SELECT weight_rating, weight_popularity, weight_distance,
           weight_cost, weight_preference
    FROM ranking_config
    WHERE is_active = TRUE
    ORDER BY config_id ASC
    LIMIT 1
  `);
  if (!rows.length) throw new Error('Engine 1 ranking_config has no active weight profile.');
  const row = rows[0];
  return {
    wRating: Number(row.weight_rating),
    wPopularity: Number(row.weight_popularity),
    wDistance: Number(row.weight_distance),
    wCost: Number(row.weight_cost),
    wPreference: Number(row.weight_preference)
  };
}

async function getAuditLogs(limit = 100) {
  const safeLimit = Math.max(1, Math.min(500, Number.parseInt(limit, 10) || 100));
  const [rows] = await pool.execute(
    `SELECT audit_id, place_id, action_type, old_entry_fee, new_entry_fee,
            old_rating, new_rating, old_status, new_status, performed_by, performed_at
     FROM tourist_places_audit_log ORDER BY performed_at DESC LIMIT ${safeLimit}`
  );
  return rows;
}

async function getAllPlaces() {
  const [rows] = await pool.execute(`
    SELECT p.place_id, p.place_name, p.city, p.state, p.category_id,
           c.category_name, p.entry_fee, p.distance_km, p.rating,
           p.popularity, p.best_time_to_visit, p.description, p.status
    FROM tourist_places p
    INNER JOIN categories1 c ON c.category_id = p.category_id
    ORDER BY p.place_id ASC
  `);
  return rows;
}

async function addPlace(place) {
  const numOr = (v, fb) => { if (v === '' || v === null || v === undefined) return fb; const n = Number(v); return Number.isFinite(n) ? n : fb; };
  const [result] = await pool.execute(`
    INSERT INTO tourist_places (place_name, city, state, category_id, description, entry_fee, distance_km, rating, popularity, best_time_to_visit, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    place.place_name,
    place.city,
    place.state || 'Karnataka',
    numOr(place.category_id, 1),
    place.description || null,
    numOr(place.entry_fee, 0),
    numOr(place.distance_km, 50),
    numOr(place.rating, 4.0),
    numOr(place.popularity, 75),
    place.best_time_to_visit || 'October to March',
    place.status || 'ACTIVE'
  ]);
  return { place_id: result.insertId, ...place };
}

async function getFilteredPlaces({ city = '', categoryId = 0, maxBudget = -1, maxDistance = -1, minRating = 0 } = {}) {
  const where = ["p.status = 'ACTIVE'"];
  const params = [];
  if (city) { where.push('p.city = ?'); params.push(city); }
  if (Number(categoryId) > 0) { where.push('p.category_id = ?'); params.push(Number(categoryId)); }
  if (Number(maxBudget) >= 0) { where.push('p.entry_fee <= ?'); params.push(Number(maxBudget)); }
  if (Number(maxDistance) >= 0) { where.push('p.distance_km <= ?'); params.push(Number(maxDistance)); }
  if (Number(minRating) > 0) { where.push('p.rating >= ?'); params.push(Number(minRating)); }
  const [rows] = await pool.execute(`
    SELECT p.place_id, p.place_name, p.city, p.state, p.category_id,
           c.category_name, p.entry_fee, p.distance_km, p.rating,
           p.popularity, p.best_time_to_visit, p.description, p.status
    FROM tourist_places p
    INNER JOIN categories1 c ON c.category_id = p.category_id
    WHERE ${where.join(' AND ')}
    ORDER BY p.rating DESC, p.popularity DESC
  `, params);
  return rows;
}

async function updatePlace(placeId, updates) {
  const allowed = ['place_name', 'city', 'state', 'category_id', 'description', 'entry_fee', 'distance_km', 'rating', 'popularity', 'best_time_to_visit', 'status'];
  const fields = [];
  const values = [];
  for (const [key, val] of Object.entries(updates)) {
    if (allowed.includes(key)) {
      fields.push(`${key} = ?`);
      values.push(val);
    }
  }
  if (!fields.length) return false;
  values.push(placeId);
  const [result] = await pool.execute(`UPDATE tourist_places SET ${fields.join(', ')} WHERE place_id = ?`, values);
  return result.affectedRows > 0;
}

async function updateRankingWeights(weights) {
  const [result] = await pool.execute(`
    UPDATE ranking_config
    SET weight_rating = ?, weight_popularity = ?, weight_distance = ?, weight_cost = ?, weight_preference = ?
    WHERE is_active = TRUE
    ORDER BY config_id ASC
    LIMIT 1
  `, [
    Number(weights.wRating),
    Number(weights.wPopularity),
    Number(weights.wDistance),
    Number(weights.wCost),
    Number(weights.wPreference)
  ]);
  return result.affectedRows > 0;
}

async function deletePlace(placeId) {
  const [result] = await pool.execute('DELETE FROM tourist_places WHERE place_id = ?', [placeId]);
  return result.affectedRows > 0;
}

module.exports = { pool, testConnection, getAllActivePlaces, getAllPlaces, getFilteredPlaces, addPlace, updatePlace, deletePlace, getCategories, getActiveRankingWeights, updateRankingWeights, getAuditLogs };
