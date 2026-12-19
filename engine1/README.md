# Engine 1: Data & Integrity (Database Engine)

This folder contains the master database queries, seed datasets, and audit logs for **Theme 2 — Tourist Place Search & Ranking System**.

## Academic Requirements
- **RDBMS Only**: MySQL / PostgreSQL (No MongoDB or NoSQL allowed).
- **Single File Git Policy**: The person responsible for Engine 1 must maintain and push all database queries (`CREATE`, `ALTER`, `UPDATE`, `DELETE`, triggers, views) daily into `database_queries.sql`.
- **Daily Logs**: Maintain `WORK_LOG.md` detailing issues encountered, bug fixes, and daily query additions.

## Files in this Folder
- [database_queries.sql](file:///d:/TouristPlaceRanking/engine1/database_queries.sql): Master SQL script with table definitions (`categories1`, `tourist_places`, `ranking_config`, `tourist_places_audit_log`), audit triggers, views, and seed data.
- [places_dataset.json](file:///d:/TouristPlaceRanking/engine1/places_dataset.json): JSON format of the tourist destinations catalogue.
- [places_dataset.csv](file:///d:/TouristPlaceRanking/engine1/places_dataset.csv): CSV format of the tourist destinations catalogue (compatible with Excel).
- [WORK_LOG.md](file:///d:/TouristPlaceRanking/engine1/WORK_LOG.md): Daily engineering log for Engine 1.

## How to Update the Dataset
1. Add new tourist place `INSERT` or `UPDATE` queries directly to `database_queries.sql`.
2. Save the updated file or paste new rows here. The backend ranking system and frontend interface will automatically sync the new data.

