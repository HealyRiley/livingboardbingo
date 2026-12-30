// Shows one boss's unique items. The boss comes from the address, e.g. boss.html?boss=zulrah
// A custom tile an organiser added isn't in boss-data.js: it is read from the map first
(() => {
  const id = new URLSearchParams(location.search).get('boss') || '';
  if (BOSSES[id] || !/^custom-[0-9a-f]{12}$/.test(id)) return;
  try {
    const request = new XMLHttpRequest();
    request.open('GET', '/api/map', false);
    request.send();
    const customs = JSON.parse(request.responseText).customs || {};
    const make = (cid) => { // a custom tile, or a copy of a tile that is on the board twice
      const c = customs[cid];
      if (!c) return null;
      if (c.of) { const base = BOSSES[c.of] || make(c.of); return base ? { ...base, name: c.name, custom: true, clone: true, of: c.of } : null; }
      return { name: c.name, tier: 'Custom', skill: true, challenge: true, custom: true, tileImage: 'ch_Casket.png', items: [] };
    };
    const entry = make(id);
    if (entry) BOSSES[id] = entry;
  } catch (e) { /* shows the missing page */ }
})();
// One box on the page: a drop (index below the drop count), "Any unique drop" (the next index) or the custom-text box (the one after)
function buildCard(boss, base) {
  const card = document.createElement('div');
  card._item = base;
  if (base < boss.items.length) {
    const [name, image] = boss.items[base];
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
    return card;
  }
  const which = base === boss.items.length ? 'any' : 'custom';
  card.className = 'item extra ' + which;
  card.hidden = true;
  if (which === 'any') {
    const label = document.createElement('div');
    label.className = 'name';
    label.textContent = 'Any unique drop';
    card.appendChild(label);
  } else {
    const label = document.createElement('div');
    label.className = 'name custom-text';
    const input = document.createElement('input');
    input.className = 'custom-input';
    input.maxLength = 120;
    input.placeholder = '[Insert text here]';
    input.hidden = true;
    input.addEventListener('click', (e) => e.stopPropagation());
    card.append(label, input);
  }
  return card;
}

const boss = BOSSES[new URLSearchParams(location.search).get('boss')];

