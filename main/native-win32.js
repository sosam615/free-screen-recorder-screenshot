// Thin Win32 layer via koffi: window list with exact (DWM) bounds, cursor, mouse wheel.
// Every call is wrapped so a failure only disables the smart feature, never the app.
let api = null;
let failed = null;

function load() {
  if (api || failed) return api;
  if (process.platform !== 'win32') { failed = new Error('Windows only'); return null; }
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const dwm = koffi.load('dwmapi.dll');
    const RECT = koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
    const POINT = koffi.struct('POINT', { x: 'int32', y: 'int32' });
    const EnumProc = koffi.proto('bool __stdcall EnumWindowsProc(void *hwnd, intptr_t lparam)');
    api = {
      koffi, RECT, POINT, EnumProc,
      EnumWindows: user32.func('bool __stdcall EnumWindows(EnumWindowsProc *cb, intptr_t lparam)'),
      IsWindowVisible: user32.func('bool __stdcall IsWindowVisible(void *h)'),
      IsIconic: user32.func('bool __stdcall IsIconic(void *h)'),
      IsZoomed: user32.func('bool __stdcall IsZoomed(void *h)'),
      GetWindowTextLengthW: user32.func('int __stdcall GetWindowTextLengthW(void *h)'),
      GetWindowTextW: user32.func('int __stdcall GetWindowTextW(void *h, _Out_ uint16_t *buf, int max)'),
      GetWindowRect: user32.func('bool __stdcall GetWindowRect(void *h, _Out_ RECT *r)'),
      GetWindowLongW: user32.func('int32 __stdcall GetWindowLongW(void *h, int idx)'),
      GetWindowThreadProcessId: user32.func('uint32 __stdcall GetWindowThreadProcessId(void *h, _Out_ uint32 *pid)'),
      DwmGetWindowAttribute: dwm.func('int __stdcall DwmGetWindowAttribute(void *h, uint32 attr, _Out_ RECT *out, uint32 size)'),
      DwmGetWindowAttributeU32: dwm.func('int __stdcall DwmGetWindowAttribute(void *h, uint32 attr, _Out_ uint32 *out, uint32 size)'),
      GetCursorPos: user32.func('bool __stdcall GetCursorPos(_Out_ POINT *p)'),
      SetCursorPos: user32.func('bool __stdcall SetCursorPos(int x, int y)'),
      mouse_event: user32.func('void __stdcall mouse_event(uint32 flags, int32 dx, int32 dy, int32 data, uintptr_t extra)'),
      GetForegroundWindow: user32.func('void * __stdcall GetForegroundWindow()'),
      SetForegroundWindow: user32.func('bool __stdcall SetForegroundWindow(void *h)'),
      SetForegroundWindowI: user32.func('bool __stdcall SetForegroundWindow(intptr_t h)'),   // same call, handle given as a number
      ShowWindow: user32.func('bool __stdcall ShowWindow(intptr_t h, int cmd)')
    };
  } catch (e) { failed = e; api = null; }
  return api;
}

const available = () => !!load();
const lastError = () => failed;

function readTitle(a, h) {
  const n = a.GetWindowTextLengthW(h);
  if (n <= 0) return '';
  const buf = new Uint16Array(n + 2);
  const got = a.GetWindowTextW(h, buf, n + 1);
  return Buffer.from(buf.buffer, 0, got * 2).toString('utf16le');
}

/**
 * Visible top-level windows in z-order (top first), bounds in physical virtual-desktop pixels.
 * excludeHandles: Buffers from BrowserWindow.getNativeWindowHandle() to skip (our own windows).
 */
function listWindows({ excludeHandles = [], minSize = 24 } = {}) {
  const a = load();
  if (!a) return [];
  const skip = new Set(excludeHandles.map(b => { try { return b.readBigUInt64LE(0); } catch { return null; } }));
  const out = [];
  const cb = a.koffi.register((h) => {
    try {
      const addr = a.koffi.address(h);
      if (skip.has(addr)) return true;
      if (!a.IsWindowVisible(h) || a.IsIconic(h)) return true;
      const cloaked = [0];
      a.DwmGetWindowAttributeU32(h, 14, cloaked, 4);
      if (cloaked[0]) return true;
      const exStyle = a.GetWindowLongW(h, -20) >>> 0;
      if (exStyle & 0x08000000) return true;               // WS_EX_NOACTIVATE
      const title = readTitle(a, h);
      if (!title && (exStyle & 0x80)) return true;         // untitled tool windows
      if (!title) return true;
      const r = {};
      if (a.DwmGetWindowAttribute(h, 9, r, 16) !== 0) a.GetWindowRect(h, r);
      const w = r.right - r.left, hgt = r.bottom - r.top;
      if (w < minSize || hgt < minSize) return true;
      if (title === 'Program Manager' || title === 'Windows Input Experience') return true;
      out.push({ handle: String(addr), title, x: r.left, y: r.top, width: w, height: hgt, maximized: !!a.IsZoomed(h) });
    } catch { /* skip the window */ }
    return true;
  }, a.koffi.pointer(a.EnumProc));
  try { a.EnumWindows(cb, 0); } finally { a.koffi.unregister(cb); }
  return out;
}

function cursor() {
  const a = load();
  if (!a) return null;
  const p = {};
  a.GetCursorPos(p);
  return { x: p.x, y: p.y };
}

function moveCursor(x, y) { const a = load(); if (a) a.SetCursorPos(Math.round(x), Math.round(y)); }

/** Bring a window (handle string from listWindows) to the front. Best effort: Windows may refuse. */
function activate(handle) {
  const a = load();
  if (!a || !handle) return false;
  try { return !!a.SetForegroundWindowI(BigInt(handle)); } catch { return false; }
}

/** Wheel notches; negative scrolls down. */
function wheel(notches) { const a = load(); if (a) a.mouse_event(0x0800, 0, 0, Math.round(notches * 120), 0); }

module.exports = { available, lastError, listWindows, cursor, moveCursor, wheel, activate };
