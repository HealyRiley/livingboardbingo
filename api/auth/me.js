// Who is logged in on this browser: their Discord login (if any) and whether the admin password was used
const { getSession, isAdminSession, reviewScope } = require('../_session');
const { redis } = require('../_redis');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const [session, isAdmin] = await Promise.all([getSession(req), isAdminSession(req)]);
    const me = session
      ? { loggedIn: true, name: session.name, avatar: session.avatar, isMember: session.isMember, isMod: session.isMod }
      : { loggedIn: false, isMod: false };
    if (session) {
      const entry = await redis('HGET', 'lbb:roster', session.userId);
      me.team = entry ? JSON.parse(entry).team : null; // null: hasn't chosen a team yet
    }
    me.isAdmin = isAdmin;
    const scope = await reviewScope(req);
    me.isOrganiser = scope === 'all'; // the admin and Event Coordinators: everything, including the team viewers
    me.canReview = Boolean(scope); // may approve some posts
    me.reviewTeam = scope && scope !== 'all' ? scope : null; // moderators: only this team's posts
    me.canManageTeams = me.isOrganiser;
    return res.status(200).json(me);
  } catch (error) {
    return res.status(200).json({ loggedIn: false, isAdmin: false, canReview: false, error: error.message });
  }
};
