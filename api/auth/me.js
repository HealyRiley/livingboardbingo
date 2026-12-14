// Who is logged in on this browser (or { loggedIn: false })
const { getSession } = require('../_session');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const session = await getSession(req);
    if (!session) return res.status(200).json({ loggedIn: false });
    return res.status(200).json({ loggedIn: true, name: session.name, avatar: session.avatar, isMember: session.isMember, isMod: session.isMod });
  } catch (error) {
    return res.status(200).json({ loggedIn: false, error: error.message });
  }
};
