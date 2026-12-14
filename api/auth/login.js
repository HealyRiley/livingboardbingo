// Starts "Log in with Discord". ?next=/boss.html?boss=zulrah says where to come back to.
const crypto = require('crypto');
const discord = require('../_discord');
const { cookie } = require('../_session');

module.exports = async function handler(req, res) {
  let next = String((req.query && req.query.next) || '/');
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) next = '/'; // only pages on this site
  // A one-time code that must come back from Discord unchanged, so nobody can trick you into someone else's login
  const state = crypto.randomBytes(16).toString('hex');
  res.setHeader('Set-Cookie', cookie('lbb_login', state + '|' + next, 600, req));
  res.statusCode = 302;
  res.setHeader('Location', discord.authorizeUrl(req, state));
  res.end();
};
