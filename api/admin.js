// Admin password login, remembered on this browser:
//   POST { password }            -> log in
//   POST { logout: true }        -> log out
const { checkPassword } = require('./_admin');
const { createAdminSession, endAdminSession } = require('./_session');

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    if (body.logout) {
      await endAdminSession(req, res);
      return res.status(200).json({ ok: true });
    }
    if (!(await checkPassword(String(body.password || ''), req, res))) return;
    await createAdminSession(res, req);
    return res.status(200).json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
