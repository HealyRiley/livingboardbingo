// Board size: a rectangle of flat-topped hexagons, with one team's house in each corner
const COLUMNS = 19; // keep this odd so the left and right sides match
const ROWS = 13;
const SIZE = 48; // distance from a hexagon's centre to its corner, in pixels
const GAP = 3; // each hexagon is drawn this much smaller, which leaves a small gap between them
const PADDING = 72; // space around the board for the corner houses

const TEAMS = [
  { name: 'Team 1', roof: ['#e0513f', '#b8372a', '#7d2118'], col: 0, row: 0 },
  { name: 'Team 2', roof: ['#4f8fe6', '#2f6cc4', '#1b4286'], col: COLUMNS - 1, row: 0 },
  { name: 'Team 3', roof: ['#4fb868', '#2f9449', '#1b5f2e'], col: 0, row: ROWS - 1 },
  { name: 'Team 4', roof: ['#a864cc', '#8447a8', '#552a70'], col: COLUMNS - 1, row: ROWS - 1 },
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
  y: PADDING + hexHeight / 2 + hexHeight * (row + (col % 2) / 2), // every other column sits half a hexagon lower
});

const width = 1.5 * SIZE * (COLUMNS - 1) + 2 * SIZE + PADDING * 2;
const height = hexHeight * (ROWS + 0.5) + PADDING * 2;
const svg = document.getElementById('map');
svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
svg.setAttribute('width', width);
svg.setAttribute('height', height);
svg.style.maxWidth = 'none';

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

// ---- Give the board an irregular, island-like outline ----
// Start with the full rectangle, then chip away at the edges. The same seed always gives the same shape.
// Change SHAPE_SEED to get a different outline.
const SHAPE_SEED = 7;
const REMOVE_FRACTION = 0.2; // roughly how much of the rectangle gets carved away

let seed = SHAPE_SEED * 2654435761 % 4294967296;
const random = () => { // small seeded random number generator
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const key = (col, row) => col + ',' + row;
const neighbours = (col, row) => {
  const shift = col % 2 ? 0 : -1; // odd columns sit lower, so their diagonal neighbours differ
  return [[col, row - 1], [col, row + 1], [col - 1, row], [col + 1, row], [col - 1, row + shift + 1], [col + 1, row + shift + 1]]
    .filter(([c, r]) => c >= 0 && c < COLUMNS && r >= 0 && r < ROWS);
};

const tiles = new Set();
for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLUMNS; col++) tiles.add(key(col, row));
const isHome = (col, row) => TEAMS.some((t) => t.col === col && t.row === row);

// Would taking this hexagon away split the board into separate pieces?
function staysConnected(col, row) {
  const remaining = [...tiles].filter((k) => k !== key(col, row));
  const seen = new Set([remaining[0]]);
  const queue = [remaining[0]];
  while (queue.length) {
    const [c, r] = queue.pop().split(',').map(Number);
    neighbours(c, r).forEach(([nc, nr]) => {
      const k = key(nc, nr);
      if (tiles.has(k) && k !== key(col, row) && !seen.has(k)) { seen.add(k); queue.push(k); }
    });
  }
  return seen.size === remaining.length;
}

const target = Math.round(COLUMNS * ROWS * (1 - REMOVE_FRACTION));
let guard = 0;
while (tiles.size > target && guard++ < 20000) {
  const col = Math.floor(random() * COLUMNS);
  const row = Math.floor(random() * ROWS);
  if (!tiles.has(key(col, row)) || isHome(col, row)) continue;
  const open = 6 - neighbours(col, row).filter(([c, r]) => tiles.has(key(c, r))).length; // sides facing empty space
  if (open === 0 || (open < 2 && random() < 0.85)) continue; // mostly nibble at edges, rarely inland
  // Never leave a hexagon dangling by one side, so the edge stays chunky rather than spindly
  const left = (c, r) => neighbours(c, r).filter(([a, b]) => tiles.has(key(a, b)) && key(a, b) !== key(col, row)).length;
  if (neighbours(col, row).some(([c, r]) => tiles.has(key(c, r)) && left(c, r) < 3)) continue;
  if (!staysConnected(col, row)) continue;
  tiles.delete(key(col, row));
}

tiles.forEach((k) => {
  const [col, row] = k.split(',').map(Number);
  const { x, y } = centre(col, row);
  svg.appendChild(make('polygon', { class: 'hex-shadow', points: corners(x, y + 3, SIZE - GAP) }));
  svg.appendChild(make('polygon', { class: 'hex', points: corners(x, y, SIZE - GAP) }));
});

// ---- Pixel-art house, drawn one square at a time in the style of the game ----
const PIXEL = 4;
const SPRITE_W = 32;
const SPRITE_H = 29;

