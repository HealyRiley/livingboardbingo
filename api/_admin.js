// Who may delete pictures: you with the admin password (the ADMIN_KEY setting in Vercel),
// or anyone logged in with Discord who is a moderator in the clan server.
const crypto = require('crypto');
const { redis } = require('./_redis');
const { getSession } = require('./_session');

const MAX_WRONG = 5; // wrong passwords allowed per 15 minutes, per visitor

const digest = (text) => crypto.createHash('sha256').update(String(text)).digest();

// Returns true if the request carries the right admin password. Otherwise it sends the error reply and returns false.
async function isAdmin(req, res) {
  const key = process.env.ADMIN_KEY;
  if (!key) { res.status(500).json({ error: 'ADMIN_KEY is not set in Vercel yet.' }); return false; }
  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const failKey = 'lbb:wrong:' + ip;
  const wrong = Number(await redis('GET', failKey)) || 0;
  if (wrong >= MAX_WRONG) { res.status(429).json({ error: 'Too many wrong passwords. Try again in 15 minutes.' }); return false; }
  const given = String(req.headers.authorization || '').replace(/^Bearer /, '');
  if (crypto.timingSafeEqual(digest(given), digest(key))) return true;
  if ((await redis('INCR', failKey)) === 1) await redis('EXPIRE', failKey, 900);
  res.status(401).json({ error: 'Wrong password.' });
  return false;
}

// The admin password if one was sent, otherwise a Discord moderator login
async function canModerate(req, res) {
  if (req.headers.authorization) return isAdmin(req, res);
  const session = await getSession(req);
  if (session && session.isMod) return true;
  res.status(403).json({ error: session ? 'Only moderators can do that.' : 'Please log in first.' });
  return false;
}

module.exports = { isAdmin, canModerate };
