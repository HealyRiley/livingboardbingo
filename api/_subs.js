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

module.exports = { readList };
