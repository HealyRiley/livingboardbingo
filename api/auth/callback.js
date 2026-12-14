// Discord sends people back here after they approve the login.
const crypto = require('crypto');
const discord = require('../_discord');
const { readCookie, cookie, createSession } = require('../_session');

function page(res, status, message) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Login</title>' +
    '<body style="background:#111;color:#fff;font:18px Arial,sans-serif;text-align:center;padding:40px 16px">' +
    '<p>' + message + '</p><p><a style="color:#ffff00" href="/">Back to the board</a></p></body>');
}

module.exports = async function handler(req, res) {
  const query = req.query || {};
  const [state, next] = readCookie(req, 'lbb_login').split('|');
  const sent = String(query.state || '');
  const matches = state && sent.length === state.length && crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(state));
  if (query.error === 'consent_required' || query.error === 'interaction_required') {
    // First time on this computer: ask again, this time showing Discord's approval screen
    res.statusCode = 302;
    res.setHeader('Location', discord.authorizeUrl(req, state || '').replace('&prompt=none', ''));
    return res.end();
  }
  if (!matches) return page(res, 400, 'That login link has expired. Please try logging in again.');
  if (query.error || !query.code) return page(res, 400, 'Login was cancelled.');
  try {
    const tokens = await discord.exchangeCode(String(query.code), req);
    const who = await discord.lookUp(tokens.accessToken);
    await createSession(res, req, tokens, who);
    res.setHeader('Set-Cookie', [res.getHeader('Set-Cookie'), cookie('lbb_login', '', 0, req)]);
    res.statusCode = 302;
    res.setHeader('Location', next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
    return res.end();
  } catch (error) {
    return page(res, 500, 'Login failed: ' + String(error.message).replace(/[<>&]/g, ''));
  }
};
