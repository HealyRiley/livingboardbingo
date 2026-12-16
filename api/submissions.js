// Shared submissions for each boss.
//   GET    /api/submissions?boss=zulrah            -> the list, newest first: [{ id, time, status, by, team, avatar, boss }]
//   GET    /api/submissions?all=1                  -> every boss's submissions together (main page)
//   GET    /api/submissions?pending=1              -> { bosses: { zulrah: 3 } } how many are waiting for approval (organisers and moderators only)
//   POST   /api/submissions?boss=zulrah            -> add a picture { image, thumb } (Discord clan member or admin)
//   PATCH  /api/submissions?boss=zulrah&id=<id>    -> { action: 'approve' } (moderator, event coordinator or admin)
//   DELETE /api/submissions?boss=zulrah&id=<id>    -> deny / delete (moderator, event coordinator or admin)
// Pictures from ordinary members wait as 'pending' until a moderator approves them. Until then only
// moderators can see the real picture; everyone else gets a tiny blurred preview.
const crypto = require('crypto');
const { redis } = require('./_redis');
const { canModerate } = require('./_admin');
const { getSession, isAdminSession, modIds, mayReview, reviewScope } = require('./_session');
const { BOSSES: BOSS_DATA } = require('../boss-data.js');
const { readList } = require('./_subs');

const BOSSES = Object.keys(BOSS_DATA);
const MAX_LISTED = 100; // how many pictures a boss page shows
const MAX_ALL = 600; // how many the main page loads, since older approved ones sit in daily folders
const MAX_BASE64 = 800000; // about 600 KB of picture, which the database accepts in one go
const MAX_THUMB = 20000; // the tiny preview
const UPLOADS_PER_MINUTE = 12;
const FORMATS = { 'image/jpeg': [0xff, 0xd8], 'image/png': [0x89, 0x50], 'image/webp': [0x52, 0x49] }; // first bytes of each file type
const PICTURE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

// Checks a picture sent by the browser; returns "type|data" ready to store, or null
function parsePicture(dataUrl, maxLength) {
  const match = PICTURE.exec(String(dataUrl || ''));
  if (!match) return null;
  const [, type, data] = match;
  if (data.length > maxLength) return null;
  const start = Buffer.from(data.slice(0, 8), 'base64');
  if (start[0] !== FORMATS[type][0] || start[1] !== FORMATS[type][1]) return null;
  return type + '|' + data;
}

// Players only see their own team's posts; the admin and Event Coordinators see everything.
// Returns a function that says whether a post is visible to this visitor.
async function postFilter(req) {
  if ((await reviewScope(req)) === 'all') return () => true;
  const session = await getSession(req).catch(() => null);
  const entry = session ? await redis('HGET', 'lbb:roster', session.userId) : null;
  const team = entry ? JSON.parse(entry).team : null;
  return (post) => Boolean(team) && post.team === team;
}

// What visitors may see about a submission (no Discord user ids)
const publicFields = ({ id, time, status, by, team, avatar, boss, userId }, mods) => ({ id, time, status, by: by || null, team: team || null, avatar: avatar || null, boss, mod: Boolean(userId && mods.has(userId)) });

