-- =======================================================================================
-- KLE TECHNOLOGICAL UNIVERSITY, HUBBALLI
-- DEPARTMENT OF BACHELOR OF COMPUTER APPLICATIONS
-- THEME 2: SEARCH AND RANKING SYSTEM
-- MASTER PRODUCTION DATABASE SCRIPT (34 KARNATAKA DESTINATIONS + AUDIT REGISTERS)
-- Project: Tourist Place Search and Ranking System
-- Engine 1: Data & Integrity (Database Management Systems)
-- Student: Shrilakshmi G.S (USN: 01FE24BCA314)
-- Engine 2 Alignment: Vivek B M (Logic & Algorithms / C++ & Node API)
-- Engine 3 Alignment: Gouri K (Interface & Web)
-- Faculty Guides: Prof. Pavankumar Vadavi, Prof. Sayeeda Anjum
-- Repository: https://github.com/shri030306/Mini-Project-Engine01-
-- =======================================================================================

-- =======================================================================================
-- EXECUTION NOTICE FOR DEVELOPERS & FACULTY:
-- THIS IS THE ALL-IN-ONE MASTER SCRIPT.
-- Running this single file sets up the complete, latest database schema, seeds all 34 places,
-- configures normalized ranking weights, installs audit triggers, and creates all reporting views.
-- =======================================================================================

-- #######################################################################################
-- PART 1: SAFE INITIALIZATION & RELATIONAL SCHEMA
-- #######################################################################################

-- STEP 1: SAFE DATABASE CREATION (Non-destructive safe re-run)
CREATE DATABASE IF NOT EXISTS tourist_db1;
USE tourist_db1;

-- STEP 2: CREATE MASTER CATEGORIES TABLE (LOOKUP)
CREATE TABLE IF NOT EXISTS categories1 (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE
);

-- STEP 3: CREATE RANKING CONFIGURATION TABLE (ENGINE 2 WEIGHTS ALIGNMENT)
-- Holds dynamic weights for Engine 2 composite ranking formula.
-- Enforces:
-- 1. All weights must be non-negative (>= 0)
-- 2. All weights MUST sum to exactly 1.00 (ROUND sum = 1.00)
CREATE TABLE IF NOT EXISTS ranking_config (
    config_id INT AUTO_INCREMENT PRIMARY KEY,
    config_name VARCHAR(50) NOT NULL UNIQUE,
    weight_rating DECIMAL(3,2) NOT NULL DEFAULT 0.35,
    weight_popularity DECIMAL(3,2) NOT NULL DEFAULT 0.25,
    weight_distance DECIMAL(3,2) NOT NULL DEFAULT 0.25,
    weight_cost DECIMAL(3,2) NOT NULL DEFAULT 0.15,
    weight_preference DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CHECK (weight_rating >= 0 AND weight_popularity >= 0 AND weight_distance >= 0 AND weight_cost >= 0 AND weight_preference >= 0),
    CHECK (ROUND(weight_rating + weight_popularity + weight_distance + weight_cost + weight_preference, 2) = 1.00)
);

-- Seed Default Dynamic Ranking Weights (Sum = 1.00)
INSERT IGNORE INTO ranking_config
(config_id, config_name, weight_rating, weight_popularity, weight_distance, weight_cost, weight_preference, is_active)
VALUES
(1, 'DEFAULT_4_FACTOR', 0.40, 0.30, 0.10, 0.00, 0.20, TRUE),
(2, 'EXTENDED_5_FACTOR', 0.30, 0.20, 0.20, 0.15, 0.15, FALSE);

-- Active four-factor profile matches the Engine 2 / Engine 3 scoring contract.
UPDATE ranking_config SET weight_rating = 0.40, weight_popularity = 0.30,
    weight_distance = 0.10, weight_cost = 0.00, weight_preference = 0.20
WHERE config_name = 'DEFAULT_4_FACTOR';
UPDATE ranking_config SET is_active = (config_name = 'DEFAULT_4_FACTOR')
WHERE config_name IN ('DEFAULT_4_FACTOR', 'EXTENDED_5_FACTOR');

