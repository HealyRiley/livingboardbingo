// Lets the website check an admin password: POST with  Authorization: Bearer <password>
const { isAdmin } = require('./_admin');

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
    if (await isAdmin(req, res)) return res.status(200).json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
