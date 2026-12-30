// Board size: a rectangle of flat-topped hexagons, with one team's house in each corner
const COLUMNS = 13; // keep this odd so the left and right sides match
const ROWS = 7;
const SIZE = 48; // distance from a hexagon's centre to its corner, in pixels
const GAP = 3; // each hexagon is drawn this much smaller, which leaves a small gap between them
const PADDING = 60; // space around the board for the corner houses

const TEAMS = [
  { name: 'Team 1', roof: ['#e0513f', '#b8372a', '#7d2118'], dx: -1, dy: -1 }, // dx/dy: which side of the board the house goes on
  { name: 'Team 2', roof: ['#4f8fe6', '#2f6cc4', '#1b4286'], dx: 1, dy: -1 },
  { name: 'Team 3', roof: ['#4fb868', '#2f9449', '#1b5f2e'], dx: -1, dy: 1 },
  { name: 'Team 4', roof: ['#a864cc', '#8447a8', '#552a70'], dx: 1, dy: 1 },
];

const NS = 'http://www.w3.org/2000/svg';
const make = (tag, attrs = {}, text) => {
  const el = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  if (text) el.textContent = text;
  return el;
};

const hexHeight = Math.sqrt(3) * SIZE;
const centre = (col, row) => ({
  x: PADDING + SIZE + 1.5 * SIZE * col,
  y: PADDING + hexHeight / 2 + hexHeight * (row + Math.abs(col % 2) / 2), // every other column sits half a hexagon lower
});

const svg = document.getElementById('map');

const defs = make('defs'); // holds the team colours
svg.appendChild(defs);

// Corner points of a flat-topped hexagon
const corners = (x, y, radius) => [0, 1, 2, 3, 4, 5].map((i) => {
  const angle = Math.PI / 180 * (60 * i);
  return (x + radius * Math.cos(angle)).toFixed(1) + ',' + (y + radius * Math.sin(angle)).toFixed(1);
}).join(' ');

// ---- The board is one rounded square, so the four teams sit evenly around it ----
// A hexagon is kept if it is inside a square with rounded corners. SQUARENESS 2 would be a circle; higher is squarer.
const SQUARENESS = 3;
const SIZE_OF_BOARD = 0.75; // makes the island bigger or smaller
const gridWidth = 1.5 * SIZE * (COLUMNS - 1) + 2 * SIZE;
const gridHeight = hexHeight * (ROWS + 0.5);
const offsets = (col, row) => {
  const p = centre(col, row);
  return { nx: (p.x - PADDING - gridWidth / 2) / (gridWidth / 2), ny: (p.y - PADDING - gridHeight / 2) / (gridHeight / 2) };
};

const tiles = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLUMNS; col++) {
    const { nx, ny } = offsets(col, row);
    if (Math.abs(nx) ** SQUARENESS + Math.abs(ny) ** SQUARENESS <= SIZE_OF_BOARD) tiles.push({ col, row });
  }
}

// Each team gets an empty hexagon-sized spot touching the island, as close as possible to its corner of the board
const occupied = new Set(tiles.map((t) => t.col + ',' + t.row));
const around = (col, row) => {
  const odd = Math.abs(col % 2); // odd columns sit half a hexagon lower
  return [[col, row - 1], [col, row + 1], [col - 1, row - 1 + odd], [col - 1, row + odd], [col + 1, row - 1 + odd], [col + 1, row + odd]];
};
const spots = new Map();
tiles.forEach((t) => around(t.col, t.row).forEach(([col, row]) => {
  if (!occupied.has(col + ',' + row)) spots.set(col + ',' + row, { col, row });
}));
const boardCentre = { x: PADDING + gridWidth / 2, y: PADDING + gridHeight / 2 };
const reachOut = Math.min(gridWidth, gridHeight) / 2; // how far out along each diagonal the corner points are
TEAMS.forEach((team) => {
  const goalX = boardCentre.x + team.dx * reachOut;
  const goalY = boardCentre.y + team.dy * reachOut;
  let best = null;
  spots.forEach((spot) => {
    const p = centre(spot.col, spot.row);
    const distance = Math.hypot(p.x - goalX, p.y - goalY);
    if (!best || distance < best.distance) best = { distance, col: spot.col, row: spot.row };
  });
  team.col = best.col;
  team.row = best.row;
});

