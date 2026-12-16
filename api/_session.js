// Login sessions. The browser only holds a long random id in a cookie it can't read from scripts;
// everything else (who you are, whether you're a moderator) is kept on the server in the database.
const crypto = require('crypto');
const { redis } = require('./_redis');
const discord = require('./_discord');

const COOKIE = 'lbb_session';
const ADMIN_COOKIE = 'lbb_admin';
const DAYS = 30; // a login is forgotten after 30 days without visiting; every visit pushes this back
const COOKIE_SECONDS = 365 * 86400; // the browser keeps the cookie; the server decides if it's still valid
const RECHECK_MS = 10 * 60 * 1000; // ask Discord again every 10 minutes, so removed moderators lose access

function readCookie(req, name) {
  const match = String(req.headers.cookie || '').split(/;\s*/).find((part) => part.startsWith(name + '='));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : '';
}

function cookie(name, value, maxAgeSeconds, req) {
  const secure = String(req.headers.host || '').startsWith('localhost') ? '' : '; Secure';
  return name + '=' + encodeURIComponent(value) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAgeSeconds + secure;
}

// Remembers who the Discord moderators are, so everyone's lists and posts can show the gavel next to their name
async function rememberMod(who) {
  if (!who || !who.userId) return;
  await redis(who.isMod ? 'HSET' : 'HDEL', 'lbb:mods', who.userId, ...(who.isMod ? ['1'] : [])).catch(() => {});
}

async function createSession(res, req, tokens, who) {
  await rememberMod(who);
  const id = crypto.randomBytes(32).toString('hex');
  const session = { ...who, ...tokens, checkedAt: Date.now() };
  await redis('SET', 'lbb:session:' + id, JSON.stringify(session), 'EX', DAYS * 86400);
  res.setHeader('Set-Cookie', cookie(COOKIE, id, COOKIE_SECONDS, req));
}

// Returns the logged-in person (re-checked with Discord when due), or null
async function getSession(req) {
  const id = readCookie(req, COOKIE);
  if (!/^[0-9a-f]{64}$/.test(id)) return null;
  const key = 'lbb:session:' + id;
  const stored = await redis('GET', key);
  if (!stored) return null;
  let session = JSON.parse(stored);
  if (Date.now() - session.checkedAt > RECHECK_MS) { // (saving it again below also restarts the 30 days)
    try {
      if (Date.now() > session.expires - 60000) Object.assign(session, await discord.refresh(session.refreshToken));
      Object.assign(session, await discord.lookUp(session.accessToken), { checkedAt: Date.now() });
    } catch (error) {
      // Discord said no (for example the person removed access): log them out
      await redis('DEL', key);
      return null;
    }
    await rememberMod(session);
    await redis('SET', key, JSON.stringify(session), 'EX', DAYS * 86400);
  }
  return { userId: session.userId, name: session.name, avatar: session.avatar, isMember: session.isMember, isMod: session.isMod };
}

async function endSession(req, res) {
  const id = readCookie(req, COOKIE);
  if (/^[0-9a-f]{64}$/.test(id)) await redis('DEL', 'lbb:session:' + id);
  res.setHeader('Set-Cookie', cookie(COOKIE, '', 0, req));
}

// ---- Admin password logins, remembered by the browser in the same way ----
async function createAdminSession(res, req) {
  const id = crypto.randomBytes(32).toString('hex');
  await redis('SET', 'lbb:admin:' + id, '1', 'EX', DAYS * 86400);
  res.setHeader('Set-Cookie', cookie(ADMIN_COOKIE, id, COOKIE_SECONDS, req));
}

async function isAdminSession(req) {
  const id = readCookie(req, ADMIN_COOKIE);
  if (!/^[0-9a-f]{64}$/.test(id)) return false;
  return (await redis('EXPIRE', 'lbb:admin:' + id, DAYS * 86400)) === 1; // 1 means it exists (and restarts the 30 days)
}

async function endAdminSession(req, res) {
  const id = readCookie(req, ADMIN_COOKIE);
  if (/^[0-9a-f]{64}$/.test(id)) await redis('DEL', 'lbb:admin:' + id);
  res.setHeader('Set-Cookie', cookie(ADMIN_COOKIE, '', 0, req));
}

// Organisers: the website admin and Event Coordinators. They can do everything: approve any post,
// shade tiles, move people between teams, and use the team viewers.
async function canReview(req) {
  return (await reviewScope(req)) === 'all';
}

// Which posts this person may approve, deny or delete:
//   'all'  the admin and Event Coordinators
//   '1'-'4' Discord moderators, but only posts from their own team
//   null   nobody else (and moderators who haven't joined a team yet)
async function reviewScope(req) {
  if (await isAdminSession(req)) return 'all';
  const session = await getSession(req).catch(() => null);
  if (!session) return null;
  const entry = await redis('HGET', 'lbb:roster', session.userId);
  const team = entry ? JSON.parse(entry).team : null;
  if (team === 'coord') return 'all';
  if (session.isMod && ['1', '2', '3', '4'].includes(team)) return team;
  return null;
}
const mayReview = (scope, team) => scope === 'all' || (Boolean(scope) && scope === String(team));

// The ids of every moderator who has logged in (a Set)
async function modIds() {
  return new Set(((await redis('HKEYS', 'lbb:mods').catch(() => [])) || []));
}

module.exports = { reviewScope, mayReview, modIds, readCookie, cookie, createSession, getSession, endSession, createAdminSession, isAdminSession, endAdminSession, canReview };
