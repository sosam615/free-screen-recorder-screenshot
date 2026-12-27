// Every feature lives in features/<id>/index.js and describes itself:
//   { id, title:{he,en}, group, commands:[{ id, title:{he,en}, icon, hotkey, run(ctx) }], rpc:{ name(args, evt) }, mcp:[{ name, description, schema, run(args) }] }
// The tray menu, command palette, hotkey screen and MCP tool list are all built from this registry,
// so adding a feature means adding one folder.
const fs = require('fs');
const path = require('path');

const features = [];
const commands = new Map();
const rpc = new Map();
const mcpTools = new Map();

function register(f) {
  if (!f || !f.id) throw new Error('feature without id');
  if (features.some(x => x.id === f.id)) throw new Error('duplicate feature ' + f.id);
  features.push(f);
  for (const c of f.commands || []) {
    const full = { group: f.group, ...c, feature: f.id };
    if (commands.has(full.id)) throw new Error('duplicate command ' + full.id);
    commands.set(full.id, full);
  }
  for (const [name, fn] of Object.entries(f.rpc || {})) rpc.set(f.id + '.' + name, fn);
  for (const t of f.mcp || []) mcpTools.set(t.name, { ...t, feature: f.id });
}

function loadAll(dir) {
  for (const name of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, name, 'index.js');
    if (fs.existsSync(p)) register(require(p));
  }
  return features;
}

const listCommands = () => [...commands.values()];
const getCommand = id => commands.get(id);
const getRpc = name => rpc.get(name);
const addRpc = (name, fn) => rpc.set(name, fn);
const listMcp = () => [...mcpTools.values()];
const listFeatures = () => features;
function reset() { features.length = 0; commands.clear(); rpc.clear(); mcpTools.clear(); }

module.exports = { register, loadAll, listCommands, getCommand, getRpc, addRpc, listMcp, listFeatures, reset };