// Where the first two bosses start out (positions in the list of tiles, counting row by row). Organisers can place,
// remove and add boss tiles (see map-edit.js), so boss tiles are drawn by renderBossTiles() below.
const DEFAULT_BOSS_TILES = { zulrah: 22, vorkath: 52 };
const bossTiles = {}; // boss id -> where its tile is drawn, used to shade completed tiles

tiles.forEach(({ col, row }) => {
  const { x, y } = centre(col, row);
  svg.appendChild(make('polygon', { class: 'hex-shadow', 'data-base': col + ',' + row, points: corners(x, y + 3, SIZE - GAP) }));
  svg.appendChild(make('polygon', { class: 'hex', 'data-base': col + ',' + row, points: corners(x, y, SIZE - GAP) }));
});

const bossLayer = make('g');
svg.appendChild(bossLayer);
// placed: { bossId: { col, row } to put it there, bossId: null to take it off the board }
function bossPosition(id, placed) {
  const override = placed && placed[id];
  if (override === null) return null;
  if (override) return override;
  const start = DEFAULT_BOSS_TILES[id];
  return start === undefined ? null : { col: tiles[start].col, row: tiles[start].row };
}
// Works out how to write a boss's name on its hexagon: the biggest letters that fit, over up to three lines, with every line
// small enough for the width of the hexagon where it sits. Returns { size, lines, bandTop, bandHeight, baselines } relative to the tile's centre.
const R = SIZE - GAP; // a tile's corner radius as drawn
const HALF_HEIGHT = (R * Math.sqrt(3)) / 2;
const measure = document.createElement('canvas').getContext('2d');
const textWidth = (text, size) => { measure.font = size + "px 'RuneScape Plain 12', Arial, sans-serif"; return measure.measureText(text).width; };
function splits(words, n) { // every way of cutting the words into n runs of neighbouring words
  if (n === 1) return [[words.join(' ')]];
  const out = [];
  for (let i = 1; i <= words.length - n + 1; i++) splits(words.slice(i), n - 1).forEach((rest) => out.push([words.slice(0, i).join(' '), ...rest]));
  return out;
}
const BAND_MAX = (2 * HALF_HEIGHT) / 3; // the dark band and the words stay within the bottom third of the hexagon
function layoutLabel(name) {
  const words = name.split(' ');
  const attempt = (margin, sizes) => {
    for (const [n, size] of sizes) {
      if (n > words.length) continue;
      const lineHeight = n === 1 ? size + 2 : size + 1;
      const blockHeight = n * lineHeight;
      const bandHeight = Math.min(BAND_MAX, blockHeight + 6);
      const bandTop = HALF_HEIGHT - bandHeight;
      const centre = bandTop + bandHeight / 2;
      const fits = (lines) => lines.every((line, i) => {
        const lineCentre = centre - blockHeight / 2 + lineHeight * (i + 0.5);
        const reach = lineCentre + size / 2; // the edge of the letters furthest from the tile's centre
        return textWidth(line, size) <= 2 * (R - reach / Math.sqrt(3)) - margin;
      });
      const found = splits(words, n).find(fits);
      if (found) return { size, lines: found, bandTop, bandHeight, centres: found.map((_, i) => centre - blockHeight / 2 + lineHeight * (i + 0.5)) };
    }
    return null;
  };
  const singles = [16, 14, 13, 12, 11].map((size) => [1, size]);
  const doubles = [11, 10].map((size) => [2, size]);
  return attempt(6, [...singles.slice(0, 2), ...doubles.slice(0, 1), ...singles.slice(2), ...doubles.slice(1)])
    || attempt(1, [[1, 11], [2, 11], [1, 10], [2, 10]])
    || attempt(-8, [[2, 10], [1, 10]]) // very long names: a little clipping at the corners is better than unreadable letters
    || { size: 10, lines: [name], bandTop: HALF_HEIGHT - 20, bandHeight: 20, centres: [HALF_HEIGHT - 10] };
}
let lastPlaced = {};
function renderBossTiles(placed) {
  lastPlaced = placed;
  bossLayer.textContent = '';
  defs.querySelectorAll('clipPath[id^="clip-"]').forEach((c) => c.remove());
  Object.keys(bossTiles).forEach((id) => delete bossTiles[id]);
  Object.entries(BOSSES).forEach(([id, boss]) => {
    const spot = bossPosition(id, placed);
    if (!spot) return;
    const { x, y } = centre(spot.col, spot.row);
    const link = make('g', { class: 'boss-tile', role: 'link', tabindex: 0, 'aria-label': boss.name + ' submissions', 'data-boss': id });
    const open = () => { if (window.mapToolActive && window.mapToolActive()) return; location.href = 'boss.html?boss=' + id; }; // with a map tool selected, a click places things instead
    link.addEventListener('click', open);
    link.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
    link.appendChild(make('title', {}, boss.name || 'Challenge tile'));
    // The picture fills the whole hexagon (cut to its shape), with the name in white along the bottom
    const shape = corners(x, y, SIZE - GAP);
    const clip = make('clipPath', { id: 'clip-' + id });
    clip.appendChild(make('polygon', { points: shape }));
    defs.appendChild(clip);
    link.appendChild(make('polygon', { points: shape, fill: '#3b3b3b' }));
    const inside = make('g', { 'clip-path': 'url(#clip-' + id + ')' });
    let picture;
    if (boss.tileSize) { // a small item picture: drawn at a modest whole-ish scale around the middle, so a thin item (a candle) isn't blown up
      const [w, h] = boss.tileSize;
      const k = Math.min(1.6, (2 * (SIZE - GAP) * 0.8) / w, (hexHeight * (boss.name ? 0.55 : 0.75)) / h);
      const cy = boss.name ? y - hexHeight * 0.1 : y;
      picture = make('image', { href: WIKI + boss.tileImage, x: x - (w * k) / 2, y: cy - (h * k) / 2, width: w * k, height: h * k, preserveAspectRatio: 'xMidYMid meet', style: 'image-rendering:pixelated' });
    } else if (boss.skill) { // a skill cape is tall and thin, so it is shown whole instead of filling the hexagon
      picture = make('image', { href: WIKI + boss.tileImage, x: x - (SIZE - GAP), y: y - hexHeight / 2 + 4, width: 2 * (SIZE - GAP), height: hexHeight * 0.66, preserveAspectRatio: 'xMidYMid meet', style: 'image-rendering:pixelated' });
    } else {
      picture = make('image', { href: WIKI + boss.tileImage, x: x - (SIZE - GAP), y: y - hexHeight / 2, width: 2 * (SIZE - GAP), height: hexHeight, preserveAspectRatio: 'xMidYMid slice' });
    }
    picture.addEventListener('error', () => picture.remove()); // if the picture can't load, the name still shows
    inside.appendChild(picture);
    const label = boss.name ? layoutLabel(boss.name) : { lines: [], centres: [] }; // a challenge tile with no name has no label
    if (boss.name) inside.appendChild(make('rect', { x: x - SIZE, y: y + label.bandTop, width: SIZE * 2, height: label.bandHeight, fill: 'rgba(0, 0, 0, .6)' }));
    link.appendChild(inside);
    const shade = make('g', { class: 'tile-shade', 'clip-path': 'url(#clip-' + id + ')' }); // filled in by shadeTiles()
    link.appendChild(shade);
    bossTiles[id] = { x, y, shade, link, name: boss.name, col: spot.col, row: spot.row };
    link.appendChild(make('polygon', { class: 'hex-outline', points: shape }));
    label.lines.forEach((line, i) => link.appendChild(make('text', { class: 'tile-label', x, y: y + label.centres[i], style: 'font-size:' + label.size + 'px' }, line)));
    bossLayer.appendChild(link);
  });
  if (window.onBossTilesDrawn) window.onBossTilesDrawn();
}
renderBossTiles({});
if (document.fonts && document.fonts.load) document.fonts.load("22px 'RuneScape Plain 12'").then(() => renderBossTiles(lastPlaced)); // names are fitted using the real font

