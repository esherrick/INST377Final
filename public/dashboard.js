// Front end for the dashboard page. Every data load goes through our own /api routes.
// Shorthand for document.getElementById
const $ = (id) => document.getElementById(id);
// Formats numbers with commas, like 1,234,567 for an example
const num = (n) => n.toLocaleString();
// Every asteroid loaded for the selected week
let asteroids = [];
// The Chart.js chart kept so we can destroy it before redraw
let chart;

// Wrapper around fetch
// Returns the JSON, or throws an Error with the server's message if request failed
async function getJson(url, options) {
  const response = await fetch(url, options);
  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    if (response.ok) throw new Error('Unexpected response from the server');
  }
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
  return data;
}

// Builds an element with text, textContent is used so nothing gets treated as HTML
function el(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

// One line summary of an asteroid, used in the list and the watchlist
const describe = (a) => `${a.date}: ${num(a.size)} m wide, ${num(a.speed)} km/h, misses by ${num(a.distance)} km`;

// Creates a two-handle range slider and redraws the list whenever it moves
function slider(id, output) {
  noUiSlider.create($(id), { start: [0, 1], connect: true, range: { min: 0, max: 1 } });
  $(id).noUiSlider.on('update', (values) => {
    $(output).textContent = values.map((v) => Number(v).toFixed(0)).join(' to ');
    render();
  });
}

// Resets a slider to the full range of the newly loaded data
function setRange(id, max) {
  $(id).noUiSlider.updateOptions({ range: { min: 0, max } });
  $(id).noUiSlider.set([0, max]);
}

// Applies the filters and sort, then redraws the list and the chart
function render() {
  // Do nothing until there is data and the sliders exist
  if (!asteroids.length || !$('dist').noUiSlider) return;
  // Current slider values
  const [minSize, maxSize] = $('size').noUiSlider.get().map(Number);
  const [minDist, maxDist] = $('dist').noUiSlider.get().map(Number);
  const sort = $('sort').value;
  // Filter by size, miss distance and hazard, then sort
  const shown = asteroids
    .filter((a) => a.size >= minSize && a.size <= maxSize)
    // convert to milllion km
    .filter((a) => a.distance / 1e6 >= minDist && a.distance / 1e6 <= maxDist)
    .filter((a) => !$('hazard').checked || a.hazardous)
    .sort((a, b) => {
      if (sort === 'date') return a.date.localeCompare(b.date);
      return sort === 'distance' ? a.distance - b.distance : b[sort] - a[sort];
    });

  // One card per asteroid, each with a Track button
  $('list').replaceChildren(...shown.map((a) => {
    const card = el('article', '', 'card');
    const button = el('button', 'Track');
    button.onclick = () => track(a);
    card.append(el('h3', a.name), el('p', describe(a)));
    if (a.hazardous) card.append(el('span', 'Hazardous', 'badge'));
    card.append(button);
    return card;
  }));
  if (!shown.length) $('list').textContent = 'No asteroids match these filters.';

  // The chart shows the 10 closest flybys among the filtered results
  const closest = [...shown].sort((a, b) => a.distance - b.distance).slice(0, 10);
  if (chart) chart.destroy();
  chart = new Chart($('chart'), {
    type: 'bar',
    data: {
      labels: closest.map((a) => a.name),
      datasets: [{ label: 'Miss distance', data: closest.map((a) => a.distance / 1e6), backgroundColor: '#8fd0ff' }],
    },
    options: { animation: false, plugins: { legend: { display: false } } },
  });
}

// Fills in the four summary boxes at the top
function showStats() {
  const stats = [
    ['Asteroids this week', asteroids.length],
    ['Closest approach', `${num(Math.min(...asteroids.map((a) => a.distance)))} km`],
    ['Fastest', `${num(Math.max(...asteroids.map((a) => a.speed)))} km/h`],
    ['Largest', `${num(Math.max(...asteroids.map((a) => a.size)))} m`],
  ];
  $('stats').replaceChildren(...stats.map(([label, value]) => {
    const box = el('div', label);
    box.append(el('b', value));
    return box;
  }));
}

// Loads a week of flybys from our backend, which calls NASA
async function loadAsteroids() {
  $('status').textContent = 'Loading NASA data…';
  try {
    asteroids = await getJson(`/api/asteroids?start=${$('start').value}`);
    // Empty week: show a message and skip the stats, sliders and chart
    // Major error handled figured out through testing
    if (!asteroids.length) {
      $('stats').replaceChildren();
      $('list').textContent = 'No flybys found for that week.';
      if (chart) chart.destroy();
      chart = null;
      $('status').textContent = '';
      return;
    }
    showStats();
    setRange('size', Math.max(...asteroids.map((a) => a.size)) + 1);
    setRange('dist', Math.ceil(Math.max(...asteroids.map((a) => a.distance)) / 1e6));
    render();
    $('status').textContent = '';
  } catch (error) {
    $('status').textContent = error.message;
  }
}

// Loads saved asteroids from our database, then asks backend for each one's next approach from NASA
async function loadWatchlist() {
  try {
    const saved = await getJson('/api/watchlist');
    if (!saved.length) {
      $('watchlist').textContent = 'Select Track on an asteroid to save it here.';
      return;
    }
    $('watchlist').replaceChildren(...saved.map((item) => {
      const box = el('div', '', 'card');
      const detail = el('p', 'Checking NASA…');
      box.append(el('strong', item.name), detail);
      getJson(`/api/asteroids/${item.asteroid_id}`)
        .then((a) => { detail.textContent = a.date ? describe(a) : 'No upcoming Earth approach listed.'; })
        .catch((error) => { detail.textContent = error.message; });
      return box;
    }));
  } catch (error) {
    $('watchlist').textContent = error.message;
  }
}

// Saves an asteroid to the watchlist through backend
async function track(a) {
  try {
    await getJson('/api/watchlist', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ asteroid_id: a.id, name: a.name }),
    });
    $('status').textContent = `Tracking ${a.name}`;
    loadWatchlist();
  } catch (error) {
    $('status').textContent = error.message;
  }
}

// Startup: default the date to today, set up the sliders and filters, then load the data
$('start').value = new Date().toISOString().slice(0, 10);
slider('size', 'sizeOut');
slider('dist', 'distOut');
$('start').onchange = loadAsteroids;
$('hazard').onchange = render;
$('sort').onchange = render;
loadAsteroids();
loadWatchlist();
