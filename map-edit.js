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
  let map = { tiles: [], homes: {}, fog: [], lines: [] };
  let tool = null; // 'draw', 'erase' or null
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
  const hasTile = (col, row) => baseTile(col, row) || blankTile(col, row) || Boolean(homeAt(col, row));

  // ---------- drawing the extras ----------
  const hexAt = (col, row) => { const { x, y } = centre(col, row); return { x, y, points: corners(x, y, SIZE - GAP) }; };

  // A puffy white cartoon cloud with swirls and a little face. It is bigger than the hexagon, so it spills over the edges a bit.
  const PUFFS = [[0, 0, 31], [-30, 4, 24], [30, 4, 24], [-16, -20, 22], [17, -22, 22], [-23, 20, 20], [23, 20, 20], [0, 25, 22]];
  function cloud(f, organiser) {
    const { x, y } = hexAt(f.col, f.row);
    const g = make('g', { class: 'fog', 'data-kind': 'fog', 'data-id': f.id });
    const edge = organiser ? colourOf(f.team) : '#a9b8d0'; // organisers get a team-coloured outline
    g.appendChild(make('ellipse', { cx: x, cy: y + 44, rx: 46, ry: 7, fill: 'rgba(0, 0, 0, .22)' })); // soft shadow under it
    PUFFS.forEach(([dx, dy, r]) => g.appendChild(make('circle', { cx: x + dx, cy: y + dy, r: r + 4, fill: edge })));
    PUFFS.forEach(([dx, dy, r]) => g.appendChild(make('circle', { cx: x + dx, cy: y + dy, r, fill: '#ffffff' })));
    // shading along the bottom, and the swirls
    g.appendChild(make('path', { d: 'M' + (x - 38) + ' ' + (y + 22) + ' Q' + x + ' ' + (y + 52) + ' ' + (x + 38) + ' ' + (y + 22), fill: 'none', stroke: '#e3ebf7', 'stroke-width': 7, 'stroke-linecap': 'round' }));
    const swirl = (cx, cy, flip) => make('path', { d: 'M' + cx + ' ' + cy + ' q' + (6 * flip) + ' -9 ' + (13 * flip) + ' -3 q' + (6 * flip) + ' 7 ' + (-1 * flip) + ' 11 q' + (-6 * flip) + ' 3 ' + (-7 * flip) + ' -3', fill: 'none', stroke: '#b4c3dc', 'stroke-width': 3, 'stroke-linecap': 'round' });
    g.appendChild(swirl(x - 40, y - 4, 1));
    g.appendChild(swirl(x + 40, y - 4, -1));
    // the face
    g.appendChild(make('circle', { cx: x - 9, cy: y + 4, r: 3, fill: '#4a5568' }));
    g.appendChild(make('circle', { cx: x + 9, cy: y + 4, r: 3, fill: '#4a5568' }));
    g.appendChild(make('path', { d: 'M' + (x - 4) + ' ' + (y + 10) + ' q4 5 8 0', fill: 'none', stroke: '#4a5568', 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
    g.appendChild(make('ellipse', { cx: x - 17, cy: y + 11, rx: 5, ry: 3, fill: '#ffb3c1', opacity: 0.7 }));
    g.appendChild(make('ellipse', { cx: x + 17, cy: y + 11, rx: 5, ry: 3, fill: '#ffb3c1', opacity: 0.7 }));
    if (organiser) g.setAttribute('opacity', '0.65'); // organisers can still see what is under it
    return g;
  }

  function render() {
    const organiser = Boolean(me.isOrganiser);
    renderHomes(map.homes);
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
    const shown = organiser && viewing() ? map.fog.filter((f) => f.team === viewing()) : map.fog;
    shown.forEach((f) => {
      const g = cloud(f, organiser);
      fogLayer.appendChild(g);
    });
    updatePanel();
  }

  // ---------- talking to the server ----------
  async function load() {
    try {
      const response = await fetch('/api/map', { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      const key = JSON.stringify(data);
      if (key === load.last) return;
      load.last = key;
      map = data;
      render();
    } catch (e) { /* try again next time */ }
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
      else if (cell) tell(kind === 'fog' ? 'Fog goes on an existing tile.' : 'That spot is taken.');
      return;
    }
    if (kind === 'blank') return act({ action: 'addTile', col: cell.col, row: cell.row });
    if (kind === 'fog') return act({ action: 'addFog', team: viewing(), col: cell.col, row: cell.row });
    const team = kind.slice(5);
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

  svg.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !me.isOrganiser) return;
    const p = toSvg(e);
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
    if (drawing) {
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
    if (drawing) {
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

  // Eraser: click a line to remove it
  svg.addEventListener('click', (e) => {
    if (tool !== 'erase' || !me.isOrganiser) return;
    const line = e.target.closest && e.target.closest('[data-kind="line"]');
    if (line) act({ action: 'delLine', id: line.getAttribute('data-id') });
  });

  // ---------- right click: delete ----------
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
    let title; let remove;
    if (el.classList.contains('team-home')) {
      const team = el.getAttribute('data-team');
      title = 'Team ' + team + ' tile';
      remove = () => act({ action: 'delHome', team });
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
    [['Delete', remove], ['Cancel', () => {}]].forEach(([label, action]) => {
      const row = document.createElement('button');
      row.className = 'menu-row';
      row.textContent = label;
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
  const cloudIcon = (stroke) => '<svg viewBox="0 0 40 36" width="40" height="36"><g fill="' + stroke + '"><circle cx="20" cy="18" r="11"/><circle cx="10" cy="20" r="9"/><circle cx="30" cy="20" r="9"/><circle cx="15" cy="12" r="8"/><circle cx="26" cy="11" r="8"/></g><g fill="#fff"><circle cx="20" cy="18" r="9"/><circle cx="10" cy="20" r="7"/><circle cx="30" cy="20" r="7"/><circle cx="15" cy="12" r="6"/><circle cx="26" cy="11" r="6"/></g><circle cx="16" cy="19" r="1.4" fill="#4a5568"/><circle cx="24" cy="19" r="1.4" fill="#4a5568"/></svg>';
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
    panel.appendChild(item);
    return item;
  };
  const toggle = (label, icon, name) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'map-tool';
    item.innerHTML = icon;
    item.append(label);
    item.addEventListener('click', () => setTool(tool === name ? null : name));
    item.dataset.tool = name;
    panel.appendChild(item);
    return item;
  };
  function setTool(name) {
    tool = name;
    svg.style.cursor = name === 'draw' ? 'crosshair' : name === 'erase' ? 'pointer' : '';
    panel.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === name));
    if (name === 'draw' && !viewing()) tell('Pick a team viewer first: lines are drawn in that team\'s colour.');
    render();
  }

  const title = document.createElement('div');
  title.className = 'map-tools-title';
  title.textContent = 'Map tools';
  panel.appendChild(title);
  const blankItem = draggable('Blank tile', hex('#3b3b3b', '#8f8f8f'), 'blank');
  const fogItem = draggable('Fog of war', cloudIcon('#fff'), 'fog');
  TEAM_IDS.forEach((team) => draggable('Team ' + team + ' tile', hex(TEAMS[Number(team) - 1].roof[1], TEAMS[Number(team) - 1].roof[2]), 'home:' + team));
  const drawItem = toggle('Draw line', pencilIcon('#8f8f8f'), 'draw');
  toggle('Eraser', eraserIcon, 'erase');
  const hint = document.createElement('p');
  hint.className = 'map-hint';
  hint.textContent = 'Drag a tile onto the board. Right click anything you placed to delete it. Fog and lines use the team viewer you are in.';
  panel.append(hint, note);

  function updatePanel() {
    const team = viewing();
    const colour = team ? colourOf(team) : '#8f8f8f';
    drawItem.querySelector('path').setAttribute('fill', colour);
    fogItem.classList.toggle('off', !team);
    fogItem.querySelectorAll('g')[0].setAttribute('fill', team ? colour : '#a9b8d0');
  }

  // ---------- start ----------
  (document.querySelector('.board') || document.body).before(panel);
  document.addEventListener('viewteamchange', render);
  window.whoAmI.then((who) => {
    me = who;
    panel.hidden = !me.isOrganiser;
    render();
    load();
  });
  setInterval(() => { if (!document.hidden && !dragKind && !drawing && !movingHome) load(); }, 15000);
  void blankItem;
})();
