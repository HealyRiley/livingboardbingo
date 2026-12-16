// Reads a boss's list of submissions (shared by api/submissions.js and api/pending.js)
const { redis } = require('./_redis');

// The list holds picture ids; each picture's details are stored under its own key.
// (Pictures from before approvals existed are stored in the list as JSON and count as approved.)
async function readList(listKey, count) {
  const rows = (await redis('LRANGE', listKey, 0, count - 1)) || [];
  const ids = rows.map((row) => (row.startsWith('{') ? null : row));
  const details = ids.some(Boolean) ? await redis('MGET', ...ids.filter(Boolean).map((id) => 'lbb:sub:' + id)) : [];
  let next = 0;
  return rows.map((row, i) => {
    if (!ids[i]) return { row, ...JSON.parse(row), status: 'approved' };
    const stored = details[next++];
    return stored ? { row, ...JSON.parse(stored) } : null;
  }).filter(Boolean);
}

// Which bosses have saved pictures or marks. Kept in a set so no scan of the whole database is needed; the first time (or after a reset) the set is built from the database keys.
async function bossesWithData(known) {
  if (!(await redis('GET', 'lbb:boss-index-ready'))) {
    const keys = [...((await redis('KEYS', 'lbb:subs:*')) || []).map((k) => k.slice('lbb:subs:'.length)), ...((await redis('KEYS', 'lbb:items:*')) || []).map((k) => k.slice('lbb:items:'.length))];
    const wanted = keys.filter((b) => known.includes(b));
    if (wanted.length) await redis('SADD', 'lbb:boss-index', ...wanted);
    await redis('SET', 'lbb:boss-index-ready', '1');
  }
  return new Set(((await redis('SMEMBERS', 'lbb:boss-index')) || []).filter((b) => known.includes(b)));
}
const noteBoss = (boss) => redis('SADD', 'lbb:boss-index', boss).catch(() => {});

module.exports = { readList, bossesWithData, noteBoss };
