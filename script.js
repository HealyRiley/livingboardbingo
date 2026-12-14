// Board size: a rectangle of flat-topped hexagons, with one team's house in each corner
const COLUMNS = 19; // keep this odd so the left and right sides match
const ROWS = 13;
const SIZE = 48; // distance from a hexagon's centre to its corner, in pixels
const PADDING = 76; // space around the board for the corner houses

const TEAMS = [
  { name: 'Team 1', colour: '#c0392b', dark: '#6e1f17', col: 0, row: 0 },
  { name: 'Team 2', colour: '#2e6fd0', dark: '#173a70', col: COLUMNS - 1, row: 0 },
  { name: 'Team 3', colour: '#2e9d4a', dark: '#17512a', col: 0, row: ROWS - 1 },
  { name: 'Team 4', colour: '#8e44ad', dark: '#4b2260', col: COLUMNS - 1, row: ROWS - 1 },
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

// Corner points of a flat-topped hexagon
const corners = (x, y) => [0, 1, 2, 3, 4, 5].map((i) => {
  const angle = Math.PI / 180 * (60 * i);
  return (x + SIZE * Math.cos(angle)).toFixed(1) + ',' + (y + SIZE * Math.sin(angle)).toFixed(1);
}).join(' ');

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLUMNS; col++) {
    const { x, y } = centre(col, row);
    svg.appendChild(make('polygon', { class: 'hex', points: corners(x, y) }));
  }
}

// A house in each team's corner, with the team name on it
TEAMS.forEach((team) => {
  const { x, y } = centre(team.col, team.row);
  const house = make('g', { transform: 'translate(' + x + ' ' + y + ')' });
  house.appendChild(make('title', {}, team.name));
  house.appendChild(make('rect', { x: -52, y: -18, width: 104, height: 68, rx: 4, fill: team.colour, stroke: team.dark, 'stroke-width': 5 }));
  house.appendChild(make('path', { d: 'M-64 -16 0 -66 64 -16Z', fill: team.colour, stroke: team.dark, 'stroke-width': 5, 'stroke-linejoin': 'round' }));
  house.appendChild(make('rect', { x: 30, y: -64, width: 14, height: 26, fill: team.colour, stroke: team.dark, 'stroke-width': 5 }));
  house.appendChild(make('text', { class: 'team-name', x: 0, y: 22 }, team.name));
  svg.appendChild(house);
});
