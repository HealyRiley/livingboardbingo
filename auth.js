// The login corner shown on every page: "Log in with Discord" and "Admin login".
// Fills <div id="account"></div> and sets window.whoAmI to a promise of
// { loggedIn, name, avatar, isMember, isMod, isAdmin, canReview }.
const DISCORD_LOGO = '<svg class="discord-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>';

window.whoAmI = (async () => {
  const box = document.getElementById('account');
  let me = { loggedIn: false, isAdmin: false, canReview: false };
  try { me = await (await fetch('/api/auth/me')).json(); } catch (e) { /* offline: show the login buttons */ }
  if (!box) return me;
  box.textContent = '';
  const button = (text, className) => {
    const b = document.createElement('button');
    b.className = 'account-button' + (className ? ' ' + className : '');
    b.textContent = text;
    return b;
  };

  // ---- Discord ----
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
    const out = button('', 'discord');
    out.innerHTML = DISCORD_LOGO;
    out.append('Logout of Discord');
    out.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      location.reload();
    });
    box.appendChild(out);
  } else {
    const login = document.createElement('a');
    login.className = 'account-button discord';
    login.href = '/api/auth/login?next=' + encodeURIComponent(location.pathname + location.search);
    login.innerHTML = DISCORD_LOGO;
    login.append('Log in with Discord');
    box.appendChild(login);
  }

  // ---- Website admin (password) ----
  const divider = document.createElement('span');
  divider.className = 'account-divider'; // keeps the Discord buttons and the admin buttons apart
  box.appendChild(divider);
  if (me.isAdmin) {
    const out = button('Log out of admin');
    out.addEventListener('click', async () => {
      await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ logout: true }) });
      location.reload();
    });
    box.appendChild(out);
  } else {
    const form = document.createElement('form');
    form.className = 'admin-form';
    form.hidden = true;
    const input = document.createElement('input');
    input.type = 'password';
    input.placeholder = 'Admin password';
    input.autocomplete = 'current-password';
    const go = button('Log in');
    form.append(input, go);
    const error = document.createElement('span');
    error.className = 'admin-error';
    const open = button('Admin login');
    open.type = 'button';
    open.addEventListener('click', () => {
      form.hidden = !form.hidden;
      error.textContent = '';
      if (!form.hidden) input.focus();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: input.value }),
      });
      if (response.ok) return location.reload();
      const data = await response.json().catch(() => ({}));
      error.textContent = data.error || 'Login failed.';
    });
    box.append(form, open, error);
  }
  return me;
})();
