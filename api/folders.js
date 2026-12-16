// Folders in the main page's Submissions box (besides the automatic one-per-day folders).
//   GET  /api/folders                -> { custom: [{ id, name }], names: { '2026-12-15': 'Name' }, dismissed: ['2026-12-14'], assign: { '<pictureId>': '<folderId>' | 'out' } }
//   POST /api/folders { action, ... } -> admin and Event Coordinators only; answers with the same as GET
// Actions: addFolder {name}, renameFolder {id | day, name}, deleteFolder {id | day}, moveSubmission {id, folder}
//   folder: a custom folder's id to put a picture in it, 'out' to keep it out of every folder, or null to go back to the automatic day folder
const crypto = require('crypto');
const { redis } = require('./_redis');
const { reviewScope } = require('./_session');

const KEY = 'lbb:folders';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PICTURE = /^[0-9a-f]{16}$/;

async function load() {
  const stored = await redis('GET', KEY);
  const data = stored ? JSON.parse(stored) : {};
  return { custom: data.custom || [], names: data.names || {}, dismissed: data.dismissed || [], assign: data.assign || {} };
}
const cleanName = (name) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);

module.exports = async function handler(req, res) {
  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const state = await load();
    if (req.method === 'GET') return res.status(200).json(state);
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET or POST.' });
    if ((await reviewScope(req)) !== 'all') return res.status(403).json({ error: 'Only event coordinators and the admin can change folders.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const bad = (message) => res.status(400).json({ error: message });
    const name = cleanName(body.name);
    const id = String(body.id || '');
    const day = String(body.day || '');

    switch (body.action) {
      case 'addFolder':
        if (state.custom.length >= 50) return bad('That is a lot of folders already.');
        state.custom.push({ id: crypto.randomBytes(6).toString('hex'), name: name || 'New folder' });
        break;
      case 'renameFolder':
        if (id) {
          const folder = state.custom.find((f) => f.id === id);
          if (!folder || !name) return bad('Bad folder or name.');
          folder.name = name;
        } else if (DAY.test(day)) {
          if (name) state.names[day] = name; else delete state.names[day]; // an empty name goes back to the date
        } else return bad('Bad folder.');
        break;
      case 'deleteFolder': // the pictures inside go back out into the box
        if (id) {
          state.custom = state.custom.filter((f) => f.id !== id);
          Object.keys(state.assign).forEach((p) => { if (state.assign[p] === id) delete state.assign[p]; });
        } else if (DAY.test(day)) {
          if (!state.dismissed.includes(day)) state.dismissed.push(day);
          delete state.names[day];
        } else return bad('Bad folder.');
        break;
      case 'moveSubmission': {
        const folder = body.folder;
        if (!PICTURE.test(id)) return bad('Bad picture.');
        if (folder === null || folder === undefined) delete state.assign[id];
        else if (folder === 'out' || state.custom.some((f) => f.id === folder)) {
          if (Object.keys(state.assign).length > 3000) return bad('Too many moved pictures.');
          state.assign[id] = folder;
        } else return bad('Bad folder.');
        break;
      }
      default:
        return bad('Unknown action.');
    }
    await redis('SET', KEY, JSON.stringify(state));
    return res.status(200).json(state);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