// ---- Each team gets a coloured hexagon of its own, just off the island, with its name inside ----
// Organisers can move, remove and re-add these (see map-edit.js), so they are drawn by this function.
const homeLayer = make('g');
svg.appendChild(homeLayer);
// homes: { '1': { col, row } to move it, '1': null to remove it }; a team that isn't listed stays where it started
function homePosition(index, homes) {
  const override = homes && homes[String(index + 1)];
  if (override === null) return null;
  return override || { col: TEAMS[index].col, row: TEAMS[index].row };
}
function renderHomes(homes) {
  homeLayer.textContent = '';
  TEAMS.forEach((team, index) => {
    const spot = homePosition(index, homes);
    if (!spot) return;
    const [, mid, dark] = team.roof;
    const { x, y } = centre(spot.col, spot.row);
    const home = make('g', { class: 'team-home', 'data-team': index + 1 });
    home.appendChild(make('title', {}, team.name));
    home.appendChild(make('polygon', { class: 'hex-shadow', points: corners(x, y + 3, SIZE - GAP) }));
    home.appendChild(make('polygon', { points: corners(x, y, SIZE - GAP), fill: mid, stroke: dark, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
    home.appendChild(make('text', { class: 'team-name', x, y: y + 8 }, team.name));
    homeLayer.appendChild(home);
  });
}
renderHomes({});

// Fit the drawing to the board and houses, with a little room around the edge
const everything = tiles.concat(TEAMS);
const xs = everything.map((t) => centre(t.col, t.row).x);
const ys = everything.map((t) => centre(t.col, t.row).y);
const minX = Math.min(...xs) - SIZE * 2.6 - 60;
const maxX = Math.max(...xs) + SIZE * 2.6 + 60;
const minY = Math.min(...ys) - hexHeight * 1.5 - 60;
const maxY = Math.max(...ys) + hexHeight * 1.5 + 60;
svg.setAttribute('viewBox', [minX, minY, maxX - minX, maxY - minY].join(' '));

// ---- Ctrl + scroll wheel over the board zooms the island in and out (towards the mouse) ----
const MIN_ZOOM = 0.5; // can't shrink the island past half its size, so it can never disappear
const MAX_ZOOM = 3;
const full = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
let zoom = 1;
let view = { ...full };
// The island can slide around inside the box but never off it
function clampView(x, y, w, h) {
  const a = full.x, b = full.x + full.w - w;
  const c = full.y, d = full.y + full.h - h;
  return { x: Math.min(Math.max(a, b), Math.max(Math.min(a, b), x)), y: Math.min(Math.max(c, d), Math.max(Math.min(c, d), y)) };
}

// The view is written to the page at most once per frame, so panning and zooming stay smooth
let framePending = false;
function draw() {
  if (framePending) return;
  framePending = true;
  requestAnimationFrame(() => {
    framePending = false;
    svg.setAttribute('viewBox', [view.x, view.y, view.w, view.h].join(' '));
  });
}

// Hold the middle mouse button (the wheel) and drag to move the island around
let panning = null;
svg.addEventListener('mousedown', (e) => {
  if (e.button !== 1) return;
  e.preventDefault(); // stops the browser's auto-scroll circle
  const box = svg.getBoundingClientRect();
  panning = { x: e.clientX, y: e.clientY, view: { ...view }, fit: Math.min(box.width / view.w, box.height / view.h) };
  svg.style.cursor = 'grabbing';
});
window.addEventListener('mousemove', (e) => {
  if (!panning) return;
  const { view: v, fit } = panning;
  const { x, y } = clampView(v.x - (e.clientX - panning.x) / fit, v.y - (e.clientY - panning.y) / fit, v.w, v.h);
  view = { ...v, x, y };
  draw();
});
window.addEventListener('mouseup', (e) => { if (e.button === 1 && panning) { panning = null; svg.style.cursor = ''; } });
svg.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });

// Ctrl + wheel sets a target zoom; the board eases towards it a little each frame, keeping the point under the mouse still
let targetZoom = 1;
let anchor = null; // { px, py, fx, fy }: the picture point under the mouse, and where in the view it sits
let easing = false;
function ease() {
  const next = zoom + (targetZoom - zoom) * 0.16;
  zoom = Math.abs(targetZoom - next) < 0.002 ? targetZoom : next;
  const w = full.w / zoom;
  const h = full.h / zoom;
  const { x, y } = clampView(anchor.px - anchor.fx * w, anchor.py - anchor.fy * h, w, h);
  view = { x, y, w, h };
  draw();
  if (zoom !== targetZoom) requestAnimationFrame(ease); else easing = false;
}
function onBoardWheel(e) {
  if (!e.ctrlKey) return; // a plain scroll wheel scrolls the page; hold Ctrl (or pinch on a trackpad) to zoom the board
  e.preventDefault();
  const step = Math.max(-60, Math.min(60, e.deltaMode === 1 ? e.deltaY * 20 : e.deltaY)); // slow: one notch is about a third more or less
  targetZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, targetZoom * Math.exp(-step * 0.005)));
  const box = svg.getBoundingClientRect();
  // where the mouse is, as a fraction of the picture (the picture is fitted and centred inside the svg element)
  const fit = Math.min(box.width / view.w, box.height / view.h);
  const px = view.x + (e.clientX - box.left - (box.width - view.w * fit) / 2) / fit;
  const py = view.y + (e.clientY - box.top - (box.height - view.h * fit) / 2) / fit;
  anchor = { px, py, fx: (px - view.x) / view.w, fy: (py - view.y) / view.h };
  if (!easing) { easing = true; requestAnimationFrame(ease); }
}
// A wheel listener that can cancel the page scroll makes the browser wait for it before every scroll step, which is what made scrolling down the page laggy over the board.
// So it is only attached while Ctrl is held down.
let wheelArmed = false;
const armWheel = () => { if (!wheelArmed) { wheelArmed = true; svg.addEventListener('wheel', onBoardWheel, { passive: false }); } };
const disarmWheel = () => { if (wheelArmed) { wheelArmed = false; svg.removeEventListener('wheel', onBoardWheel); } };
window.addEventListener('keydown', (e) => { if (e.key === 'Control') armWheel(); });
window.addEventListener('keyup', (e) => { if (e.key === 'Control') disarmWheel(); });
window.addEventListener('blur', disarmWheel);


