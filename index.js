const express = require('express');
const supabaseClient = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname + '/public'));

const supabase = supabaseClient.createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
const NASA = 'https://api.nasa.gov/neo/rest/v1';
const key = () => process.env.NASA_API_KEY || 'DEMO_KEY';
const day = (d) => d.toISOString().slice(0, 10);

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

async function nasa(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`NASA returned ${response.status}`);
  return response.json();
}

function fail(res, error, message) {
  console.log(error);
  res.status(500).json({ message });
}

app.get('/', (req, res) => res.sendFile('public/index.html', { root: __dirname }));

// External data: 7 days of flybys
app.get('/api/asteroids', async (req, res) => {
  const start = new Date(req.query.start || Date.now());
  if (isNaN(start)) return res.status(400).json({ message: 'Invalid start date' });
  const end = new Date(start.getTime() + 6 * 86400000);
  try {
    const data = await nasa(`${NASA}/feed?start_date=${day(start)}&end_date=${day(end)}&api_key=${key()}`);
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
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  try {
    const a = await nasa(`${NASA}/neo/${req.params.id}?api_key=${key()}`);
    const today = day(new Date());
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
  const { asteroid_id, name } = req.body || {};
  if (!/^\d+$/.test(asteroid_id) || !name) {
    return res.status(400).json({ message: 'asteroid_id and name are required' });
  }
  const { data, error } = await supabase
    .from('watchlist')
    .upsert({ asteroid_id, name }, { onConflict: 'asteroid_id' })
    .select();
  if (error) return fail(res, error, 'Could not save to the watchlist');
  res.json(data);
});

const port = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(port, () => console.log(`App is available on port: ${port}`));
}

// Vercel needs the app exported
module.exports = app;
