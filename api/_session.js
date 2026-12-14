// Login sessions. The browser only holds a long random id in a cookie it can't read from scripts;
// everything else (who you are, whether you're a moderator) is kept on the server in the database.
const crypto = require('crypto');
const { redis } = require('./_redis');
const discord = require('./_discord');

const COOKIE = 'lbb_session';
const DAYS = 30;
const RECHECK_MS = 10 * 60 * 1000; // ask Discord again every 10 minutes, so removed moderators lose access

function readCookie(req, name) {
  const match = String(req.headers.cookie || '').split(/;\s*/).find((part) => part.startsWith(name + '='));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : '';
}

function cookie(name, value, maxAgeSeconds, req) {
  const secure = String(req.headers.host || '').startsWith('localhost') ? '' : '; Secure';
  return name + '=' + encodeURIComponent(value) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAgeSeconds + secure;
}

async function createSession(res, req, tokens, who) {
  const id = crypto.randomBytes(32).toString('hex');
  const session = { ...who, ...tokens, checkedAt: Date.now() };
  await redis('SET', 'lbb:session:' + id, JSON.stringify(session), 'EX', DAYS * 86400);
  res.setHeader('Set-Cookie', cookie(COOKIE, id, DAYS * 86400, req));
}

// Returns the logged-in person (re-checked with Discord when due), or null
async function getSession(req) {
  const id = readCookie(req, COOKIE);
  if (!/^[0-9a-f]{64}$/.test(id)) return null;
  const key = 'lbb:session:' + id;
  const stored = await redis('GET', key);
  if (!stored) return null;
  let session = JSON.parse(stored);
  if (Date.now() - session.checkedAt > RECHECK_MS) {
    try {
      if (Date.now() > session.expires - 60000) Object.assign(session, await discord.refresh(session.refreshToken));
      Object.assign(session, await discord.lookUp(session.accessToken), { checkedAt: Date.now() });
    } catch (error) {
      // Discord said no (for example the person removed access): log them out
      await redis('DEL', key);
      return null;
    }
    await redis('SET', key, JSON.stringify(session), 'EX', DAYS * 86400);
  }
  return { userId: session.userId, name: session.name, avatar: session.avatar, isMember: session.isMember, isMod: session.isMod };
}

async function endSession(req, res) {
  const id = readCookie(req, COOKIE);
  if (/^[0-9a-f]{64}$/.test(id)) await redis('DEL', 'lbb:session:' + id);
  res.setHeader('Set-Cookie', cookie(COOKIE, '', 0, req));
}

module.exports = { readCookie, cookie, createSession, getSession, endSession };