// ---- Completed tiles: shaded in the colour of each team that finished them ----
// Organisers (event coordinators, moderators, the admin) right click a boss tile to set this.
(() => {
  const COLOURS = { 1: TEAMS[0].roof[1], 2: TEAMS[1].roof[1], 3: TEAMS[2].roof[1], 4: TEAMS[3].roof[1] };
  let done = [];
  let me = {};
  let lastKey = '';

  function shadeTiles() {
    Object.entries(bossTiles).forEach(([id, t]) => {
      t.shade.textContent = '';
      if (window.fogCovers && window.fogCovers(t.col, t.row)) return; // players can't see what other teams have done under fog
      const teams = done.filter((d) => d.tile === id).map((d) => d.team).sort();
      const R = 2 * SIZE, n = teams.length;
      teams.forEach((team, i) => {
        const fill = COLOURS[team], opacity = 0.72;
        if (n === 1) t.shade.appendChild(make('rect', { x: t.x - SIZE, y: t.y - hexHeight / 2, width: 2 * SIZE, height: hexHeight, fill, opacity }));
        else if (n === 2) t.shade.appendChild(make('rect', { x: t.x - SIZE + i * SIZE, y: t.y - hexHeight / 2, width: SIZE, height: hexHeight, fill, opacity })); // 50/50 down the middle
        else if (n === 3) { // like a pie chart, a third each
          const at = (deg) => (t.x + Math.cos(deg * Math.PI / 180) * R).toFixed(1) + ',' + (t.y + Math.sin(deg * Math.PI / 180) * R).toFixed(1);
          const a = -90 + 120 * i;
          t.shade.appendChild(make('polygon', { points: t.x + ',' + t.y + ' ' + at(a) + ' ' + at(a + 40) + ' ' + at(a + 80) + ' ' + at(a + 120), fill, opacity }));
        } else { // four: a quarter each, one in each corner
          t.shade.appendChild(make('rect', { x: t.x - (i % 2 ? 0 : SIZE), y: t.y - (i < 2 ? hexHeight / 2 : 0), width: SIZE, height: hexHeight / 2, fill, opacity }));
        }
      });
    });
  }

  async function load(fresh) {
    try {
      const response = (await (window.takeEarly && window.takeEarly('/api/tiles'))) || await fetch('/api/tiles' + (fresh ? '?t=' + Date.now() : ''));
      const data = await response.json();
      if (!response.ok) return;
      const key = JSON.stringify(data.done);
      if (key === lastKey) return;
      lastKey = key;
      done = data.done;
      shadeTiles();
    } catch (e) { /* try again next time */ }
  }

  async function setDone(tile, team, isDone) {
    const response = await fetch('/api/tiles', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tile, team, done: isDone }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      alert(data.error || 'Something went wrong.');
    }
    lastKey = '';
    load(true);
  }

  // The right-click menu
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.hidden = true;
  document.body.appendChild(menu);
  function showMenu(x, y, id) {
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'menu-title';
    title.textContent = bossTiles[id].name;
    menu.appendChild(title);
    const isOrg = Boolean(window.mapOrganiser && window.mapOrganiser());
    const options = !isOrg ? [] : TEAMS.map((team, i) => {
      const n = String(i + 1);
      const isDone = done.some((d) => d.tile === id && d.team === n);
      return [(isDone ? 'Unshade ' : 'Shade for ') + team.name, () => setDone(id, n, !isDone), COLOURS[n]];
    });
    if (isOrg && done.some((d) => d.tile === id)) options.push(['Clear all', () => Promise.all(done.filter((d) => d.tile === id).map((d) => setDone(id, d.team, false)))]);
    const modFog = window.modFogOption && window.modFogOption(id); // moderators can put their team's fog back over a tile
    if (modFog) options.push(modFog);
    if (window.mapOrganiser && window.mapOrganiser() && window.renameChallenge && BOSSES[id] && BOSSES[id].challenge) options.push(['Rename challenge tile', () => window.renameChallenge(id)]);
    if (window.mapOrganiser && window.mapOrganiser() && window.removeBossTile) options.push([BOSSES[id] && BOSSES[id].challenge ? 'Delete challenge tile' : BOSSES[id] && BOSSES[id].skill ? 'Delete skilling tile' : 'Delete boss tile', () => window.removeBossTile(id)]);
    options.push(['Cancel', () => {}]);
    options.forEach(([label, action, colour]) => {
      const row = document.createElement('button');
      row.className = 'menu-row';
      row.textContent = label;
      if (colour) { row.style.borderLeft = '6px solid ' + colour; }
      row.addEventListener('click', () => { menu.hidden = true; action(); });
      menu.appendChild(row);
    });
    menu.hidden = false;
    menu.style.left = Math.max(0, Math.min(x, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(y, innerHeight - menu.offsetHeight)) + 'px';
  }
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.hidden = true; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.hidden = true; });
  document.addEventListener('scroll', () => { menu.hidden = true; }, true);

  function attachHandlers() {
    Object.entries(bossTiles).forEach(([id, t]) => {
      t.link.addEventListener('contextmenu', (e) => {
        if (!me.isOrganiser && !me.reviewTeam) return; // players get their browser's normal menu; moderators get just the fog option
        if (!me.isOrganiser && !(window.modFogOption && window.modFogOption(id))) return;
        e.preventDefault();
        showMenu(e.clientX, e.clientY, id);
      });
      let hold; // press and hold on a phone
      let held = false;
      t.link.addEventListener('touchstart', (e) => {
        if (!me.isOrganiser && !me.reviewTeam) return;
        const touch = e.touches[0];
        hold = setTimeout(() => { held = true; showMenu(touch.clientX, touch.clientY, id); }, 600);
      }, { passive: true });
      ['touchmove', 'touchend', 'touchcancel'].forEach((type) => t.link.addEventListener(type, () => clearTimeout(hold), { passive: true }));
      t.link.addEventListener('click', (e) => { if (held) { held = false; e.stopImmediatePropagation(); } }, true);
    });
  }
  // Boss tiles get redrawn when organisers add or remove them
  window.onBossTilesDrawn = () => { attachHandlers(); shadeTiles(); };
  window.onBossTilesDrawn();

  load(true);
  if (window.whoAmI) window.whoAmI.then((who) => { me = who; });
  setInterval(() => { if (!document.hidden) load(); }, 30000);
})();

