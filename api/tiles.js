// Board tiles that teams have completed (shaded in the team's colour on the main page).
//   GET   /api/tiles                         -> { done: [{ tile, team }] }
//   PATCH /api/tiles { tile, team, done }    -> organisers: shade (done: true) or clear (done: false)
const { redis } = require('./_redis');
const { canReview } = require('./_session');

const { PATTERN, customIds } = require('./_customs');
const TILES = Object.keys(require('../boss-data.js').BOSSES);
const TEAMS = ['1', '2', '3', '4'];
const KEY = 'lbb:tiles'; // field "<tile>:<team>" -> time it was marked

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const flat = (await redis('HGETALL', KEY)) || [];
      const done = [];
      for (let i = 0; i < flat.length; i += 2) {
        const [tile, team] = flat[i].split(':');
        done.push({ tile, team });
      }
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
      return res.status(200).json({ done });
    }
    if (req.method !== 'PATCH') return res.status(405).json({ error: 'Use GET or PATCH.' });
    if (!(await canReview(req))) return res.status(403).json({ error: 'Only event coordinators and the admin can do that.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const tile = String(body.tile || '');
    const team = String(body.team || '');
    if ((!TILES.includes(tile) && !(PATTERN.test(tile) && (await customIds()).includes(tile))) || !TEAMS.includes(team)) return res.status(400).json({ error: 'Unknown tile or team.' });
    if (body.done) await redis('HSET', KEY, tile + ':' + team, String(Date.now()));
    else await redis('HDEL', KEY, tile + ':' + team);
    return res.status(200).json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
