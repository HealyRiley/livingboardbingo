// Board size: a rectangle of flat-topped hexagons, with one team's house in each corner
const COLUMNS = 13; // keep this odd so the left and right sides match
const ROWS = 9;
const SIZE = 48; // distance from a hexagon's centre to its corner, in pixels
const GAP = 3; // each hexagon is drawn this much smaller, which leaves a small gap between them
const PADDING = 80; // space around the board for the corner houses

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

// A soft light-to-dark shade on each hexagon
const defs = make('defs');
const shade = make('linearGradient', { id: 'hex-shade', x1: 0, y1: 0, x2: 0, y2: 1 });
shade.appendChild(make('stop', { offset: '0', 'stop-color': '#f1e8c9' }));
shade.appendChild(make('stop', { offset: '1', 'stop-color': '#ddcf9f' }));
defs.appendChild(shade);
svg.appendChild(defs);

// Corner points of a flat-topped hexagon
const corners = (x, y, radius) => [0, 1, 2, 3, 4, 5].map((i) => {
  const angle = Math.PI / 180 * (60 * i);
  return (x + radius * Math.cos(angle)).toFixed(1) + ',' + (y + radius * Math.sin(angle)).toFixed(1);
}).join(' ');

// ---- The board is one rounded, slightly lumpy island ----
// Hexagons are kept if they fall inside an oval whose edge wobbles a little, which gives a single organic shape.
// Change the three numbers in WOBBLE to get a different outline (strength, number of lumps, rotation).
const WOBBLE = [[0.05, 2, 1.3], [0.03, 3, 0.4], [0.02, 5, 2.0]];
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
    const angle = Math.atan2(ny, nx);
    const edge = 1 + WOBBLE.reduce((sum, [amount, lumps, turn]) => sum + amount * Math.sin(lumps * angle + turn), 0);
    if (Math.hypot(nx, ny) <= 1.02 * edge) tiles.push({ col, row });
  }
}

// Each team's house stands on an empty hexagon-sized spot just off the island, towards its corner of the board
const occupied = new Set(tiles.map((t) => t.col + ',' + t.row));
const around = (col, row) => {
  const odd = Math.abs(col % 2); // odd columns sit half a hexagon lower
  return [[col, row - 1], [col, row + 1], [col - 1, row - 1 + odd], [col - 1, row + odd], [col + 1, row - 1 + odd], [col + 1, row + odd]];
};
TEAMS.forEach((team) => {
  let best = null;
  tiles.forEach((t) => {
    const { nx, ny } = offsets(t.col, t.row);
    const reach = team.dx * nx + team.dy * ny;
    if (!best || reach > best.reach) best = { reach, col: t.col, row: t.row };
  });
  let spot = null;
  around(best.col, best.row).forEach(([col, row]) => {
    if (occupied.has(col + ',' + row)) return;
    const { nx, ny } = offsets(col, row);
    const reach = team.dx * nx + team.dy * ny;
    if (!spot || reach > spot.reach) spot = { reach, col, row };
  });
  team.col = spot.col;
  team.row = spot.row;
});

tiles.forEach(({ col, row }) => {
  const { x, y } = centre(col, row);
  svg.appendChild(make('polygon', { class: 'hex-shadow', points: corners(x, y + 3, SIZE - GAP) }));
  svg.appendChild(make('polygon', { class: 'hex', points: corners(x, y, SIZE - GAP) }));
});

// ---- Each team gets a coloured hexagon of its own, just off the island, with its name inside ----
TEAMS.forEach((team, i) => {
  const [light, mid, dark] = team.roof;
  const id = 'team-shade-' + i;
  const shade = make('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 });
  shade.appendChild(make('stop', { offset: '0', 'stop-color': light }));
  shade.appendChild(make('stop', { offset: '1', 'stop-color': mid }));
  svg.querySelector('defs').appendChild(shade);

  const { x, y } = centre(team.col, team.row);
  const home = make('g');
  home.appendChild(make('title', {}, team.name));
  home.appendChild(make('polygon', { class: 'hex-shadow', points: corners(x, y + 3, SIZE - GAP) }));
  home.appendChild(make('polygon', { points: corners(x, y, SIZE - GAP), fill: 'url(#' + id + ')', stroke: dark, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
  home.appendChild(make('text', { class: 'team-name', x, y: y + 8 }, team.name));
  svg.appendChild(home);
});

// Fit the drawing to the board and houses, with a little room around the edge
const spots = tiles.concat(TEAMS);
const xs = spots.map((t) => centre(t.col, t.row).x);
const ys = spots.map((t) => centre(t.col, t.row).y);
const minX = Math.min(...xs) - SIZE - 80;
const maxX = Math.max(...xs) + SIZE + 80;
const minY = Math.min(...ys) - hexHeight / 2 - 80;
const maxY = Math.max(...ys) + hexHeight / 2 + 80;
svg.setAttribute('viewBox', [minX, minY, maxX - minX, maxY - minY].join(' '));
