// Shared submissions for each boss: a list of screenshots that everyone can see.
//   GET  /api/submissions?boss=zulrah   -> the list (newest first), without the pictures themselves
//   POST /api/submissions?boss=zulrah   -> add one picture, sent as { image: "data:image/jpeg;base64,..." }
//   DELETE /api/submissions?boss=zulrah&id=<id> -> remove a picture (admin password or a Discord moderator login needed)
// There is no login yet, so anyone can add a picture. A limit on uploads per minute stops spam.
const crypto = require('crypto');
const { redis } = require('./_redis');
const { canModerate } = require('./_admin');
const { getSession } = require('./_session');

const BOSSES = ['zulrah', 'vorkath']; // keep in step with boss-data.js
const MAX_LISTED = 100; // how many pictures a boss page shows
const MAX_BASE64 = 800000; // about 600 KB of picture, which the free database accepts
const UPLOADS_PER_MINUTE = 12;
const FORMATS = { 'image/jpeg': [0xff, 0xd8], 'image/png': [0x89, 0x50], 'image/webp': [0x52, 0x49] }; // first bytes of each file type

module.exports = async function handler(req, res) {
  try {
    const boss = String((req.query && req.query.boss) || '');
    if (!BOSSES.includes(boss)) return res.status(400).json({ error: 'Unknown boss.' });
    const listKey = 'lbb:subs:' + boss;

    if (req.method === 'GET') {
      const rows = (await redis('LRANGE', listKey, 0, MAX_LISTED - 1)) || [];
      // Vercel keeps this list for 10 seconds and shares it between visitors, so 100 people cost the database very little
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
      return res.status(200).json({ submissions: rows.map((row) => JSON.parse(row)) });
    }

    if (req.method === 'DELETE') {
      if (!(await canModerate(req, res))) return;
      const id = String((req.query && req.query.id) || '');
      if (!/^[0-9a-f]{16}$/.test(id)) return res.status(400).json({ error: 'Bad picture id.' });
      const rows = (await redis('LRANGE', listKey, 0, -1)) || [];
      const row = rows.find((r) => JSON.parse(r).id === id);
      if (row) await redis('LREM', listKey, 0, row);
      await redis('DEL', 'lbb:img:' + id);
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET, POST or DELETE.' });

    const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
    const limitKey = 'lbb:limit:' + ip;
    const used = await redis('INCR', limitKey);
    if (used === 1) await redis('EXPIRE', limitKey, 60);
    if (used > UPLOADS_PER_MINUTE) return res.status(429).json({ error: 'Too many uploads. Wait a minute and try again.' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image || ''));
    if (!match) return res.status(400).json({ error: 'That is not a picture I can use.' });
    const [, type, data] = match;
    if (data.length > MAX_BASE64) return res.status(413).json({ error: 'That picture is too big.' });
    const start = Buffer.from(data.slice(0, 8), 'base64');
    if (start[0] !== FORMATS[type][0] || start[1] !== FORMATS[type][1]) return res.status(400).json({ error: 'That is not a picture I can use.' });

    const id = crypto.randomBytes(8).toString('hex');
    await redis('SET', 'lbb:img:' + id, type + '|' + data);
    const entry = { id, time: Date.now() };
    const session = await getSession(req).catch(() => null);
    if (session) Object.assign(entry, { by: session.name, userId: session.userId }); // who sent it, if logged in
    await redis('LPUSH', listKey, JSON.stringify(entry));
    return res.status(200).json({ ok: true, id });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