module.exports = async function handler(req, res) {
  try {
    // ?pending=1 (main page, for the "!" on boss tiles): how many pictures and item marks are waiting for approval on each boss.
    // Only the admin, Event Coordinators and moderators get an answer (a moderator only counts their own team's); everyone else gets nothing.
    if (req.method === 'GET' && req.query && req.query.pending) {
      res.setHeader('Cache-Control', 'private, no-store');
      const scope = await reviewScope(req);
      if (!scope) return res.status(200).json({ bosses: {} });
      // only bosses that have a list of pictures or marks saved (found by their database keys, so nothing saved earlier is missed)
      const [subKeys, itemKeys] = await Promise.all([redis('KEYS', 'lbb:subs:*').catch(() => []), redis('KEYS', 'lbb:items:*').catch(() => [])]);
      const have = new Set([...(subKeys || []).map((k) => k.slice('lbb:subs:'.length)), ...(itemKeys || []).map((k) => k.slice('lbb:items:'.length))]);
      const counts = {};
      await Promise.all(BOSSES.filter((b) => have.has(b)).map(async (boss) => {
        let waiting = 0;
        (await readList('lbb:subs:' + boss, 300)).forEach((p) => { if (p.status === 'pending' && mayReview(scope, p.team)) waiting++; });
        const flat = (await redis('HGETALL', 'lbb:items:' + boss)) || [];
        for (let i = 0; i < flat.length; i += 2) {
          if (JSON.parse(flat[i + 1]).status === 'pending' && mayReview(scope, flat[i].split(':')[1])) waiting++;
        }
        if (waiting) counts[boss] = waiting;
      }));
      return res.status(200).json({ bosses: counts });
    }
    // ?all=1 (main page): every boss's submissions together, newest first
    if (req.method === 'GET' && req.query && req.query.all) {
      // only bosses that have a list of posts saved
      const used = new Set(((await redis('KEYS', 'lbb:subs:*').catch(() => [])) || []).map((k) => k.slice('lbb:subs:'.length)));
      const lists = await Promise.all(BOSSES.filter((b) => used.has(b)).map(async (b) => (await readList('lbb:subs:' + b, MAX_ALL)).map((entry) => ({ ...entry, boss: b }))));
      const [visible, mods] = await Promise.all([postFilter(req), modIds()]);
      const all = lists.flat().filter(visible).sort((a, b) => b.time - a.time).slice(0, MAX_ALL);
      res.setHeader('Cache-Control', 'private, no-store'); // different for every team, so it must not be shared
      return res.status(200).json({ submissions: all.map((entry) => publicFields(entry, mods)) });
    }
    const boss = String((req.query && req.query.boss) || '');
    if (!BOSSES.includes(boss)) return res.status(400).json({ error: 'Unknown boss.' });
    const listKey = 'lbb:subs:' + boss;
    const id = String((req.query && req.query.id) || '');

    if (req.method === 'GET') {
      const [all, mods, visible] = await Promise.all([readList(listKey, MAX_LISTED), modIds(), postFilter(req)]);
      const list = all.filter(visible);
      res.setHeader('Cache-Control', 'private, no-store'); // different for every team, so it must not be shared
      return res.status(200).json({ submissions: list.map((entry) => publicFields({ ...entry, boss }, mods)) });
    }

    if (req.method === 'PATCH' || req.method === 'DELETE') {
      const scope = await canModerate(req, res);
      if (!scope) return;
      if (!/^[0-9a-f]{16}$/.test(id)) return res.status(400).json({ error: 'Bad picture id.' });
      const list = await readList(listKey, 1000);
      const item = list.find((entry) => entry.id === id);
      if (!item) return res.status(404).json({ error: 'That picture is no longer there.' });
      if (!mayReview(scope, item.team)) return res.status(403).json({ error: 'Moderators can only approve or delete posts from their own team.' });
      if (req.method === 'PATCH') {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
        if (body.action !== 'approve') return res.status(400).json({ error: 'Unknown action.' });
        if (item.row.startsWith('{')) return res.status(200).json({ ok: true }); // older pictures are already approved
        const { row, ...details } = item;
        await redis('SET', 'lbb:sub:' + id, JSON.stringify({ ...details, status: 'approved', approvedAt: Date.now() }));
        return res.status(200).json({ ok: true });
      }
      await redis('LREM', listKey, 0, item.row);
      await redis('DEL', 'lbb:img:' + id, 'lbb:thumb:' + id, 'lbb:sub:' + id);
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET, POST, PATCH or DELETE.' });

    // Only clan members logged in with Discord (or the admin) can post
    const [session, isAdmin] = await Promise.all([getSession(req), isAdminSession(req)]);
    if (!isAdmin && !session) return res.status(401).json({ error: 'Please log in with Discord to post a screenshot.' });
    if (!isAdmin && !session.isMember) return res.status(403).json({ error: 'Only members of the clan Discord server can post.' });

    const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
    const limitKey = 'lbb:limit:' + ip;
    const used = await redis('INCR', limitKey);
    if (used === 1) await redis('EXPIRE', limitKey, 60);
    if (used > UPLOADS_PER_MINUTE) return res.status(429).json({ error: 'Too many uploads. Wait a minute and try again.' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const image = parsePicture(body.image, MAX_BASE64);
    const thumb = parsePicture(body.thumb, MAX_THUMB);
    if (!image || !thumb) return res.status(400).json({ error: 'That is not a picture I can use (or it is too big).' });

    const newId = crypto.randomBytes(8).toString('hex');
    const rosterEntry = session ? await redis('HGET', 'lbb:roster', session.userId) : null;
    const rosterTeam = rosterEntry ? JSON.parse(rosterEntry).team : null;
    const trusted = isAdmin || session.isMod || rosterTeam === 'coord'; // organisers' own pictures don't need approval
    const details = {
      id: newId,
      time: Date.now(),
      status: trusted ? 'approved' : 'pending',
      by: session ? session.name : 'Admin',
      userId: session ? session.userId : null,
      avatar: session ? session.avatar : null,
      team: rosterTeam, // '1'-'4', 'coord', or null if they haven't chosen
    };
    await redis('SET', 'lbb:img:' + newId, image);
    await redis('SET', 'lbb:thumb:' + newId, thumb);
    await redis('SET', 'lbb:sub:' + newId, JSON.stringify(details));
    await redis('LPUSH', listKey, newId);
    return res.status(200).json({ ok: true, id: newId, status: details.status });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