if (!boss) {
  document.getElementById('missing').hidden = false;
} else {
  document.title = (boss.name || 'Challenge tile') + ' submissions - Living Board Bingo';
  document.getElementById('title').textContent = boss.name || 'Challenge tile';
  const list = document.getElementById('items');
  if (boss.skill) document.querySelector('.note').textContent = 'Add a screenshot of your progress in the Submissions box below.';
  if (boss.items.length > 9) list.classList.add('many'); // bosses with lots of drops wrap into rows
  boss.items.forEach((_, i) => list.appendChild(buildCard(boss, i)));
  // Two extra white boxes, hidden until an organiser reveals them from the right-click menu
  list.appendChild(buildCard(boss, boss.items.length));
  list.appendChild(buildCard(boss, boss.items.length + 1));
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
  let me = { loggedIn: false, isMember: false, isAdmin: false, canReview: false };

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
  const feed = makeFeed({ shots, none, say, listUrl: '/api/submissions?boss=' + bossId });
  const load = (fresh) => (fresh ? feed.refresh() : feed.load());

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
        const image = await shrink(bitmap, 1280, 250000, 0.72);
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

  // ---- Hidden drops ----
  // The admin and Event Coordinators can hide a unique drop: they still see it faintly, everyone else doesn't see it at all.
  let hidden = new Set();
  let extras = {};
  let points = {};
  let dupes = {};
  const dupeOf = (item) => item >= 100 ? (dupes[bossId] || []).find((d) => d.n === item) : null;
  const baseOf = (item) => { const d = dupeOf(item); return d ? d.of : item; };
  function applyHidden() {
    const ex = extras[bossId] || {};
    document.querySelectorAll('#items .item').forEach((card) => {
      const item = card._item;
      const dupe = dupeOf(item); // a copy of another box (its own number, 100 or more)
      const extra = (dupe ? dupe.of : item) - boss.items.length;
      card.querySelectorAll('.points').forEach((el) => el.remove());
      const value = points[bossId + ':' + item];
      if (value && !card.querySelector('.points-input')) { const badge = document.createElement('div'); badge.className = 'points'; badge.textContent = value; card.appendChild(badge); }
      if (boss.skill && extra === 0) { card.hidden = true; return; } // skills have no "Any unique drop" box
      // 0 = "Any unique drop", 1 = custom text, negative = a normal drop
      const isHidden = dupe ? hidden.has(bossId + ':' + item) : extra === 0 ? !ex.any : extra === 1 ? !ex.custom : hidden.has(bossId + ':' + item);
      if (extra === 1) {
        const label = card.querySelector('.custom-text');
        const input = card.querySelector('.custom-input');
        const shownText = (dupe ? dupe.text : ex.text) || '';
        label.textContent = shownText;
        label.hidden = Boolean(me.isOrganiser);
        input.hidden = !me.isOrganiser;
        if (document.activeElement !== input) input.value = shownText;
      }
      card.hidden = isHidden && !me.isOrganiser;
      card.style.opacity = isHidden && me.isOrganiser ? (extra >= 0 ? '0.6' : '0.25') : '';
      card.title = isHidden && me.isOrganiser ? 'Hidden from players' : '';
    });
  }
  // ---- Instructions ----
  // Text the admin and Event Coordinators write; everyone who opens this boss tile can read it
  const instructions = document.getElementById('instructions');
  const instructionsInput = document.getElementById('instructionsInput');
  const instructionsText = document.getElementById('instructionsText');
  const instructionsSave = document.getElementById('instructionsSave');
  const instructionsStatus = document.getElementById('instructionsStatus');
  let savedNote = '';
  function showNote(text) {
    savedNote = text || '';
    if (me.isOrganiser) {
      instructions.hidden = false;
      instructionsInput.hidden = false;
      instructionsSave.hidden = false;
      instructionsText.hidden = true;
      if (document.activeElement !== instructionsInput) instructionsInput.value = savedNote; // don't overwrite while typing
    } else {
      instructionsInput.hidden = true;
      instructionsSave.hidden = true;
      instructionsText.hidden = false;
      instructionsText.textContent = savedNote;
      instructions.hidden = !savedNote;
    }
  }
  document.getElementById('instructionsButton').addEventListener('click', async () => {
    try {
      const response = await fetch('/api/map', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'setNote', boss: bossId, text: instructionsInput.value }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong.');
      savedNote = (data.notes || {})[bossId] || '';
      instructionsInput.value = savedNote;
      instructionsStatus.textContent = 'Saved.';
    } catch (error) {
      instructionsStatus.textContent = error.message;
    }
    setTimeout(() => { instructionsStatus.textContent = ''; }, 4000);
  });

  const entryOf = (item) => { const d = dupeOf(item); const base = d ? d.of : item; return boss.items[base] || (base === boss.items.length ? ['Any unique drop', ''] : [(d ? d.text : (extras[bossId] || {}).text) || 'Custom box', '']); };
  async function loadHidden() {
    try {
      const data = await ((await (window.takeEarly && window.takeEarly('/api/map'))) || await fetch('/api/map?t=' + Date.now(), { cache: 'no-store' })).json();
      hidden = new Set(data.hidden || []);
      extras = data.extras || {};
      points = data.points || {};
      dupes = data.dupes || {};
      renderDupes();
      if (boss.challenge) { boss.name = (data.names || {})[bossId] || ((data.customs || {})[bossId] || {}).name || ''; document.getElementById('title').textContent = boss.name || 'Challenge tile'; document.title = (boss.name || 'Challenge tile') + ' submissions - Living Board Bingo'; }
      showNote((data.notes || {})[bossId]);
      applyHidden();
    } catch (e) { /* try again next time */ }
  }
  async function setExtra(which, fields) {
    try {
      const response = await fetch('/api/map', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'setExtra', boss: bossId, which, ...fields }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong.');
      extras = data.extras || {};
      points = data.points || {};
      applyHidden();
      if (fields.shown !== undefined) say(fields.shown ? 'Shown: players can see this box now.' : 'Hidden: players can no longer see this box.');
    } catch (error) {
      say(error.message, true);
    }
  }
  document.getElementById('items').addEventListener('change', (e) => {
    if (!e.target.classList.contains('custom-input')) return;
    const item = e.target.closest('.item')._item;
    if (item >= 100) setDupeAction('setDupeText', { n: item, text: e.target.value }); else setExtra('custom', { text: e.target.value });
  });
  async function savePoints(item, raw) {
    try {
      const response = await fetch('/api/map', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'setPoints', boss: bossId, item, points: String(raw).trim() === '' ? 0 : Number(raw) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong.');
      points = data.points || {};
      say(Number(raw) ? 'Point value saved.' : 'Points removed.');
    } catch (error) {
      say(error.message, true);
    }
    applyHidden();
  }
  // Typing the points straight into a little box at the top right of the card
  function setPoints(item, clear) {
    if (clear) return savePoints(item, 0);
    const card = [...document.querySelectorAll('#items .item')].find((c) => c._item === item);
    if (!card || card.querySelector('.points-input')) return;
    card.querySelectorAll('.points').forEach((el) => el.remove());
    const input = document.createElement('input');
    input.type = 'number';
    input.className = 'points-input';
    input.placeholder = 'Points';
    input.value = points[bossId + ':' + item] || '';
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      input.remove();
      if (save) savePoints(item, input.value); else applyHidden();
    };
    ['click', 'contextmenu', 'mousedown'].forEach((type) => input.addEventListener(type, (e) => e.stopPropagation()));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); });
    input.addEventListener('blur', () => finish(true));
    card.appendChild(input);
    input.focus();
    input.select();
  }
  async function setHidden(item, value) {
    const extra = item - boss.items.length;
    if (item < 100 && extra >= 0) return setExtra(extra === 0 ? 'any' : 'custom', { shown: !value });
    try {
      const response = await fetch('/api/map', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'hideItem', boss: bossId, item, hidden: value }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong.');
      hidden = new Set(data.hidden || []);
      applyHidden();
      say(value ? 'Hidden: players can no longer see this drop.' : 'Revealed: players can see this drop now.');
    } catch (error) {
      say(error.message, true);
    }
  }

  // ---- Marking unique items for your team ----
  // A player clicks an item: it gets their team's colour, lightly blurred, "Awaiting moderator approval".
  // Clicking again takes it away, until an organiser approves it. Organisers click to approve or deny.
  const itemCards = []; // every box on the page (copies included), filled in by registerCard below
  const PLAY_TEAMS = ['1', '2', '3', '4'];
  let claims = [];
  let claimsKey = '';

  const itemsApi = (method, body) => Promise.resolve(method === 'GET' && window.takeEarly && window.takeEarly('/api/items?boss=' + bossId)).then((early) => early || fetch('/api/items?boss=' + bossId + (method === 'GET' && body ? '&t=' + Date.now() : ''), {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  })).then(async (response) => {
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
    itemCards.forEach((card) => {
      const item = card._item;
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

  // Moderators can only act on their own team's marks; the admin and Event Coordinators on all of them
  const mayAct = (team) => Boolean(me.canReview) && (!me.reviewTeam || me.reviewTeam === team);

  function wireClick(card) {
    const item = card._item;
    card.addEventListener('click', () => {
      if (me.canReview) return openItem(item);
      if (PLAY_TEAMS.includes(me.team)) return markItem(item);
      say(me.loggedIn ? 'Join Team 1, 2, 3 or 4 on the main page to mark items.' : 'Log in with Discord to mark items for your team.', true);
    });
  }

  // Organisers: right click (or press and hold on a phone) an item for a menu, including "Remove <team> colour"
  const itemMenu = document.createElement('div');
  itemMenu.className = 'menu';
  itemMenu.hidden = true;
  document.body.appendChild(itemMenu);
  const closeItemMenu = () => { itemMenu.hidden = true; };

  async function removeClaim(item, team) {
    try {
      await itemsApi('PATCH', { item, team, action: 'remove' });
      say('Colour removed for Team ' + team + '.');
    } catch (error) {
      say(error.message, true);
    }
    claimsKey = '';
    await loadClaims(true);
  }

  async function addClaim(item, team) {
    try {
      await itemsApi('PATCH', { item, team, action: 'add' });
      say('Added for Team ' + team + ' (approved).');
    } catch (error) {
      say(error.message, true);
    }
    claimsKey = '';
    await loadClaims(true);
  }

  function showItemMenu(x, y, item) {
    itemMenu.textContent = '';
    const title = document.createElement('div');
    title.className = 'menu-title';
    title.textContent = entryOf(item)[0];
    itemMenu.appendChild(title);
    const mine = claims.filter((c) => c.item === item).sort((a, b) => a.team.localeCompare(b.team));
    const options = mine.filter((c) => mayAct(c.team)).map((c) => ['Remove Team ' + c.team + ' colour', () => removeClaim(item, c.team), TEAM_COLOURS[c.team]]);
    const removable = mine.filter((c) => mayAct(c.team));
    if (removable.length > 1) options.push(['Remove all colours', async () => { for (const c of removable) await removeClaim(item, c.team); }]);
    PLAY_TEAMS.filter((t) => mayAct(t) && !mine.some((c) => c.team === t && c.status === 'approved')).forEach((t) => options.push(['Add Team ' + t + ' colour', () => addClaim(item, t), TEAM_COLOURS[t]]));
    if (me.isOrganiser) {
      const extra = item - boss.items.length;
      const isHidden = item >= 100 ? hidden.has(bossId + ':' + item) : extra === 0 ? !(extras[bossId] || {}).any : extra === 1 ? !(extras[bossId] || {}).custom : hidden.has(bossId + ':' + item);
      options.push([(isHidden ? 'Reveal this ' : 'Hide this ') + 'box', () => setHidden(item, !isHidden)]);
      options.push(['Duplicate this box', () => setDupeAction('addDupe', { of: baseOf(item) })]);
      if (item >= 100) options.push(['Delete this copy', () => setDupeAction('delDupe', { n: item })]);
    }
    if (me.isOrganiser) options.push([points[bossId + ':' + item] ? 'Edit point value' : 'Set point value', () => setPoints(item)]);
    if (me.isOrganiser && points[bossId + ':' + item]) options.push(['Remove points', () => setPoints(item, true)]);
    options.push(['Open', () => openItem(item)], ['Cancel', () => {}]);
    options.forEach(([label, action, colour]) => {
      const row = document.createElement('button');
      row.className = 'menu-row';
      row.textContent = label;
      if (colour) row.style.borderLeft = '6px solid ' + colour;
      row.addEventListener('click', () => { closeItemMenu(); action(); });
      itemMenu.appendChild(row);
    });
    itemMenu.hidden = false;
    itemMenu.style.left = Math.max(0, Math.min(x, innerWidth - itemMenu.offsetWidth)) + 'px';
    itemMenu.style.top = Math.max(0, Math.min(y, innerHeight - itemMenu.offsetHeight)) + 'px';
  }
  document.addEventListener('click', (e) => { if (!itemMenu.contains(e.target)) closeItemMenu(); });
  document.addEventListener('scroll', closeItemMenu, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeItemMenu(); });

  function wireMenu(card) {
    const item = card._item;
    card.addEventListener('contextmenu', (e) => {
      if (!me.canReview) return; // everyone else gets their browser's normal menu
      e.preventDefault();
      showItemMenu(e.clientX, e.clientY, item);
    });
    let hold;
    let held = false;
    card.addEventListener('touchstart', (e) => {
      if (!me.canReview) return;
      const touch = e.touches[0];
      hold = setTimeout(() => { held = true; showItemMenu(touch.clientX, touch.clientY, item); }, 600);
    }, { passive: true });
    ['touchmove', 'touchend', 'touchcancel'].forEach((type) => card.addEventListener(type, () => clearTimeout(hold), { passive: true }));
    card.addEventListener('click', (e) => { if (held) { held = false; e.stopImmediatePropagation(); } }, true); // the press-and-hold shouldn't also open the pop-up
  }
  function registerCard(card) { itemCards.push(card); wireClick(card); wireMenu(card); }
  document.querySelectorAll('#items .item').forEach(registerCard);

  // Copies of a box (a second "Scurrius spine", say): each one is marked, pointed and hidden on its own
  async function setDupeAction(action, fields) {
    try {
      const response = await fetch('/api/map', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, boss: bossId, ...fields }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong.');
      dupes = data.dupes || {};
      hidden = new Set(data.hidden || []);
      points = data.points || {};
      renderDupes();
    } catch (error) {
      say(error.message, true);
    }
  }
  function renderDupes() {
    document.querySelectorAll('#items .item.dupe').forEach((c) => { const i = itemCards.indexOf(c); if (i >= 0) itemCards.splice(i, 1); c.remove(); });
    (dupes[bossId] || []).forEach((d) => {
      const card = buildCard(boss, d.of);
      card._item = d.n;
      card.classList.add('dupe');
      const sameKind = [...document.querySelectorAll('#items .item')].filter((c) => baseOf(c._item) === d.of);
      sameKind[sameKind.length - 1].after(card); // right after the box it copies (and any earlier copies)
      registerCard(card);
    });
    applyHidden();
    drawClaims();
  }

  // The organisers' pop-up for one item
  const itemReview = document.getElementById('itemReview');
  let reviewItem = null;
  function openItem(item) {
    reviewItem = item;
    const box = itemReview.querySelector('.item-review-box');
    box.textContent = '';
    const [name, image] = entryOf(item);
    const pic = document.createElement('img');
    if (image) pic.src = WIKI + image;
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
      if (!mayAct(c.team)) return box.appendChild(row); // moderators only see other teams' marks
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
    feed.setMe(who);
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
    if (me.canReview) say((me.isAdmin ? 'Admin' : me.isMod ? 'Moderator' : 'Event Coordinator') + ': click an item or a blurred picture to approve or deny it. Right click an item to remove its colour, or a picture to delete it.');
    applyHidden();
    load(true);
    loadClaims(true);
    loadHidden();
  });
  // Pick up pictures that other people add, but only while this page is on screen
  setInterval(() => { if (!document.hidden) { load(); loadClaims(); loadHidden(); } }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
}
