// The team lists under the board, and the "choose your team" pop-up shown after logging in with Discord.
// Uses TEAMS (names and colours) from script.js.
(() => {
  const COLUMNS = TEAMS.map((t, i) => ({ id: String(i + 1), name: t.name, colour: t.roof[0] }))
    .concat([{ id: 'coord', name: 'Event Coordinators', colour: '#000000' }]);
  const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';
  const area = document.getElementById('teams');
  let me = {};
  let shown = '';

  // ---- The five columns ----
  const lists = {};
  COLUMNS.forEach((c) => {
    const column = document.createElement('section');
    column.className = 'team-column' + (c.id === 'coord' ? ' coord' : '');
    const heading = document.createElement('h2');
    heading.textContent = c.name;
    heading.style.color = c.colour;
    const list = document.createElement('ul');
    lists[c.id] = list;
    column.append(heading, list);
    area.appendChild(column);
  });

  async function load(fresh) {
    try {
      const response = await fetch('/api/team' + (fresh ? '?t=' + Date.now() : ''));
      const data = await response.json();
      if (!response.ok) return;
      const key = JSON.stringify(data.teams) + me.isAdmin;
      if (key === shown) return;
      shown = key;
      COLUMNS.forEach((c) => {
        const list = lists[c.id];
        list.textContent = '';
        (data.teams[c.id] || []).forEach((person) => {
          const row = document.createElement('li');
          const pic = document.createElement('img');
          pic.src = person.avatar || DEFAULT_AVATAR;
          pic.alt = '';
          const name = document.createElement('span');
          name.textContent = person.name;
          row.append(pic, name);
          row.addEventListener('contextmenu', (e) => {
            if (!me.isAdmin) return; // only the admin can take someone off a list
            e.preventDefault();
            showMenu(e.clientX, e.clientY, person);
          });
          list.appendChild(row);
        });
        if (!list.children.length) {
          const empty = document.createElement('li');
          empty.className = 'empty';
          empty.textContent = 'Nobody yet';
          list.appendChild(empty);
        }
      });
    } catch (e) { /* try again next time */ }
  }

  // ---- Admin right-click: remove someone so they can choose again ----
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.hidden = true;
  document.body.appendChild(menu);
  function showMenu(x, y, person) {
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'menu-title';
    title.textContent = person.name;
    menu.appendChild(title);
    [['Remove from team', async () => {
      await fetch('/api/team?user=' + person.id, { method: 'DELETE' });
      shown = '';
      load(true);
    }], ['Cancel', () => {}]].forEach(([label, action]) => {
      const row = document.createElement('button');
      row.className = 'menu-row';
      row.textContent = label;
      row.addEventListener('click', () => { menu.hidden = true; action(); });
      menu.appendChild(row);
    });
    menu.hidden = false;
    menu.style.left = Math.max(0, Math.min(x, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(y, innerHeight - menu.offsetHeight)) + 'px';
  }
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.hidden = true; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.hidden = true; });

  // ---- "Choose your team" pop-up ----
  function askForTeam() {
    const overlay = document.createElement('div');
    overlay.className = 'picker';
    const box = document.createElement('div');
    box.className = 'picker-box';
    const title = document.createElement('h2');
    title.textContent = 'Choose your team';
    const note = document.createElement('p');
    note.textContent = 'Pick carefully: only the admin can change it afterwards.';
    const buttons = document.createElement('div');
    buttons.className = 'picker-buttons';
    const error = document.createElement('p');
    error.className = 'picker-error';
    const form = document.createElement('form');
    form.className = 'picker-pass';
    form.hidden = true;
    const pass = document.createElement('input');
    pass.type = 'password';
    pass.placeholder = 'Event coordinator password';
    pass.autocomplete = 'off';
    const go = document.createElement('button');
    go.textContent = 'Join';
    form.append(pass, go);

    async function join(team, password) {
      error.textContent = '';
      const response = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ team, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { error.textContent = data.error || 'Something went wrong.'; return; }
      overlay.remove();
      me.team = team;
      shown = '';
      load(true);
    }

    COLUMNS.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'picker-team' + (c.id === 'coord' ? ' coord' : '');
      b.textContent = c.id === 'coord' ? 'Event Coordinator' : c.name;
      if (c.id !== 'coord') b.style.background = c.colour;
      b.addEventListener('click', () => {
        if (c.id !== 'coord') return join(c.id);
        form.hidden = false;
        pass.focus();
      });
      buttons.appendChild(b);
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); join('coord', pass.value); });
    const later = document.createElement('button');
    later.className = 'picker-later';
    later.textContent = 'Not now';
    later.addEventListener('click', () => overlay.remove());
    box.append(title, note, buttons, form, error, later);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  }

  window.whoAmI.then((who) => {
    me = who;
    if (me.loggedIn && me.isMember && !me.team) askForTeam();
    shown = '';
    load(true);
  });
  setInterval(() => { if (!document.hidden) load(); }, 30000);
})();
