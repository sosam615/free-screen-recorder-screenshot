// One owner for the global Esc key. Several things can be "open" at once (selection, scrolling capture, drawing on screen);
// Esc leaves all of them, and the key is handed back to Windows only when none is left.
const { globalShortcut } = require('electron');

const handlers = new Set();

function fire() {
  for (const h of [...handlers]) { try { h(); } catch (e) { console.error('[aurum] esc', e); } }
}

/** Returns a release function. */
function push(handler) {
  const h = () => handler();
  handlers.add(h);
  if (!globalShortcut.isRegistered('Escape')) globalShortcut.register('Escape', fire);
  return () => {
    handlers.delete(h);
    if (!handlers.size && globalShortcut.isRegistered('Escape')) globalShortcut.unregister('Escape');
  };
}

module.exports = { push, fire };
