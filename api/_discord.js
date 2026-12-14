// "Log in with Discord": settings and the calls to Discord's API.
// The Client Secret is NOT here: it lives only in Vercel as DISCORD_CLIENT_SECRET.

const CLIENT_ID = '1581903945876504618'; // the Living Board Bingo application (not secret)
const GUILD_ID = '702792058317963306'; // the clan's Discord server (not secret)
// Roles that count as moderators. Optional: the owner, Administrators and anyone who can
// Manage Messages in the server already count. To add roles, list their IDs here (as text), or put them
// in a Vercel setting called MOD_ROLE_IDS, separated by commas.
const MOD_ROLE_IDS = [].concat(String(process.env.MOD_ROLE_IDS || '').split(',').map((id) => id.trim()).filter(Boolean));

const API = 'https://discord.com/api/v10';
const SCOPES = 'identify guilds guilds.members.read';
const ADMINISTRATOR = 1n << 3n;
const MANAGE_MESSAGES = 1n << 13n;

// The address Discord sends people back to. It must also be listed under OAuth2 > Redirects.
function redirectUri(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const local = host.startsWith('localhost');
  return (local ? 'http://' : 'https://') + host + '/api/auth/callback';
}

async function tokenRequest(fields) {
  const secret = process.env.DISCORD_CLIENT_SECRET;
  if (!secret) throw new Error('DISCORD_CLIENT_SECRET is not set in Vercel yet.');
  const response = await fetch(API + '/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: secret, ...fields }).toString(),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error('Discord did not accept the login.');
  return { accessToken: data.access_token, refreshToken: data.refresh_token, expires: Date.now() + (Number(data.expires_in) || 3600) * 1000 };
}

const exchangeCode = (code, req) => tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(req) });
const refresh = (refreshToken) => tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken });

async function get(path, accessToken) {
  const response = await fetch(API + path, { headers: { Authorization: 'Bearer ' + accessToken } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Discord request failed (' + response.status + ').');
  return response.json();
}

// Who the person is, and whether they are a member / moderator of the clan server
async function lookUp(accessToken) {
  const user = await get('/users/@me', accessToken);
  const guilds = (await get('/users/@me/guilds', accessToken)) || [];
  const guild = guilds.find((g) => g.id === GUILD_ID);
  let isMod = false;
  let nick = null;
  if (guild) {
    const permissions = BigInt(guild.permissions || '0');
    isMod = Boolean(guild.owner) || (permissions & ADMINISTRATOR) !== 0n || (permissions & MANAGE_MESSAGES) !== 0n;
    if (MOD_ROLE_IDS.length || !isMod) {
      const member = await get('/users/@me/guilds/' + GUILD_ID + '/member', accessToken).catch(() => null);
      if (member) {
        nick = member.nick || null;
        if ((member.roles || []).some((role) => MOD_ROLE_IDS.includes(role))) isMod = true;
      }
    }
  }
  return {
    userId: user.id,
    name: nick || user.global_name || user.username,
    avatar: user.avatar ? 'https://cdn.discordapp.com/avatars/' + user.id + '/' + user.avatar + '.png?size=64' : null,
    isMember: Boolean(guild),
    isMod,
  };
}

function authorizeUrl(req, state) {
  return 'https://discord.com/oauth2/authorize?' + new URLSearchParams({
    client_id: CLIENT_ID, response_type: 'code', redirect_uri: redirectUri(req), scope: SCOPES, state, prompt: 'none',
  }).toString();
}

module.exports = { authorizeUrl, exchangeCode, refresh, lookUp };
