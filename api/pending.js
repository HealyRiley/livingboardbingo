// Which boss tiles have pictures or item marks waiting for approval, for the "!" on the map.
//   GET /api/pending -> { bosses: { zulrah: 3 } }
// Only the admin, Event Coordinators and moderators get an answer (a moderator only counts their own team's); everyone else gets nothing.
const { redis } = require('./_redis');
const { reviewScope, mayReview } = require('./_session');
const { readList } = require('./_subs');

const BOSSES = Object.keys(require('../boss-data.js').BOSSES);

module.exports = async function handler(req, res) {
  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const scope = await reviewScope(req);
    if (!scope) return res.status(200).json({ bosses: {} });
    // only bosses that have a list of pictures or marks saved (found by their database keys, so nothing saved earlier is missed)
    const [subKeys, itemKeys] = await Promise.all([redis('KEYS', 'lbb:subs:*').catch(() => []), redis('KEYS', 'lbb:items:*').catch(() => [])]);
    const have = new Set([...(subKeys || []).map((k) => k.slice('lbb:subs:'.length)), ...(itemKeys || []).map((k) => k.slice('lbb:items:'.length))]);
    const candidates = BOSSES.filter((b) => have.has(b));
    const counts = {};
    await Promise.all(candidates.map(async (boss) => {
      let waiting = 0;
      (await readList('lbb:subs:' + boss, 300)).forEach((s) => { if (s.status === 'pending' && mayReview(scope, s.team)) waiting++; });
      const flat = (await redis('HGETALL', 'lbb:items:' + boss)) || [];
      for (let i = 0; i < flat.length; i += 2) {
        const team = flat[i].split(':')[1];
        if (JSON.parse(flat[i + 1]).status === 'pending' && mayReview(scope, team)) waiting++;
      }
      if (waiting) counts[boss] = waiting;
    }));
    return res.status(200).json({ bosses: counts });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