function drawHouse(roof) {
  const [light, mid, dark] = roof;
  const grid = Array.from({ length: SPRITE_H }, () => Array(SPRITE_W).fill(null));
  const put = (x, y, colour) => { if (grid[y] && x >= 0 && x < SPRITE_W) grid[y][x] = colour; };
  const rect = (x1, y1, x2, y2, colour) => {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) put(x, y, colour);
  };
  const OUTLINE = '#17110a';

  // Banner on a pole at the roof's peak
  rect(16, 0, 16, 7, '#4a3a22');
  put(16, 0, '#e8c14a');
  rect(17, 1, 22, 2, mid);
  rect(17, 3, 20, 3, mid);
  rect(17, 4, 18, 4, mid);
  rect(17, 1, 22, 1, light);

  // Chimney (the roof is drawn over its base)
  rect(22, 4, 25, 12, '#8a8373');
  rect(22, 4, 25, 5, '#6b6558');
  for (let y = 4; y <= 12; y++) { put(21, y, OUTLINE); put(26, y, OUTLINE); }
  rect(21, 3, 26, 3, OUTLINE);

  // Stone walls with brick lines
  rect(5, 15, 26, 27, '#a39c8b');
  for (let y = 15; y <= 27; y++) {
    for (let x = 5; x <= 26; x++) {
      if ((y - 15) % 3 === 2) put(x, y, '#706a5b');
      else if ((x + ((y - 15) % 6 < 3 ? 0 : 3)) % 6 === 0) put(x, y, '#7e7868');
    }
  }
  rect(5, 15, 26, 15, '#6b6558'); // shadow under the roof
  for (let y = 15; y <= 28; y++) { put(4, y, OUTLINE); put(27, y, OUTLINE); }
  rect(4, 28, 27, 28, OUTLINE);

  // Door, with a gold knob
  rect(13, 20, 18, 27, OUTLINE);
  rect(14, 21, 17, 27, '#8a5424');
  rect(14, 21, 14, 27, '#a8692f');
  rect(16, 21, 16, 27, '#6f4119');
  rect(14, 23, 17, 23, '#6f4119');
  put(17, 25, '#f2c14e');
  put(13, 20, '#a39c8b'); put(18, 20, '#a39c8b');

  // Lit windows
  [[8, 18], [21, 18]].forEach(([x, y]) => {
    rect(x - 1, y - 1, x + 3, y + 3, OUTLINE);
    rect(x, y, x + 2, y + 2, '#f6cf5c');
    rect(x + 1, y, x + 1, y + 2, '#7a5a1c');
    rect(x, y + 1, x + 2, y + 1, '#7a5a1c');
  });

  // Roof: rows of tiles that widen towards the eaves
  for (let r = 0; r < 8; r++) {
    const y = 6 + r;
    const half = 2 + 2 * r;
    for (let x = 16 - half; x < 16 + half; x++) {
      const gap = (x + (r % 2) * 2) % 4 === 0;
      put(x, y, gap ? dark : (r % 2 ? mid : light));
    }
    put(16 - half - 1, y, OUTLINE);
    put(16 + half, y, OUTLINE);
  }
  rect(0, 14, 31, 14, dark); // the eaves
  put(-1, 14, OUTLINE);
  rect(0, 15, 3, 15, OUTLINE);
  rect(28, 15, 31, 15, OUTLINE);
  rect(1, 13, 1, 13, dark); rect(30, 13, 30, 13, dark);
  rect(2, 14, 29, 14, dark);
  rect(0, 14, 0, 14, OUTLINE); rect(31, 14, 31, 14, OUTLINE);

  // Turn the grid into rectangles, joining neighbours of the same colour in a row
  const g = make('g', { 'shape-rendering': 'crispEdges' });
  grid.forEach((line, y) => {
    let x = 0;
    while (x < SPRITE_W) {
      const colour = line[x];
      if (!colour) { x++; continue; }
      let end = x;
      while (end < SPRITE_W && line[end] === colour) end++;
      g.appendChild(make('rect', { x: x * PIXEL, y: y * PIXEL, width: (end - x) * PIXEL, height: PIXEL, fill: colour }));
      x = end;
    }
  });
  return g;
}

// A house in each team's corner, with a wooden sign showing the team name
TEAMS.forEach((team) => {
  const { x, y } = centre(team.col, team.row);
  const house = make('g', { transform: 'translate(' + (x - (SPRITE_W * PIXEL) / 2) + ' ' + (y - 66) + ')' });
  house.appendChild(make('title', {}, team.name));
  house.appendChild(make('ellipse', { cx: SPRITE_W * PIXEL / 2, cy: SPRITE_H * PIXEL + 2, rx: 70, ry: 10, fill: 'rgba(0,0,0,.3)' }));
  house.appendChild(drawHouse(team.roof));
  const signX = (SPRITE_W * PIXEL - 112) / 2;
  const signY = SPRITE_H * PIXEL - 8;
  house.appendChild(make('rect', { x: signX, y: signY, width: 112, height: 34, rx: 3, fill: '#8a5424', stroke: '#2e1a08', 'stroke-width': 4 }));
  house.appendChild(make('rect', { x: signX + 4, y: signY + 4, width: 104, height: 4, fill: '#a8692f' }));
  house.appendChild(make('text', { class: 'team-name', x: SPRITE_W * PIXEL / 2, y: signY + 27 }, team.name));
  svg.appendChild(house);
});
