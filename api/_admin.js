// Who may approve, deny and delete pictures: you after logging in with the admin password
// (the ADMIN_KEY setting in Vercel), or anyone logged in with Discord who is a clan moderator.
const crypto = require('crypto');
const { redis } = require('./_redis');
const { canReview } = require('./_session');

const MAX_WRONG = 5; // wrong passwords allowed per 15 minutes, per visitor

const digest = (text) => crypto.createHash('sha256').update(String(text)).digest();

// Checks a typed admin password. Sends the error reply and returns false if it's wrong.
async function checkPassword(given, req, res) {
  const key = process.env.ADMIN_KEY;
  if (!key) { res.status(500).json({ error: 'ADMIN_KEY is not set in Vercel yet.' }); return false; }
  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const failKey = 'lbb:wrong:' + ip;
  const wrong = Number(await redis('GET', failKey)) || 0;
  if (wrong >= MAX_WRONG) { res.status(429).json({ error: 'Too many wrong passwords. Try again in 15 minutes.' }); return false; }
  if (crypto.timingSafeEqual(digest(given), digest(key))) return true;
  if ((await redis('INCR', failKey)) === 1) await redis('EXPIRE', failKey, 900);
  res.status(401).json({ error: 'Wrong password.' });
  return false;
}

async function canModerate(req, res) {
  if (await canReview(req)) return true;
  res.status(403).json({ error: 'Only moderators can do that. Try logging in again.' });
  return false;
}

module.exports = { checkPassword, canModerate };
