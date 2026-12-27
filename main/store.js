// Settings (with encrypted API keys) and the capture library index, kept as JSON in userData.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let dir = null;
const files = { settings: 'settings.json', library: 'library.json', keys: 'keys.json' };
const cache = {};

const DEFAULTS = {
  lang: 'he',
  uiZoom: 1,
  saveDir: '',                // empty = Pictures/Aurum
  recordDir: '',              // empty = Videos/Aurum
  format: 'png',              // png | jpg | webp | pdf
  quality: 92,
  filename: 'Aurum {date} {time}',
  after: { copy: true, save: true, editor: true, toast: true, pin: false },
  capture: { cursor: false, sound: true, delay: 0 },
  record: { fps: 30, format: 'mp4', audioSystem: true, audioMic: false, mic: '', countdown: 3, clicks: true, keys: true, webcam: false, cursor: true, quality: 'high' },
  hotkeys: {},
  beautify: { on: false, bg: 'aurum', padding: 64, radius: 14, shadow: 40, frame: 'none' },
  watermark: { on: false, text: '', opacity: 0.5, pos: 'br' },
  assign: {},
  colors: []
};

function init(userDataDir) {
  dir = userDataDir;
  fs.mkdirSync(dir, { recursive: true });
}

function readJSON(name, fallback) {
  if (cache[name]) return cache[name];
  try { cache[name] = JSON.parse(fs.readFileSync(path.join(dir, files[name]), 'utf8')); }
  catch { cache[name] = fallback; }
  return cache[name];
}
function writeJSON(name) {
  const tmp = path.join(dir, files[name] + '.tmp');
  fs.writeFileSync(tmp, JSON.stringify(cache[name], null, 1));
  fs.renameSync(tmp, path.join(dir, files[name]));
}

function merge(base, over) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over || {})) out[k] = (k in base && typeof base[k] === 'object' && !Array.isArray(base[k]) && base[k] !== null) ? merge(base[k], over[k]) : over[k];
  return out;
}

function settings() { return merge(DEFAULTS, readJSON('settings', {})); }
function setSettings(patch) {
  const cur = readJSON('settings', {});
  cache.settings = merge(cur, patch);
  writeJSON('settings');
  return settings();
}
function resetSettings() { cache.settings = {}; writeJSON('settings'); return settings(); }
/** Replace one top-level setting outright (setSettings deep-merges, so it cannot delete keys). */
function setRaw(key, value) {
  const cur = readJSON('settings', {});
  cur[key] = value; cache.settings = cur; writeJSON('settings');
  return settings();
}

// ── API keys: encrypted with Electron safeStorage when it is available ──
let safe = null;
function useSafeStorage(s) { safe = s; }
function enc(v) {
  if (safe && safe.isEncryptionAvailable()) return 'e:' + safe.encryptString(v).toString('base64');
  return 'p:' + Buffer.from(v, 'utf8').toString('base64');
}
function dec(v) {
  try {
    if (v.startsWith('e:')) return safe.decryptString(Buffer.from(v.slice(2), 'base64'));
    return Buffer.from(v.slice(2), 'base64').toString('utf8');
  } catch { return ''; }
}
function getKeys() {
  const raw = readJSON('keys', {});
  const out = {};
  for (const k of Object.keys(raw.keys || {})) { const v = dec(raw.keys[k]); if (v) out[k] = v; }
  return { keys: out, accountIds: raw.accountIds || {} };
}
function setKey(provider, key, accountId) {
  const raw = readJSON('keys', {});
  raw.keys = raw.keys || {}; raw.accountIds = raw.accountIds || {};
  if (key) raw.keys[provider] = enc(key); else delete raw.keys[provider];
  if (accountId !== undefined) { if (accountId) raw.accountIds[provider] = accountId; else delete raw.accountIds[provider]; }
  cache.keys = raw; writeJSON('keys');
}
function keyStatus() {
  const { keys } = getKeys();
  const out = {};
  for (const k of Object.keys(keys)) out[k] = { set: true, tail: keys[k].slice(-4) };
  return out;
}

// ── Library ──
function lib() { return readJSON('library', { items: [] }); }
function libAll() { return lib().items; }
function libAdd(item) {
  const l = lib();
  item.id = item.id || crypto.randomBytes(6).toString('hex');
  item.created = item.created || Date.now();
  item.tags = item.tags || [];
  l.items.unshift(item);
  writeJSON('library');
  return item;
}
function libUpdate(id, patch) {
  const l = lib(); const it = l.items.find(x => x.id === id);
  if (!it) return null;
  Object.assign(it, patch); writeJSON('library');
  return it;
}
function libRemove(id) {
  const l = lib(); const i = l.items.findIndex(x => x.id === id);
  if (i < 0) return null;
  const [it] = l.items.splice(i, 1); writeJSON('library');
  return it;
}
function libGet(id) { return libAll().find(x => x.id === id) || null; }
function libSearch(q, filter = {}) {
  q = String(q || '').trim().toLowerCase();
  return libAll().filter(it => {
    if (filter.type && it.type !== filter.type) return false;
    if (filter.fav && !it.fav) return false;
    if (filter.tag && !(it.tags || []).includes(filter.tag)) return false;
    if (!q) return true;
    const hay = [it.title, it.file && path.basename(it.file), (it.tags || []).join(' '), it.ocrText, it.aiText].filter(Boolean).join(' ').toLowerCase();
    return q.split(/\s+/).every(w => hay.includes(w));
  });
}

module.exports = {
  init, DEFAULTS, merge, settings, setSettings, setRaw, resetSettings, useSafeStorage,
  getKeys, setKey, keyStatus, libAll, libAdd, libUpdate, libRemove, libGet, libSearch,
  get dir() { return dir; }
};
