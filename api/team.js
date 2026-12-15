// Who is on which team.
//   GET    /api/team                -> { teams: { '1': [...], '2': [...], '3': [...], '4': [...], coord: [...] } }
//   POST   /api/team { team, password? } -> join a team (once). 'coord' needs the COORDINATOR_KEY password.
//   DELETE /api/team?user=<id>      -> take someone off the lists (admin only), so they can choose again
const { redis } = require('./_redis');
const { checkPassword } = require('./_admin');
const { getSession, isAdminSession } = require('./_session');

const TEAMS = ['1', '2', '3', '4', 'coord'];
const ROSTER = 'lbb:roster'; // Discord user id -> { name, avatar, team, time }

async function readRoster() {
  const flat = (await redis('HGETALL', ROSTER)) || [];
  const people = [];
  for (let i = 0; i < flat.length; i += 2) people.push({ userId: flat[i], ...JSON.parse(flat[i + 1]) });
  return people;
}

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const teams = Object.fromEntries(TEAMS.map((t) => [t, []]));
      (await readRoster())
        .sort((a, b) => a.time - b.time)
        .forEach((p) => { if (teams[p.team]) teams[p.team].push({ id: p.userId, name: p.name, avatar: p.avatar }); });
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
      return res.status(200).json({ teams });
    }

    if (req.method === 'DELETE') {
      if (!(await isAdminSession(req))) return res.status(403).json({ error: 'Only the admin can do that.' });
      const user = String((req.query && req.query.user) || '');
      if (!/^[\w-]{1,40}$/.test(user)) return res.status(400).json({ error: 'Bad user.' });
      await redis('HDEL', ROSTER, user);
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET, POST or DELETE.' });
    const session = await getSession(req);
    if (!session) return res.status(401).json({ error: 'Please log in with Discord first.' });
    if (!session.isMember) return res.status(403).json({ error: 'Only members of the clan Discord server can join a team.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const team = String(body.team || '');
    if (!TEAMS.includes(team)) return res.status(400).json({ error: 'Pick a team.' });
    if (await redis('HEXISTS', ROSTER, session.userId)) return res.status(409).json({ error: 'You have already chosen a team. Ask the admin if it needs changing.' });
    if (team === 'coord' && !(await checkPassword(String(body.password || ''), req, res, 'COORDINATOR_KEY'))) return;
    const entry = { name: session.name, avatar: session.avatar, team, time: Date.now() };
    // HSETNX only adds it if they aren't already listed, so two clicks at once can't put them on two teams
    await redis('HSETNX', ROSTER, session.userId, JSON.stringify(entry));
    return res.status(200).json({ ok: true, team });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
