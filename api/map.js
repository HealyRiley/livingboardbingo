// What the organisers have added to the board: extra blank tiles, moved or removed team tiles,
// fog of war (different for each team) and drawn lines.
//   GET  /api/map                       -> { tiles, homes, bosses, hidden, fog, lines }
//   POST /api/map { action, ... }       -> organisers only (admin and Event Coordinators); answers with the same as GET
// Actions: addTile {col,row}, delTile {id}, delBase {col,row}, setHome {team,col,row}, delHome {team},
//          placeBoss {boss,col,row}, removeBoss {boss}, hideItem {boss,item,hidden}, setNote {boss,text}, cloneBoss {of,col,row}, setTileColour {col,row,colour}, addDupe {boss,of}, delDupe {boss,n}, setDupeText {boss,n,text}, setPoints {boss,item,points}, addCustom {tab,name}, delCustom {boss}, setName {boss,text}, setExtra {boss,which:'any'|'custom',shown,text},
//          setHomes {homes}, addFog {col,row,team}, addFogMany {team,cells:[{col,row}],remove:[fogId]}, delFog {id}, addLine {x1,y1,x2,y2,team}, delLine {id}
// Fog is only sent to the team it hides from, and lines only to the team that drew them (organisers get everything). Visitors who aren't on a team get every
// team's fog, so logging out never reveals anything.
const crypto = require('crypto');
const { redis } = require('./_redis');
const { reviewScope, getSession } = require('./_session');
const { BOSSES: BASE } = require('../boss-data.js');
let BOSSES = BASE; // plus the map's custom tiles (set for each request)

const KEY = 'lbb:map';
const TEAMS = ['1', '2', '3', '4'];
const MAX_ITEMS = 400;

const whole = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
const number = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 5000;
const newId = () => crypto.randomBytes(6).toString('hex');

async function load() {
  const stored = await redis('GET', KEY);
  const map = stored ? JSON.parse(stored) : {};
  return { tiles: map.tiles || [], homes: map.homes || {}, bosses: map.bosses || {}, hidden: map.hidden || [], notes: map.notes || {}, fog: map.fog || [], lines: map.lines || [], removed: map.removed || [], extras: map.extras || {}, names: map.names || {}, customs: map.customs || {}, points: map.points || {}, dupes: map.dupes || {}, dupeSeq: map.dupeSeq || 100, tileColours: map.tileColours || {} };
}

// What this visitor is allowed to see
async function viewFor(map, req, isOrganiser) {
  let fog = map.fog;
  let lines = map.lines;
  if (!isOrganiser) {
    const session = await getSession(req).catch(() => null);
    const entry = session ? await redis('HGET', 'lbb:roster', session.userId) : null;
    const team = entry ? JSON.parse(entry).team : null;
    if (TEAMS.includes(team)) fog = fog.filter((f) => f.team === team); // coordinators are organisers, so they never get here
    lines = lines.filter((l) => l.team === 'all' || l.team === team); // a team sees its own lines, plus the black public ones everyone sees
  }
  return { tiles: map.tiles, homes: map.homes, bosses: map.bosses, hidden: map.hidden, notes: map.notes, fog, lines, removed: map.removed, extras: map.extras, names: map.names, customs: map.customs, points: map.points, dupes: map.dupes, tileColours: map.tileColours };
}

