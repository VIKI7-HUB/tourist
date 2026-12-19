# Remote Demo Setup — MySQL on the Teammate's Laptop

The preview-only banner appears because Engine 2 on one computer cannot use `localhost` to reach MySQL on another computer. `localhost` always means the computer running that process.

## Recommended setup: run the backend beside MySQL

On the teammate's laptop (the one running MySQL Server):

1. Copy/pull the current project, including `engine2/`, `engine3/`, and root `database_queries.sql`.
2. Start MySQL Server and ensure `tourist_db1` has the current schema and seed data.
3. In `engine2/.env`, use `DB_HOST=127.0.0.1`, `DB_PORT=3306`, the local MySQL username/password, `DB_NAME=tourist_db1`, and `PORT=5051`.
4. From the `engine2` folder, run `npm install`, `npm test`, and `npm start`.
5. Confirm `http://localhost:5051/api/health` reports `ONLINE`, `CONNECTED`, and 34 places.
6. Get the teammate laptop's private IPv4 address with `ipconfig`.

Then serve the Engine 3 folder on the teammate laptop with `python -m http.server 8000`. On the user's laptop, open:

```text
http://<TEAMMATE_IPV4>:8000/?api=http%3A%2F%2F<TEAMMATE_IPV4>%3A5051
```

Replace both `<TEAMMATE_IPV4>` values with the teammate laptop's private IPv4 address. Allow Python and Node through Windows Firewall on the **Private network only** if Windows prompts. Do not share `.env` or database passwords.

## If Engine 2 stays on the user's laptop

Set `DB_HOST` to the teammate laptop's private IPv4 instead of `localhost`. The MySQL service must be configured to accept a connection from the user's laptop, a database user with appropriate read access must exist, and the teammate's Private network firewall must allow the MySQL port. Keep that rule restricted to the trusted local network.

## What the banner means

- `Database unavailable` / HTTP 503: Engine 2 could not connect to MySQL, or the database schema is missing/incompatible.
- `localhost` works only when Engine 2 and MySQL are on the same computer.
- When connected, health should show the database as `CONNECTED`; only then will Engine 3 show live ranked results instead of preview data.
