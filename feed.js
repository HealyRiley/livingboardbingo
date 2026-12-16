// A grid of submitted screenshots, shared by the boss pages and the main page.
// Each picture shows the uploader's team colour as a border, their Discord picture and name, and the time.
// Pictures waiting for approval are blurred; organisers see "View" and can approve or deny them.
window.TEAM_COLOURS = { 1: '#e0513f', 2: '#4f8fe6', 3: '#4fb868', 4: '#a864cc', coord: '#c8c8c8' };

window.makeFeed = function makeFeed({ shots, none, say, listUrl, showBoss, folders: useFolders }) {
  const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';
  const fullUrl = (id) => '/api/submission-image?id=' + id;
  let me = {};
  let shown = '';
  let reviewing = null; // the picture open in the pop-up for approval
  let held = false;

  const act = (s, options) => fetch('/api/submissions?boss=' + s.boss + '&id=' + s.id, options).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  });

  // ---- The big pop-up ----
  const viewer = document.createElement('div');
  viewer.className = 'viewer';
  viewer.hidden = true;
  const big = document.createElement('img');
  big.alt = '';
  const review = document.createElement('div');
  review.className = 'review';
  const approveButton = document.createElement('button');
  approveButton.className = 'approve';
  approveButton.textContent = 'Approve';
  const denyButton = document.createElement('button');
  denyButton.className = 'deny';
  denyButton.textContent = 'Deny';
  review.append(approveButton, denyButton);
  viewer.append(big, review);
  document.body.appendChild(viewer);

  function openViewer(s, forReview) {
    reviewing = forReview ? s : null;
    review.hidden = !forReview;
    big.src = fullUrl(s.id) + (forReview ? '&t=' + Date.now() : '');
    viewer.hidden = false;
  }
  function closeViewer() {
    viewer.hidden = true;
    reviewing = null;
    big.removeAttribute('src');
  }
  viewer.addEventListener('click', (e) => { if (e.target === viewer || e.target === big) closeViewer(); });
  approveButton.addEventListener('click', () => decide(reviewing, true));
  denyButton.addEventListener('click', () => decide(reviewing, false));

  async function decide(s, approve) {
    if (!s) return;
    try {
      if (approve) await act(s, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'approve' }) });
      else await act(s, { method: 'DELETE' });
      closeViewer();
      say(approve ? 'Approved. Everyone can see it now.' : 'Denied and removed.');
    } catch (error) {
      say(error.message, true);
    }
    refresh();
  }

  async function removePicture(s) {
    try {
      await act(s, { method: 'DELETE' });
      say('Picture deleted.');
    } catch (error) {
      say(error.message, true);
    }
    refresh();
  }

  // ---- Days, folders and downloads ----
  // Days change at midnight in Perth, where the clan is
  const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Perth', year: 'numeric', month: '2-digit', day: '2-digit' });
  const dayKey = (time) => dayFormat.format(time); // e.g. 2026-12-15
  const dayDate = (key) => new Date(key + 'T12:00:00Z');
  const dayWords = (key) => ({
    weekday: dayDate(key).toLocaleDateString('en-AU', { weekday: 'long', timeZone: 'UTC' }),
    date: dayDate(key).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  });
  let openDay = null; // the folder that is open

  const safe = (text) => String(text).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  async function downloadPicture(s) {
    const response = await fetch(fullUrl(s.id));
    if (!response.ok) throw new Error('Could not download a picture.');
    const blob = await response.blob();
    const extension = { 'image/png': 'png', 'image/webp': 'webp' }[blob.type] || 'jpg';
    const boss = typeof BOSSES !== 'undefined' && BOSSES[s.boss] ? BOSSES[s.boss].name : s.boss;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = [safe(boss), s.team ? 'Team-' + safe(s.team) : null, dayKey(s.time), s.id.slice(0, 4)].filter(Boolean).join('_') + '.' + extension;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
  async function downloadMany(list) {
    try {
      for (let i = 0; i < list.length; i++) {
        say('Downloading ' + (i + 1) + ' of ' + list.length + '...');
        await downloadPicture(list[i]);
        await new Promise((resolve) => setTimeout(resolve, 350)); // browsers cope better when downloads are spaced out
      }
      say(list.length === 1 ? 'Downloaded.' : 'Downloaded ' + list.length + ' pictures.');
    } catch (error) {
      say(error.message, true);
    }
  }
  function downloadButton(title, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dl';
    button.title = title;
    button.setAttribute('aria-label', title);
    button.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 1.5v8M4.5 6.5 8 10l3.5-3.5M2.5 12.5v2h11v-2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="square"/></svg>';
    button.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); action(); });
    ['mousedown', 'touchstart'].forEach((type) => button.addEventListener(type, (e) => e.stopPropagation(), { passive: true }));
    return button;
  }

  function folderTile(day, list) {
    const { weekday, date } = dayWords(day);
    const tile = document.createElement('div');
    tile.className = 'folder' + (openDay === day ? ' open' : '');
    tile.setAttribute('role', 'button');
    tile.tabIndex = 0;
    tile.title = list.length + (list.length === 1 ? ' picture' : ' pictures');
    const icon = document.createElement('div');
    icon.className = 'folder-icon';
    icon.innerHTML = '<svg viewBox="0 0 100 77" width="100" height="77" aria-hidden="true"><path d="M4 12a6 6 0 0 1 6-6h24l8 9h48a6 6 0 0 1 6 6v46a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6z" fill="#c9a24a" stroke="#5b4416" stroke-width="3" stroke-linejoin="round"/><path d="M4 28h92" stroke="#f0d68a" stroke-width="3"/></svg>';
    const count = document.createElement('span');
    count.className = 'folder-count';
    count.textContent = list.length;
    icon.append(count, downloadButton('Download all ' + list.length + (list.length === 1 ? ' picture' : ' pictures') + ' from this day', () => downloadMany(list)));
    const label = document.createElement('div');
    label.className = 'folder-label';
    label.append(weekday, document.createElement('br'), date);
    tile.append(icon, label);
    const toggle = () => { openDay = openDay === day ? null : day; shown = ''; load(); };
    tile.addEventListener('click', toggle);
    tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    return tile;
  }
  function openFolder(day, list) {
    const { weekday, date } = dayWords(day);
    const panel = document.createElement('div');
    panel.className = 'folder-open';
    const head = document.createElement('div');
    head.className = 'folder-open-head';
    head.textContent = weekday + ' ' + date;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'folder-close';
    close.textContent = 'Close folder';
    close.addEventListener('click', () => { openDay = null; shown = ''; load(); });
    head.appendChild(close);
    const grid = document.createElement('div');
    grid.className = 'folder-grid';
    list.forEach((s) => grid.appendChild(approvedTile(s)));
    panel.append(head, grid);
    return panel;
  }

  // ---- The list ----
  async function load(fresh) {
    try {
      const response = await fetch(listUrl + (fresh ? (listUrl.includes('?') ? '&' : '?') + 't=' + Date.now() : ''));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const today = dayKey(Date.now());
      const key = data.submissions.map((s) => s.id + s.status).join() + '|' + me.canReview + me.reviewTeam + '|' + today + '|' + openDay;
      none.hidden = data.submissions.length > 0;
      if (key === shown) return; // nothing changed, so leave the pictures alone
      shown = key;
      shots.textContent = '';
      // Approved pictures from earlier days are tucked into one folder per day (main page); anything still waiting stays out here until it is approved
      const filed = (s) => useFolders && s.status === 'approved' && dayKey(s.time) < today;
      const byDay = new Map();
      data.submissions.filter(filed).forEach((s) => { const d = dayKey(s.time); byDay.set(d, (byDay.get(d) || []).concat(s)); });
      if (byDay.size) {
        const days = [...byDay.keys()].sort().reverse();
        if (openDay && !byDay.has(openDay)) openDay = null;
        const row = document.createElement('div');
        row.className = 'folder-row';
        days.forEach((d) => row.appendChild(folderTile(d, byDay.get(d))));
        shots.appendChild(row);
        if (openDay) shots.appendChild(openFolder(openDay, byDay.get(openDay)));
      }
      data.submissions.filter((s) => !filed(s)).forEach((s) => shots.appendChild(s.status === 'approved' ? approvedTile(s) : pendingTile(s)));
    } catch (error) {
      say('Could not load submissions: ' + error.message, true);
    }
  }
  function refresh() { shown = ''; return load(true); }
  // Moderators can only review posts from their own team; the admin and Event Coordinators review everything
  const mayReview = (s) => Boolean(me.canReview) && (!me.reviewTeam || me.reviewTeam === s.team);

  const when = (time) => new Date(time).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

  // "Submitted by <name> in Team <n>", in the team's colour, with the time underneath
  function withCaption(box, s) {
    const colour = TEAM_COLOURS[s.team] || '#8f8f8f';
    box.style.setProperty('--team', colour);
    if (s.team) box.classList.add('has-team');
    // On the main page: the boss's name and hexagon picture at the top left of the screenshot
    if (showBoss && typeof BOSSES !== 'undefined' && BOSSES[s.boss]) {
      const boss = BOSSES[s.boss];
      const tag = document.createElement('div');
      tag.className = 'boss-tag';
      const label = document.createElement('span');
      label.textContent = boss.name;
      const hex = document.createElement('img');
      hex.src = WIKI + boss.tileImage;
      hex.alt = '';
      hex.addEventListener('error', () => hex.remove());
      tag.append(label, hex);
      box.appendChild(tag);
    }
    const entry = document.createElement('div');
    entry.className = 'entry';
    const by = document.createElement('div');
    by.className = 'by';
    by.style.color = colour;
    if (s.by) {
      const pic = document.createElement('img');
      pic.src = s.avatar || DEFAULT_AVATAR;
      pic.alt = '';
      const text = document.createElement('span');
      const team = s.team === 'coord' ? ' (Event Coordinator)' : s.team ? ' in Team ' + s.team : '';
      const name = document.createElement('strong'); // the player's name in bold
      name.textContent = s.by;
      text.append('Submitted by ', name);
      if (s.mod) {
        const icon = document.createElement('img');
        icon.src = 'mod-icon.png?v=2';
        icon.alt = 'Moderator';
        icon.title = 'Moderator';
        icon.className = 'mod-icon';
        text.append(' ', icon);
      }
      text.append(team);
      by.append(pic, text);
    }
    const stamp = document.createElement('div');
    stamp.className = 'stamp';
    stamp.textContent = when(s.time);
    entry.append(box, by, stamp);
    return entry;
  }

  function approvedTile(s) {
    const box = document.createElement('div');
    box.className = 'shot';
    const link = document.createElement('a');
    link.href = fullUrl(s.id);
    const img = document.createElement('img');
    img.src = link.href;
    img.alt = 'Submitted screenshot';
    img.loading = 'lazy';
    link.appendChild(img);
    link.addEventListener('click', (e) => {
      e.preventDefault();
      if (held) { held = false; return; } // a press and hold just opened the menu
      openViewer(s, false);
    });
    box.appendChild(link);
    box.appendChild(downloadButton('Download this picture', () => downloadMany([s])));
    addMenu(box, s);
    return withCaption(box, s);
  }

  function pendingTile(s) {
    const box = document.createElement('div');
    box.className = 'shot pending';
    const blur = document.createElement('div');
    blur.className = 'blurred';
    const img = document.createElement('img');
    img.src = fullUrl(s.id) + '&thumb=1'; // only a tiny preview: the real picture stays hidden until approved
    img.alt = '';
    blur.appendChild(img);
    box.appendChild(blur);
    if (mayReview(s)) {
      const view = document.createElement('button');
      view.className = 'pending-text view';
      view.textContent = 'Awaiting moderator approval'; // organisers can click it to approve or deny
      view.addEventListener('click', () => openViewer(s, true));
      box.appendChild(view);
      addMenu(box, s);
    } else {
      const text = document.createElement('div');
      text.className = 'pending-text';
      text.textContent = 'Awaiting moderator approval';
      box.appendChild(text);
    }
    return withCaption(box, s);
  }

  // ---- Right click (or press and hold on a phone): organisers only ----
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.hidden = true;
  document.body.appendChild(menu);
  const closeMenu = () => { menu.hidden = true; };
  function addMenu(box, s) {
    box.addEventListener('contextmenu', (e) => {
      if (!mayReview(s)) return; // everyone else gets their browser's normal menu
      e.preventDefault();
      showMenu(e.clientX, e.clientY, s);
    });
    let hold;
    box.addEventListener('touchstart', (e) => {
      if (!mayReview(s)) return;
      const touch = e.touches[0];
      hold = setTimeout(() => { held = true; showMenu(touch.clientX, touch.clientY, s); }, 600);
    }, { passive: true });
    ['touchmove', 'touchend', 'touchcancel'].forEach((type) => box.addEventListener(type, () => clearTimeout(hold), { passive: true }));
  }
  function showMenu(x, y, s) {
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'menu-title';
    title.textContent = 'Choose Option';
    menu.appendChild(title);
    [['Open', () => openViewer(s, s.status !== 'approved')], ['Delete', () => removePicture(s)], ['Cancel', () => {}]].forEach(([label, action]) => {
      const row = document.createElement('button');
      row.className = 'menu-row';
      row.textContent = label;
      row.addEventListener('click', () => { closeMenu(); action(); });
      menu.appendChild(row);
    });
    menu.hidden = false;
    menu.style.left = Math.max(0, Math.min(x, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(y, innerHeight - menu.offsetHeight)) + 'px';
  }
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) closeMenu(); });
  document.addEventListener('scroll', closeMenu, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeMenu();
    closeViewer();
  });

  return {
    load,
    refresh,
    setMe(who) { me = who; shown = ''; },
  };
};
