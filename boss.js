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

// ---- Submissions: pictures that everyone can see ----
if (boss) {
  const bossId = new URLSearchParams(location.search).get('boss');
  const drop = document.getElementById('drop');
  const status = document.getElementById('status');
  const shots = document.getElementById('shots');
  const none = document.getElementById('none');
  const fileInput = document.getElementById('file');
  const viewer = document.getElementById('viewer');
  const big = document.getElementById('big');
  let shown = '';
  let password = ''; // the admin password, kept only while this tab is open
  try { password = sessionStorage.getItem('lbb-admin') || ''; } catch (e) { /* private window: stay logged out */ }
  let isMod = false; // logged in with Discord as a clan moderator
  const canDelete = () => Boolean(password) || isMod;
  const adminButton = document.getElementById('adminButton');
  const loginForm = document.getElementById('login');

  let fade;
  const say = (text, isError) => {
    status.textContent = text;
    status.className = 'status' + (isError ? ' error' : '');
    clearTimeout(fade);
    if (!text.startsWith('Uploading')) fade = setTimeout(() => { status.textContent = ''; }, 6000);
  };

  // Ordinary checks can be shared between visitors by Vercel's cache; after your own change, ask for a fresh copy
  async function load(fresh) {
    try {
      const response = await fetch('/api/submissions?boss=' + bossId + (fresh ? '&t=' + Date.now() : ''));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const ids = data.submissions.map((s) => s.id).join() + (password ? '|admin' : '');
      none.hidden = data.submissions.length > 0;
      if (ids === shown) return; // nothing new, so leave the pictures alone
      shown = ids;
      shots.textContent = '';
      data.submissions.forEach((s) => {
        const box = document.createElement('div');
        box.className = 'shot';
        const link = document.createElement('a');
        link.href = '/api/submission-image?id=' + s.id;
        link.title = new Date(s.time).toLocaleString();
        const img = document.createElement('img');
        img.src = link.href;
        img.alt = 'Submitted screenshot';
        img.loading = 'lazy';
        link.appendChild(img);
        link.addEventListener('click', (e) => {
          e.preventDefault();
          if (held) { held = false; return; } // a press and hold just opened the menu
          big.src = link.href;
          viewer.hidden = false;
        });
        box.appendChild(link);
        // Right click (or press and hold on a phone) opens the menu, but only in admin mode
        box.addEventListener('contextmenu', (e) => {
          if (!canDelete()) return; // everyone else gets their browser's normal menu
          e.preventDefault();
          showMenu(e.clientX, e.clientY, s.id, link.href);
        });
        let hold;
        box.addEventListener('touchstart', (e) => {
          if (!canDelete()) return;
          const touch = e.touches[0];
          hold = setTimeout(() => { held = true; showMenu(touch.clientX, touch.clientY, s.id, link.href); }, 600);
        }, { passive: true });
        ['touchmove', 'touchend', 'touchcancel'].forEach((type) => box.addEventListener(type, () => clearTimeout(hold), { passive: true }));
        shots.appendChild(box);
      });
    } catch (error) {
      say('Could not load submissions: ' + error.message, true);
    }
  }

  // The right-click menu, styled like the game's
  let held = false;
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.hidden = true;
  document.body.appendChild(menu);
  const closeMenu = () => { menu.hidden = true; };
  function showMenu(x, y, id, href) {
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'menu-title';
    title.textContent = 'Choose Option';
    menu.appendChild(title);
    [['Open', () => { big.src = href; viewer.hidden = false; }], ['Delete', () => removePicture(id)], ['Cancel', () => {}]].forEach(([label, action]) => {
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
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  async function removePicture(id) {
    const headers = password ? { Authorization: 'Bearer ' + password } : {}; // moderators are recognised by their Discord login instead
    const response = await fetch('/api/submissions?boss=' + bossId + '&id=' + id, { method: 'DELETE', headers });
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 401 && password) logOut();
      return say(data.error, true);
    }
    say('Picture deleted.');
    shown = '';
    load(true);
  }

  function logOut() {
    password = '';
    try { sessionStorage.removeItem('lbb-admin'); } catch (e) { /* nothing to clear */ }
    adminButton.textContent = 'Admin login';
    shown = '';
    load();
  }

  adminButton.addEventListener('click', () => {
    if (password) return logOut();
    loginForm.hidden = !loginForm.hidden;
    if (!loginForm.hidden) document.getElementById('pass').focus();
  });
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const typed = document.getElementById('pass').value;
    const response = await fetch('/api/admin', { method: 'POST', headers: { Authorization: 'Bearer ' + typed } });
    const data = await response.json();
    if (!response.ok) return say(data.error, true);
    password = typed;
    try { sessionStorage.setItem('lbb-admin', typed); } catch (err) { /* works for this visit only */ }
    document.getElementById('pass').value = '';
    loginForm.hidden = true;
    adminButton.textContent = 'Log out of admin';
    say('Admin mode: right click a picture to delete it.');
    shown = '';
    load();
  });
  if (password) adminButton.textContent = 'Log out of admin';
  window.whoAmI.then((me) => {
    isMod = Boolean(me.isMod);
    if (isMod && !password) say('Moderator: right click a picture to delete it.');
  });

  // Shrinks a picture so it is quick to send and fits in the database
  async function shrink(file) {
    const bitmap = await createImageBitmap(file);
    let scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    let quality = 0.85;
    for (let attempt = 0; attempt < 8; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', quality);
      if (url.length < 780000) return url;
      quality = Math.max(0.5, quality - 0.1);
      scale *= 0.85;
    }
    throw new Error('That picture is too big.');
  }

  async function upload(files) {
    const pictures = files.filter((f) => f.type.startsWith('image/'));
    if (!pictures.length) return say('Only picture files can be added.', true);
    let done = 0;
    for (const file of pictures) {
      say('Uploading ' + (done + 1) + ' of ' + pictures.length + '...');
      try {
        const image = await shrink(file);
        const response = await fetch('/api/submissions?boss=' + bossId, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        done++;
      } catch (error) {
        say('Could not upload: ' + error.message, true);
        await load(true);
        return;
      }
    }
    say(done === 1 ? 'Picture added.' : done + ' pictures added.');
    await load(true);
  }

  ['dragenter', 'dragover'].forEach((type) => drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((type) => drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => upload([...e.dataTransfer.files]));
  document.getElementById('hint').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => { upload([...fileInput.files]); fileInput.value = ''; });
  document.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData ? e.clipboardData.files : [])];
    if (files.length) { e.preventDefault(); upload(files); }
  });
  // Stop a picture dropped just outside the box from replacing the page
  ['dragover', 'drop'].forEach((type) => window.addEventListener(type, (e) => e.preventDefault()));
  viewer.addEventListener('click', () => { viewer.hidden = true; big.removeAttribute('src'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') viewer.click(); });

  load(true);
  // Pick up pictures that other people add, but only while this page is on screen
  setInterval(() => { if (!document.hidden) load(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
}
