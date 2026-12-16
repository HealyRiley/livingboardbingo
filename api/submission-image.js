// Serves a submitted picture: /api/submission-image?id=<id>          (the full picture)
//                             /api/submission-image?id=<id>&thumb=1  (a tiny preview, used blurred)
// A picture still waiting for approval is only shown in full to moderators and the admin.
const { redis } = require('./_redis');
const { reviewScope, mayReview } = require('./_session');

module.exports = async function handler(req, res) {
  try {
    const id = String((req.query && req.query.id) || '');
    if (!/^[0-9a-f]{16}$/.test(id)) return res.status(400).end();
    const wantThumb = Boolean(req.query && req.query.thumb);
    let stored;
    if (wantThumb) {
      stored = await redis('GET', 'lbb:thumb:' + id);
    } else {
      const details = await redis('GET', 'lbb:sub:' + id); // missing for older pictures, which are approved
      const info = details ? JSON.parse(details) : null;
      const pending = info && info.status !== 'approved';
      if (pending && !mayReview(await reviewScope(req), info.team)) {
        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(403).end();
      }
      stored = await redis('GET', 'lbb:img:' + id);
      // Approved pictures can be kept by browsers and Vercel; pending ones must not be shared
      res.setHeader('Cache-Control', pending ? 'private, no-store' : 'public, max-age=86400, s-maxage=86400');
    }
    if (!stored) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
    if (wantThumb) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    const split = stored.indexOf('|');
    res.setHeader('Content-Type', stored.slice(0, split));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(Buffer.from(stored.slice(split + 1), 'base64'));
  } catch (error) {
    return res.status(500).end();
  }
};
