// Global mouse clicks and key presses (uiohook-napi) for the "highlight clicks / show keys" recording features.
// Optional: if the native module cannot load, recording still works, only without those two effects.
const { screen } = require('electron');

let hook = null, keyNames = null, failed = null, started = false, listeners = [];

function load() {
  if (hook || failed) return hook;
  try {
    const m = require('uiohook-napi');
    hook = m.uIOhook;
    keyNames = {};
    for (const [name, code] of Object.entries(m.UiohookKey)) if (!(code in keyNames)) keyNames[code] = name;
  } catch (e) { failed = e; }
  return hook;
}

const PRETTY = { Backspace: 'Backspace', Enter: 'Enter', Tab: 'Tab', Space: 'Space', Escape: 'Esc', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Delete: 'Del', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins', PrintScreen: 'PrtSc', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", Minus: '-', Equal: '=', Backslash: '\\', Backquote: '`', BracketLeft: '[', BracketRight: ']' };
const MODS = new Set(['Ctrl', 'CtrlRight', 'Alt', 'AltRight', 'Shift', 'ShiftRight', 'Meta', 'MetaRight']);

function label(e) {
  const raw = keyNames[e.keycode] || '';
  if (!raw || MODS.has(raw)) return null;
  const k = PRETTY[raw] || raw.replace(/^Numpad/, 'Num ');
  const mods = [];
  if (e.ctrlKey) mods.push('Ctrl'); if (e.altKey) mods.push('Alt'); if (e.shiftKey && (mods.length || k.length > 1)) mods.push('Shift'); if (e.metaKey) mods.push('Win');
  return { text: [...mods, k].join(' + '), combo: mods.length > 0, plain: mods.length === 0 && k.length === 1 ? k : '' };
}

/** cb({type:'click'|'key', ...}) with positions in DIP of the display under the cursor. */
function start(cb) {
  if (!load()) return false;
  listeners = [cb];
  if (!started) {
    hook.on('mousedown', e => {
      const p = screen.getCursorScreenPoint();
      const d = screen.getDisplayNearestPoint(p);
      for (const l of listeners) l({ type: 'click', button: e.button, x: p.x, y: p.y, displayId: d.id, dx: p.x - d.bounds.x, dy: p.y - d.bounds.y });
    });
    hook.on('keydown', e => { const l2 = label(e); if (l2) for (const l of listeners) l({ type: 'key', ...l2 }); });
    started = true;
  }
  try { hook.start(); } catch (e) { failed = e; return false; }
  return true;
}
function stop() { listeners = []; if (hook && started) { try { hook.stop(); } catch { /* already stopped */ } started = false; hook.removeAllListeners(); } }

module.exports = { start, stop, available: () => !!load(), error: () => failed };
