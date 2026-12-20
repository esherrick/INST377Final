# Asteroid Watch

Asteroid Watch is an online dashboard where NASA's near-Earth objects data has been converted to a plain weekly list of flybys of asteroids. In addition to being able to check out the dimensions, velocity, and miss distance of an asteroid, the user can filter and sort the list, check out a graph of the nearest passes, and monitor the asteroids that have been added to the watch list with the most recent NASA news about them.

Built by Mitchell Maher and Elijah Sherrick for INST377.

**Live site:** [https://vercel.com/maher-sherrick/inst-377-final-1tdh/C3UNehsVBs6CRTkCAAEwWcrbJYvD](https://inst-377-final-1tdh.vercel.app/)

**Target browsers:** current desktop Chrome, Firefox, Safari and Edge. Layout also adapts to iOS Safari and Android Chrome.

[Developer Manual](#developer-manual) (a copy is in [docs](docs/developer-manual.md))

## Developer Manual


### Overview
The app is an Express server (`index.js`) that serves static pages from `public/` and exposes a small JSON API. The browser never talks to NASA or Supabase directly. Every fetch goes through our API. The front end is plain HTML, CSS and JavaScript, with noUiSlider (range sliders) and Chart.js (bar chart) loaded from a CDN.

```
public/   index.html, about.html, dashboard.html, help.html, styles.css, dashboard.js
docs/     developer-manual.md, schema.sql
index.js  Express server and API routes
vercel.json, package.json, .env.example
```

### Install
1. Install Node.js (current LTS), clone the repo and run `npm install`.
2. Create a Supabase project and run `docs/schema.sql` in the SQL editor. This creates the `watchlist` table.
3. Get a free key from https://api.nasa.gov.
4. Copy `.env.example` to `.env` and fill in the three values:
   - `SUPABASE_URL`: your project URL
   - `SUPABASE_KEY`: the Supabase secret key (server only, never put it in front-end code)
   - `NASA_API_KEY`: your NASA key (the server falls back to `DEMO_KEY`, which is heavily rate limited)

### Run
Run `npm start` (uses nodemon) and open http://localhost:3000. The server uses `PORT` if set.

To deploy, import the repo into Vercel and add the same three environment variables in the project settings. `vercel.json` routes all requests to `index.js`, which exports the Express app, and includes `public/` in the build.

### Tests
 We didn't write any automated tests. Test manually:
1. Load the dashboard and confirm stats, the chart and the list appear.
2. Change the week, the sliders, the hazardous checkbox and the sort order.
3. Select Track on an asteroid and confirm it appears in the watchlist.
4. Refresh and confirm the watchlist is still there with a NASA update.
5. Visit every page (Home, Dashboard, About, Help) in a desktop browser and on a phone.

### API
All endpoints return JSON. Errors return `{ "message": "..." }` with status 400 (bad input) or 500 (server or upstream failure).

| Endpoint | Does |
|---|---|
| `GET /api/asteroids?start=YYYY-MM-DD` | Calls NASA's feed for 7 days starting at `start` (defaults to today). Returns an array of `{ id, name, hazardous, size, date, speed, distance }`, where size is meters, speed is km/h and distance is km. |
| `GET /api/asteroids/:id` | Calls NASA for one asteroid (numeric id) and returns its next Earth approach in the same shape. If there is none, returns `{ id, name, date: null }`. |
| `GET /api/watchlist` | Reads all saved asteroids from Supabase, oldest first. |
| `POST /api/watchlist` | Body `{ "asteroid_id", "name" }`. Saves to Supabase. Uses an upsert on `asteroid_id`, so tracking the same asteroid twice is safe. |

### Known bugs and limits
- The watchlist is shared by everyone. There are no accounts, and there is no way to remove an item.
- Each saved asteroid costs one NASA request every time the dashboard loads, so a long watchlist can likely hit NASA's rate limit.
- Without a real `NASA_API_KEY` the app uses `DEMO_KEY`, which is rate limited quickly.
- The weekly feed only reports each asteroid's first listed approach.
- Dates use UTC, so the "today" shown can differ from a user's local date.
- NASA's feed allows at most 7 days per request.

### Roadmap
1. User accounts (Supabase Auth) so each person has a private watchlist.
2. Remove tracked asteroids (`DELETE /api/watchlist/:id`).
3. Cache NASA responses on the server to cut rate limit problems.
4. Automated tests for the API routes (future)
