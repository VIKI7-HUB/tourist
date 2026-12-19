'use strict';

require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');

const DB_NAME = process.env.DB_NAME || 'tourist_db1';

async function ensureColumn(conn, table, column, definition) {
  const [rows] = await conn.execute(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [DB_NAME, table, column]
  );
  if (rows[0].cnt === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`  + Added column ${table}.${column}`);
  }
}

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  try {
    console.log('1) Ensuring base schema (engine1/database_queries.sql)...');
    const [existingDbs] = await conn.query('SHOW DATABASES LIKE ?', [DB_NAME]);
    if (!existingDbs.length) {
      const baseSql = fs.readFileSync(path.join(__dirname, '..', 'engine1', 'database_queries.sql'), 'utf8')
        .replace(/rating DESC, popularity DESC/g, 'rating, popularity');
      await conn.query(baseSql);
      console.log(`  + Created and seeded ${DB_NAME}`);
    } else {
      console.log(`  = Database ${DB_NAME} already exists; ensuring base tables...`);
      const baseSql = fs.readFileSync(path.join(__dirname, '..', 'engine1', 'database_queries.sql'), 'utf8')
        .replace(/rating DESC, popularity DESC/g, 'rating, popularity');
      await conn.query(baseSql);
    }
    await conn.query(`USE \`${DB_NAME}\``);

    console.log('2) Adding v2 metadata and image columns to tourist_places...');
    await ensureColumn(conn, 'tourist_places', 'review_count', 'INT NOT NULL DEFAULT 0');
    await ensureColumn(conn, 'tourist_places', 'lat', 'DECIMAL(9,6) DEFAULT NULL');
    await ensureColumn(conn, 'tourist_places', 'lng', 'DECIMAL(9,6) DEFAULT NULL');
    await ensureColumn(conn, 'tourist_places', 'tags', 'VARCHAR(255) DEFAULT NULL');
    await ensureColumn(conn, 'tourist_places', 'best_season', 'VARCHAR(100) DEFAULT NULL');
    await ensureColumn(conn, 'tourist_places', 'visit_duration_hours', 'DECIMAL(4,1) DEFAULT 2.0');
    await ensureColumn(conn, 'tourist_places', 'image_url', 'TEXT DEFAULT NULL');
    await ensureColumn(conn, 'tourist_places', 'image_source', 'VARCHAR(120) DEFAULT NULL');
    await ensureColumn(conn, 'tourist_places', 'image_verification_status', "VARCHAR(32) NOT NULL DEFAULT 'MISSING_IMAGE'");

    console.log('3) Upgrading ranking_config to 8-factor v2 schema...');
    await ensureColumn(conn, 'ranking_config', 'weight_relevance', 'DECIMAL(4,3) NOT NULL DEFAULT 0.000');
    await ensureColumn(conn, 'ranking_config', 'weight_personalisation', 'DECIMAL(4,3) NOT NULL DEFAULT 0.000');
    await ensureColumn(conn, 'ranking_config', 'weight_season', 'DECIMAL(4,3) NOT NULL DEFAULT 0.000');
    await ensureColumn(conn, 'ranking_config', 'bayes_min_votes', 'INT NOT NULL DEFAULT 50');
    await ensureColumn(conn, 'ranking_config', 'distance_tau_km', 'DECIMAL(6,2) NOT NULL DEFAULT 150.00');
    await ensureColumn(conn, 'ranking_config', 'mmr_lambda', 'DECIMAL(3,2) NOT NULL DEFAULT 0.80');

    // Drop legacy CHECK constraints on ranking_config so 8-factor weights sum to 1.00
    const [checks] = await conn.execute(
      `SELECT tc.CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
       WHERE tc.TABLE_SCHEMA = ? AND tc.TABLE_NAME = 'ranking_config' AND tc.CONSTRAINT_TYPE = 'CHECK'`,
      [DB_NAME]
    );
    for (const c of checks) {
      await conn.query(`ALTER TABLE ranking_config DROP CHECK \`${c.CONSTRAINT_NAME}\``);
      console.log(`  - Dropped old CHECK ${c.CONSTRAINT_NAME}`);
    }
    await conn.query(`
      ALTER TABLE ranking_config
      ADD CONSTRAINT chk_rc_nonneg CHECK (
        weight_relevance >= 0 AND weight_rating >= 0 AND weight_popularity >= 0 AND
        weight_preference >= 0 AND weight_distance >= 0 AND weight_cost >= 0 AND
        weight_personalisation >= 0 AND weight_season >= 0
      ),
      ADD CONSTRAINT chk_rc_sum CHECK (
        ROUND(
          weight_relevance + weight_rating + weight_popularity + weight_preference +
          weight_distance + weight_cost + weight_personalisation + weight_season,
          2
        ) = 1.00
      )
    `);

    await conn.query(`
      INSERT INTO ranking_config
        (config_name, weight_relevance, weight_rating, weight_popularity, weight_preference,
         weight_distance, weight_cost, weight_personalisation, weight_season, is_active)
      VALUES
        ('DEFAULT_V2_8_FACTOR', 0.200, 0.250, 0.150, 0.150, 0.100, 0.050, 0.050, 0.050, TRUE)
      ON DUPLICATE KEY UPDATE
        weight_relevance=0.200, weight_rating=0.250, weight_popularity=0.150,
        weight_preference=0.150, weight_distance=0.100, weight_cost=0.050,
        weight_personalisation=0.050, weight_season=0.050, is_active=TRUE
    `);
    await conn.query(`UPDATE ranking_config SET is_active = (config_name = 'DEFAULT_V2_8_FACTOR')`);

    console.log('4) Creating ranking_events, users, user_favorites, and admin_security_store tables...');
    await conn.query(`
      CREATE TABLE IF NOT EXISTS ranking_events (
        event_id BIGINT AUTO_INCREMENT PRIMARY KEY,
        event_type ENUM('impression','click','favorite') NOT NULL,
        place_id INT NOT NULL,
        user_id VARCHAR(80) DEFAULT NULL,
        query_text VARCHAR(120) DEFAULT NULL,
        rank_position INT DEFAULT NULL,
        score DECIMAL(5,4) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_events_type_place (event_type, place_id),
        INDEX idx_events_created (created_at)
      );
      CREATE TABLE IF NOT EXISTS users (
        user_id VARCHAR(80) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        city VARCHAR(100) DEFAULT '',
        phone VARCHAR(30) DEFAULT '',
        status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
        password_hash VARCHAR(255) NOT NULL,
        pref_category_id INT NOT NULL DEFAULT 0,
        pref_max_budget DECIMAL(10,2) NOT NULL DEFAULT -1,
        pref_min_rating DECIMAL(3,2) NOT NULL DEFAULT 0,
        pref_max_distance DECIMAL(10,2) NOT NULL DEFAULT -1,
        recent_searches JSON DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login_at DATETIME DEFAULT NULL
      );
      CREATE TABLE IF NOT EXISTS user_favorites (
        user_id VARCHAR(80) NOT NULL,
        place_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, place_id),
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS admin_security_store (
        id INT PRIMARY KEY,
        username VARCHAR(64) NOT NULL DEFAULT 'admin',
        allowed_usernames VARCHAR(255) NOT NULL DEFAULT 'Vivek,Gouri,Shrilakshmi',
        password_hash VARCHAR(255) NOT NULL,
        strength_status VARCHAR(32) NOT NULL DEFAULT 'UNCONFIGURED',
        breach_status VARCHAR(32) NOT NULL DEFAULT 'UNCHECKED',
        password_change_required BOOLEAN NOT NULL DEFAULT FALSE,
        last_login_at VARCHAR(64) DEFAULT NULL,
        last_login_by VARCHAR(64) DEFAULT NULL,
        failed_attempts_total INT NOT NULL DEFAULT 0,
        updated_at VARCHAR(64) DEFAULT NULL
      );
    `);

    console.log('5) Importing existing place metadata & images from seed/mapping files...');
    const seedPath = path.join(__dirname, 'places_seed.json');
    const imagesPath = path.join(__dirname, 'place_images.json');
    const imagesMap = new Map();
    if (fs.existsSync(imagesPath)) {
      const rawImgs = JSON.parse(fs.readFileSync(imagesPath, 'utf8'));
      const list = Array.isArray(rawImgs) ? rawImgs : Object.values(rawImgs);
      for (const im of list) {
        if (im && im.place_id !== undefined) imagesMap.set(Number(im.place_id), im);
      }
    }
    if (fs.existsSync(seedPath)) {
      const places = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
      for (const p of places) {
        const im = imagesMap.get(Number(p.place_id)) || {};
        const imgUrl = p.image_url || im.image_url || null;
        const imgSrc = im.image_source || (imgUrl ? 'Wikimedia Commons' : null);
        const imgStatus = im.verification_status || (imgUrl ? 'VERIFIED' : 'MISSING_IMAGE');
        const tagsStr = Array.isArray(p.tags) ? p.tags.join(',') : (p.tags || null);
        await conn.execute(
          `UPDATE tourist_places
           SET review_count = ?, lat = ?, lng = ?, tags = ?, best_season = ?,
               visit_duration_hours = ?, image_url = ?, image_source = ?, image_verification_status = ?
           WHERE place_id = ?`,
          [
            Number(p.review_count || 0),
            p.lat ?? null,
            p.lng ?? null,
            tagsStr,
            p.best_season || p.best_time_to_visit || 'October to March',
            Number(p.visit_duration_hours || 2.0),
            imgUrl,
            imgSrc,
            imgStatus,
            Number(p.place_id)
          ]
        );
      }
      console.log(`  + Synced metadata & images for ${places.length} places`);
    }

    console.log('6) Importing existing users & favorites into MySQL...');
    const usersPath = path.join(__dirname, 'users_store.json');
    if (fs.existsSync(usersPath)) {
      const data = JSON.parse(fs.readFileSync(usersPath, 'utf8'));
      const users = Array.isArray(data.users) ? data.users : [];
      for (const u of users) {
        const prefs = u.preferences || {};
        const createdAt = u.created_at ? new Date(u.created_at) : new Date();
        const lastLoginAt = u.last_login_at ? new Date(u.last_login_at) : null;
        await conn.execute(
          `INSERT INTO users
            (user_id, name, email, city, phone, status, password_hash,
             pref_category_id, pref_max_budget, pref_min_rating, pref_max_distance,
             recent_searches, created_at, last_login_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             name = VALUES(name), city = VALUES(city), phone = VALUES(phone),
             status = VALUES(status), password_hash = VALUES(password_hash),
             pref_category_id = VALUES(pref_category_id), pref_max_budget = VALUES(pref_max_budget),
             pref_min_rating = VALUES(pref_min_rating), pref_max_distance = VALUES(pref_max_distance),
             recent_searches = VALUES(recent_searches), last_login_at = VALUES(last_login_at)`,
          [
            String(u.user_id),
            String(u.name || ''),
            String(u.email || '').toLowerCase(),
            String(u.city || ''),
            String(u.phone || ''),
            String(u.status || 'ACTIVE').toUpperCase(),
            String(u.password_hash || ''),
            Number(prefs.category_id ?? 0),
            Number(prefs.max_budget ?? -1),
            Number(prefs.min_rating ?? 0),
            Number(prefs.max_distance ?? -1),
            JSON.stringify(Array.isArray(u.recent_searches) ? u.recent_searches : []),
            createdAt,
            lastLoginAt
          ]
        );
        const favs = Array.isArray(u.favorites) ? u.favorites : [];
        for (const pid of favs) {
          const numPid = Number(pid);
          if (Number.isInteger(numPid) && numPid > 0) {
            await conn.execute(
              'INSERT IGNORE INTO user_favorites (user_id, place_id) VALUES (?, ?)',
              [String(u.user_id), numPid]
            );
          }
        }
      }
      console.log(`  + Imported ${users.length} users and their favorites`);
    }

    console.log('7) Importing admin security store into MySQL...');
    const adminPath = path.join(__dirname, 'admin_store.json');
    if (fs.existsSync(adminPath)) {
      const a = JSON.parse(fs.readFileSync(adminPath, 'utf8'));
      const allowed = Array.isArray(a.allowed_usernames) ? a.allowed_usernames.join(',') : 'Vivek,Gouri,Shrilakshmi';
      await conn.execute(
        `INSERT INTO admin_security_store
          (id, username, allowed_usernames, password_hash, strength_status, breach_status,
           password_change_required, last_login_at, last_login_by, failed_attempts_total, updated_at)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           allowed_usernames = VALUES(allowed_usernames),
           password_hash = VALUES(password_hash),
           strength_status = VALUES(strength_status),
           breach_status = VALUES(breach_status),
           password_change_required = VALUES(password_change_required),
           last_login_at = VALUES(last_login_at),
           last_login_by = VALUES(last_login_by),
           failed_attempts_total = VALUES(failed_attempts_total),
           updated_at = VALUES(updated_at)`,
        [
          String(a.username || 'admin'),
          allowed,
          String(a.password_hash || ''),
          String(a.strength_status || 'UNCONFIGURED'),
          String(a.breach_status || 'UNCHECKED'),
          Boolean(a.password_change_required),
          a.last_login_at || null,
          a.last_login_by || null,
          Number(a.failed_attempts_total || 0),
          a.updated_at || new Date().toISOString()
        ]
      );
      console.log('  + Imported admin security record into admin_security_store');
    }

    // Verify counts
    console.log('\n=== SQL Migration Verification ===');
    for (const tbl of ['categories1', 'tourist_places', 'ranking_config', 'users', 'user_favorites', 'admin_security_store', 'ranking_events', 'tourist_places_audit_log']) {
      const [c] = await conn.query(`SELECT COUNT(*) AS cnt FROM \`${tbl}\``);
      console.log(`  ${tbl.padEnd(26)}: ${c[0].cnt} rows`);
    }
    console.log('\nSQL migration completed successfully!');
  } finally {
    await conn.end();
  }
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