-- STEP 4: CREATE TOURIST PLACES TABLE (CORE RECORDS REGISTER)
-- Enforces Non-Violable Integrity Rules aligned with Engine 2 (C++) and Node API:
-- 1. Foreign Key rejects orphan records
-- 2. UNIQUE constraint prevents duplicate destinations within the same city
-- 3. CHECK (rating BETWEEN 1.00 AND 5.00) matches C++ 1-5 rating expectations
-- 4. CHECK (popularity BETWEEN 0 AND 100) matches Engine 2 normalized percentile
-- 5. Native state and description columns prevent backend schema mismatch
CREATE TABLE IF NOT EXISTS tourist_places (
    place_id INT AUTO_INCREMENT PRIMARY KEY,
    place_name VARCHAR(150) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(50) NOT NULL DEFAULT 'Karnataka',
    category_id INT NOT NULL,
    entry_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    distance_km DOUBLE NOT NULL DEFAULT 0.0,
    rating DECIMAL(3,2) NOT NULL DEFAULT 1.00,
    popularity INT NOT NULL DEFAULT 0,
    description TEXT,
    best_time_to_visit VARCHAR(50) DEFAULT 'October to March',
    status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (category_id) REFERENCES categories1(category_id),
    CONSTRAINT uq_place_city UNIQUE (place_name, city),
    CHECK (entry_fee >= 0),
    CHECK (distance_km >= 0),
    CHECK (rating BETWEEN 1.00 AND 5.00),
    CHECK (popularity BETWEEN 0 AND 100),
    CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

-- STEP 5: SEED MASTER CATEGORIES
INSERT IGNORE INTO categories1 (category_id, category_name) VALUES
(1, 'Beach'),
(2, 'Historical'),
(3, 'Nature'),
(4, 'Temple'),
(5, 'Wildlife'),
(6, 'Hill Station');

-- STEP 6: SEED COMPLETE 34 KARNATAKA DESTINATIONS
-- Synchronized dataset shared with Node API and C++ sample CSV:
INSERT IGNORE INTO tourist_places
(place_id, place_name, city, state, category_id, entry_fee, distance_km, rating, popularity, description, best_time_to_visit, status)
VALUES
(1, 'Unkal Lake & Park', 'Hubballi', 'Karnataka', 3, 10.00, 6.0, 4.30, 82, 'A calm lakeside escape for an evening walk and family outing.', 'July to October', 'ACTIVE'),
(2, 'Chandramouleshwara Temple', 'Hubballi', 'Karnataka', 4, 0.00, 8.5, 4.50, 78, 'Historic stone carvings and Western Chalukyan architecture.', 'October to March', 'ACTIVE'),
(3, 'Nrupatunga Betta Viewpoint', 'Hubballi', 'Karnataka', 3, 20.00, 10.0, 4.40, 80, 'Scenic hillock offering panoramic city viewpoints.', 'July to October', 'ACTIVE'),
(4, 'Sadhankeri Park & Lake', 'Dharwad', 'Karnataka', 3, 10.00, 22.0, 4.20, 72, 'Serene garden memorial commemorating poet Da. Ra. Bendre.', 'October to March', 'ACTIVE'),
(5, 'Gokarna Om Beach', 'Gokarna', 'Karnataka', 1, 0.00, 150.0, 4.60, 92, 'Sweeping coastline and laid-back beach town atmosphere.', 'November to February', 'ACTIVE'),
(6, 'Kudle Beach', 'Gokarna', 'Karnataka', 1, 0.00, 152.0, 4.50, 88, 'Scenic coastal stretch ideal for swimming and sunsets.', 'November to February', 'INACTIVE'),
(7, 'Murudeshwar Temple & Beach', 'Murudeshwar', 'Karnataka', 4, 0.00, 185.0, 4.70, 95, 'Dramatic landmark with giant Shiva statue and Arabian Sea views.', 'October to March', 'ACTIVE'),
(8, 'Yana Rocks & Caves', 'Kumta', 'Karnataka', 3, 20.00, 140.0, 4.60, 85, 'Gigantic limestone karst formations inside thick rainforest.', 'October to March', 'ACTIVE'),
(9, 'Sathodi Falls', 'Yellapur', 'Karnataka', 3, 30.00, 75.0, 4.50, 81, 'Picturesque rectangular forest waterfall.', 'July to October', 'ACTIVE'),
(10, 'Magod Falls', 'Yellapur', 'Karnataka', 3, 20.00, 80.0, 4.30, 76, 'Bedthi river tumbling down two tiers in deep valleys.', 'July to October', 'ACTIVE'),
(11, 'Sirsi Marikamba Temple', 'Sirsi', 'Karnataka', 4, 0.00, 102.0, 4.80, 89, 'Renowned 16th-century temple adorned with wooden carvings.', 'October to March', 'INACTIVE'),
(12, 'Dandeli River Rafting & Wildlife', 'Dandeli', 'Karnataka', 5, 250.00, 74.0, 4.60, 94, 'River scenery, forest trails, and white-water rafting on Kali river.', 'October to March', 'ACTIVE'),
(13, 'Ulavi Channabasaveshwara Temple', 'Ulavi', 'Karnataka', 4, 0.00, 95.0, 4.40, 79, 'Important Lingayat pilgrimage shrine surrounded by dense forests.', 'October to March', 'ACTIVE'),
(14, 'Banavasi Madhukeshwara Temple', 'Banavasi', 'Karnataka', 2, 0.00, 125.0, 4.60, 83, 'Ancient Chalukya-Kadamba architectural gem and first Kannada capital.', 'October to March', 'ACTIVE'),
(15, 'Malpe Beach & St Mary Island', 'Udupi', 'Karnataka', 1, 300.00, 250.0, 4.60, 91, 'Pristine coastline and volcanic columnar basalt rock islands.', 'November to February', 'ACTIVE'),
(16, 'Virupaksha Temple & Hampi Ruins', 'Hampi', 'Karnataka', 2, 50.00, 165.0, 4.90, 98, 'Extraordinary UNESCO landscape of temples and boulder ruins.', 'October to March', 'ACTIVE'),
(17, 'Vijaya Vittala Temple & Stone Chariot', 'Hampi', 'Karnataka', 2, 50.00, 168.0, 4.90, 99, 'Iconic carved stone chariot and musical pillars.', 'October to March', 'ACTIVE'),
(18, 'Badami Cave Temples', 'Badami', 'Karnataka', 2, 30.00, 105.0, 4.70, 91, 'Rock-cut cave shrines overlooking red sandstone cliffs and Agastya Lake.', 'October to March', 'ACTIVE'),
(19, 'Pattadakal UNESCO Monuments', 'Pattadakal', 'Karnataka', 2, 40.00, 128.0, 4.80, 90, '7th-8th century architectural synthesis of Rekha-Nagara and Dravidian styles.', 'October to March', 'ACTIVE'),
(20, 'Aihole Historical Complex', 'Aihole', 'Karnataka', 2, 30.00, 135.0, 4.50, 84, 'Cradle of Hindu structural temple architecture with over 120 monuments.', 'October to March', 'ACTIVE'),
(21, 'Gol Gumbaz', 'Vijayapura', 'Karnataka', 2, 25.00, 200.0, 4.60, 87, 'Massive circular dome mausoleum with acoustical Whispering Gallery.', 'October to March', 'ACTIVE'),
(22, 'Chitradurga Fort', 'Chitradurga', 'Karnataka', 2, 25.00, 205.0, 4.70, 89, 'Impenetrable medieval stone fortress featuring 7 concentric ramparts.', 'October to March', 'ACTIVE'),
(23, 'Jog Falls Viewpoint', 'Shivamogga', 'Karnataka', 3, 50.00, 160.0, 4.70, 93, 'Dramatic plunge waterfall framed by Western Ghats gorges.', 'July to October', 'ACTIVE'),
(24, 'Agumbe Sunset Point', 'Shivamogga', 'Karnataka', 6, 0.00, 240.0, 4.50, 85, 'High Ghats viewpoint famous for sunset panoramas over Arabian Sea.', 'October to March', 'ACTIVE'),
(25, 'Mullayanagiri Peak', 'Chikkamagaluru', 'Karnataka', 6, 0.00, 275.0, 4.80, 96, 'Highest mountain peak in Karnataka with cool mist and panoramic trails.', 'October to March', 'ACTIVE'),
(26, 'Baba Budangiri Shrine & Hills', 'Chikkamagaluru', 'Karnataka', 6, 0.00, 285.0, 4.40, 86, 'Misty mountain range with Sufi shrine and rolling coffee plantations.', 'October to March', 'ACTIVE'),
(27, 'Kudremukh National Park', 'Chikkamagaluru', 'Karnataka', 5, 200.00, 310.0, 4.70, 88, 'Horse-faced peak with montane shola grasslands and rich fauna.', 'October to March', 'ACTIVE'),
(28, 'Belur Chennakeshava Temple', 'Belur', 'Karnataka', 2, 0.00, 290.0, 4.80, 92, 'Soapstone architectural marvel depicting celestial dancers.', 'October to March', 'ACTIVE'),
(29, 'Halebidu Hoysaleshwara Temple', 'Halebidu', 'Karnataka', 2, 0.00, 300.0, 4.80, 91, '12th-century twin-temple adorned with intricate relief sculptures.', 'October to March', 'ACTIVE'),
(30, 'Mysore Palace', 'Mysuru', 'Karnataka', 2, 100.00, 410.0, 4.90, 98, 'Grand royal palace with Indo-Saracenic halls and 100,000 festival lights.', 'October to March', 'ACTIVE'),
(31, 'Chamundi Hill & Temple', 'Mysuru', 'Karnataka', 4, 0.00, 415.0, 4.70, 90, 'Dravidian gopuram shrine overlooking Mysuru city with monolithic Nandi.', 'October to March', 'ACTIVE'),
(32, 'Abbey Falls', 'Madikeri', 'Karnataka', 3, 50.00, 380.0, 4.50, 87, 'Roaring waterfall nestled inside lush spice and coffee plantations.', 'July to October', 'ACTIVE'),
(33, 'Raja Seat Viewpoint', 'Madikeri', 'Karnataka', 6, 25.00, 375.0, 4.40, 84, 'Seasonal garden where Kodagu kings observed dramatic sunsets.', 'October to March', 'ACTIVE'),
(34, 'Bandipur National Park Safari', 'Bandipur', 'Karnataka', 5, 350.00, 480.0, 4.70, 94, 'Renowned Tiger Reserve home to elephants, gaurs, and Bengal tigers.', 'October to March', 'ACTIVE');


-- #######################################################################################
-- PART 2: AUDIT TRAIL REGISTER & MIS REPORTING VIEWS
-- #######################################################################################

-- STEP 7: CREATE AUDIT TRAIL REGISTER TABLE (THEME 2 / MIS COMPLIANCE)
CREATE TABLE IF NOT EXISTS tourist_places_audit_log (
    audit_id INT AUTO_INCREMENT PRIMARY KEY,
    place_id INT NOT NULL,
    action_type VARCHAR(20) NOT NULL,
    old_entry_fee DECIMAL(10, 2) DEFAULT NULL,
    new_entry_fee DECIMAL(10, 2) DEFAULT NULL,
    old_rating DECIMAL(3, 2) DEFAULT NULL,
    new_rating DECIMAL(3, 2) DEFAULT NULL,
    old_status VARCHAR(10) DEFAULT NULL,
    new_status VARCHAR(10) DEFAULT NULL,
    performed_by VARCHAR(50) NOT NULL DEFAULT 'SYSTEM_ADMIN',
    performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- STEP 8: CREATE AUTOMATED AUDIT TRIGGERS
DROP TRIGGER IF EXISTS trg_audit_insert;

CREATE TRIGGER trg_audit_insert
AFTER INSERT ON tourist_places
FOR EACH ROW
INSERT INTO tourist_places_audit_log
(place_id, action_type, new_entry_fee, new_rating, new_status, performed_by)
VALUES
(NEW.place_id, 'INSERT_RECORD', NEW.entry_fee, NEW.rating, NEW.status, CURRENT_USER());

DROP TRIGGER IF EXISTS trg_audit_update;

CREATE TRIGGER trg_audit_update
AFTER UPDATE ON tourist_places
FOR EACH ROW
INSERT INTO tourist_places_audit_log
(place_id, action_type, old_entry_fee, new_entry_fee, old_rating, new_rating, old_status, new_status, performed_by)
VALUES
(NEW.place_id, 'RECORD_UPDATE', OLD.entry_fee, NEW.entry_fee, OLD.rating, NEW.rating, OLD.status, NEW.status, CURRENT_USER());

DROP TRIGGER IF EXISTS trg_audit_delete;

CREATE TRIGGER trg_audit_delete
AFTER DELETE ON tourist_places
FOR EACH ROW
INSERT INTO tourist_places_audit_log
(place_id, action_type, old_entry_fee, old_rating, old_status, performed_by)
VALUES
(OLD.place_id, 'RECORD_DELETE', OLD.entry_fee, OLD.rating, OLD.status, CURRENT_USER());

-- STEP 9: CREATE MIS REPORTING VIEWS
CREATE OR REPLACE VIEW vw_tourist_catalog AS
SELECT
    p.place_id,
    p.place_name,
    p.city,
    p.state,
    c.category_name,
    p.entry_fee,
    p.distance_km,
    p.rating,
    p.popularity,
    p.best_time_to_visit,
    p.status
FROM tourist_places p
JOIN categories1 c ON p.category_id = c.category_id
WHERE p.status = 'ACTIVE';

CREATE OR REPLACE VIEW vw_category_summary AS
SELECT
    c.category_name,
    COUNT(p.place_id) AS total_places,
    ROUND(AVG(p.rating), 2) AS avg_rating,
    ROUND(AVG(p.entry_fee), 2) AS avg_entry_fee,
    MIN(p.distance_km) AS nearest_km,
    MAX(p.distance_km) AS farthest_km
FROM categories1 c
LEFT JOIN tourist_places p ON c.category_id = p.category_id AND p.status = 'ACTIVE'
GROUP BY c.category_id, c.category_name;


-- #######################################################################################
-- PART 3: ADVANCED DATA QUERIES, FILTERING & REPORTING VIEWS (DQL)
-- Focus: Multi-table joins, multi-criteria search, aggregations & budget views
-- #######################################################################################

USE tourist_db1;

-- TASK 3.1: MULTI-TABLE INNER JOIN
SELECT
    p.place_name,
    p.city,
    c.category_name,
    p.entry_fee,
    p.rating,
    p.popularity
FROM tourist_places p
JOIN categories1 c ON p.category_id = c.category_id
ORDER BY p.city;

-- TASK 3.2: MULTI-CONDITION BUDGET & RATING FILTER
SELECT
    place_name,
    city,
    entry_fee,
    rating,
    best_time_to_visit
FROM tourist_places
WHERE entry_fee <= 30.00 AND rating >= 4.50
ORDER BY rating DESC;

-- TASK 3.3: CATEGORY-WISE AGGREGATIONS (MIS SUMMARY)
SELECT
    c.category_name,
    COUNT(p.place_id) AS total_places,
    ROUND(AVG(p.rating), 2) AS average_rating,
    MAX(p.entry_fee) AS max_entry_fee
FROM categories1 c
LEFT JOIN tourist_places p ON c.category_id = p.category_id
GROUP BY c.category_id, c.category_name;

-- TASK 3.4: PATTERN MATCHING SEARCH (LIKE OPERATOR)
SELECT
    place_name,
    city,
    entry_fee,
    rating
FROM tourist_places
WHERE place_name LIKE '%Falls%' OR place_name LIKE '%Temple%'
ORDER BY place_name;

-- TASK 3.5: TOP 5 POPULAR DESTINATIONS (ORDER BY & LIMIT)
SELECT
    place_name,
    city,
    rating,
    popularity,
    best_time_to_visit
FROM tourist_places
ORDER BY popularity DESC
LIMIT 5;

-- TASK 3.6: CREATE A REUSABLE BUDGET-FRIENDLY VIEW
CREATE OR REPLACE VIEW vw_budget_friendly_places AS
SELECT
    place_id,
    place_name,
    city,
    entry_fee,
    rating,
    best_time_to_visit
FROM tourist_places
WHERE entry_fee <= 25.00 AND status = 'ACTIVE';

-- Verify the new budget view
SELECT * FROM vw_budget_friendly_places;

-- #######################################################################################
-- PART 4: DATA DEFINITION LANGUAGE (DDL) — ALTER OPERATIONS
-- Demonstrating schema modification, indexing, and constraint evolution
-- #######################################################################################

USE tourist_db1;

-- TASK 4.1: ALTER TABLE - ADD INDEX FOR PERFORMANCE OPTIMIZATION
-- Speeds up queries filtering on city and category_id
SET @has_idx1 = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'tourist_places' AND index_name = 'idx_city_category');
SET @sql_idx1 = IF(@has_idx1 = 0, 'ALTER TABLE tourist_places ADD INDEX idx_city_category (city, category_id)', 'SELECT ''Index idx_city_category already exists''');
PREPARE stmt_idx1 FROM @sql_idx1;
EXECUTE stmt_idx1;
DEALLOCATE PREPARE stmt_idx1;

-- TASK 4.2: ALTER TABLE - ADD INDEX FOR RANKING ATTRIBUTES
-- Speeds up range filtering on rating, entry_fee, and popularity
SET @has_idx2 = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'tourist_places' AND index_name = 'idx_rating_popularity');
SET @sql_idx2 = IF(@has_idx2 = 0, 'ALTER TABLE tourist_places ADD INDEX idx_rating_popularity (rating DESC, popularity DESC)', 'SELECT ''Index idx_rating_popularity already exists''');
PREPARE stmt_idx2 FROM @sql_idx2;
EXECUTE stmt_idx2;
DEALLOCATE PREPARE stmt_idx2;

