const API = require('../lib/api.js');
require('../lib/ai-tasks.js')(API);
const store = require('./store');

async function run(task, opts) {
  const { keys, accountIds } = store.getKeys();
  if (!Object.keys(keys).length) {
    const e = new Error('NO_KEY: add an API key in Settings > AI');
    e.code = 'NO_KEY';
    throw e;
  }
  return API.runTask(task, opts, { keys, accountIds, assign: store.settings().assign || {} });
}

const imagePart = png => ({ mime: 'image/png', data: png.toString('base64') });

/** Test a key with the cheapest possible call. */
async function testKey(provider, key, accountId) {
  const p = API.PROVIDERS[provider];
  if (!p) throw new Error('unknown provider');
  const reply = await API.chat(provider, { apiKey: key, accountId, messages: [{ role: 'user', content: 'Reply with the single word: ok' }] });
  return String(reply).slice(0, 40);
}

function providers() {
  return Object.entries(API.PROVIDERS).map(([id, p]) => ({ id, name: p.name, icon: p.icon, tagline: p.tagline, link: p.keyLink || p.link || '', needsAccountId: id === 'cloudflare' }));
}

function tasks() {
  const { keys } = store.getKeys();
  const assigned = API.defaultAssignments(keys);
  return Object.entries(API.TASKS).filter(([k]) => k.startsWith('aurum_')).map(([id, t]) => ({ id, label: t.label, needs: t.needs, assigned: assigned[id] || null }));
}

module.exports = { run, imagePart, testKey, providers, tasks, API };
