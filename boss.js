// Shows one boss's unique items. The boss comes from the address, e.g. boss.html?boss=zulrah
const boss = BOSSES[new URLSearchParams(location.search).get('boss')];

if (!boss) {
  document.getElementById('missing').hidden = false;
} else {
  document.title = boss.name + ' submissions - Living Board Bingo';
  document.getElementById('title').textContent = boss.name;
  const list = document.getElementById('items');
  boss.items.forEach(([name, image]) => {
    const card = document.createElement('div');
    card.className = 'item';
    const pic = document.createElement('div');
    pic.className = 'pic';
    const img = document.createElement('img');
    img.src = WIKI + image;
    img.alt = '';
    img.addEventListener('error', () => img.remove()); // if a picture can't load, the name still shows
    pic.appendChild(img);
    const label = document.createElement('div');
    label.className = 'name';
    label.textContent = name;
    card.append(pic, label);
    list.appendChild(card);
  });
}

// ---- Submissions ----
// Clan members logged in with Discord can post. Their pictures stay blurred, marked "Awaiting moderator
// approval", until a moderator (or the admin) clicks View and then Approve or Deny.
if (boss) {
  const bossId = new URLSearchParams(location.search).get('boss');
  const drop = document.getElementById('drop');
  const hint = document.getElementById('hint');
  const status = document.getElementById('status');
  const shots = document.getElementById('shots');
  const none = document.getElementById('none');
  const fileInput = document.getElementById('file');
  const viewer = document.getElementById('viewer');
  const big = document.getElementById('big');
  const review = document.getElementById('review');
  let me = { loggedIn: false, isMember: false, isAdmin: false, canReview: false };
  let shown = '';
  let reviewing = null; // the picture open in the popup for approval

  let fade;
  const say = (text, isError) => {
    status.textContent = text;
    status.className = 'status' + (isError ? ' error' : '');
    clearTimeout(fade);
    if (!text.startsWith('Uploading')) fade = setTimeout(() => { status.textContent = ''; }, 6000);
  };
  const canPost = () => me.isAdmin || (me.loggedIn && me.isMember);
  const api = (query, options) => fetch('/api/submissions?boss=' + bossId + query, options).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  });
  const fullUrl = (id) => '/api/submission-image?id=' + id;

  // ---- The big popup ----
  function openViewer(id, forReview) {
    reviewing = forReview ? id : null;
    review.hidden = !forReview;
    big.src = fullUrl(id) + (forReview ? '&t=' + Date.now() : '');
    viewer.hidden = false;
  }
  function closeViewer() {
    viewer.hidden = true;
    reviewing = null;
    big.removeAttribute('src');
  }
  viewer.addEventListener('click', (e) => { if (e.target === viewer || e.target === big) closeViewer(); });
  document.getElementById('approve').addEventListener('click', () => decide(reviewing, true));
  document.getElementById('deny').addEventListener('click', () => decide(reviewing, false));

  async function decide(id, approve) {
    if (!id) return;
    try {
      if (approve) await api('&id=' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'approve' }) });
      else await api('&id=' + id, { method: 'DELETE' });
      closeViewer();
      say(approve ? 'Approved. Everyone can see it now.' : 'Denied and removed.');
    } catch (error) {
      say(error.message, true);
    }
    shown = '';
    load(true);
  }

  async function removePicture(id) {
    try {
      await api('&id=' + id, { method: 'DELETE' });
      say('Picture deleted.');
    } catch (error) {
      say(error.message, true);
    }
    shown = '';
    load(true);
  }

  // ---- The list of pictures ----
  // Ordinary checks can be shared between visitors by Vercel's cache; after your own change, ask for a fresh copy
  async function load(fresh) {
    try {
      const data = await api(fresh ? '&t=' + Date.now() : '');
      const key = data.submissions.map((s) => s.id + s.status).join() + '|' + me.canReview;
      none.hidden = data.submissions.length > 0;
      if (key === shown) return; // nothing changed, so leave the pictures alone
      shown = key;
      shots.textContent = '';
      data.submissions.forEach((s) => shots.appendChild(s.status === 'approved' ? approvedTile(s) : pendingTile(s)));
    } catch (error) {
      say('Could not load submissions: ' + error.message, true);
    }
  }

  // Team colours, as on the board
  const TEAM_COLOURS = { 1: '#e0513f', 2: '#4f8fe6', 3: '#4fb868', 4: '#a864cc', coord: '#c8c8c8' };
  const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';

  // A picture with "Submitted by <name> in Team <n>" underneath, in the team's colour
  function withCaption(box, s) {
    const colour = TEAM_COLOURS[s.team] || '#8f8f8f';
    box.style.setProperty('--team', colour);
    if (s.team) box.classList.add('has-team');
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
      text.textContent = 'Submitted by ' + s.by + team;
      by.append(pic, text);
    }
    entry.append(box, by);
    return entry;
  }

  function caption(s) {
    return (s.by ? s.by + ' - ' : '') + new Date(s.time).toLocaleString();
  }

  function approvedTile(s) {
    const box = document.createElement('div');
    box.className = 'shot';
    const link = document.createElement('a');
    link.href = fullUrl(s.id);
    link.title = caption(s);
    const img = document.createElement('img');
    img.src = link.href;
    img.alt = 'Submitted screenshot';
    img.loading = 'lazy';
    link.appendChild(img);
    link.addEventListener('click', (e) => {
      e.preventDefault();
      if (held) { held = false; return; } // a press and hold just opened the menu
      openViewer(s.id, false);
    });
    box.appendChild(link);
    addMenu(box, s.id);
    return withCaption(box, s);
  }

  function pendingTile(s) {
    const box = document.createElement('div');
    box.className = 'shot pending';
    box.title = caption(s);
    const blur = document.createElement('div');
    blur.className = 'blurred';
    const img = document.createElement('img');
    img.src = fullUrl(s.id) + '&thumb=1'; // only a tiny preview: the real picture stays hidden until approved
    img.alt = '';
    blur.appendChild(img);
    box.appendChild(blur);
    if (me.canReview) {
      const view = document.createElement('button');
      view.className = 'pending-text view';
      view.textContent = 'View';
      view.addEventListener('click', () => openViewer(s.id, true));
      box.appendChild(view);
      addMenu(box, s.id);
    } else {
      const text = document.createElement('div');
      text.className = 'pending-text';
      text.textContent = 'Awaiting moderator approval';
      box.appendChild(text);
    }
    return withCaption(box, s);
  }

  // ---- Right click (or press and hold on a phone): moderators and the admin only ----
  let held = false;
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.hidden = true;
  document.body.appendChild(menu);
  const closeMenu = () => { menu.hidden = true; };
  function addMenu(box, id) {
    box.addEventListener('contextmenu', (e) => {
      if (!me.canReview) return; // everyone else gets their browser's normal menu
      e.preventDefault();
      showMenu(e.clientX, e.clientY, id);
    });
    let hold;
    box.addEventListener('touchstart', (e) => {
      if (!me.canReview) return;
      const touch = e.touches[0];
      hold = setTimeout(() => { held = true; showMenu(touch.clientX, touch.clientY, id); }, 600);
    }, { passive: true });
    ['touchmove', 'touchend', 'touchcancel'].forEach((type) => box.addEventListener(type, () => clearTimeout(hold), { passive: true }));
  }
  function showMenu(x, y, id) {
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'menu-title';
    title.textContent = 'Choose Option';
    menu.appendChild(title);
    [['Open', () => openViewer(id, false)], ['Delete', () => removePicture(id)], ['Cancel', () => {}]].forEach(([label, action]) => {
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

  // ---- Posting pictures ----
  // Shrinks a picture to fit under a size; used for the full picture and for the tiny blurred preview
  async function shrink(bitmap, longestSide, limit, quality) {
    let scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 8; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', quality);
      if (url.length < limit) return url;
      quality = Math.max(0.5, quality - 0.1);
      scale *= 0.85;
    }
    throw new Error('That picture is too big.');
  }

  async function upload(files) {
    if (!canPost()) return say(me.loggedIn ? 'Only members of the clan Discord server can post.' : 'Please log in with Discord to post a screenshot.', true);
    const pictures = files.filter((f) => f.type.startsWith('image/'));
    if (!pictures.length) return say('Only picture files can be added.', true);
    let done = 0;
    let waiting = 0;
    for (const file of pictures) {
      say('Uploading ' + (done + 1) + ' of ' + pictures.length + '...');
      try {
        const bitmap = await createImageBitmap(file);
        const image = await shrink(bitmap, 1600, 780000, 0.85);
        const thumb = await shrink(bitmap, 48, 15000, 0.6);
        const data = await api('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image, thumb }) });
        if (data.status === 'pending') waiting++;
        done++;
      } catch (error) {
        say('Could not upload: ' + error.message, true);
        await load(true);
        return;
      }
    }
    const added = done === 1 ? 'Picture added' : done + ' pictures added';
    say(waiting ? added + '. A moderator will approve it soon.' : added + '.');
    await load(true);
  }

  ['dragenter', 'dragover'].forEach((type) => drop.addEventListener(type, (e) => { e.preventDefault(); if (canPost()) drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((type) => drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => upload([...e.dataTransfer.files]));
  hint.addEventListener('click', (e) => {
    if (e.target.closest('a')) return; // the login link
    if (canPost()) fileInput.click();
  });
  fileInput.addEventListener('change', () => { upload([...fileInput.files]); fileInput.value = ''; });
  document.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData ? e.clipboardData.files : [])];
    if (files.length) { e.preventDefault(); upload(files); }
  });
  // Stop a picture dropped just outside the box from replacing the page
  ['dragover', 'drop'].forEach((type) => window.addEventListener(type, (e) => e.preventDefault()));

  // ---- Marking unique items for your team ----
  // A player clicks an item: it gets their team's colour, lightly blurred, "Awaiting moderator approval".
  // Clicking again takes it away, until an organiser approves it. Organisers click to approve or deny.
  const itemCards = [...document.querySelectorAll('#items .item')];
  const PLAY_TEAMS = ['1', '2', '3', '4'];
  let claims = [];
  let claimsKey = '';

  const itemsApi = (method, body) => fetch('/api/items?boss=' + bossId + (method === 'GET' && body ? '&t=' + Date.now() : ''), {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  }).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  });

  async function loadClaims(fresh) {
    try {
      const data = await itemsApi('GET', fresh);
      const key = JSON.stringify(data.claims);
      if (key === claimsKey) return;
      claimsKey = key;
      claims = data.claims;
      drawClaims();
      if (!itemReview.hidden) openItem(reviewItem); // keep an open pop-up up to date
    } catch (e) { /* try again next time */ }
  }

  function drawClaims() {
    itemCards.forEach((card, item) => {
      card.querySelectorAll('.claims, .claim-text').forEach((el) => el.remove());
      const mine = claims.filter((c) => c.item === item).sort((a, b) => a.team.localeCompare(b.team));
      card.classList.toggle('claimed', mine.length > 0);
      if (!mine.length) return;
      const bands = document.createElement('div');
      bands.className = 'claims';
      mine.forEach((c) => {
        const band = document.createElement('div');
        band.className = 'band ' + c.status;
        band.style.background = TEAM_COLOURS[c.team];
        band.title = 'Team ' + c.team + (c.status === 'approved' ? ' (approved)' : ' (awaiting approval)');
        bands.appendChild(band);
      });
      card.appendChild(bands);
      if (mine.some((c) => c.status !== 'approved')) {
        const text = document.createElement('div');
        text.className = 'claim-text';
        text.textContent = 'Awaiting moderator approval';
        card.appendChild(text);
      }
    });
  }

  async function markItem(item) {
    try {
      const data = await itemsApi('POST', { item });
      say(data.marked ? 'Marked for Team ' + me.team + '. A moderator will check it.' : 'Mark removed.');
    } catch (error) {
      say(error.message, true);
    }
    claimsKey = '';
    loadClaims(true);
  }

  itemCards.forEach((card, item) => {
    card.addEventListener('click', () => {
      if (me.canReview) return openItem(item);
      if (PLAY_TEAMS.includes(me.team)) return markItem(item);
      say(me.loggedIn ? 'Join Team 1, 2, 3 or 4 on the main page to mark items.' : 'Log in with Discord to mark items for your team.', true);
    });
  });

  // The organisers' pop-up for one item
  const itemReview = document.getElementById('itemReview');
  let reviewItem = null;
  function openItem(item) {
    reviewItem = item;
    const box = itemReview.querySelector('.item-review-box');
    box.textContent = '';
    const [name, image] = boss.items[item];
    const pic = document.createElement('img');
    pic.src = WIKI + image;
    pic.alt = '';
    pic.addEventListener('error', () => pic.remove());
    const title = document.createElement('h3');
    title.textContent = name;
    box.append(pic, title);
    const mine = claims.filter((c) => c.item === item).sort((a, b) => a.team.localeCompare(b.team));
    if (!mine.length) {
      const none = document.createElement('p');
      none.textContent = 'No team has marked this item yet.';
      box.appendChild(none);
    }
    mine.forEach((c) => {
      const row = document.createElement('div');
      row.className = 'claim-row';
      const label = document.createElement('span');
      label.style.color = TEAM_COLOURS[c.team];
      label.textContent = 'Team ' + c.team + (c.by ? ' (' + c.by + ')' : '') + (c.status === 'approved' ? ' - approved' : '');
      row.appendChild(label);
      const act = (text, className, action) => {
        const b = document.createElement('button');
        b.className = className;
        b.textContent = text;
        b.addEventListener('click', async () => {
          try {
            await itemsApi('PATCH', { item, team: c.team, action });
            say(action === 'approve' ? 'Approved for Team ' + c.team + '.' : 'Mark removed for Team ' + c.team + '.');
          } catch (error) {
            say(error.message, true);
          }
          claimsKey = '';
          await loadClaims(true);
        });
        row.appendChild(b);
      };
      if (c.status === 'approved') act('Remove', 'deny', 'remove');
      else { act('Approve', 'approve', 'approve'); act('Deny', 'deny', 'deny'); }
      box.appendChild(row);
    });
    // An organiser who also plays on a team can mark it for their own team from here
    if (PLAY_TEAMS.includes(me.team) && !mine.some((c) => c.team === me.team)) {
      const own = document.createElement('button');
      own.className = 'own-mark';
      own.textContent = 'Mark for my team (Team ' + me.team + ')';
      own.addEventListener('click', async () => { await markItem(item); openItem(item); });
      box.appendChild(own);
    }
    const close = document.createElement('button');
    close.className = 'close-review';
    close.textContent = 'Close';
    close.addEventListener('click', closeItem);
    box.appendChild(close);
    itemReview.hidden = false;
  }
  function closeItem() { itemReview.hidden = true; reviewItem = null; }
  itemReview.addEventListener('click', (e) => { if (e.target === itemReview) closeItem(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeItem(); });

  window.whoAmI.then((who) => {
    me = who;
    if (!canPost()) {
      drop.classList.add('locked');
      hint.textContent = '';
      if (me.loggedIn) {
        hint.textContent = 'Only members of the clan Discord server can post screenshots.';
      } else {
        const link = document.createElement('a');
        link.href = '/api/auth/login?next=' + encodeURIComponent(location.pathname + location.search);
        link.textContent = 'Log in with Discord';
        hint.append(link, ' to post a screenshot.');
      }
    }
    if (me.canReview) say((me.isAdmin ? 'Admin' : 'Moderator') + ': click an item or View on a blurred picture to approve or deny it. Right click any picture to delete it.');
    shown = '';
    load(true);
    loadClaims(true);
  });
  // Pick up pictures that other people add, but only while this page is on screen
  setInterval(() => { if (!document.hidden) { load(); loadClaims(); } }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
}
