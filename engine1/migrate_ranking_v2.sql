-- ================================================================
-- YATRA Ranking Engine v2 — Idempotent Schema & Data Migration
-- Safe to run multiple times on MySQL 8.0+ / tourist_db1
-- ================================================================
USE tourist_db1;

-- 1. Extend tourist_places with v2 ranking metadata
ALTER TABLE tourist_places
  ADD COLUMN IF NOT EXISTS review_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lat DECIMAL(9,6) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS lng DECIMAL(9,6) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS tags VARCHAR(255) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS best_season VARCHAR(100) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS visit_duration_hours DECIMAL(4,1) DEFAULT 2.0;

-- 2. Extend ranking_config with v2 8-factor weights & tuning params
ALTER TABLE ranking_config
  ADD COLUMN IF NOT EXISTS weight_relevance DECIMAL(4,3) NOT NULL DEFAULT 0.200,
  ADD COLUMN IF NOT EXISTS weight_personalisation DECIMAL(4,3) NOT NULL DEFAULT 0.050,
  ADD COLUMN IF NOT EXISTS weight_season DECIMAL(4,3) NOT NULL DEFAULT 0.050,
  ADD COLUMN IF NOT EXISTS bayes_min_votes INT NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS distance_tau_km DECIMAL(6,2) NOT NULL DEFAULT 150.00,
  ADD COLUMN IF NOT EXISTS mmr_lambda DECIMAL(3,2) NOT NULL DEFAULT 0.80;

-- Ensure default v2 profile exists and sums to 1.000
INSERT INTO ranking_config
  (config_name, weight_relevance, weight_rating, weight_popularity, weight_preference, weight_distance, weight_cost, weight_personalisation, weight_season, is_active)
VALUES
  ('DEFAULT_V2_8_FACTOR', 0.200, 0.250, 0.150, 0.150, 0.100, 0.050, 0.050, 0.050, TRUE)
ON DUPLICATE KEY UPDATE
  weight_relevance=0.200, weight_rating=0.250, weight_popularity=0.150,
  weight_preference=0.150, weight_distance=0.100, weight_cost=0.050,
  weight_personalisation=0.050, weight_season=0.050, is_active=TRUE;

UPDATE ranking_config SET is_active = FALSE WHERE config_name <> 'DEFAULT_V2_8_FACTOR';

-- 3. Create interaction events table for offline evaluation (Precision@K, NDCG@K, CTR)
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

