// A grid of submitted screenshots, shared by the boss pages and the main page.
// Each picture shows the uploader's team colour as a border, their Discord picture and name, and the time.
// Pictures waiting for approval are blurred; organisers see "View" and can approve or deny them.
window.TEAM_COLOURS = { 1: '#e0513f', 2: '#4f8fe6', 3: '#4fb868', 4: '#a864cc', coord: '#c8c8c8' };

window.makeFeed = function makeFeed({ shots, none, say, listUrl, showBoss }) {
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

  // ---- The list ----
  async function load(fresh) {
    try {
      const response = await fetch(listUrl + (fresh ? (listUrl.includes('?') ? '&' : '?') + 't=' + Date.now() : ''));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const key = data.submissions.map((s) => s.id + s.status).join() + '|' + me.canReview + me.reviewTeam;
      none.hidden = data.submissions.length > 0;
      if (key === shown) return; // nothing changed, so leave the pictures alone
      shown = key;
      shots.textContent = '';
      data.submissions.forEach((s) => shots.appendChild(s.status === 'approved' ? approvedTile(s) : pendingTile(s)));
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
