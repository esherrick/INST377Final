# Developer Manual

## Install
1. Install Node.js (current LTS), clone the repo and run `npm install`.
2. In a Supabase project, run `docs/schema.sql` in the SQL editor.
3. Copy `.env.example` to `.env`. Use the Supabase secret key (never expose it in the browser) and a key from api.nasa.gov.

## Run
Run `npm start` and open http://localhost:3000. To deploy, import the repo into Vercel and add the same three environment variables.

## Tests
There are no automated tests. Test manually: load the dashboard, filter, track an asteroid and refresh.

## API
| Endpoint | Does |
|---|---|
| `GET /api/asteroids?start=YYYY-MM-DD` | 7 days of flybys from NASA (defaults to today) |
| `GET /api/asteroids/:id` | One asteroid's next Earth approach from NASA |
| `GET /api/watchlist` | Saved asteroids from Supabase |
| `POST /api/watchlist` | Saves `{ "asteroid_id", "name" }` to Supabase |

## Known bugs and limits
- The watchlist is shared, and there is no way to remove items.
- Each saved asteroid costs one NASA request per page load.
- Dates use UTC.

## Roadmap
User accounts, removing tracked asteroids, caching NASA responses, automated tests.