-- 4. Populate v2 metadata for all 34 canonical destinations
UPDATE tourist_places SET review_count=1450, lat=15.3716, lng=75.1157, tags='family,lake,sunset,photography', best_season='July to October', visit_duration_hours=1.5 WHERE place_id=1;
UPDATE tourist_places SET review_count=980, lat=15.3665, lng=75.1139, tags='spiritual,architecture,heritage,photography', best_season='October to March', visit_duration_hours=1 WHERE place_id=2;
UPDATE tourist_places SET review_count=1200, lat=15.3519, lng=75.1583, tags='family,viewpoint,sunset,photography', best_season='July to October', visit_duration_hours=1.5 WHERE place_id=3;
UPDATE tourist_places SET review_count=720, lat=15.4682, lng=74.9977, tags='family,lake,literary,calm', best_season='October to March', visit_duration_hours=1.5 WHERE place_id=4;
UPDATE tourist_places SET review_count=4200, lat=14.5194, lng=74.3228, tags='beach,sunset,photography,backpacker', best_season='November to February', visit_duration_hours=3 WHERE place_id=5;
UPDATE tourist_places SET review_count=3100, lat=14.5316, lng=74.3119, tags='beach,sunset,calm,yoga', best_season='November to February', visit_duration_hours=2.5 WHERE place_id=6;
UPDATE tourist_places SET review_count=5800, lat=14.094, lng=74.4849, tags='spiritual,beach,family,photography', best_season='October to March', visit_duration_hours=3 WHERE place_id=7;
UPDATE tourist_places SET review_count=1850, lat=14.5889, lng=74.5653, tags='trekking,caves,adventure,photography', best_season='October to March', visit_duration_hours=3 WHERE place_id=8;
UPDATE tourist_places SET review_count=1620, lat=15.0592, lng=74.6114, tags='waterfall,trekking,photography,nature', best_season='July to October', visit_duration_hours=2.5 WHERE place_id=9;
UPDATE tourist_places SET review_count=1120, lat=14.8465, lng=74.7568, tags='waterfall,viewpoint,photography,nature', best_season='July to October', visit_duration_hours=2 WHERE place_id=10;
UPDATE tourist_places SET review_count=2600, lat=14.6197, lng=74.8355, tags='spiritual,heritage,family', best_season='October to March', visit_duration_hours=1.5 WHERE place_id=11;
UPDATE tourist_places SET review_count=3900, lat=15.2361, lng=74.6173, tags='adventure,rafting,wildlife,family', best_season='October to March', visit_duration_hours=6 WHERE place_id=12;
UPDATE tourist_places SET review_count=1340, lat=15.0124, lng=74.5137, tags='spiritual,forest,heritage', best_season='October to March', visit_duration_hours=2 WHERE place_id=13;
UPDATE tourist_places SET review_count=890, lat=14.5327, lng=75.0156, tags='spiritual,heritage,architecture,calm', best_season='October to March', visit_duration_hours=2 WHERE place_id=14;
UPDATE tourist_places SET review_count=4500, lat=13.3478, lng=74.7001, tags='beach,family,island,photography', best_season='November to February', visit_duration_hours=4 WHERE place_id=15;
UPDATE tourist_places SET review_count=7200, lat=15.335, lng=76.46, tags='unesco,spiritual,heritage,photography', best_season='October to March', visit_duration_hours=3.5 WHERE place_id=16;
UPDATE tourist_places SET review_count=6800, lat=15.3419, lng=76.475, tags='unesco,architecture,heritage,photography', best_season='October to March', visit_duration_hours=3 WHERE place_id=17;
UPDATE tourist_places SET review_count=4100, lat=15.9189, lng=75.6852, tags='caves,heritage,architecture,photography', best_season='October to March', visit_duration_hours=2.5 WHERE place_id=18;
UPDATE tourist_places SET review_count=2900, lat=15.9482, lng=75.8165, tags='unesco,heritage,architecture,photography', best_season='October to March', visit_duration_hours=2.5 WHERE place_id=19;
UPDATE tourist_places SET review_count=1750, lat=16.0185, lng=75.8819, tags='heritage,architecture,history,calm', best_season='October to March', visit_duration_hours=2.5 WHERE place_id=20;
UPDATE tourist_places SET review_count=5400, lat=16.8302, lng=75.736, tags='heritage,architecture,family,photography', best_season='October to March', visit_duration_hours=2 WHERE place_id=21;
UPDATE tourist_places SET review_count=3700, lat=14.2194, lng=76.3976, tags='fort,trekking,heritage,photography', best_season='October to March', visit_duration_hours=3.5 WHERE place_id=22;
UPDATE tourist_places SET review_count=6400, lat=14.2294, lng=74.8124, tags='waterfall,family,viewpoint,photography', best_season='July to October', visit_duration_hours=2.5 WHERE place_id=23;
UPDATE tourist_places SET review_count=2100, lat=13.5087, lng=75.0956, tags='sunset,hill,photography,rainforest', best_season='October to March', visit_duration_hours=2 WHERE place_id=24;
UPDATE tourist_places SET review_count=5200, lat=13.3909, lng=75.7213, tags='trekking,hill,sunrise,photography', best_season='October to March', visit_duration_hours=3.5 WHERE place_id=25;
UPDATE tourist_places SET review_count=2800, lat=13.4216, lng=75.7745, tags='spiritual,hill,trekking,nature', best_season='October to March', visit_duration_hours=3 WHERE place_id=26;
UPDATE tourist_places SET review_count=2400, lat=13.2146, lng=75.2528, tags='trekking,wildlife,forest,photography', best_season='October to March', visit_duration_hours=6 WHERE place_id=27;
UPDATE tourist_places SET review_count=4600, lat=13.1623, lng=75.8606, tags='architecture,spiritual,heritage,photography', best_season='October to March', visit_duration_hours=2 WHERE place_id=28;
UPDATE tourist_places SET review_count=4300, lat=13.2131, lng=75.9942, tags='architecture,heritage,photography,history', best_season='October to March', visit_duration_hours=2 WHERE place_id=29;
UPDATE tourist_places SET review_count=9800, lat=12.3052, lng=76.6552, tags='heritage,family,architecture,photography', best_season='October to March', visit_duration_hours=2.5 WHERE place_id=30;
UPDATE tourist_places SET review_count=4900, lat=12.2725, lng=76.6706, tags='spiritual,family,viewpoint,heritage', best_season='October to March', visit_duration_hours=2 WHERE place_id=31;
UPDATE tourist_places SET review_count=4100, lat=12.4567, lng=75.7166, tags='waterfall,family,coffee,photography', best_season='July to October', visit_duration_hours=1.5 WHERE place_id=32;
UPDATE tourist_places SET review_count=3500, lat=12.4148, lng=75.7361, tags='sunset,family,viewpoint,photography', best_season='October to March', visit_duration_hours=1.5 WHERE place_id=33;
UPDATE tourist_places SET review_count=5100, lat=11.6664, lng=76.6285, tags='wildlife,safari,family,photography', best_season='October to March', visit_duration_hours=3.5 WHERE place_id=34;
