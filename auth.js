// The "Log in with Discord" corner shown on every page. Fills <div id="account"></div>
// and sets window.whoAmI to a promise of { loggedIn, name, avatar, isMember, isMod }.
window.whoAmI = (async () => {
  const box = document.getElementById('account');
  let me = { loggedIn: false };
  try { me = await (await fetch('/api/auth/me')).json(); } catch (e) { /* offline: show the login button */ }
  if (!box) return me;
  box.textContent = '';
  if (me.loggedIn) {
    if (me.avatar) {
      const pic = document.createElement('img');
      pic.src = me.avatar;
      pic.alt = '';
      pic.className = 'account-pic';
      box.appendChild(pic);
    }
    const name = document.createElement('span');
    name.className = 'account-name';
    name.textContent = me.name + (me.isMod ? ' (moderator)' : '');
    box.appendChild(name);
    const out = document.createElement('button');
    out.className = 'account-button';
    out.textContent = 'Log out';
    out.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      location.reload();
    });
    box.appendChild(out);
  } else {
    const login = document.createElement('a');
    login.className = 'account-button discord';
    login.href = '/api/auth/login?next=' + encodeURIComponent(location.pathname + location.search);
    login.textContent = 'Log in with Discord';
    box.appendChild(login);
  }
  return me;
})();
