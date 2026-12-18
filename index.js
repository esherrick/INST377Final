// Server for Asteroid Watch. Serves the pages in public/ and the JSON API
const express = require('express');
const supabaseClient = require('@supabase/supabase-js');
// Loads SUPABASE_URL, SUPABASE_KEY and NASA_API_KEY from the .env file
require('dotenv').config();

const app = express();
app.use(express.json());
// Serves the html, css and front-end js from public/
app.use(express.static(__dirname + '/public'));

// Database connection. This uses the secret key, so it must only run on the server
const supabase = supabaseClient.createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
// Base URL for NASA's Near Earth Object web service
const NASA = 'https://api.nasa.gov/neo/rest/v1';
// Uses our NASA key from .env, or NASA's DEMO_KEY (heavily rate limited) if none is set
const key = () => process.env.NASA_API_KEY || 'DEMO_KEY';
// Turns a Date into YYYY-MM-DD, the format NASA expects
const day = (d) => d.toISOString().slice(0, 10);

// Trims NASA's big asteroid object down to what the front end needs
// size is meters, speed km/h, distance km
function simplify(a, approach) {
  return {
    id: a.id,
    name: a.name,
    hazardous: a.is_potentially_hazardous_asteroid,
    size: Math.round(a.estimated_diameter.meters.estimated_diameter_max),
    date: approach.close_approach_date,
    speed: Math.round(Number(approach.relative_velocity.kilometers_per_hour)),
    distance: Math.round(Number(approach.miss_distance.kilometers)),
  };
}

// Fetches a NASA URL and returns the JSON
async function nasa(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`NASA returned ${response.status}`);
  return response.json();
}

// Logs the real error on the server and sends the browser a safe 500 message
function fail(res, error, message) {
  console.log(error);
  res.status(500).json({ message });
}

// Home page
app.get('/', (req, res) => res.sendFile('public/index.html', { root: __dirname }));

// External data: 7 days of flybys
app.get('/api/asteroids', async (req, res) => {
  // start comes from ?start=YYYY-MM-DD and defaults to now
  const start = new Date(req.query.start || Date.now());
  if (isNaN(start)) return res.status(400).json({ message: 'Invalid start date' });
  // NASA's feed allows at most 7 days, so the end is start plus 6 days
  const end = new Date(start.getTime() + 6 * 86400000);
  try {
    const data = await nasa(`${NASA}/feed?start_date=${day(start)}&end_date=${day(end)}&api_key=${key()}`);
    // NASA groups results by date, put them into one list and use each asteroid's first approach
    const list = Object.values(data.near_earth_objects)
      .flat()
      .map((a) => simplify(a, a.close_approach_data[0]));
    res.json(list);
  } catch (error) {
    fail(res, error, 'Could not load NASA data');
  }
});

// External data: one asteroid's next Earth approach
app.get('/api/asteroids/:id', async (req, res) => {
  // Ids must be digits only, so odd text can't get into the NASA URL
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  try {
    const a = await nasa(`${NASA}/neo/${req.params.id}?api_key=${key()}`);
    const today = day(new Date());
    // Find the next time this asteroid approaches Earth (today or later)
    const next = a.close_approach_data.find(
      (c) => c.orbiting_body === 'Earth' && c.close_approach_date >= today
    );
    res.json(next ? simplify(a, next) : { id: a.id, name: a.name, date: null });
  } catch (error) {
    fail(res, error, 'Could not load that asteroid');
  }
});

// Read from the database
app.get('/api/watchlist', async (req, res) => {
  const { data, error } = await supabase.from('watchlist').select().order('created_at');
  if (error) return fail(res, error, 'Could not load the watchlist');
  res.json(data);
});

// Write to the database
app.post('/api/watchlist', async (req, res) => {
  // Check the input before accessing the db
  const { asteroid_id, name } = req.body || {};
  if (!/^\d+$/.test(asteroid_id) || !name) {
    return res.status(400).json({ message: 'asteroid_id and name are required' });
  }
  const { data, error } = await supabase
    .from('watchlist')
    // tracking the same asteroid twice won't create a duplicate row
    .upsert({ asteroid_id, name }, { onConflict: 'asteroid_id' })
    .select();
  if (error) return fail(res, error, 'Could not save to the watchlist');
  res.json(data);
});

// Port for local use. Vercel sets PORT on its own
const port = process.env.PORT || 3000;
// Only start listening when run directly
if (require.main === module) {
  app.listen(port, () => console.log(`App is available on port: ${port}`));
}

// Vercel needs the app exported
module.exports = app;
