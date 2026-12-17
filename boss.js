// Shows one boss's unique items. The boss comes from the address, e.g. boss.html?boss=zulrah
// A custom tile an organiser added isn't in boss-data.js: it is read from the map first
(() => {
  const id = new URLSearchParams(location.search).get('boss') || '';
  if (BOSSES[id] || !/^custom-[0-9a-f]{12}$/.test(id)) return;
  try {
    const request = new XMLHttpRequest();
    request.open('GET', '/api/map', false);
    request.send();
    const c = (JSON.parse(request.responseText).customs || {})[id];
    if (c) BOSSES[id] = { name: c.name, tier: 'Custom', skill: true, challenge: true, custom: true, tileImage: 'ch_Casket.png', items: [] };
  } catch (e) { /* shows the missing page */ }
})();
const boss = BOSSES[new URLSearchParams(location.search).get('boss')];

if (!boss) {
  document.getElementById('missing').hidden = false;
} else {
  document.title = (boss.name || 'Challenge tile') + ' submissions - Living Board Bingo';
  document.getElementById('title').textContent = boss.name || 'Challenge tile';
  const list = document.getElementById('items');
  if (boss.skill) document.querySelector('.note').textContent = 'Add a screenshot of your progress in the Submissions box below.';
  if (boss.items.length > 9) list.classList.add('many'); // bosses with lots of drops wrap into rows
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
  // Two extra white boxes, hidden until an organiser reveals them from the right-click menu
  ['any', 'custom'].forEach((which) => {
    const card = document.createElement('div');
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

  // ---- Hidden drops ----
  // The admin and Event Coordinators can hide a unique drop: they still see it faintly, everyone else doesn't see it at all.
  let hidden = new Set();
  let extras = {};
  let points = {};
  function applyHidden() {
    const ex = extras[bossId] || {};
    document.querySelectorAll('#items .item').forEach((card, item) => {
      const extra = item - boss.items.length;
      card.querySelectorAll('.points').forEach((el) => el.remove());
      const value = points[bossId + ':' + item];
      if (value && !card.querySelector('.points-input')) { const badge = document.createElement('div'); badge.className = 'points'; badge.textContent = value; card.appendChild(badge); }
      if (boss.skill && extra === 0) { card.hidden = true; return; } // skills have no "Any unique drop" box
      // 0 = "Any unique drop", 1 = custom text, negative = a normal drop
      const isHidden = extra === 0 ? !ex.any : extra === 1 ? !ex.custom : hidden.has(bossId + ':' + item);
      if (extra === 1) {
        const label = card.querySelector('.custom-text');
        const input = card.querySelector('.custom-input');
        label.textContent = ex.text || '';
        label.hidden = Boolean(me.isOrganiser);
        input.hidden = !me.isOrganiser;
        if (document.activeElement !== input) input.value = ex.text || '';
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

  const entryOf = (item) => boss.items[item] || (item === boss.items.length ? ['Any unique drop', ''] : [(extras[bossId] || {}).text || 'Custom box', '']);
  async function loadHidden() {
    try {
      const data = await ((await (window.takeEarly && window.takeEarly('/api/map'))) || await fetch('/api/map?t=' + Date.now(), { cache: 'no-store' })).json();
      hidden = new Set(data.hidden || []);
      extras = data.extras || {};
      points = data.points || {};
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
  document.querySelector('#items .custom-input').addEventListener('change', (e) => setExtra('custom', { text: e.target.value }));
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
    const card = document.querySelectorAll('#items .item')[item];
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
    if (extra >= 0) return setExtra(extra === 0 ? 'any' : 'custom', { shown: !value });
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
  const itemCards = [...document.querySelectorAll('#items .item')];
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

  // Moderators can only act on their own team's marks; the admin and Event Coordinators on all of them
  const mayAct = (team) => Boolean(me.canReview) && (!me.reviewTeam || me.reviewTeam === team);

  itemCards.forEach((card, item) => {
    card.addEventListener('click', () => {
      if (me.canReview) return openItem(item);
      if (PLAY_TEAMS.includes(me.team)) return markItem(item);
      say(me.loggedIn ? 'Join Team 1, 2, 3 or 4 on the main page to mark items.' : 'Log in with Discord to mark items for your team.', true);
    });
  });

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
      const isHidden = extra === 0 ? !(extras[bossId] || {}).any : extra === 1 ? !(extras[bossId] || {}).custom : hidden.has(bossId + ':' + item);
      options.push([(isHidden ? 'Reveal this ' : 'Hide this ') + (extra >= 0 ? 'box' : 'drop'), () => setHidden(item, !isHidden)]);
    }
    if (me.isOrganiser) options.push([points[bossId + ':' + item] ? 'Change point value' : 'Set point value', () => setPoints(item)]);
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

  itemCards.forEach((card, item) => {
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
  });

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
