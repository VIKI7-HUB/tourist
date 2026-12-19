# Engine 4 Work Log

**Project:** Theme 2 — Tourist Place Search and Ranking System  
**Engine:** Testing and Validation

| Date | Work completed | Issue / error | Fix or next action |
| --- | --- | --- | --- |
| 2026-11-21 | Created a 30-case workbook covering Engine 1 database rules, Engine 2 API/ranking rules, and Engine 3 browser flows. Added positive, negative, and edge scenarios plus editable Actual Result, Status, Tester, Test Date, Evidence, and Notes fields. | Live tests were not run because MySQL is unavailable in this environment. | Keep cases at `Not Run` until executed with the team's database. Record actual outputs and evidence during the project demo. |
| 2026-11-21 | Ran Engine 2 syntax checks and automated tests; all six test groups passed. Ran 18 Engine 2 API/logic cases against a local mock database and synthetic 34-place fixture; all passed. Recorded the teammate's live `/api/health` screenshot and successful laptop-to-laptop TCP check. Updated the Engine 4 workbook with 20 Pass and 10 Blocked results. | Live API access from this run was unavailable after the earlier TCP screenshot; the final connected Engine 3 UI state could not be captured. Engine 1 write and legacy-upgrade tests need a disposable MySQL database. | Run remaining blocked cases on a disposable Engine 1 test database and repeat Engine 3 browser cases using the current teammate API IP. Do not run write/upgrade tests against the shared database. |
