// The team lists under the board, and the "choose your team" pop-up shown after logging in with Discord.
// Uses TEAMS (names and colours) from script.js.
(() => {
  const COLUMNS = TEAMS.map((t, i) => ({ id: String(i + 1), name: t.name, colour: t.roof[0] }))
    .concat([{ id: 'coord', name: 'Event Coordinators', colour: '#ffff00' }]);
  const DEFAULT_AVATAR = 'https://cdn.discordapp.com/embed/avatars/0.png';
  const area = document.getElementById('teams');
  let me = {};
  let shown = '';

  // The gavel shown beside a Discord moderator's name
  const modIcon = () => {
    const icon = document.createElement('img');
    icon.src = 'mod-icon.png?v=2';
    icon.alt = 'Moderator';
    icon.title = 'Moderator: ask them to approve a submission';
    icon.className = 'mod-icon';
    return icon;
  };

  // ---- The five columns ----
  const lists = {};
  const totals = {};
  COLUMNS.forEach((c) => {
    const column = document.createElement('section');
    column.className = 'team-column' + (c.id === 'coord' ? ' coord' : '');
    const heading = document.createElement('h2');
    heading.textContent = c.name;
    heading.style.color = c.colour;
    const list = document.createElement('ul');
    lists[c.id] = list;
    // Organisers can type in a name for someone who isn't using Discord
    const add = document.createElement('form');
    add.className = 'add-name';
    add.hidden = true;
    const input = document.createElement('input');
    input.placeholder = 'Add a name';
    input.maxLength = 32;
    const go = document.createElement('button');
    go.textContent = 'Add';
    add.append(input, go);
    add.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      if (await change('POST', '', { team: c.id, name: input.value })) input.value = '';
    });
    let total = null;
    if (c.id !== 'coord') { // each team's points sit under its name, in the team's colour
      total = document.createElement('div');
      total.className = 'team-total';
      total.style.color = c.colour;
      total.textContent = 'Total: 0';
      totals[c.id] = total;
    }
    column.append(heading, ...(total ? [total] : []), list, add);
    // Organisers can drag a name onto another team
    column.addEventListener('dragover', (e) => {
      if (!me.canManageTeams || !dragging) return;
      e.preventDefault();
      column.classList.add('drop-here');
    });
    column.addEventListener('dragleave', (e) => { if (!column.contains(e.relatedTarget)) column.classList.remove('drop-here'); });
    column.addEventListener('drop', (e) => {
      column.classList.remove('drop-here');
      if (!me.canManageTeams || !dragging) return;
      e.preventDefault();
      const person = dragging;
      dragging = null;
      if (person.team !== c.id) change('PATCH', '', { user: person.id, team: c.id });
    });
    area.appendChild(column);
  });
  let dragging = null;
  const note = document.createElement('p');
  note.className = 'team-note';
  area.after(note);
  let noteTimer;
  const tell = (text) => { note.textContent = text; clearTimeout(noteTimer); noteTimer = setTimeout(() => { note.textContent = ''; }, 6000); };

  // Sends a change to the server and refreshes the lists; returns true if it worked
  async function change(method, query, body) {
    try {
      const response = await fetch('/api/team' + query, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { tell(data.error || 'Something went wrong.'); return false; }
      return true;
    } finally {
      shown = '';
      load(true);
    }
  }

  async function load(fresh) {
    try {
      const response = await fetch('/api/team' + (fresh ? '?t=' + Date.now() : ''));
      const data = await response.json();
      if (!response.ok) return;
      const key = JSON.stringify(data.teams) + me.canManageTeams;
      if (key === shown) return;
      shown = key;
      document.querySelectorAll('.add-name').forEach((f) => { f.hidden = !me.canManageTeams; });
      COLUMNS.forEach((c) => {
        const list = lists[c.id];
        list.textContent = '';
        (data.teams[c.id] || []).forEach((person) => {
          const row = document.createElement('li');
          person.team = c.id;
          let pic;
          if (person.manual) { // typed in by an organiser, no Discord picture
            pic = document.createElement('span');
            pic.className = 'no-pic';
            pic.title = 'Added by name (not on Discord)';
          } else {
            pic = document.createElement('img');
            pic.src = person.avatar || DEFAULT_AVATAR;
            pic.alt = '';
          }
          const name = document.createElement('span');
          name.textContent = person.name;
          row.append(pic, name);
          if (person.mod) row.append(modIcon());
          if (me.canManageTeams) {
            row.draggable = true;
            row.classList.add('movable');
            row.addEventListener('dragstart', (e) => { dragging = person; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', person.name); });
            row.addEventListener('dragend', () => { dragging = null; });
          }
          row.addEventListener('contextmenu', (e) => {
            e.preventDefault(); // everyone gets the menu (Wise Old Man); organisers get more in it
            showMenu(e.clientX, e.clientY, person);
          });
          let hold; // press and hold on a phone
          row.addEventListener('touchstart', (e) => {
            const t = e.touches[0];
            hold = setTimeout(() => showMenu(t.clientX, t.clientY, person), 600);
          }, { passive: true });
          ['touchmove', 'touchend', 'touchcancel'].forEach((type) => row.addEventListener(type, () => clearTimeout(hold), { passive: true }));
          list.appendChild(row);
        });
        if (!list.children.length) {
          const empty = document.createElement('li');
          empty.className = 'empty';
          empty.textContent = 'Nobody yet';
          list.appendChild(empty);
        }
        // up to 10 people: one column at full size; more than that: two neat columns with a smaller name font (rows keep being added past 20)
        const count = list.querySelectorAll('li:not(.empty)').length;
        list.classList.toggle('two-col', count > 10);
      });
    } catch (e) { /* try again next time */ }
  }

  // ---- Organiser right-click: remove someone, or move them (handy on phones, where dragging doesn't work) ----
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
    const options = [['Open Wise Old Man', () => window.open('https://wiseoldman.net/players/' + encodeURIComponent(person.name.trim()), '_blank', 'noopener')]];
    if (me.canManageTeams) options.push(['Remove name', () => change('DELETE', '?user=' + encodeURIComponent(person.id))]);
    if (me.canManageTeams) COLUMNS.filter((c) => c.id !== person.team).forEach((c) => options.push(['Move to ' + c.name, () => change('PATCH', '', { user: person.id, team: c.id })]));
    options.push(['Cancel', () => {}]);
    options.forEach(([label, action]) => {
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
    note.textContent = 'Pick your team, then enter its password. Only an organiser can change it afterwards.';
    const buttons = document.createElement('div');
    buttons.className = 'picker-buttons';
    const error = document.createElement('p');
    error.className = 'picker-error';
    const form = document.createElement('form');
    form.className = 'picker-pass';
    form.hidden = true;
    const pass = document.createElement('input');
    pass.type = 'password';
    pass.placeholder = 'Team password';
    pass.autocomplete = 'off';
    const go = document.createElement('button');
    go.textContent = 'Join';
    form.append(pass, go);
    let chosen = null; // the team whose password is being typed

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
      if (team === 'coord') { location.reload(); return; } // coordinators get the organiser tools
      document.dispatchEvent(new Event('teamjoined'));
      shown = '';
      load(true);
    }

    COLUMNS.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'picker-team' + (c.id === 'coord' ? ' coord' : '');
      b.textContent = c.id === 'coord' ? 'Event Coordinator' : c.name;
      if (c.id !== 'coord') b.style.background = c.colour;
      b.addEventListener('click', () => { // every team asks for its own password
        chosen = c;
        pass.placeholder = (c.id === 'coord' ? 'Event Coordinator' : c.name) + ' password';
        pass.value = '';
        error.textContent = '';
        form.hidden = false;
        pass.focus();
      });
      buttons.appendChild(b);
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); if (chosen) join(chosen.id, pass.value); });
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
  async function loadTotals() { // points from every approved drop
    try {
      const data = await (await fetch('/api/items?totals=1')).json();
      Object.entries(data.totals || {}).forEach(([team, n]) => { if (totals[team]) totals[team].textContent = 'Total: ' + n; });
    } catch (e) { /* try again next time */ }
  }
  loadTotals();
  setInterval(() => { if (!document.hidden) { load(); loadTotals(); } }, 30000);
})();
