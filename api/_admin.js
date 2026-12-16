// Who may approve, deny and delete pictures: the admin (password), Event Coordinators, and clan moderators for their own team only.
const crypto = require('crypto');
const { redis } = require('./_redis');
const { reviewScope } = require('./_session');

const MAX_WRONG = 5; // wrong passwords allowed per 15 minutes, per visitor

const digest = (text) => crypto.createHash('sha256').update(String(text)).digest();

// Checks a typed password against a Vercel setting (ADMIN_KEY unless another is named).
// Sends the error reply and returns false if it's wrong.
async function checkPassword(given, req, res, setting = 'ADMIN_KEY') {
  const key = process.env[setting];
  if (!key) { res.status(500).json({ error: setting + ' is not set in Vercel yet.' }); return false; }
  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const failKey = 'lbb:wrong:' + ip;
  const wrong = Number(await redis('GET', failKey)) || 0;
  if (wrong >= MAX_WRONG) { res.status(429).json({ error: 'Too many wrong passwords. Try again in 15 minutes.' }); return false; }
  if (crypto.timingSafeEqual(digest(given), digest(key))) return true;
  if ((await redis('INCR', failKey)) === 1) await redis('EXPIRE', failKey, 900);
  res.status(401).json({ error: 'Wrong password.' });
  return false;
}

// Returns what this person may review ('all', or their team number for a moderator); sends the error and returns null if nothing
async function canModerate(req, res) {
  const scope = await reviewScope(req);
  if (scope) return scope;
  res.status(403).json({ error: 'Only event coordinators, moderators and the admin can do that. Try logging in again.' });
  return null;
}

module.exports = { checkPassword, canModerate };