// ---- A yellow "!" on boss tiles that have pictures or item marks waiting for approval ----
// Only the admin, Event Coordinators and moderators see these (moderators only for their own team's posts).
(() => {
  let waiting = {}; // boss id -> how many are waiting
  function drawMarks() {
    Object.entries(bossTiles).forEach(([id, t]) => {
      if (!waiting[id]) return;
      if (window.fogCovers && window.fogCovers(t.col, t.row)) return; // a moderator can't see what is waiting under fog
      const mark = make('text', { class: 'pending-mark', x: t.x, y: t.y }, '!');
      mark.appendChild(make('title', {}, waiting[id] + ' awaiting approval'));
      t.link.appendChild(mark);
    });
  }
  const previous = window.onBossTilesDrawn;
  window.onBossTilesDrawn = () => { if (previous) previous(); drawMarks(); };
  async function load() {
    try {
      const response = await fetch('/api/submissions?pending=1&t=' + Date.now(), { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) return;
      if (JSON.stringify(data.bosses) === JSON.stringify(waiting)) return;
      waiting = data.bosses || {};
      document.querySelectorAll('.pending-mark').forEach((m) => m.remove());
      drawMarks();
    } catch (e) { /* try again next time */ }
  }
  window.whoAmI.then((me) => {
    if (!me.canReview) return;
    load();
    setInterval(() => { if (!document.hidden) load(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  });
})();
