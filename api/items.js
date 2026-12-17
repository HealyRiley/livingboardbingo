// Teams marking a boss's unique items as obtained.
//   GET   /api/items?boss=zulrah                         -> { claims: [{ item, team, status, by }] }
//   POST  /api/items?boss=zulrah { item }                -> a player marks (or un-marks, if still waiting) an item for their team
//   PATCH /api/items?boss=zulrah { item, team, action }  -> organisers: 'approve', 'deny', or 'remove'
// Each team has its own mark on each item. A mark waits as 'pending' until an organiser approves it;
// after that, only an organiser can take it away.
const { redis } = require('./_redis');
const { getSession, reviewScope, mayReview } = require('./_session');
const { noteBoss } = require('./_subs');

const { PATTERN, customIds } = require('./_customs');
const BOSSES = Object.keys(require('../boss-data.js').BOSSES);
const PLAY_TEAMS = ['1', '2', '3', '4'];

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET' && req.query && req.query.totals) { // each team's points: the point values of every approved item
      const stored = await redis('GET', 'lbb:map');
      const points = (stored ? JSON.parse(stored) : {}).points || {};
      const totals = { 1: 0, 2: 0, 3: 0, 4: 0 };
      const withPoints = [...new Set(Object.keys(points).map((k) => k.slice(0, k.lastIndexOf(':'))))];
      await Promise.all(withPoints.map(async (b) => {
        const flat = (await redis('HGETALL', 'lbb:items:' + b)) || [];
        for (let i = 0; i < flat.length; i += 2) {
          const [item, team] = flat[i].split(':');
          if (totals[team] !== undefined && JSON.parse(flat[i + 1]).status === 'approved') totals[team] += Number(points[b + ':' + item]) || 0;
        }
      }));
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
      return res.status(200).json({ totals });
    }
    const boss = String((req.query && req.query.boss) || '');
    if (!BOSSES.includes(boss) && !(PATTERN.test(boss) && (await customIds()).includes(boss))) return res.status(400).json({ error: 'Unknown boss.' });
    const key = 'lbb:items:' + boss; // field "<item>:<team>" -> { status, by, time }

    if (req.method === 'GET') {
      const flat = (await redis('HGETALL', key)) || [];
      const claims = [];
      for (let i = 0; i < flat.length; i += 2) {
        const [item, team] = flat[i].split(':');
        const { status, by } = JSON.parse(flat[i + 1]);
        claims.push({ item: Number(item), team, status, by });
      }
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
      return res.status(200).json({ claims });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const item = Number(body.item);
    if (!Number.isInteger(item) || item < 0 || item > 999) return res.status(400).json({ error: 'Unknown item.' });

    if (req.method === 'PATCH') {
      const scope = await reviewScope(req);
      if (!scope) return res.status(403).json({ error: 'Only event coordinators, moderators and the admin can do that.' });
      const team = String(body.team || '');
      if (!PLAY_TEAMS.includes(team)) return res.status(400).json({ error: 'Unknown team.' });
      if (!mayReview(scope, team)) return res.status(403).json({ error: 'Moderators can only approve marks from their own team.' });
      const field = item + ':' + team;
      if (body.action === 'add') { // an organiser colours a drop for a team directly: no approval step
        const session = await getSession(req).catch(() => null);
        const existing = await redis('HGET', key, field);
        const base = existing ? JSON.parse(existing) : { by: session ? session.name : 'Organiser', time: Date.now() };
        await redis('HSET', key, field, JSON.stringify({ ...base, status: 'approved', approvedAt: Date.now() }));
        return res.status(200).json({ ok: true });
      }
      const stored = await redis('HGET', key, field);
      if (!stored) return res.status(404).json({ error: 'That mark is no longer there.' });
      if (body.action === 'approve') {
        await redis('HSET', key, field, JSON.stringify({ ...JSON.parse(stored), status: 'approved', approvedAt: Date.now() }));
      } else if (body.action === 'deny' || body.action === 'remove') {
        await redis('HDEL', key, field);
      } else {
        return res.status(400).json({ error: 'Unknown action.' });
      }
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET, POST or PATCH.' });
    const session = await getSession(req);
    if (!session) return res.status(401).json({ error: 'Please log in with Discord first.' });
    const entry = await redis('HGET', 'lbb:roster', session.userId);
    const team = entry ? JSON.parse(entry).team : null;
    if (!PLAY_TEAMS.includes(team)) return res.status(403).json({ error: 'Join Team 1, 2, 3 or 4 first.' });
    const field = item + ':' + team;
    const stored = await redis('HGET', key, field);
    if (stored) {
      if (JSON.parse(stored).status === 'approved') return res.status(409).json({ error: 'Already approved. Ask a moderator if it needs removing.' });
      await redis('HDEL', key, field); // a misclick: take the waiting mark away
      return res.status(200).json({ ok: true, marked: false });
    }
    await redis('HSET', key, field, JSON.stringify({ status: 'pending', by: session.name, userId: session.userId, time: Date.now() }));
    await noteBoss(boss); // so the main page's "!" can find bosses that have marks waiting
    return res.status(200).json({ ok: true, marked: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
