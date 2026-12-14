// Board size: a rectangle of flat-topped hexagons, with one team's house in each corner
const COLUMNS = 19; // keep this odd so the left and right sides match
const ROWS = 13;
const SIZE = 24; // distance from a hexagon's centre to its corner, in pixels
const GAP = 1.5; // each hexagon is drawn this much smaller, which leaves a small gap between them
const PADDING = 40; // space around the board for the corner houses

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
  y: PADDING + hexHeight / 2 + hexHeight * (row + (col % 2) / 2), // every other column sits half a hexagon lower
});

const svg = document.getElementById('map');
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

// ---- The board is one rounded, slightly lumpy island ----
// Hexagons are kept if they fall inside an oval whose edge wobbles a little, which gives a single organic shape.
// Change the three numbers in WOBBLE to get a different outline (strength, number of lumps, rotation).
const WOBBLE = [[0.07, 2, 1.3], [0.05, 3, 0.4], [0.03, 5, 2.0]];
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
    if (Math.hypot(nx, ny) <= 0.98 * edge) tiles.push({ col, row });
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
  svg.appendChild(make('polygon', { class: 'hex-shadow', points: corners(x, y + 1.5, SIZE - GAP) }));
  svg.appendChild(make('polygon', { class: 'hex', points: corners(x, y, SIZE - GAP) }));
});

// ---- Pixel-art house, drawn one square at a time in the style of the game ----
const PIXEL = 1.5; // each sprite pixel is this big, so the house is about as wide as one hexagon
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

// A house on each team's spot, with a small wooden sign showing the team name
const SIGN_W = 56;
const SIGN_H = 16;
TEAMS.forEach((team) => {
  const { x, y } = centre(team.col, team.row);
  const houseW = SPRITE_W * PIXEL;
  const houseH = SPRITE_H * PIXEL;
  const house = make('g', { transform: 'translate(' + (x - houseW / 2) + ' ' + (y - houseH / 2 - 6) + ')' });
  house.appendChild(make('title', {}, team.name));
  house.appendChild(make('ellipse', { cx: houseW / 2, cy: houseH + 1, rx: houseW * 0.55, ry: 4, fill: 'rgba(0,0,0,.3)' }));
  house.appendChild(drawHouse(team.roof));
  const signX = (houseW - SIGN_W) / 2;
  const signY = houseH - 5;
  house.appendChild(make('rect', { x: signX, y: signY, width: SIGN_W, height: SIGN_H, rx: 2, fill: '#8a5424', stroke: '#2e1a08', 'stroke-width': 1.5 }));
  house.appendChild(make('rect', { x: signX + 2, y: signY + 2, width: SIGN_W - 4, height: 2, fill: '#a8692f' }));
  house.appendChild(make('text', { class: 'team-name', x: houseW / 2, y: signY + 12.5 }, team.name));
  svg.appendChild(house);
});

// Fit the drawing to the board and houses, with a little room around the edge
const spots = tiles.concat(TEAMS);
const xs = spots.map((t) => centre(t.col, t.row).x);
const ys = spots.map((t) => centre(t.col, t.row).y);
const minX = Math.min(...xs) - SIZE - 40;
const maxX = Math.max(...xs) + SIZE + 40;
const minY = Math.min(...ys) - hexHeight / 2 - 40;
const maxY = Math.max(...ys) + hexHeight / 2 + 40;
svg.setAttribute('viewBox', [minX, minY, maxX - minX, maxY - minY].join(' '));
svg.setAttribute('width', maxX - minX);
svg.setAttribute('height', maxY - minY);
