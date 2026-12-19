# Engine 2 — Search and Ranking

This standalone C++17 command-line module owns keyword matching, score calculation, and result ordering. It reads place rows from standard input and writes one JSON result document to standard output. It has no MySQL or third-party library dependency; Engine 3 can query MySQL and pass the candidate rows to this process.

## Ranking rule implemented

The SRS specifies a weighted score from rating, popularity, and category preference:

```text
score = w_rating × (rating / 5)
      + w_popularity × (popularity / 100)
      + w_preference × preference_match
```

Weights are required at runtime and must be non-negative and sum to `1.0`. Read them from the agreed `ranking_config` record once Engine 1 adds it. When the user has not selected a preferred category, `preference_match` is `1` for every result so this component is neutral; otherwise it is `1` for a matching category and `0` for a non-match. Missing ratings or popularity contribute zero. Present values outside their documented ranges are rejected.

The text search builds an in-memory inverted word index over place name, city, state, category, and description. Exact token hits are used first. If a query token of at least five characters has no exact hit, a one-edit spelling match is attempted. Multi-word queries return a place when at least one distinct query token matches; `match_quality` reports token coverage and field strength. Search relevance breaks score ties; it is also available as an alternate ordering. Active status is checked in the engine, even though Engine 3 should also request only active rows.

The result score is the SRS formula. The current root SQL ranking view uses a different rating/popularity/distance formula; the team must align that view and the SRS before using the whole system. This Engine 2 module follows the SRS and requires the agreed weights to be supplied by its caller.

## CSV input contract

The first CSV row must contain these columns (in this order for convenience; the parser also accepts a different order):

```text
place_id,place_name,city,state,categories,description,rating,popularity,entry_fee,status
```

Use standard CSV quoting for commas and quotes. Put multiple categories in one cell separated by `|`. `rating`, `popularity`, and `entry_fee` may be blank when unknown. Rating must be `1–5`, popularity `0–100`, and entry fee non-negative. The engine ignores rows whose status is not `ACTIVE`.

## Build and run

Windows (MinGW-w64):

```powershell
g++ -std=c++17 -O2 -Wall -Wextra -pedantic engine2/ranking_engine.cpp -o engine2/ranking_engine.exe
Get-Content .\engine2\sample_places.csv | .\engine2\ranking_engine.exe --query "hampi temple" --weights 0.5,0.3,0.2 --preferred-category Historical --sort score
```

Linux/macOS:

```sh
g++ -std=c++17 -O2 -Wall -Wextra -pedantic engine2/ranking_engine.cpp -o engine2/ranking_engine
./engine2/ranking_engine --query "hampi temple" --weights 0.5,0.3,0.2 --preferred-category Historical --sort score < engine2/sample_places.csv
```

Sort modes are `score`, `rating`, `popularity`, `fee`, `name`, and `relevance`. Use two calls with the same CSV and query but different `--sort` values to demonstrate two orders for a Theme 2 search. The order is implemented with a hand-written stable merge sort; deterministic tie-breaks use match quality, score, normalized place name, and ID as appropriate for the selected mode.

## Engine integration contract

1. Engine 3 validates query and filters on the server, fetches eligible rows from Engine 1, and sends these CSV columns to the process.
2. The caller passes weights from Engine 1 using `--weights rating,popularity,preference`, plus the query, optional preferred category, and requested sort mode.
3. Engine 2 returns JSON with `rank`, place fields, `match_quality`, total `score`, and normalized score components. Engine 3 renders those values; it must not re-sort the score-ranked response in SQL or JavaScript.
4. A no-match query returns `count: 0` and an empty `results` array.

Engine 3 and Engine 1 owners should confirm this contract before wiring it into their branches. The fixed 20-query assessment list and measured accuracy belong in the team's Engine 4 test evidence.
