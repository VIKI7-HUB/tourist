# Engine 1 Work Log — Data & Integrity (Database)

**Project:** Theme 2 — Tourist Place Search and Ranking System  
**Engine:** 1 — Data and Integrity  
**Database:** Relational Database Management System (MySQL 8)  
**Log Owner:** Shrilakshmi G.S (USN: 01FE24BCA314)  
**Assigned Role:** Database Architect & SQL Developer  

---

## Log Entries

### 2026-11-11
- **Work Completed:**
  - Initialized repository and drafted baseline database schema `tourist_db1`.
  - Created lookup table `categories1` and initial `tourist_places` table for 12 destinations.
  - Added primary keys, foreign keys, and preliminary constraints (`entry_fee >= 0`, `rating BETWEEN 0 AND 5`).
- **Issue / Error Encountered:**
  - `ERROR 1050 (42S01): Table 'tourist_places' already exists` when re-running initialization.
  - Dropping tables with existing foreign key references caused constraint violation errors.
- **Fix / Resolution:**
  - Implemented `CREATE TABLE IF NOT EXISTS` syntax to ensure safe, idempotent script execution without destructive drops.
- **Git Commit:**
  - Initial commit `4e2cdfa` and `bccd26a`.

---

### 2026-11-12
- **Work Completed:**
  - Seeded initial destination catalogue and verified foreign key integrity with `categories1`.
  - Added indexes and initial view definitions.
  - Created automated audit triggers for inserts and updates.
- **Issue / Error Encountered:**
  - Destructive `DROP DATABASE IF EXISTS` in legacy script risked wiping data during evaluation or teammate setup.
  - Duplicate destination entries occurred when running test scripts repeatedly with identical place names and cities.
- **Fix / Resolution:**
  - Removed `DROP DATABASE` command; replaced it with non-destructive safe initialization (`CREATE DATABASE IF NOT EXISTS`).
  - Added unique composite constraint `uq_place_city (place_name, city)` and converted raw inserts to `INSERT IGNORE` to guarantee data integrity across repeated script runs.
- **Git Commit:**
  - Pushed queries to git (`63bc649`, `0705068`).

---

### 2026-11-14
- **Work Completed:**
  - Expanded catalogue to 34 Karnataka destinations covering Heritage, Nature, Temple, Wildlife, Beach, and Hill Station categories.
  - Added `state` and `description` attributes to match backend ranking requirements.
  - Added `ranking_config` table to store normalized scoring weights dynamically in the RDBMS.
- **Issue / Error Encountered:**
  - Weight values in `ranking_config` could sum to numbers other than 1.00 (e.g. 1.05 or 0.90), which would violate the mathematical normalization invariant of the scoring algorithm.
  - Trigger compilation failed in some MySQL configurations due to `CURRENT_USER()` security context and missing table delimiters.
- **Fix / Resolution:**
  - Enforced a SQL table `CHECK` constraint: `CHECK (ROUND(weight_rating + weight_popularity + weight_distance + weight_cost + weight_preference, 2) = 1.00)`.
  - Added standardized trigger definitions for `AFTER INSERT` and `AFTER UPDATE` on `tourist_places`, populating `tourist_places_audit_log`.
- **Git Commit:**
  - Local consolidation and synchronization with Engine 2/3 teammates.

---

### 2026-11-21
- **Work Completed:**
  - Consolidated all SQL operations into a single master script `database_queries.sql` as per requirement.
  - Added comprehensive `ALTER TABLE` operations (performance indexes on `(city, category_id)` and `(rating, popularity)`, column definition modifications).
  - Added complete DML `UPDATE` statements for active ranking weights and seasonal timing.
  - Added `trg_audit_delete` trigger and safe `DELETE` operations (soft-delete MIS practice and verified hard-delete with audit logging).
  - Removed obsolete legacy SQL files (`database_queries_legacy.sql`, `database_upgrade_legacy.sql`) so strictly ONE database file is maintained in git.
- **Issue / Error Encountered:**
  - Requirement specifically mandates keeping only one file in git with all DDL and DML queries (`CREATE`, `UPDATE`, `DELETE`, `ALTER`). Separate migration scripts violated this single-file standard.
  - Hard deletions were unmonitored in the audit log because only insert/update triggers existed.
- **Fix / Resolution:**
  - Incorporated all DDL, DML, triggers, and views into `database_queries.sql`.
  - Implemented `trg_audit_delete` trigger so that every record deletion writes an immutable entry into `tourist_places_audit_log`.
- **Git Status:**
  - Ready for daily commit and push.

