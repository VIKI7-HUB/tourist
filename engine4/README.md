# Engine 4 — Testing and Validation

`Engine4_Test_Cases.xlsx` contains 30 positive, negative, and edge-case test cases across all engines. The actual result, status, tester, date, evidence, and defect columns are maintained for verification.

Before the live demo:

1. Start MySQL and set up or upgrade the database using the root README instructions.
2. Start Engine 2 and confirm `/api/health` reports `ONLINE`, `CONNECTED`, and 34 places.
3. Run `npm run check` and `npm test` in the `engine2` folder.
4. Open the Engine 3 site and work through the UI cases in the workbook.
5. Record actual results and evidence in the workbook; mark `Pass`, `Fail`, or `Blocked` only after a case is run.

The automated Engine 2 tests use a mock database to verify the API and ranking rules. They do not replace the live MySQL and browser walkthrough in the workbook.
