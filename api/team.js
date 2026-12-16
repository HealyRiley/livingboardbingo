// Who is on which team.
//   GET    /api/team                          -> { teams: { '1': [...], '2': [...], '3': [...], '4': [...], coord: [...] } }
//   POST   /api/team { team, password }       -> join a team yourself (once) with that team's password (TEAM_1_KEY..TEAM_4_KEY, COORDINATOR_KEY).
//   POST   /api/team { team, name }           -> organisers: add someone by name (no Discord, so they can't post)
//   PATCH  /api/team { user, team }           -> organisers: move someone to another team
//   DELETE /api/team?user=<id>                -> organisers: take someone off the lists
// Organisers are the website admin, Discord moderators and Event Coordinators.
const crypto = require('crypto');
const { redis } = require('./_redis');
const { checkPassword } = require('./_admin');
const { getSession, isAdminSession, modIds } = require('./_session');

const TEAMS = ['1', '2', '3', '4', 'coord'];
const ROSTER = 'lbb:roster'; // user id -> { name, avatar, team, time, manual? }

async function readRoster() {
  const flat = (await redis('HGETALL', ROSTER)) || [];
  const people = [];
  for (let i = 0; i < flat.length; i += 2) people.push({ userId: flat[i], ...JSON.parse(flat[i + 1]) });
  return people;
}

async function isOrganiser(req, session) {
  if (await isAdminSession(req)) return true;
  if (!session) return false;
  if (session.isMod) return true;
  const entry = await redis('HGET', ROSTER, session.userId);
  return Boolean(entry && JSON.parse(entry).team === 'coord');
}

const validUser = (user) => /^[\w-]{1,40}$/.test(user);

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const teams = Object.fromEntries(TEAMS.map((t) => [t, []]));
      const [roster, mods] = await Promise.all([readRoster(), modIds()]);
      roster
        .sort((a, b) => a.time - b.time)
        .forEach((p) => { if (teams[p.team]) teams[p.team].push({ id: p.userId, name: p.name, avatar: p.avatar, manual: Boolean(p.manual), mod: mods.has(p.userId) }); });
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
      return res.status(200).json({ teams });
    }

    const session = await getSession(req).catch(() => null);
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const team = String(body.team || '');

    if (req.method === 'DELETE' || req.method === 'PATCH' || (req.method === 'POST' && body.name !== undefined)) {
      if (!(await isOrganiser(req, session))) return res.status(403).json({ error: 'Only event coordinators, moderators and the admin can do that.' });

      if (req.method === 'DELETE') {
        const user = String((req.query && req.query.user) || '');
        if (!validUser(user)) return res.status(400).json({ error: 'Bad user.' });
        await redis('HDEL', ROSTER, user);
        return res.status(200).json({ ok: true });
      }

      if (!TEAMS.includes(team)) return res.status(400).json({ error: 'Pick a team.' });

      if (req.method === 'PATCH') {
        const user = String(body.user || '');
        if (!validUser(user)) return res.status(400).json({ error: 'Bad user.' });
        const stored = await redis('HGET', ROSTER, user);
        if (!stored) return res.status(404).json({ error: 'That person is no longer on the lists.' });
        await redis('HSET', ROSTER, user, JSON.stringify({ ...JSON.parse(stored), team }));
        return res.status(200).json({ ok: true });
      }

      const name = String(body.name).replace(/\s+/g, ' ').trim().slice(0, 32);
      if (!name) return res.status(400).json({ error: 'Type a name first.' });
      const id = 'm-' + crypto.randomBytes(6).toString('hex'); // "m-" marks a name typed in, with no Discord account
      await redis('HSET', ROSTER, id, JSON.stringify({ name, avatar: null, team, time: Date.now(), manual: true }));
      return res.status(200).json({ ok: true, id });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET, POST, PATCH or DELETE.' });
    // Joining a team yourself
    if (!session) return res.status(401).json({ error: 'Please log in with Discord first.' });
    if (!session.isMember) return res.status(403).json({ error: 'Only members of the clan Discord server can join a team.' });
    if (!TEAMS.includes(team)) return res.status(400).json({ error: 'Pick a team.' });
    if (await redis('HEXISTS', ROSTER, session.userId)) return res.status(409).json({ error: 'You have already chosen a team. Ask an event coordinator if it needs changing.' });
    // Every team has its own password (Vercel settings TEAM_1_KEY to TEAM_4_KEY, and COORDINATOR_KEY for coordinators)
    if (!(await checkPassword(String(body.password || ''), req, res, team === 'coord' ? 'COORDINATOR_KEY' : 'TEAM_' + team + '_KEY'))) return;
    const entry = { name: session.name, avatar: session.avatar, team, time: Date.now() };
    // HSETNX only adds it if they aren't already listed, so two clicks at once can't put them on two teams
    await redis('HSETNX', ROSTER, session.userId, JSON.stringify(entry));
    return res.status(200).json({ ok: true, team });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
