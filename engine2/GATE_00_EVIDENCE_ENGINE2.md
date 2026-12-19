# Theme 2 — Gate 0 Evidence (Engine 2)

| Evidence | Engine 2 status / explanation | Project file |
| --- | --- | --- |
| Problem and stakeholders | Tourists need understandable results that combine ratings, popularity, category preference, proximity, and optional affordability. The score breakdown makes each contribution inspectable. | [Algorithm documentation](documentation/ENGINE_02_ALGORITHM_DOCUMENTATION.md) |
| AS-IS and TO-BE workflows | AS-IS: people search across disconnected travel sources and compare destinations manually. TO-BE: Engine 1 MySQL supplies active rows and weights → Engine 2 validates and scores them → a custom max-heap returns Top-K results → Engine 3 displays results and score components → Engine 4 records test outcomes. | [TO-BE workflow](diagrams/TO_BE_Workflow.md) |
| Scope | Engine 2 provides database-backed search/ranking endpoints, filters, weight validation, a custom heap, tie-breaking, and a benchmark. Live route navigation, recommendations from machine learning, and unauthenticated catalogue edits are out of scope. | [Engine 2 README](README.md) |
| Integration map | Engine 1: MySQL schema/data/config. Engine 2: Node API and ranking. Engine 3: browser UI. Engine 4: test cases and validation evidence. | [Root project README](../README.md) |
| Limitation to verify | A live MySQL connection and full Engine 1→2→3 demonstration still need to be run on a machine with MySQL and the team's `.env` configured. | [Work log](WORK_LOG.md) |

**Repository paths after the team pushes the project:**

- `https://github.com/shri030306/Mini-project-/blob/main/engine2/server.js`
- `https://github.com/shri030306/Mini-project-/blob/main/engine2/engine2_core.js`
- `https://github.com/shri030306/Mini-project-/blob/main/database_queries.sql`
- `https://github.com/shri030306/Mini-project-/blob/main/engine3/app.js`
- `https://github.com/shri030306/Mini-project-/blob/main/engine4/outputs/01a1cfa0-15df-72a1-a568-b2833577804b/Engine4_Test_Cases.xlsx`