module.exports = async function handler(req, res) {
  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const map = await load();
    BOSSES = { ...BASE };
    Object.keys(map.customs).filter((id) => !map.customs[id].of).forEach((id) => { BOSSES[id] = { name: map.customs[id].name, items: [], skill: true, challenge: true, custom: true }; });
    Object.keys(map.customs).filter((id) => map.customs[id].of).forEach((id) => { BOSSES[id] = { ...BOSSES[map.customs[id].of], name: map.customs[id].name, custom: true, clone: true, of: map.customs[id].of }; }); // a second copy of a tile on the board
    if (req.method === 'GET') {
      const organiser = (await reviewScope(req)) === 'all';
      return res.status(200).json(await viewFor(map, req, organiser));
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET or POST.' });
    const scope = await reviewScope(req);
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    // Moderators may only add or clear fog for their own team (so they can unlock tiles when no coordinator is online); the rest is for organisers
    if (scope !== 'all' && !(TEAMS.includes(scope) && ['addFog', 'delFog'].includes(body.action))) return res.status(403).json({ error: 'Only event coordinators and the admin can change the map.' });
    if (scope !== 'all') {
      if (body.action === 'addFog') body.team = scope;
      else if (!map.fog.some((f) => f.id === body.id && f.team === scope)) return res.status(403).json({ error: 'You can only clear your own team\'s fog.' });
    }
    const team = String(body.team || '');
    const at = { col: Number(body.col), row: Number(body.row) };
    const placed = () => whole(at.col, -20, 60) && whole(at.row, -20, 60);
    const bad = (message) => res.status(400).json({ error: message });
    if (map.tiles.length + map.fog.length + map.lines.length > MAX_ITEMS * 3) return bad('The map is full.');

    switch (body.action) {
      case 'addTile':
        if (!placed()) return bad('Bad position.');
        map.removed = map.removed.filter((t) => t.col !== at.col || t.row !== at.row); // putting a tile back where a board tile was deleted
        if (!map.tiles.some((t) => t.col === at.col && t.row === at.row)) map.tiles.push({ id: newId(), ...at });
        break;
      case 'delBase': // delete one of the plain hexagons the board starts with
        if (!placed()) return bad('Bad position.');
        if (!map.removed.some((t) => t.col === at.col && t.row === at.row)) map.removed.push(at);
        map.fog = map.fog.filter((f) => f.col !== at.col || f.row !== at.row);
        delete map.tileColours[at.col + ',' + at.row];
        break;
      case 'delTile': {
        const gone = map.tiles.find((t) => t.id === body.id);
        map.tiles = map.tiles.filter((t) => t.id !== body.id);
        if (gone) { map.fog = map.fog.filter((f) => f.col !== gone.col || f.row !== gone.row); delete map.tileColours[gone.col + ',' + gone.row]; } // fog and colour on that spot go with it
        break;
      }
      case 'setHome':
        if (!TEAMS.includes(team) || !placed()) return bad('Bad team or position.');
        map.homes[team] = at;
        break;
      case 'delHome':
        if (!TEAMS.includes(team)) return bad('Bad team.');
        map.homes[team] = null;
        break;
      case 'setHomes': { // all four team tiles at once (used when changing a tile's colour, which can swap two of them)
        const given = body.homes || {};
        const next = {};
        for (const t of TEAMS) {
          const p = given[t];
          if (p === null) next[t] = null;
          else if (p && whole(Number(p.col), -20, 60) && whole(Number(p.row), -20, 60)) next[t] = { col: Number(p.col), row: Number(p.row) };
          else return bad('Bad team tiles.');
        }
        map.homes = next;
        break;
      }
      case 'placeBoss': { // a boss tile goes on the board (visible to everyone)
        if (!BOSSES[body.boss] || !placed()) return bad('Bad boss or position.');
        map.bosses[body.boss] = at;
        break;
      }
      case 'cloneBoss': { // another copy of a tile that is already on the board, with its own submissions
        const src = BOSSES[body.of];
        if (!src || !placed()) return bad('Bad tile or position.');
        if (Object.keys(map.customs).length >= 400) return bad('That is plenty of tiles.');
        const id = 'custom-' + crypto.randomBytes(6).toString('hex');
        const root = src.clone ? src.of : body.of;
        map.customs[id] = { tab: (map.customs[root] || {}).tab || 'boss', name: src.name || (map.names || {})[root] || '', of: root };
        map.bosses[id] = at;
        break;
      }
      case 'removeBoss':
        if (!BOSSES[body.boss]) return bad('Bad boss.');
        if (map.customs[body.boss] && map.customs[body.boss].of) { delete map.customs[body.boss]; delete map.bosses[body.boss]; break; } // a copy is deleted for good
        map.bosses[body.boss] = null;
        break;
      case 'setTileColour': { // colour a blank tile for everyone ('' clears it)
        if (!placed()) return bad('Bad position.');
        const key = at.col + ',' + at.row;
        const colour = String(body.colour || '');
        if (colour && !/^#[0-9a-fA-F]{6}$/.test(colour)) return bad('Bad colour.');
        if (colour) map.tileColours[key] = colour; else delete map.tileColours[key];
        break;
      }
      case 'hideItem': { // hide or reveal one unique drop (hidden ones are invisible to players)
        const boss = BOSSES[body.boss];
        const item = Number(body.item);
        if (!boss || !(whole(item, 0, boss.items.length - 1) || (map.dupes[body.boss] || []).some((d) => d.n === item))) return bad('Bad boss or item.');
        const key = body.boss + ':' + item;
        map.hidden = map.hidden.filter((k) => k !== key);
        if (body.hidden) map.hidden.push(key);
        break;
      }
      case 'setExtra': { // the white "Any unique drop" and custom-text boxes under a boss's drops (hidden until shown)
        if (!BOSSES[body.boss] || !['any', 'custom'].includes(body.which)) return bad('Bad boss or box.');
        map.extras = map.extras || {};
        const e = map.extras[body.boss] = map.extras[body.boss] || {};
        if (body.shown !== undefined) e[body.which] = Boolean(body.shown);
        if (body.text !== undefined) e.text = String(body.text).replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
        break;
      }
      case 'setName': { // the name of a challenge tile (blank to clear it)
        if (!BOSSES[body.boss] || !BOSSES[body.boss].challenge) return bad('Bad challenge tile.');
        if (map.customs[body.boss]) { map.customs[body.boss].name = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 40); break; }
        const text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        map.names = map.names || {};
        if (text) map.names[body.boss] = text; else delete map.names[body.boss];
        break;
      }
      case 'addCustom': { // a new custom tile from the Boss, Skilling or Challenge panel
        const tab = ['boss', 'skill', 'challenge'].includes(body.tab) ? body.tab : 'boss';
        const id = 'custom-' + crypto.randomBytes(6).toString('hex');
        map.customs[id] = { tab, name: String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 40) };
        break;
      }
      case 'delCustom': {
        if (!map.customs[body.boss]) return bad('Bad custom tile.');
        Object.keys(map.customs).filter((id) => map.customs[id].of === body.boss).forEach((id) => { delete map.customs[id]; delete map.bosses[id]; }); // copies of it on the board go too
        delete map.customs[body.boss];
        delete map.bosses[body.boss];
        if (map.names) delete map.names[body.boss];
        break;
      }
      case 'setPoints': { // the point value of one drop / box (0 clears it); counts for a team once the drop is approved
        const item = Number(body.item);
        if (!BOSSES[body.boss] || !whole(item, 0, 999)) return bad('Bad boss or item.');
        const value = Math.round(Number(body.points));
        if (!Number.isFinite(value) || Math.abs(value) > 100000) return bad('Points must be a whole number.');
        map.points = map.points || {};
        if (value) map.points[body.boss + ':' + item] = value; else delete map.points[body.boss + ':' + item];
        break;
      }
      case 'addDupe': { // a copy of one box on a boss / skill / challenge page (a drop, "Any unique drop" or the custom box)
        const b = BOSSES[body.boss];
        const of = Number(body.of);
        if (!b || !whole(of, 0, b.items.length + 1)) return bad('Bad boss or box.');
        map.dupes[body.boss] = map.dupes[body.boss] || [];
        if (map.dupes[body.boss].length >= 60) return bad('That is plenty of copies.');
        map.dupes[body.boss].push({ n: map.dupeSeq++, of });
        break;
      }
      case 'delDupe': {
        const n = Number(body.n);
        const list = map.dupes[body.boss] || [];
        if (!list.some((d) => d.n === n)) return bad('No such copy.');
        map.dupes[body.boss] = list.filter((d) => d.n !== n);
        map.hidden = map.hidden.filter((k) => k !== body.boss + ':' + n);
        if (map.points) delete map.points[body.boss + ':' + n];
        break;
      }
      case 'setDupeText': {
        const d = (map.dupes[body.boss] || []).find((x) => x.n === Number(body.n));
        if (!d) return bad('No such copy.');
        d.text = String(body.text || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
        break;
      }
      case 'setNote': { // instructions shown above a boss's drops to everyone who opens it
        if (!BOSSES[body.boss]) return bad('Bad boss.');
        const text = String(body.text || '').replace(/\r/g, '').trim().slice(0, 1500);
        map.notes = map.notes || {};
        if (text) map.notes[body.boss] = text; else delete map.notes[body.boss];
        break;
      }
      case 'addFog':
        if (!TEAMS.includes(team) || !placed()) return bad('Bad team or position.');
        if (!map.fog.some((f) => f.team === team && f.col === at.col && f.row === at.row)) map.fog.push({ id: newId(), team, style: crypto.randomInt(4), ...at }); // the look of the cloud is picked at random
        break;
      case 'addFogMany': { // paint fog over several tiles at once; fog that is already there (ids in `remove`) is taken away
        if (!TEAMS.includes(team) || !Array.isArray(body.cells)) return bad('Bad team or tiles.');
        if (Array.isArray(body.remove)) { const gone = new Set(body.remove.slice(0, 300).map(String)); map.fog = map.fog.filter((f) => !gone.has(f.id)); }
        body.cells.slice(0, 300).forEach((c) => {
          const col = Number(c && c.col);
          const row = Number(c && c.row);
          if (!whole(col, -20, 60) || !whole(row, -20, 60)) return;
          if (!map.fog.some((f) => f.team === team && f.col === col && f.row === row)) map.fog.push({ id: newId(), team, style: crypto.randomInt(4), col, row });
        });
        break;
      }
      case 'delFog':
        map.fog = map.fog.filter((f) => f.id !== body.id);
        break;
      case 'addLine': {
        const [x1, y1, x2, y2] = [body.x1, body.y1, body.x2, body.y2].map(Number);
        if (![x1, y1, x2, y2].every(number) || !(TEAMS.includes(team) || team === 'all')) return bad('Bad line.'); // team 'all' = a black line everyone sees
        map.lines.push({ id: newId(), team, x1: Math.round(x1), y1: Math.round(y1), x2: Math.round(x2), y2: Math.round(y2) });
        break;
      }
      case 'delLine':
        map.lines = map.lines.filter((l) => l.id !== body.id);
        break;
      default:
        return bad('Unknown action.');
    }
    await redis('SET', KEY, JSON.stringify(map));
    return res.status(200).json(await viewFor(map, req, scope === 'all'));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
