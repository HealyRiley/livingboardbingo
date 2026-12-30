// What the organisers (admin and Event Coordinators) can add to the board, and how everyone sees it:
//   - blank tiles, snapped to the hexagon grid (everyone sees them)
//   - fog of war, set for one team at a time (only that team is blocked from seeing the tile)
//   - moved / removed / re-added team tiles (everyone sees them)
//   - thick straight lines in a team's colour (only that team sees them)
// The side panel is only shown to organisers. Everything is saved on the server (api/map.js).
(() => {
  const TEAM_IDS = ['1', '2', '3', '4'];
  const colourOf = (team) => (team === 'all' ? '#000' : TEAMS[Number(team) - 1].roof[0]); // 'all' = the black lines everyone sees
  const LINE_WIDTH = 11;

  let me = {};
  let map = { tiles: [], homes: {}, bosses: {}, hidden: [], fog: [], lines: [], removed: [] };
  let tool = null; // 'draw', 'erase' or null
  window.mapToolActive = () => Boolean(me.isOrganiser && tool); // boss tiles don't open while an organiser has a map tool selected
  let dragKind = null; // what is being dragged out of the side panel: 'blank', 'fog' or 'home:<team>'

  const layer = (name) => { const g = make('g', { class: name }); svg.appendChild(g); return g; };
  const tileLayer = layer('extra-tiles');
  svg.insertBefore(tileLayer, bossLayer); // blank tiles sit under the boss and skill tiles placed on them
  const lineLayer = layer('drawn-lines');
  const fogLayer = layer('fog-layer');
  const fogLines = layer('fog-lines'); // faint tile borders showing through the mist
  fogLines.setAttribute('pointer-events', 'none');
  const overlay = layer('editor-overlay');
  overlay.setAttribute('pointer-events', 'none');

  const viewing = () => window.viewTeam || null; // '1'-'4' while an organiser is looking as a team

  // ---------- where things are ----------
  const toSvg = (e) => {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };

  // Every hexagon position on the grid that is inside the picture
  const spots = [];
  for (let col = -4; col < COLUMNS + 4; col++) {
    for (let row = -4; row < ROWS + 4; row++) {
      const { x, y } = centre(col, row);
      if (x > full.x + SIZE * 0.3 && x < full.x + full.w - SIZE * 0.3 && y > full.y + hexHeight * 0.3 && y < full.y + full.h - hexHeight * 0.3) spots.push({ col, row, x, y });
    }
  }
  const snap = (p) => {
    let best = null;
    spots.forEach((s) => {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < SIZE * 0.95 && (!best || d < best.d)) best = { ...s, d };
    });
    return best;
  };
  const removedTile = (col, row) => (map.removed || []).some((t) => t.col === col && t.row === row);
  const baseTile = (col, row) => tiles.some((t) => t.col === col && t.row === row) && !removedTile(col, row);
  const blankTile = (col, row) => map.tiles.some((t) => t.col === col && t.row === row);
  const homeAt = (col, row) => TEAM_IDS.find((team, i) => {
    const p = homePosition(i, map.homes);
    return p && p.col === col && p.row === row;
  });
  const bossAt = (col, row) => Object.keys(BOSSES).find((id) => {
    const p = bossPosition(id, map.bosses);
    return p && p.col === col && p.row === row;
  });
  const hasTile = (col, row) => baseTile(col, row) || blankTile(col, row) || Boolean(homeAt(col, row));
  const emptyTile = (col, row) => (baseTile(col, row) || blankTile(col, row)) && !homeAt(col, row) && !bossAt(col, row); // a plain hexagon with nothing on it

  // ---------- drawing the extras ----------
  const hexAt = (col, row) => { const { x, y } = centre(col, row); return { x, y, points: corners(x, y, SIZE - GAP) }; };

  // A puffy cream cartoon cloud with a few darker lines for texture. There are four looks; one is picked at random when fog is placed.
  // Fog of war: a solid grey hexagon the size of its tile. One filter on the whole fog layer roughens and blurs the outer edge and adds grain, so touching tiles merge into one mass.
  const FOG_GREY = '#efeff1';
  const fogFilter = make('filter', { id: 'fog-grain', filterUnits: 'userSpaceOnUse', x: full.x - 60, y: full.y - 60, width: full.w + 120, height: full.h + 120, // just the board, so the filter stays cheap
    'color-interpolation-filters': 'sRGB' });
  [ // a drifting mist: wobbly soft edges, a little grain, and slow patches of thicker and thinner fog (never thin enough to see through)
    ['feTurbulence', { type: 'fractalNoise', baseFrequency: '0.055', numOctaves: '3', seed: '4', result: 'wobble' }],
    ['feDisplacementMap', { in: 'SourceGraphic', in2: 'wobble', scale: '46', xChannelSelector: 'R', yChannelSelector: 'G', result: 'rough' }],
    ['feGaussianBlur', { in: 'rough', stdDeviation: '5', result: 'soft' }],
    ['feTurbulence', { type: 'fractalNoise', baseFrequency: '0.8', numOctaves: '2', seed: '9', result: 'grain' }],
    ['feColorMatrix', { in: 'grain', type: 'matrix', values: '0.6 0 0 0 0.62  0.6 0 0 0 0.62  0.6 0 0 0 0.62  0 0 0 0 1', result: 'grey' }],
    ['feBlend', { in: 'grey', in2: 'soft', mode: 'multiply', result: 'speckled' }],
    ['feTurbulence', { type: 'fractalNoise', baseFrequency: '0.022 0.03', numOctaves: '4', seed: '7', result: 'swirl' }],
    ['feColorMatrix', { in: 'swirl', type: 'matrix', values: '0.38 0 0 0 0.82  0.38 0 0 0 0.82  0.38 0 0 0 0.83  0 0 0 0 1', result: 'mottle' }],
    ['feBlend', { in: 'mottle', in2: 'speckled', mode: 'multiply', result: 'speckled2' }],
    ['feTurbulence', { type: 'fractalNoise', baseFrequency: '0.012 0.02', numOctaves: '2', seed: '2', result: 'patches' }],
    ['feColorMatrix', { in: 'patches', type: 'matrix', values: '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0 1', result: 'thickness' }],
    ['feComposite', { in: 'speckled2', in2: 'thickness', operator: 'arithmetic', k1: '1', k2: '0', k3: '0', k4: '0', result: 'misty' }],
    ['feComposite', { in: 'misty', in2: 'soft', operator: 'in' }],
  ].forEach(([tag, attrs]) => fogFilter.appendChild(make(tag, attrs)));
  defs.appendChild(fogFilter);
  fogLayer.setAttribute('filter', 'url(#fog-grain)');
  // While fog is being painted the board is redrawn on every mouse move, so the mist filter is swapped for a much cheaper soft edge until the mouse is let go
  const fastFog = make('filter', { id: 'fog-fast', filterUnits: 'userSpaceOnUse', x: full.x - 60, y: full.y - 60, width: full.w + 120, height: full.h + 120, 'color-interpolation-filters': 'sRGB' });
  fastFog.appendChild(make('feGaussianBlur', { stdDeviation: 2 }));
  defs.appendChild(fastFog);
  const fogQuality = (fast) => { // fast: no filter at all and no tile borders, so a board full of fog redraws cheaply while you drag
    if (fast) fogLayer.removeAttribute('filter'); else fogLayer.setAttribute('filter', 'url(#fog-grain)');
    fogLines.style.display = fast ? 'none' : '';
  };
  const tinted = (hex, amount = 0.13) => { // the fog grey with a little of a team colour mixed in
    const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return FOG_GREY;
    const mix = (i) => { const a = parseInt(FOG_GREY.slice(1 + i * 2, 3 + i * 2), 16), b = parseInt(m[1].slice(i * 2, i * 2 + 2), 16); return Math.round(a + (b - a) * amount).toString(16).padStart(2, '0'); };
    return '#' + mix(0) + mix(1) + mix(2);
  };
  function cloud(f, organiser) { // (the name is kept from when the fog was clouds)
    const { x, y } = hexAt(f.col, f.row);
    const g = make('g', { class: 'fog', 'data-kind': 'fog', 'data-id': f.id });
    const tint = organiser ? tinted(colourOf(f.team)) : FOG_GREY; // in a team viewer the mist is faintly the team's colour, so you can tell which view you are in
    g.appendChild(make('polygon', { points: corners(x, y, SIZE + 0.5), fill: tint, stroke: tint, 'stroke-width': 1, 'stroke-linejoin': 'round' }));
    return g;
  }

  function render() {
    const organiser = Boolean(me.isOrganiser);
    Object.keys(BOSSES).forEach((id) => { if (BOSSES[id].custom && !(map.customs || {})[id]) delete BOSSES[id]; });
    const customs = map.customs || {};
    Object.entries(customs).filter(([, c]) => !c.of).forEach(([id, c]) => { BOSSES[id] = { name: c.name, tier: 'Custom', skill: true, challenge: true, custom: true, tab: c.tab, tileImage: 'ch_Casket.png', items: [] }; });
    Object.entries(customs).filter(([, c]) => c.of).forEach(([id, c]) => { BOSSES[id] = { ...BOSSES[c.of], name: c.name, tier: 'Clone', custom: true, clone: true, of: c.of }; }); // a second copy of a tile on the board
    if (typeof tabs !== 'undefined') tabs.forEach((t) => t.renderCustoms());
    Object.keys(BOSSES).forEach((id) => { if (BOSSES[id].challenge && !BOSSES[id].custom) BOSSES[id].name = (map.names || {})[id] || ''; }); // challenge tile names the admin typed in
    document.querySelectorAll('.boss-card-name[data-challenge]').forEach((el) => { el.textContent = BOSSES[el.dataset.challenge].name || '[Insert text here]'; });
    fogLayer.setAttribute('opacity', '0.5'); // everyone can still see the tiles under the mist (one opacity for the whole layer, not one per tile); only what teams have claimed is hidden from players
    renderHomes(map.homes);
    renderBossTiles(map.bosses);
    homeLayer.querySelectorAll('.team-home').forEach((h) => { if (organiser) h.style.cursor = tool ? '' : 'grab'; });

    svg.querySelectorAll('[data-base]').forEach((p) => { p.style.display = removedTile(...p.getAttribute('data-base').split(',').map(Number)) ? 'none' : ''; }); // plain board tiles an organiser has deleted
    const colours = map.tileColours || {};
    const shownColour = (col, row) => (window.fogCovers && window.fogCovers(col, row) ? '' : colours[col + ',' + row] || ''); // players can't see a tile's colour under fog
    svg.querySelectorAll('[data-base]').forEach((h) => { const [c, r] = h.getAttribute('data-base').split(',').map(Number); h.style.fill = shownColour(c, r); });
    tileLayer.textContent = '';
    map.tiles.forEach((t) => {
      const { x, y, points } = hexAt(t.col, t.row);
      const g = make('g', { 'data-kind': 'tile', 'data-id': t.id });
      g.appendChild(make('polygon', { class: 'hex-shadow', points: corners(x, y + 3, SIZE - GAP) }));
      const hexShape = make('polygon', { class: 'hex', points });
      if (shownColour(t.col, t.row)) hexShape.style.fill = shownColour(t.col, t.row);
      g.appendChild(hexShape);
      tileLayer.appendChild(g);
    });

    lineLayer.textContent = '';
    const shownLines = organiser && viewing() ? map.lines.filter((l) => l.team === viewing() || l.team === 'all') : map.lines; // in a team viewer, only that team's lines (and the black public ones)
    shownLines.forEach((l) => {
      const g = make('g', { 'data-kind': 'line', 'data-id': l.id });
      g.appendChild(make('line', { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, stroke: colourOf(l.team), 'stroke-width': LINE_WIDTH, 'stroke-linecap': 'round', opacity: 0.95, 'pointer-events': 'none' }));
      g.appendChild(make('line', { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, stroke: 'transparent', 'stroke-width': 26, 'stroke-linecap': 'round', 'pointer-events': organiser ? 'stroke' : 'none' }));
      lineLayer.appendChild(g);
    });

    fogLayer.textContent = '';
    defs.querySelectorAll('clipPath[id^="fogclip-"]').forEach((c) => c.remove());
    const shown = (organiser ? (viewing() ? map.fog.filter((f) => f.team === viewing()) : []) : map.fog).slice(); // organisers only see fog inside a team viewer
    if (!organiser && !TEAM_IDS.includes(String(me.team))) { // until someone has joined a team with its password, every tile is under fog; team tiles get no cloud of their own, only the edges that neighbouring clouds overlap
      const cells = tiles.filter((t) => !removedTile(t.col, t.row)).map((t) => [t.col, t.row]).concat(map.tiles.map((t) => [t.col, t.row]));
      shown.length = 0;
      cells.forEach(([col, row], i) => shown.push({ id: 'cover-' + col + '-' + row, team: '', cover: true, style: 0, col, row }));
    }
    // in a full cover the four team tiles stay clear: the clouds of their neighbours may only lap over their edges
    defs.querySelectorAll('#fog-hole').forEach((m) => m.remove());
    if (shown.some((f) => f.cover)) {
      const hole = make('mask', { id: 'fog-hole', maskUnits: 'userSpaceOnUse', x: -3000, y: -3000, width: 9000, height: 9000 });
      hole.appendChild(make('rect', { x: -3000, y: -3000, width: 9000, height: 9000, fill: '#fff' }));
      TEAM_IDS.forEach((t, i) => {
        const p = homePosition(i, map.homes);
        if (p) { const { x, y } = hexAt(p.col, p.row); hole.appendChild(make('polygon', { points: corners(x, y, SIZE - 9), fill: '#000' })); }
      });
      defs.appendChild(hole);
      fogLayer.setAttribute('mask', 'url(#fog-hole)');
    } else fogLayer.removeAttribute('mask');
    // faint borders between fogged tiles (only where the neighbour is fogged too), so the tile layout still shows through the mist; what is on the tiles stays hidden
    fogLines.textContent = '';
    const at = new Set(shown.map((f) => { const c = hexAt(f.col, f.row); return Math.round(c.x) + ',' + Math.round(c.y); }));
    shown.forEach((f) => {
      const { x, y } = hexAt(f.col, f.row);
      const R = SIZE - GAP, step = Math.sqrt(3) * SIZE;
      for (let i = 0; i < 6; i++) {
        const mid = (60 * i + 30) * Math.PI / 180;
        if (!at.has(Math.round(x + Math.cos(mid) * step) + ',' + Math.round(y + Math.sin(mid) * step))) continue;
        const a = (60 * i) * Math.PI / 180, b = (60 * (i + 1)) * Math.PI / 180;
        fogLines.appendChild(make('line', { x1: x + Math.cos(a) * R, y1: y + Math.sin(a) * R, x2: x + Math.cos(b) * R, y2: y + Math.sin(b) * R, stroke: '#8f9397', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.4 }));
      }
    });
    shown.forEach((f) => {
      const g = cloud(f, organiser);
      fogLayer.appendChild(g);
    });
    updatePanel();
  }

  // ---------- talking to the server ----------
  // The board is drawn once, when both the map and who you are have arrived, so the default Zulrah and Vorkath tiles never flash up first
  let mapArrived = false;
  let meArrived = false;
  function reveal() {
    if (!mapArrived || !meArrived) return;
    render();
    layout();
    bossLayer.style.visibility = homeLayer.style.visibility = '';
  }
  async function load() {
    try {
      const response = (await (window.takeEarly && window.takeEarly('/api/map'))) || await fetch('/api/map', { cache: 'no-store' });
      if (!response.ok) throw new Error('map');
      const data = await response.json();
      const key = JSON.stringify(data);
      if (key === load.last) return;
      load.last = key;
      map = data;
      if (mapArrived && meArrived) render();
    } catch (e) { /* try again next time */ }
    if (!mapArrived) { mapArrived = true; reveal(); }
  }

  let noteTimer;
  function tell(text) {
    note.textContent = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note.textContent = ''; }, 5000);
  }

  async function act(body) {
    try {
      const response = await fetch('/api/map', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { tell(data.error || 'Something went wrong.'); return; }
      load.last = JSON.stringify(data);
      map = data;
      render();
    } catch (e) {
      tell('Could not save that. Try again.');
    }
  }

  // ---------- placing things ----------
  const ghost = make('polygon', { fill: 'rgba(255, 255, 0, .25)', stroke: '#ffff00', 'stroke-width': 3, 'stroke-dasharray': '6 4' });
  ghost.setAttribute('visibility', 'hidden');
  overlay.appendChild(ghost);
  const showGhost = (cell, ok) => {
    if (!cell) { ghost.setAttribute('visibility', 'hidden'); return; }
    ghost.setAttribute('points', hexAt(cell.col, cell.row).points);
    ghost.setAttribute('fill', ok ? 'rgba(255, 255, 0, .25)' : 'rgba(255, 60, 60, .3)');
    ghost.setAttribute('stroke', ok ? '#ffff00' : '#ff6b6b');
    ghost.setAttribute('visibility', 'visible');
  };

  // Is it fine to drop this kind of thing here?
  function allowed(kind, cell) {
    if (!cell) return false;
    if (kind === 'blank') return !hasTile(cell.col, cell.row);
    if (kind === 'fog') return Boolean(viewing()) && hasTile(cell.col, cell.row) && !map.fog.some((f) => f.team === viewing() && f.col === cell.col && f.row === cell.row);
    if (kind === 'newhome') return !hasTile(cell.col, cell.row);
    if (kind.startsWith('boss:')) { // boss tiles only go onto a blank tile (or back onto their own)
      const here = bossAt(cell.col, cell.row);
      return here === kind.slice(5) || emptyTile(cell.col, cell.row);
    }
    if (kind.startsWith('home:')) {
      const own = homeAt(cell.col, cell.row) === kind.slice(5);
      return own || !hasTile(cell.col, cell.row);
    }
    return false;
  }

  function place(kind, cell) {
    showGhost(null);
    if (!allowed(kind, cell)) {
      if (kind === 'fog' && !viewing()) tell('Pick a team viewer first: fog is placed for one team at a time.');
      else if (kind.startsWith('boss:') && cell) tell('Boss tiles only go onto a blank tile.');
      else if (cell) tell(kind === 'fog' ? 'Fog goes on an existing tile.' : 'That spot is taken.');
      return;
    }
    if (kind === 'blank') return act({ action: 'addTile', col: cell.col, row: cell.row });
    if (kind.startsWith('boss:')) {
      const id = kind.slice(5);
      const here = bossPosition(id, map.bosses);
      if (here && here.col === cell.col && here.row === cell.row) return; // dropped back where it was
      if (here) return act({ action: 'cloneBoss', of: id, col: cell.col, row: cell.row }); // already on the board: this makes another copy, with its own submissions
      return act({ action: 'placeBoss', boss: id, col: cell.col, row: cell.row });
    }
    if (kind === 'fog') return act({ action: 'addFog', team: viewing(), col: cell.col, row: cell.row });
    let team = kind.slice(5);
    if (kind === 'newhome') { // a new team tile: the team you are viewing as if it isn't on the board, otherwise the first team that is missing
      const missing = TEAM_IDS.filter((t) => !homePosition(Number(t) - 1, map.homes));
      if (!missing.length) return tell('All four team tiles are already on the board. Right click one to change its colour, or delete one first.');
      team = missing.includes(viewing()) ? viewing() : missing[0];
    }
    const current = homePosition(Number(team) - 1, map.homes);
    if (current && current.col === cell.col && current.row === cell.row) return; // dropped back where it was
    return act({ action: 'setHome', team, col: cell.col, row: cell.row });
  }

  // Dragging out of the side panel onto the board
  svg.addEventListener('dragover', (e) => {
    if (!dragKind) return;
    e.preventDefault();
    const cell = snap(toSvg(e));
    showGhost(cell, allowed(dragKind, cell));
  });
  svg.addEventListener('dragleave', () => showGhost(null));
  svg.addEventListener('drop', (e) => {
    if (!dragKind) return;
    e.preventDefault();
    const kind = dragKind;
    dragKind = null;
    place(kind, snap(toSvg(e)));
  });

  // Moving a team tile that is already on the board, and drawing lines (left mouse button)
  let movingHome = null;
  let drawing = null;
  const previewLine = make('line', { 'stroke-width': LINE_WIDTH, 'stroke-linecap': 'round', opacity: 0.7 });
  previewLine.setAttribute('visibility', 'hidden');
  overlay.appendChild(previewLine);

  // Fog of war can be painted: hold the mouse down and drag over tiles. Tiles without fog get it, tiles that already have it lose it;
  // everything touched is saved in one go when you let go
  let painting = null;
  function paintAt(p) {
    const cell = snap(p);
    if (!cell || !hasTile(cell.col, cell.row)) return;
    const key = cell.col + ',' + cell.row;
    if (painting.cells.has(key)) return; // each tile is only touched once per drag
    const existing = map.fog.find((f) => f.team === painting.team && f.col === cell.col && f.row === cell.row);
    const mark = make('polygon', { points: hexAt(cell.col, cell.row).points, fill: existing ? 'rgba(255, 70, 70, .45)' : 'rgba(255, 244, 214, .6)', stroke: existing ? '#ff6b6b' : '#dccb9f', 'stroke-width': 3 });
    overlay.appendChild(mark);
    painting.cells.set(key, { col: cell.col, row: cell.row, mark, removeId: existing ? existing.id : null });
  }
  function paintTo(p) {
    const from = painting.last;
    const steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 12)); // don't skip tiles when the mouse moves fast
    for (let i = 1; i <= steps; i++) paintAt({ x: from.x + ((p.x - from.x) * i) / steps, y: from.y + ((p.y - from.y) * i) / steps });
    painting.last = p;
  }
  let justPainted = false;

  svg.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !me.isOrganiser) return;
    const p = toSvg(e);
    if (tool === 'place:fog') {
      e.preventDefault();
      if (!viewing()) return tell('Pick a team viewer first: fog is placed for one team at a time.');
      painting = { cells: new Map(), last: p, team: viewing() };
      fogQuality(true);
      paintAt(p);
      return;
    }
    if (tool === 'draw' || tool === 'drawall') {
      e.preventDefault();
      if (tool === 'draw' && !viewing()) return tell('Pick a team viewer first: lines are drawn in that team\'s colour.');
      drawing = { from: p, team: tool === 'drawall' ? 'all' : viewing() };
      previewLine.setAttribute('stroke', colourOf(drawing.team));
      previewLine.setAttribute('visibility', 'visible');
      previewLine.setAttribute('x1', p.x); previewLine.setAttribute('y1', p.y); previewLine.setAttribute('x2', p.x); previewLine.setAttribute('y2', p.y);
      return;
    }
    if (tool) return;
    const home = e.target.closest && e.target.closest('.team-home');
    if (home) {
      e.preventDefault();
      movingHome = 'home:' + home.getAttribute('data-team');
    }
  });
  window.addEventListener('mousemove', (e) => {
    if (painting) paintTo(toSvg(e));
    else if (drawing) {
      const p = toSvg(e);
      previewLine.setAttribute('x2', p.x);
      previewLine.setAttribute('y2', p.y);
    } else if (movingHome) {
      const cell = snap(toSvg(e));
      showGhost(cell, allowed(movingHome, cell));
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button !== 0) return;
    if (painting) {
      const { cells, team } = painting;
      painting = null;
      fogQuality(false);
      justPainted = true;
      setTimeout(() => { justPainted = false; }, 0);
      const list = [...cells.values()];
      list.forEach((c) => c.mark.remove());
      if (list.length) act({ action: 'addFogMany', team, cells: list.filter((c) => !c.removeId).map(({ col, row }) => ({ col, row })), remove: list.filter((c) => c.removeId).map((c) => c.removeId) });
    } else if (drawing) {
      const { from, team } = drawing;
      const to = toSvg(e);
      drawing = null;
      previewLine.setAttribute('visibility', 'hidden');
      if (Math.hypot(to.x - from.x, to.y - from.y) > 8) act({ action: 'addLine', team, x1: from.x, y1: from.y, x2: to.x, y2: to.y });
    } else if (movingHome) {
      const kind = movingHome;
      movingHome = null;
      place(kind, snap(toSvg(e)));
    }
  });

  // A tile or cloud picked up from the panel: the ghost follows the mouse, a click places it
  const placing = () => (tool && tool.startsWith('place:') ? tool.slice(6) : null);
  svg.addEventListener('mousemove', (e) => {
    const kind = placing();
    if (!kind || !me.isOrganiser) return;
    const cell = snap(toSvg(e));
    showGhost(cell, allowed(kind, cell));
  });
  svg.addEventListener('mouseleave', () => { if (placing()) showGhost(null); });
  svg.addEventListener('click', (e) => {
    const kind = placing();
    if (kind === 'fog') { if (!justPainted && !viewing()) tell('Pick a team viewer first: fog is placed for one team at a time.'); return; } // fog is placed by pressing and dragging (above)
    if (kind && me.isOrganiser) { place(kind, snap(toSvg(e))); return; }
  });

  // Eraser: click a line to remove it
  svg.addEventListener('click', (e) => {
    if (tool !== 'erase' || !me.isOrganiser) return;
    const line = e.target.closest && e.target.closest('[data-kind="line"]');
    if (line) act({ action: 'delLine', id: line.getAttribute('data-id') });
  });

  // Change a team tile into another team's (if that team's tile is already out, the two swap places)
  function changeColour(from, to) {
    const homes = {};
    TEAM_IDS.forEach((t, i) => { homes[t] = homePosition(i, map.homes); });
    const mine = homes[from];
    homes[from] = homes[to];
    homes[to] = mine;
    act({ action: 'setHomes', homes });
  }

  window.removeBossTile = (id) => act({ action: 'removeBoss', boss: id });

  // ---------- right click: delete, and change a team tile's colour ----------
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.hidden = true;
  document.body.appendChild(menu);
  const closeMenu = () => { menu.hidden = true; };
  window.mapOrganiser = () => Boolean(me.isOrganiser);
  // Is this tile under fog for the person looking? (players can't see what teams have done on a fogged tile)
  window.fogCovers = (col, row) => {
    if (me.isOrganiser) return false;
    if (!TEAM_IDS.includes(String(me.team))) return true; // nobody on a team yet: the whole board is under fog
    return (map.fog || []).some((f) => f.col === col && f.row === row);
  };
  window.modFogOption = (id) => {
    if (me.isOrganiser || !me.reviewTeam) return null;
    const at = bossPosition(id, map.bosses);
    if (!at || map.fog.some((f) => f.team === me.reviewTeam && f.col === at.col && f.row === at.row)) return null;
    return ['Add fog of war', () => act({ action: 'addFog', col: at.col, row: at.row, team: me.reviewTeam }), colourOf(me.reviewTeam)];
  };
  // Moderators: right click their own team's fog to clear it, or an unfogged tile to add fog, so tiles can be unlocked when no coordinator is online
  function modMenu(e) {
    const team = me.reviewTeam;
    if (e.target.closest('.boss-tile, .team-home')) return; // those have their own menus
    const fogEl = e.target.closest('[data-kind="fog"]');
    let title; let option;
    if (fogEl) {
      title = 'Fog of war';
      option = ['Clear fog', () => act({ action: 'delFog', id: fogEl.getAttribute('data-id') })];
    } else {
      const cell = snap(toSvg(e));
      if (!cell || !hasTile(cell.col, cell.row) || map.fog.some((f) => f.team === team && f.col === cell.col && f.row === cell.row)) return;
      title = 'Tile';
      option = ['Add fog of war', () => act({ action: 'addFog', col: cell.col, row: cell.row, team }), colourOf(team)];
    }
    e.preventDefault();
    menu.textContent = '';
    const head = document.createElement('div');
    head.className = 'menu-title';
    head.textContent = title;
    menu.appendChild(head);
    [option, ['Cancel', () => {}]].forEach(([label, action, colour]) => {
      const row = document.createElement('button');
      row.className = 'menu-row';
      row.textContent = label;
      if (colour) row.style.borderLeft = '6px solid ' + colour;
      row.addEventListener('click', () => { closeMenu(); action(); });
      menu.appendChild(row);
    });
    menu.hidden = false;
    menu.style.left = Math.max(0, Math.min(e.clientX, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(e.clientY, innerHeight - menu.offsetHeight)) + 'px';
  }
  svg.addEventListener('contextmenu', (e) => {
    if (!me.isOrganiser) { if (me.reviewTeam) modMenu(e); return; } // everyone else gets the browser's normal menu (moderators get the small fog menu)
    let el = e.target.closest && e.target.closest('[data-kind], .team-home');
    let spot = null; // a plain board hexagon (not one of the added ones)
    if (!el) {
      const base = e.target.closest && e.target.closest('[data-base]');
      if (!base) return;
      const [col, row] = base.getAttribute('data-base').split(',').map(Number);
      if (!emptyTile(col, row)) return; // boss tiles and team tiles have their own menus
      spot = { col, row };
    }
    if (el && el.getAttribute('data-kind') === 'fog') { // a line under the fog wins over the fog, so it can still be deleted
      const line = document.elementsFromPoint(e.clientX, e.clientY).map((n) => n.closest && n.closest('[data-kind="line"]')).find(Boolean);
      if (line) el = line;
    }
    e.preventDefault();
    let title; let remove; const extra = [];
    const PALETTE = ['#b8352b', '#d9822b', '#d6c23a', '#3f9a4a', '#2f9a9a', '#3a6fc4', '#7b4bb3', '#d070a8', '#e8e8e8', '#1a1a1a'];
    const colourItem = (col, row) => ['__swatches', PALETTE.map((c) => [c, () => act({ action: 'setTileColour', col, row, colour: c })]).concat((map.tileColours || {})[col + ',' + row] ? [['', () => act({ action: 'setTileColour', col, row, colour: '' })]] : [])];
    const addFogItem = (col, row) => ['Add fog of war', () => (viewing() ? act({ action: 'addFog', col, row, team: viewing() }) : tell('Pick a team viewer first: fog is placed for one team at a time.')), viewing() ? colourOf(viewing()) : null];
    if (spot) {
      title = 'Tile';
      remove = () => act({ action: 'delBase', col: spot.col, row: spot.row });
      extra.push(addFogItem(spot.col, spot.row), colourItem(spot.col, spot.row));
    } else if (el.classList.contains('team-home')) {
      const team = el.getAttribute('data-team');
      title = 'Team ' + team + ' tile';
      remove = () => act({ action: 'delHome', team });
      TEAM_IDS.filter((t) => t !== team).forEach((to) => extra.push(['Change to Team ' + to + ' colour', () => changeColour(team, to), colourOf(to)]));
    } else {
      const kind = el.getAttribute('data-kind');
      const id = el.getAttribute('data-id');
      title = { tile: 'Blank tile', fog: 'Fog of war', line: 'Line' }[kind];
      remove = () => act({ action: { tile: 'delTile', fog: 'delFog', line: 'delLine' }[kind], id });
      if (kind === 'tile') { // a blank tile can be fogged straight from its menu, without picking the fog tool
        const tile = map.tiles.find((t) => t.id === id);
        if (tile) extra.push(addFogItem(tile.col, tile.row), colourItem(tile.col, tile.row));
      }
    }
    menu.textContent = '';
    const head = document.createElement('div');
    head.className = 'menu-title';
    head.textContent = title;
    menu.appendChild(head);
    [...extra, ['Delete', remove], ['Cancel', () => {}]].forEach(([label, action, colour]) => {
      if (label === '__swatches') { // a row of colour squares: colour this blank tile for everyone
        const holder = document.createElement('div');
        holder.className = 'menu-swatches';
        action.forEach(([c, go]) => {
          const b = document.createElement('button');
          b.className = 'swatch' + (c ? '' : ' clear');
          b.title = c ? 'Colour the tile' : 'Clear the colour';
          if (c) b.style.background = c; else b.textContent = 'x';
          b.addEventListener('click', () => { closeMenu(); go(); });
          holder.appendChild(b);
        });
        menu.appendChild(holder);
        return;
      }
      const row = document.createElement('button');
      row.className = 'menu-row';
      row.textContent = label;
      if (colour) row.style.borderLeft = '6px solid ' + colour;
      row.addEventListener('click', () => { closeMenu(); action(); });
      menu.appendChild(row);
    });
    menu.hidden = false;
    menu.style.left = Math.max(0, Math.min(e.clientX, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(e.clientY, innerHeight - menu.offsetHeight)) + 'px';
  });
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenu(); setTool(null); } });

  // ---------- the side panel (organisers only) ----------
  const panel = document.createElement('div');
  panel.className = 'map-tools';
  panel.hidden = true;
  const note = document.createElement('p');
  note.className = 'map-note';
  const hex = (fill, stroke) => '<svg viewBox="0 0 40 36" width="40" height="36"><polygon points="10,2 30,2 39,18 30,34 10,34 1,18" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  const cloudIcon = () => // the fog tool: a puff of mist, exaggerated so it reads at a glance
    '<svg viewBox="0 0 40 36" width="40" height="36"><defs><filter id="fog-icon" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="5" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="7" xChannelSelector="R" yChannelSelector="G" result="r"/>' +
    '<feGaussianBlur in="r" stdDeviation="1.1" result="s"/><feTurbulence type="fractalNoise" baseFrequency="0.1" numOctaves="3" seed="11" result="m"/>' +
    '<feColorMatrix in="m" type="matrix" values="0.9 0 0 0 0.45  0.9 0 0 0 0.45  0.9 0 0 0 0.48  0 0 0 0 1" result="g"/><feBlend in="g" in2="s" mode="multiply" result="b"/><feComposite in="b" in2="s" operator="in"/></filter></defs>' +
    '<g filter="url(#fog-icon)" fill="#f2f2f4"><ellipse cx="20" cy="19" rx="16" ry="9"/><circle cx="12" cy="17" r="7.5"/><circle cx="22" cy="13" r="8"/><circle cx="29" cy="19" r="7"/><circle cx="16" cy="23" r="6.5"/><circle cx="26" cy="24" r="5.5"/></g></svg>';
  const pencilIcon = (fill) => '<svg viewBox="0 0 16 16" width="36" height="36" shape-rendering="crispEdges" style="image-rendering:pixelated"><rect x="12" y="1" width="2" height="1" fill="#000"/><rect x="11" y="2" width="1" height="1" fill="#000"/><rect x="12" y="2" width="2" height="1" fill="#f0a8b8"/><rect x="14" y="2" width="1" height="1" fill="#000"/><rect x="11" y="3" width="1" height="1" fill="#000"/><rect x="12" y="3" width="2" height="1" fill="#f0a8b8"/><rect x="14" y="3" width="1" height="1" fill="#000"/><rect x="10" y="4" width="1" height="1" fill="#000"/><rect x="11" y="4" width="1" height="1" fill="#f0a8b8"/><rect data-body="1" x="12" y="4" width="1" height="1" fill="' + fill + '"/><rect x="13" y="4" width="1" height="1" fill="#000"/><rect x="9" y="5" width="1" height="1" fill="#000"/><rect data-body="1" x="10" y="5" width="2" height="1" fill="' + fill + '"/><rect x="12" y="5" width="1" height="1" fill="#000"/><rect x="8" y="6" width="1" height="1" fill="#000"/><rect data-body="1" x="9" y="6" width="2" height="1" fill="' + fill + '"/><rect x="11" y="6" width="1" height="1" fill="#000"/><rect x="7" y="7" width="1" height="1" fill="#000"/><rect data-body="1" x="8" y="7" width="2" height="1" fill="' + fill + '"/><rect x="10" y="7" width="1" height="1" fill="#000"/><rect x="6" y="8" width="1" height="1" fill="#000"/><rect data-body="1" x="7" y="8" width="2" height="1" fill="' + fill + '"/><rect x="9" y="8" width="1" height="1" fill="#000"/><rect x="5" y="9" width="1" height="1" fill="#000"/><rect data-body="1" x="6" y="9" width="2" height="1" fill="' + fill + '"/><rect x="8" y="9" width="1" height="1" fill="#000"/><rect x="3" y="10" width="2" height="1" fill="#000"/><rect data-body="1" x="5" y="10" width="2" height="1" fill="' + fill + '"/><rect x="7" y="10" width="1" height="1" fill="#000"/><rect x="2" y="11" width="1" height="1" fill="#000"/><rect x="3" y="11" width="1" height="1" fill="#d9b37a"/><rect data-body="1" x="4" y="11" width="2" height="1" fill="' + fill + '"/><rect x="6" y="11" width="1" height="1" fill="#000"/><rect x="2" y="12" width="1" height="1" fill="#000"/><rect x="3" y="12" width="2" height="1" fill="#d9b37a"/><rect x="5" y="12" width="1" height="1" fill="#000"/><rect x="1" y="13" width="1" height="1" fill="#000"/><rect x="2" y="13" width="1" height="1" fill="#3a2f1c"/><rect x="3" y="13" width="1" height="1" fill="#d9b37a"/><rect x="4" y="13" width="1" height="1" fill="#000"/><rect x="2" y="14" width="2" height="1" fill="#000"/></svg>';
  const eraserIcon = '<svg viewBox="0 0 16 16" width="36" height="36" shape-rendering="crispEdges" style="image-rendering:pixelated"><rect x="6" y="5" width="7" height="1" fill="#000"/><rect x="5" y="6" width="1" height="1" fill="#000"/><rect x="6" y="6" width="4" height="1" fill="#f0a8b8"/><rect x="10" y="6" width="3" height="1" fill="#fff"/><rect x="13" y="6" width="1" height="1" fill="#000"/><rect x="4" y="7" width="1" height="1" fill="#000"/><rect x="5" y="7" width="4" height="1" fill="#f0a8b8"/><rect x="9" y="7" width="3" height="1" fill="#fff"/><rect x="12" y="7" width="1" height="1" fill="#000"/><rect x="3" y="8" width="1" height="1" fill="#000"/><rect x="4" y="8" width="4" height="1" fill="#f0a8b8"/><rect x="8" y="8" width="3" height="1" fill="#fff"/><rect x="11" y="8" width="1" height="1" fill="#000"/><rect x="2" y="9" width="1" height="1" fill="#000"/><rect x="3" y="9" width="4" height="1" fill="#f0a8b8"/><rect x="7" y="9" width="3" height="1" fill="#fff"/><rect x="10" y="9" width="1" height="1" fill="#000"/><rect x="2" y="10" width="1" height="1" fill="#000"/><rect x="3" y="10" width="3" height="1" fill="#f0a8b8"/><rect x="6" y="10" width="3" height="1" fill="#fff"/><rect x="9" y="10" width="1" height="1" fill="#000"/><rect x="2" y="11" width="1" height="1" fill="#000"/><rect x="3" y="11" width="2" height="1" fill="#f0a8b8"/><rect x="5" y="11" width="3" height="1" fill="#fff"/><rect x="8" y="11" width="1" height="1" fill="#000"/><rect x="2" y="12" width="1" height="1" fill="#000"/><rect x="3" y="12" width="1" height="1" fill="#f0a8b8"/><rect x="4" y="12" width="3" height="1" fill="#fff"/><rect x="7" y="12" width="1" height="1" fill="#000"/><rect x="3" y="13" width="4" height="1" fill="#000"/></svg>';

  const draggable = (label, icon, kind) => {
    const item = document.createElement('div');
    item.className = 'map-tool';
    item.innerHTML = icon;
    item.append(label);
    item.draggable = true;
    item.addEventListener('dragstart', (e) => {
      if (item.classList.contains('off')) { e.preventDefault(); tell('Pick a team viewer first: fog is placed for one team at a time.'); return; }
      dragKind = kind;
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('text/plain', kind);
    });
    item.addEventListener('dragend', () => { dragKind = null; showGhost(null); });
    // Or click it to pick it up, then click on the board to place it (click it again, or press Escape, to put it down)
    item.dataset.tool = 'place:' + kind;
    item.addEventListener('click', () => setTool(tool === 'place:' + kind ? null : 'place:' + kind));
    panel.appendChild(item);
    return item;
  };
  const toggle = (label, icon, name) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'map-tool';
    item.innerHTML = icon;
    item.append(label);
    item.addEventListener('click', () => {
      if (item.classList.contains('off')) return tell('Pick a team viewer first: lines are drawn and erased in that team\'s colour.');
      setTool(tool === name ? null : name);
    });
    item.dataset.tool = name;
    panel.appendChild(item);
    return item;
  };
  function setTool(name) {
    tool = name;
    svg.style.cursor = name === 'erase' ? 'pointer' : name ? 'crosshair' : '';
    showGhost(null);
    document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === name));
    if (name === 'draw' && !viewing()) tell('Pick a team viewer first: lines are drawn in that team\'s colour.');
    if (name === 'place:fog' && !viewing()) tell('Pick a team viewer first: fog is placed for one team at a time.');
    render();
  }

  const title = document.createElement('div');
  title.className = 'map-tools-title';
  title.textContent = 'Map tools';
  panel.appendChild(title);
  const blankItem = draggable('Blank tile', hex('#3b3b3b', '#8f8f8f'), 'blank');
  const fogItem = draggable('Fog of war', cloudIcon(), 'fog');
  const quartered = () => '<svg viewBox="0 0 40 36" width="40" height="36"><defs><clipPath id="team-icon-clip"><polygon points="10,2 30,2 39,18 30,34 10,34 1,18"/></clipPath></defs><g clip-path="url(#team-icon-clip)">' +
    [['1', 0, 0], ['2', 20, 0], ['3', 0, 18], ['4', 20, 18]].map(([t, x, y]) => '<rect x="' + x + '" y="' + y + '" width="20" height="18" fill="' + colourOf(t) + '"/>').join('') +
    '</g><polygon points="10,2 30,2 39,18 30,34 10,34 1,18" fill="none" stroke="#e8e8e8" stroke-width="2" stroke-linejoin="round"/></svg>'; // red, blue, green and purple quarters: the team tile can be any of the four colours
  draggable('Team tile', quartered(), 'newhome');
  const drawItem = toggle('Draw line', pencilIcon('#8f8f8f'), 'draw');
  const publicItem = toggle('Black line', pencilIcon('#555'), 'drawall'); // a black line every team can see
  const eraserItem = toggle('Eraser', eraserIcon, 'erase');
  const hint = document.createElement('p');
  hint.className = 'map-hint';
  hint.textContent = 'Drag a tile onto the board, or click it and then click the board. Right click anything you placed to delete it. Fog and lines use the team viewer you are in.';
  panel.append(hint, note);

  function updatePanel() {
    if (typeof markPlaced === 'function') markPlaced();
    const team = viewing();
    const colour = team ? colourOf(team) : '#8f8f8f';
    drawItem.querySelectorAll('[data-body]').forEach((r) => r.setAttribute('fill', colour));
    fogItem.classList.toggle('off', !team);
    drawItem.classList.toggle('off', !team); // line tools need a team viewer
    eraserItem.classList.toggle('off', !team);
    if (!team && (tool === 'draw' || tool === 'erase')) setTool(null);
  }


  // ---------- the Boss tiles tab (organisers only) ----------
  // A big hexagon button to the right of the board opens a panel with every boss, grouped like the wiki's Bossing Ladder.
  // Drag a boss onto a blank tile (or click it, then click a blank tile). Right click a boss tile on the board to take it off.
  // ---------- the Boss tiles and Skilling tiles tabs (organisers only) ----------
  const tabs = [];
  function buildTab(cfg) {
  const bossButton = document.createElement('button');
    bossButton.type = 'button';
    bossButton.className = 'boss-tab-button';
    bossButton.hidden = true;
    bossButton.innerHTML = '<span><img src="' + cfg.icon + '" alt=""><b style="font-weight:normal">' + cfg.title + '</b></span>';
    const bossTab = document.createElement('aside');
    bossTab.className = 'boss-tab';
    bossTab.hidden = true;
    const tabHead = document.createElement('div');
    tabHead.className = 'boss-tab-head';
    const tabTitle = document.createElement('span');
    tabTitle.textContent = cfg.title;
    const tabClose = document.createElement('button');
    tabClose.type = 'button';
    tabClose.textContent = 'Close';
    tabHead.append(tabTitle, tabClose);
    const tabHint = document.createElement('p');
    tabHint.className = 'boss-tab-hint';
    tabHint.textContent = cfg.hint;
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = cfg.search;
    const tabBody = document.createElement('div');
    bossTab.append(tabHead, tabHint, search, tabBody);
    const bossCards = [];
    const tierSections = [];
    cfg.sections.forEach(([sectionTitle, tier]) => {
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      heading.textContent = sectionTitle;
      const grid = document.createElement('div');
      grid.className = 'boss-grid';
      section.append(heading, grid);
      tabBody.appendChild(section);
      tierSections.push(section);
      Object.entries(BOSSES).filter(([, b]) => b.tier === tier).forEach(([id, b]) => makeCard(id, b, grid));
    });
    // custom tiles added with a right click on the panel's blank space
    const customSection = document.createElement('section');
    const customHeading = document.createElement('h3');
    customHeading.textContent = 'Custom tiles';
    const customGrid = document.createElement('div');
    customGrid.className = 'boss-grid';
    customSection.append(customHeading, customGrid);
    tabBody.appendChild(customSection);
    tierSections.push(customSection);
    function renderCustoms() {
      for (let i = bossCards.length - 1; i >= 0; i--) if (BOSSES[bossCards[i].id] && BOSSES[bossCards[i].id].custom || !BOSSES[bossCards[i].id]) bossCards.splice(i, 1);
      customGrid.textContent = '';
      Object.entries(BOSSES).filter(([, b]) => b.custom && !b.clone && b.tab === cfg.key).forEach(([id, b]) => makeCard(id, b, customGrid));
      customSection.hidden = !customGrid.children.length;
      markPlaced();
    }
    bossTab.addEventListener('contextmenu', (e) => { // right click the blank space for the menu
      if (!me.isOrganiser || e.target.closest('.boss-card') || e.target.closest('input')) return;
      e.preventDefault();
      menu.textContent = '';
      const add = document.createElement('button');
      add.className = 'menu-row';
      add.textContent = 'Add custom tile';
      add.addEventListener('click', () => {
        closeMenu();
        const text = window.prompt('What is this custom tile called?', '');
        if (text !== null) act({ action: 'addCustom', tab: cfg.key, name: text });
      });
      menu.appendChild(add);
      menu.hidden = false;
      menu.style.left = Math.max(0, Math.min(e.clientX, innerWidth - menu.offsetWidth)) + 'px';
      menu.style.top = Math.max(0, Math.min(e.clientY, innerHeight - menu.offsetHeight)) + 'px';
    });
    // (one tile's card in the panel)
    function makeCard(id, b, grid) {
        const card = document.createElement('div');
        card.className = 'boss-card';
        card.draggable = true;
        card.dataset.tool = 'place:boss:' + id;
        card.dataset.name = b.name.toLowerCase();
        const hexPic = document.createElement('div');
        hexPic.className = 'boss-hex' + (b.skill ? ' skill' : '');
        if (b.tileSize) hexPic.style.backgroundSize = Math.round(b.tileSize[0] * Math.min(1.6, 62 / b.tileSize[0], 52 / b.tileSize[1])) + 'px ' + Math.round(b.tileSize[1] * Math.min(1.6, 62 / b.tileSize[0], 52 / b.tileSize[1])) + 'px';
        hexPic.style.backgroundImage = 'url("' + WIKI + b.tileImage + '")';
        const name = document.createElement('div');
        name.className = 'boss-card-name';
        name.textContent = b.name || '[Insert text here]';
        if (b.challenge && !b.custom) name.dataset.challenge = id;
        card.append(hexPic, name);
        card.addEventListener('dragstart', (e) => {
          dragKind = 'boss:' + id;
          e.dataTransfer.effectAllowed = 'copy';
          e.dataTransfer.setData('text/plain', dragKind);
        });
        if (b.challenge) card.addEventListener('contextmenu', (e) => { // right click a challenge tile in the panel to name it
        if (!me.isOrganiser) return;
        e.preventDefault();
        menu.textContent = '';
        const title = document.createElement('div');
        title.className = 'menu-title';
        title.textContent = b.name || '[Insert text here]';
        const row = document.createElement('button');
        row.className = 'menu-row';
        row.textContent = 'Rename challenge tile';
        row.addEventListener('click', () => { closeMenu(); window.renameChallenge(id); });
        const cancel = document.createElement('button');
        cancel.className = 'menu-row';
        cancel.textContent = 'Cancel';
        cancel.addEventListener('click', closeMenu);
        menu.append(title, row);
        if (b.custom) {
          const del = document.createElement('button');
          del.className = 'menu-row';
          del.textContent = 'Delete custom tile';
          del.addEventListener('click', () => { closeMenu(); act({ action: 'delCustom', boss: id }); });
          menu.appendChild(del);
        }
        menu.appendChild(cancel);
        menu.hidden = false;
        menu.style.left = Math.max(0, Math.min(e.clientX, innerWidth - menu.offsetWidth)) + 'px';
        menu.style.top = Math.max(0, Math.min(e.clientY, innerHeight - menu.offsetHeight)) + 'px';
      });
      card.addEventListener('dragend', () => { dragKind = null; showGhost(null); });
        card.addEventListener('click', () => setTool(tool === 'place:boss:' + id ? null : 'place:boss:' + id));
        grid.appendChild(card);
        bossCards.push({ id, card });
    }
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      tierSections.forEach((section) => {
        let any = false;
        section.querySelectorAll('.boss-card').forEach((c) => { const show = !q || c.dataset.name.includes(q); c.hidden = !show; any = any || show; });
        section.hidden = !any;
      });
    });
    function markPlaced() { // tiles that are already on the map are drawn dimmer
      bossCards.forEach(({ id, card }) => card.classList.toggle('placed', Boolean(bossPosition(id, map.bosses))));
    }
    function openBossTab(open) {
      if (open) tabs.forEach((t) => { if (t.tab !== bossTab) t.open(false); }); // only one panel at a time
      bossTab.hidden = !open;
      document.body.classList.toggle('boss-tab-open', tabs.some((t) => !t.tab.hidden));
      if (!open && tool && tool.startsWith('place:boss:')) setTool(null);
      layout();
    }
    bossButton.addEventListener('click', () => openBossTab(bossTab.hidden));
    tabClose.addEventListener('click', () => openBossTab(false));
    document.body.append(bossButton, bossTab);
    const made = { button: bossButton, tab: bossTab, open: openBossTab, markPlaced, renderCustoms };
    tabs.push(made);
    return made;
  }
  const bossTabs = buildTab({ key: 'boss', title: 'Boss tiles', icon: 'champions-cape.png', search: 'Search bosses', sections: BOSS_TIERS.map((t) => [t + ' tier', t]),
    hint: 'Drag a boss onto a blank tile on the map, or click a boss and then click a blank tile (a boss that is already on the board gets another copy, with its own submissions). Everyone sees it. Put fog on top to hide it from a team. Right click a boss tile on the map to remove it.' });
  const skillTabs = buildTab({ key: 'skill', title: 'Skilling tiles', icon: 'max-cape-pixel.png', search: 'Search skills', sections: [['Skills', 'Skilling']],
    hint: 'Drag a skill onto a blank tile on the map, or click a skill and then click a blank tile. Everyone sees it. Right click a skill tile on the map to remove it.' });
  const challengeTabs = buildTab({ key: 'challenge', title: 'Challenge tiles', icon: 'quest-cape.png', search: 'Search challenges', sections: [['Challenges', 'Challenge']],
    hint: 'Drag a challenge tile onto a blank tile on the map, or click one and then click a blank tile. Right click it on the map to name it (or remove it).' });
  const challengeButton = challengeTabs.button;
  window.renameChallenge = (id) => {
    const text = window.prompt('What is this challenge tile called? (leave empty to clear)', BOSSES[id].name || '');
    if (text !== null) act({ action: 'setName', boss: id, text });
  };
  const bossButton = bossTabs.button;
  const skillButton = skillTabs.button;
  const markPlaced = () => tabs.forEach((t) => t.markPlaced());

  // ---------- start ----------
  (document.querySelector('.board') || document.body).before(panel);
  // On wide screens the panel sits in the gap left of the board, just under the team viewer buttons
  function layout() {
    const board = document.querySelector('.board');
    const rect = board.getBoundingClientRect();
    const gap = rect.left;
    const fits = gap >= 150 + 24 && !panel.hidden;
    panel.classList.toggle('floating', fits);
    const top = (() => {
      const buttons = document.querySelector('.viewer-buttons');
      const below = buttons ? buttons.getBoundingClientRect().bottom + scrollY + 12 : 0;
      return Math.round(Math.max(rect.top + scrollY, below));
    })();
    if (!fits) { panel.style.left = panel.style.top = ''; } else {
      panel.style.left = Math.round((gap - 150) / 2 + scrollX) + 'px'; // centred in the gap
      panel.style.top = top + 'px';
    }
    // the big hexagon "Boss tiles" button sits in the gap on the right of the board
    const rightGap = document.documentElement.clientWidth - rect.right;
    const roomRight = rightGap >= 170 + 24 && !bossButton.hidden;
    bossButton.classList.toggle('floating', !bossButton.hidden); // always on the right of the map, never dropped to the bottom of the page
    bossButton.classList.toggle('small', !roomRight);
    skillButton.classList.toggle('floating', !skillButton.hidden);
    skillButton.classList.toggle('small', !roomRight);
    challengeButton.classList.toggle('floating', !challengeButton.hidden);
    challengeButton.classList.toggle('small', !roomRight);
    const step = roomRight ? 147 + 12 : 147 * 0.7 + 8; // the Skilling tiles button sits underneath
    if (roomRight) {
      bossButton.style.left = skillButton.style.left = challengeButton.style.left = Math.round(rect.right + (rightGap - 170) / 2 + scrollX) + 'px';
      bossButton.style.top = top + 'px';
      skillButton.style.top = (top + step) + 'px';
      challengeButton.style.top = (top + step * 2) + 'px';
    } else { // not enough room beside the map: smaller buttons tucked into the map's top right corner
      bossButton.style.left = skillButton.style.left = challengeButton.style.left = Math.round(rect.right - 170 * 0.7 - 10 + scrollX) + 'px';
      bossButton.style.top = Math.round(rect.top + scrollY + 10) + 'px';
      skillButton.style.top = Math.round(rect.top + scrollY + 10 + step) + 'px';
      challengeButton.style.top = Math.round(rect.top + scrollY + 10 + step * 2) + 'px';
    }
  }
  window.addEventListener('resize', layout);
  document.addEventListener('teamjoined', () => { load.last = ''; load(); }); // fog is revealed once a team's password has been entered
  document.addEventListener('viewteamchange', () => { if (mapArrived && meArrived) { render(); layout(); } });
  window.whoAmI.then((who) => {
    me = who;
    panel.hidden = !me.isOrganiser;
    bossButton.hidden = skillButton.hidden = challengeButton.hidden = !me.isOrganiser;
    meArrived = true;
    reveal();
    setTimeout(layout, 600); // once the viewer buttons are in place
  });
  bossLayer.style.visibility = homeLayer.style.visibility = 'hidden';
  load(); // start fetching the map straight away, alongside the login check
  setInterval(() => { if (!document.hidden && !dragKind && !drawing && !movingHome) load(); }, 15000);
  void blankItem;
})();
