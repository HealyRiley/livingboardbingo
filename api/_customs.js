// Custom tiles an organiser has added from the Boss / Skilling / Challenge panels live in the map (lbb:map -> customs).
const { redis } = require('./_redis');
const PATTERN = /^custom-[0-9a-f]{12}$/;
async function customIds() {
  const stored = await redis('GET', 'lbb:map');
  const map = stored ? JSON.parse(stored) : {};
  return Object.keys(map.customs || {});
}
module.exports = { PATTERN, customIds };