-- TASK 4.3: ALTER TABLE - MODIFY COLUMN DEFINITION (SAFE DEMONSTRATION)
-- Ensures best_time_to_visit has ample length for seasonal descriptions
ALTER TABLE tourist_places
MODIFY COLUMN best_time_to_visit VARCHAR(100) DEFAULT 'October to March';

-- #######################################################################################
-- PART 5: DATA MANIPULATION LANGUAGE (DML) — UPDATE OPERATIONS
-- Demonstrating transactional state changes, weight adjustments, and updates
-- #######################################################################################

USE tourist_db1;

-- TASK 5.1: UPDATE PLACE DETAILS (Seasonal timing and fee adjustments)
UPDATE tourist_places
SET best_time_to_visit = 'July to October (Monsoon)'
WHERE category_id = 3 AND place_name LIKE '%Falls%';

UPDATE tourist_places
SET best_time_to_visit = 'November to February (Winter)'
WHERE category_id = 1;

-- TASK 5.2: UPDATE ACTIVE RANKING CONFIGURATION
-- Adjust active ranking profile to test different weight combinations (must sum to 1.00)
UPDATE ranking_config
SET weight_rating = 0.40,
    weight_popularity = 0.30,
    weight_distance = 0.10,
    weight_cost = 0.00,
    weight_preference = 0.20
