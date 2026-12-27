const { globalShortcut } = require('electron');
const registry = require('./registry');
const store = require('./store');

let status = {};      // commandId -> { accelerator, ok }
let guard = new Map(); // avoid double-fire when a shortcut auto-repeats

function effective(cmd) {
  const over = store.settings().hotkeys || {};
  return Object.prototype.hasOwnProperty.call(over, cmd.id) ? over[cmd.id] : (cmd.hotkey || '');
}

function registerAll(run) {
  globalShortcut.unregisterAll();
  status = {};
  for (const cmd of registry.listCommands()) {
    const acc = effective(cmd);
    if (!acc) { status[cmd.id] = { accelerator: '', ok: true }; continue; }
    let ok = false;
    try {
      ok = globalShortcut.register(acc, () => {
        const now = Date.now();
        const last = guard.get(cmd.id) || 0;
        guard.set(cmd.id, now);
        if (now - last < 90) return;          // swallow auto-repeat only: a quick double press means something
        run(cmd.id);
      });
    } catch { ok = false; }
    status[cmd.id] = { accelerator: acc, ok };
  }
  return status;
}

const getStatus = () => status;

module.exports = { registerAll, getStatus, effective };
