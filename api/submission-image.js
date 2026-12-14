// Serves one submitted picture: /api/submission-image?id=<16 letters and digits>
const { redis } = require('./_redis');

module.exports = async function handler(req, res) {
  try {
    const id = String((req.query && req.query.id) || '');
    if (!/^[0-9a-f]{16}$/.test(id)) return res.status(400).end();
    const stored = await redis('GET', 'lbb:img:' + id);
    if (!stored) return res.status(404).end();
    const split = stored.indexOf('|');
    res.setHeader('Content-Type', stored.slice(0, split));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // a picture never changes once saved
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(Buffer.from(stored.slice(split + 1), 'base64'));
  } catch (error) {
    return res.status(500).end();
  }
};
