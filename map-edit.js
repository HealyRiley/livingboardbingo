// What the organisers (admin and Event Coordinators) can add to the board, and how everyone sees it:
//   - blank tiles, snapped to the hexagon grid (everyone sees them)
//   - fog of war, set for one team at a time (only that team is blocked from seeing the tile)
//   - moved / removed / re-added team tiles (everyone sees them)
//   - thick straight lines in a team's colour (only that team sees them)
// The side panel is only shown to organisers. Everything is saved on the server (api/map.js).
(() => {
  const TEAM_IDS = ['1', '2', '3', '4'];
  const colourOf = (team) => TEAMS[Number(team) - 1].roof[0];
  const LINE_WIDTH = 11;

  let me = {};
  let map = { tiles: [], homes: {}, bosses: {}, hidden: [], fog: [], lines: [] };
  let tool = null; // 'draw', 'erase' or null
  window.mapToolActive = () => Boolean(me.isOrganiser && tool); // boss tiles don't open while an organiser has a map tool selected
  let dragKind = null; // what is being dragged out of the side panel: 'blank', 'fog' or 'home:<team>'

  const layer = (name) => { const g = make('g', { class: name }); svg.appendChild(g); return g; };
  const tileLayer = layer('extra-tiles');
  const lineLayer = layer('drawn-lines');
  const fogLayer = layer('fog-layer');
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
      if (x > full.x + SIZE * 0.6 && x < full.x + full.w - SIZE * 0.6 && y > full.y + hexHeight * 0.6 && y < full.y + full.h - hexHeight * 0.6) spots.push({ col, row, x, y });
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
  const baseTile = (col, row) => tiles.some((t) => t.col === col && t.row === row);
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
  const CLOUDS = [ // five different silhouettes, each about a hexagon wide and tall: [x, y, radius] for each puff
    { puffs: [[-40, 8, 15], [-22, 0, 19], [0, -2, 22], [24, 2, 20], [44, 8, 14], [-8, 14, 16], [14, 14, 16]] }, // long and flat
    { puffs: [[-24, -14, 26], [6, -2, 20], [32, 8, 17], [-40, 8, 14], [-12, 16, 18], [14, 18, 15]] }, // big hump on the left
    { puffs: [[22, -14, 26], [-8, 0, 20], [-34, 10, 16], [44, 10, 12], [4, 16, 18], [-18, 20, 13]] }, // big hump on the right
    { puffs: [[-26, -10, 21], [24, -12, 23], [0, 2, 18], [-44, 10, 12], [46, 10, 12], [-12, 16, 16], [14, 16, 16]] }, // twin humps
    { puffs: [[0, -4, 28], [-30, 10, 17], [30, 10, 17], [-14, 20, 15], [14, 20, 15], [-10, -24, 14], [16, -18, 14]] }, // round and compact
  ];
  // a scrambled number from a tile's column and row, so clouds laid down in bulk don't fall into a pattern
  const scramble = (col, row) => { let h = (Math.imul(col + 101, 73856093) ^ Math.imul(row + 211, 19349663)) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
  // Pixel-art clouds: each look is drawn on a coarse grid (PX units per pixel) in three beige tones with a one-pixel outline.
  const PX0 = 4, CLOUD_CELLS = {}, STRETCH_X = 0.97, STRETCH_Y = 1.06; // each cloud is about one hexagon wide and tall
  function cloudPixels(style, PX = PX0) {
    const look = style % CLOUDS.length, key = look + '@' + PX;
    if (CLOUD_CELLS[key]) return CLOUD_CELLS[key];
    const { puffs } = CLOUDS[look];
    const inside = (cx, cy, grow, dx, dy, shrink) => puffs.some(([px, py, r]) => {
      const rr = Math.max(r * 0.5, r - shrink);
      const ex = (cx - (px + dx) * STRETCH_X) / (rr * STRETCH_X + grow), ey = (cy - (py + dy) * STRETCH_Y) / (rr * STRETCH_Y + grow);
      return ex * ex + ey * ey <= 1;
    });
    const layers = { edge: '', shade: '', mid: '', light: '' };
    for (let gy = -Math.ceil(76 / PX); gy < Math.ceil(76 / PX); gy++) {
      const runs = { edge: null, shade: null, mid: null, light: null };
      const flush = (name, row) => { const r = runs[name]; if (r) layers[name] += 'M' + r.x + ' ' + row + 'h' + r.w + 'v' + PX + 'h-' + r.w + 'z'; runs[name] = null; };
      for (let gx = -Math.ceil(92 / PX); gx <= Math.ceil(92 / PX); gx++) {
        const cx = gx * PX + PX / 2, cy = gy * PX + PX / 2;
        let name = null;
        if (inside(cx, cy, 0, 0, 0, 0)) name = inside(cx, cy, 0, -4, -7, 8) ? (inside(cx, cy, 0, -5, -10, 13) ? 'light' : 'mid') : 'shade';
        else if (inside(cx, cy, PX * 0.95, 0, 0, 0)) name = 'edge';
        for (const n of ['edge', 'shade', 'mid', 'light']) {
          if (n === name) { if (runs[n]) runs[n].w += PX; else runs[n] = { x: gx * PX, w: PX }; } else flush(n, gy * PX);
        }
      }
      for (const n of ['edge', 'shade', 'mid', 'light']) flush(n, gy * PX);
    }
    return (CLOUD_CELLS[key] = layers);
  }
  function cloud(f, organiser) {
    const { x, y } = hexAt(f.col, f.row);
    const px = cloudPixels(f.style || 0, PX0);
    const g = make('g', { class: 'fog', 'data-kind': 'fog', 'data-id': f.id, 'shape-rendering': 'crispEdges' });
    const edge = organiser ? colourOf(f.team) : '#b8a77e'; // organisers get a team-coloured outline
    const flip = (scramble(f.col, f.row) >>> 5) & 1 ? -1 : 1; // half of them face the other way
    const body = make('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + flip + ' 1)' });
    [['edge', edge], ['shade', '#ddd2b6'], ['mid', '#eee5cd'], ['light', '#fbf6e6']].forEach(([n, fill]) => body.appendChild(make('path', { d: px[n], fill })));
    g.appendChild(body);
    if (organiser) g.setAttribute('opacity', '0.65'); // organisers can still see what is under it
    return g;
  }

  function render() {
    const organiser = Boolean(me.isOrganiser);
    renderHomes(map.homes);
    renderBossTiles(map.bosses);
    homeLayer.querySelectorAll('.team-home').forEach((h) => { if (organiser) h.style.cursor = tool ? '' : 'grab'; });

    tileLayer.textContent = '';
    map.tiles.forEach((t) => {
      const { x, y, points } = hexAt(t.col, t.row);
      const g = make('g', { 'data-kind': 'tile', 'data-id': t.id });
      g.appendChild(make('polygon', { class: 'hex-shadow', points: corners(x, y + 3, SIZE - GAP) }));
      g.appendChild(make('polygon', { class: 'hex', points }));
      tileLayer.appendChild(g);
    });

    lineLayer.textContent = '';
    const shownLines = organiser && viewing() ? map.lines.filter((l) => l.team === viewing()) : map.lines; // in a team viewer, only that team's lines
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
      const cells = tiles.map((t) => [t.col, t.row]).concat(map.tiles.map((t) => [t.col, t.row]));
      shown.length = 0;
      cells.forEach(([col, row], i) => shown.push({ id: 'cover-' + col + '-' + row, team: '', cover: true, style: scramble(col, row) % CLOUDS.length, col, row }));
    }
    shown.filter((f) => f.cover).forEach((f) => { // under the clouds of a full cover, a plain shaded hexagon each, so not even a speck of tile can show where the clouds meet
      const { x, y } = hexAt(f.col, f.row);
      fogLayer.appendChild(make('polygon', { points: corners(x, y, SIZE + 1), fill: '#ddd2b6', 'pointer-events': 'none' }));
    });
    // where fogged tiles touch, fill the join with the cloud base colour (a diamond across each shared edge, a triangle at each shared corner), so no gaps can show between the clouds from any team's view
    const part = shown.filter((f) => !f.cover).map((f) => ({ f, c: hexAt(f.col, f.row) }));
    const touching = (a, b) => Math.hypot(a.c.x - b.c.x, a.c.y - b.c.y) < SIZE * 1.8;
    const baseFill = { fill: '#ddd2b6', stroke: '#ddd2b6', 'stroke-width': 3, 'stroke-linejoin': 'round', 'pointer-events': 'none' };
    const pointsOf = (pts) => pts.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
    part.forEach((a, i) => {
      const near = [];
      for (let j = i + 1; j < part.length; j++) if (touching(a, part[j])) near.push(j);
      near.forEach((j) => {
        const b = part[j];
        const mx = (a.c.x + b.c.x) / 2, my = (a.c.y + b.c.y) / 2, dx = b.c.x - a.c.x, dy = b.c.y - a.c.y, len = Math.hypot(dx, dy);
        const px = -dy / len * (SIZE / 2), py = dx / len * (SIZE / 2);
        fogLayer.appendChild(make('polygon', { points: pointsOf([a.c, { x: mx + px, y: my + py }, b.c, { x: mx - px, y: my - py }]), ...baseFill }));
        near.forEach((k) => { if (k > j && touching(b, part[k])) fogLayer.appendChild(make('polygon', { points: pointsOf([a.c, b.c, part[k].c]), ...baseFill })); });
      });
    });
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
      paintAt(p);
      return;
    }
    if (tool === 'draw') {
      e.preventDefault();
      if (!viewing()) return tell('Pick a team viewer first: lines are drawn in that team\'s colour.');
      drawing = { from: p, team: viewing() };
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
  svg.addEventListener('contextmenu', (e) => {
    if (!me.isOrganiser) return; // everyone else gets the browser's normal menu
    const el = e.target.closest && e.target.closest('[data-kind], .team-home');
    if (!el) return;
    e.preventDefault();
    let title; let remove; const extra = [];
    if (el.classList.contains('team-home')) {
      const team = el.getAttribute('data-team');
      title = 'Team ' + team + ' tile';
      remove = () => act({ action: 'delHome', team });
      TEAM_IDS.filter((t) => t !== team).forEach((to) => extra.push(['Change to Team ' + to + ' colour', () => changeColour(team, to), colourOf(to)]));
    } else {
      const kind = el.getAttribute('data-kind');
      const id = el.getAttribute('data-id');
      title = { tile: 'Blank tile', fog: 'Fog of war', line: 'Line' }[kind];
      remove = () => act({ action: { tile: 'delTile', fog: 'delFog', line: 'delLine' }[kind], id });
    }
    menu.textContent = '';
    const head = document.createElement('div');
    head.className = 'menu-title';
    head.textContent = title;
    menu.appendChild(head);
    [...extra, ['Delete', remove], ['Cancel', () => {}]].forEach(([label, action, colour]) => {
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
  const cloudIcon = () => { // a small pixel-art cloud, the same look as the fog on the board
    const px = cloudPixels(1, 8);
    return '<svg viewBox="-80 -64 160 128" width="44" height="36" shape-rendering="crispEdges">' + [['edge', '#b8a77e'], ['shade', '#ddd2b6'], ['mid', '#eee5cd'], ['light', '#fbf6e6']].map(([n, c]) => '<path d="' + px[n] + '" fill="' + c + '"/>').join('') + '</svg>';
  };
  const pencilIcon = (fill) => '<svg viewBox="0 0 40 36" width="40" height="36"><path d="M6 30 L8 22 L26 4 L34 12 L16 30 Z" fill="' + fill + '" stroke="#000" stroke-width="2" stroke-linejoin="round"/><path d="M8 22 L16 30 L6 30 Z" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/></svg>';
  const eraserIcon = '<svg viewBox="0 0 40 36" width="40" height="36"><path d="M5 22 L18 7 L33 18 L22 31 L10 31 Z" fill="#f0a8b8" stroke="#000" stroke-width="2" stroke-linejoin="round"/><path d="M13 16 L26 26" stroke="#000" stroke-width="2"/></svg>';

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
  draggable('Team tile', hex('#8f8f8f', '#5b5b5b'), 'newhome');
  const drawItem = toggle('Draw line', pencilIcon('#8f8f8f'), 'draw');
  const eraserItem = toggle('Eraser', eraserIcon, 'erase');
  const hint = document.createElement('p');
  hint.className = 'map-hint';
  hint.textContent = 'Drag a tile onto the board, or click it and then click the board. Right click anything you placed to delete it. Fog and lines use the team viewer you are in.';
  panel.append(hint, note);

  function updatePanel() {
    if (typeof markPlaced === 'function') markPlaced();
    const team = viewing();
    const colour = team ? colourOf(team) : '#8f8f8f';
    drawItem.querySelector('path').setAttribute('fill', colour);
    fogItem.classList.toggle('off', !team);
    drawItem.classList.toggle('off', !team); // line tools need a team viewer
    eraserItem.classList.toggle('off', !team);
    if (!team && (tool === 'draw' || tool === 'erase')) setTool(null);
  }


  // ---------- the Boss tiles tab (organisers only) ----------
  // A big hexagon button to the right of the board opens a panel with every boss, grouped like the wiki's Bossing Ladder.
  // Drag a boss onto a blank tile (or click it, then click a blank tile). Right click a boss tile on the board to take it off.
  const bossButton = document.createElement('button');
  bossButton.type = 'button';
  bossButton.className = 'boss-tab-button';
  bossButton.hidden = true;
  bossButton.innerHTML = '<span><img src="max-cape.png" alt=""><b style="font-weight:normal">Boss tiles</b></span>';
  const bossTab = document.createElement('aside');
  bossTab.className = 'boss-tab';
  bossTab.hidden = true;
  const tabHead = document.createElement('div');
  tabHead.className = 'boss-tab-head';
  const tabTitle = document.createElement('span');
  tabTitle.textContent = 'Boss tiles';
  const tabClose = document.createElement('button');
  tabClose.type = 'button';
  tabClose.textContent = 'Close';
  tabHead.append(tabTitle, tabClose);
  const tabHint = document.createElement('p');
  tabHint.className = 'boss-tab-hint';
  tabHint.textContent = 'Drag a boss onto a blank tile on the map, or click a boss and then click a blank tile. Everyone sees it. Put fog on top to hide it from a team. Right click a boss tile on the map to remove it.';
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Search bosses';
  const tabBody = document.createElement('div');
  bossTab.append(tabHead, tabHint, search, tabBody);
  const bossCards = [];
  const tierSections = [];
  BOSS_TIERS.forEach((tier) => {
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = tier + ' tier';
    const grid = document.createElement('div');
    grid.className = 'boss-grid';
    section.append(heading, grid);
    tabBody.appendChild(section);
    tierSections.push(section);
    Object.entries(BOSSES).filter(([, b]) => b.tier === tier).forEach(([id, b]) => {
      const card = document.createElement('div');
      card.className = 'boss-card';
      card.draggable = true;
      card.dataset.tool = 'place:boss:' + id;
      card.dataset.name = b.name.toLowerCase();
      const hexPic = document.createElement('div');
      hexPic.className = 'boss-hex';
      hexPic.style.backgroundImage = 'url("' + WIKI + b.tileImage + '")';
      const name = document.createElement('div');
      name.className = 'boss-card-name';
      name.textContent = b.name;
      card.append(hexPic, name);
      card.addEventListener('dragstart', (e) => {
        dragKind = 'boss:' + id;
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', dragKind);
      });
      card.addEventListener('dragend', () => { dragKind = null; showGhost(null); });
      card.addEventListener('click', () => setTool(tool === 'place:boss:' + id ? null : 'place:boss:' + id));
      grid.appendChild(card);
      bossCards.push({ id, card });
    });
  });
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    tierSections.forEach((section) => {
      let any = false;
      section.querySelectorAll('.boss-card').forEach((c) => { const show = !q || c.dataset.name.includes(q); c.hidden = !show; any = any || show; });
      section.hidden = !any;
    });
  });
  function markPlaced() { // bosses that are already on the map are drawn dimmer
    bossCards.forEach(({ id, card }) => card.classList.toggle('placed', Boolean(bossPosition(id, map.bosses))));
  }
  function openBossTab(open) {
    bossTab.hidden = !open;
    document.body.classList.toggle('boss-tab-open', open);
    if (!open && tool && tool.startsWith('place:boss:')) setTool(null);
    layout();
  }
  bossButton.addEventListener('click', () => openBossTab(bossTab.hidden));
  tabClose.addEventListener('click', () => openBossTab(false));
  document.body.append(bossButton, bossTab);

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
    bossButton.classList.toggle('floating', roomRight);
    if (roomRight) {
      bossButton.style.left = Math.round(rect.right + (rightGap - 170) / 2 + scrollX) + 'px';
      bossButton.style.top = top + 'px';
    } else { bossButton.style.left = bossButton.style.top = ''; }
  }
  window.addEventListener('resize', layout);
  document.addEventListener('teamjoined', () => { load.last = ''; load(); }); // fog is revealed once a team's password has been entered
  document.addEventListener('viewteamchange', () => { if (mapArrived && meArrived) { render(); layout(); } });
  window.whoAmI.then((who) => {
    me = who;
    panel.hidden = !me.isOrganiser;
    bossButton.hidden = !me.isOrganiser;
    meArrived = true;
    reveal();
    setTimeout(layout, 600); // once the viewer buttons are in place
  });
  bossLayer.style.visibility = homeLayer.style.visibility = 'hidden';
  load(); // start fetching the map straight away, alongside the login check
  setInterval(() => { if (!document.hidden && !dragKind && !drawing && !movingHome) load(); }, 15000);
  void blankItem;
})();