WHERE config_name = 'DEFAULT_4_FACTOR';

-- TASK 5.3: SOFT DELETE UPDATE (Recommended MIS Practice)
-- Deactivating a place without losing relational integrity or history
UPDATE tourist_places
SET status = 'INACTIVE'
WHERE place_id = 999; -- Safe guard: runs cleanly even if 999 does not exist

-- #######################################################################################
-- PART 6: DATA MANIPULATION LANGUAGE (DML) — DELETE OPERATIONS
-- Demonstrating data removal, trigger firing, and audit verification
-- #######################################################################################

USE tourist_db1;

-- TASK 6.1: TEMPORARY RECORD INSERTION FOR DELETE DEMONSTRATION
INSERT INTO tourist_places
(place_id, place_name, city, state, category_id, description, entry_fee, distance_km, rating, popularity, best_time_to_visit, status)
VALUES
(999, 'Temporary Test Destination', 'Hubballi', 'Karnataka', 2, 'Temporary test record for DML DELETE validation', 10.00, 5.0, 4.00, 50, 'All Year', 'INACTIVE')
ON DUPLICATE KEY UPDATE place_name = 'Temporary Test Destination';

-- TASK 6.2: HARD DELETE TEST RECORD
-- This operation fires the trg_audit_delete trigger, logging the deletion into tourist_places_audit_log
DELETE FROM tourist_places
WHERE place_id = 999;

-- TASK 6.3: VERIFY AUDIT TRAIL FOR DELETION
SELECT * FROM tourist_places_audit_log
WHERE place_id = 999
ORDER BY performed_at DESC;
