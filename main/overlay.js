// Full-screen selection overlays: one frozen frame per display, one window per display.
const { BrowserWindow, screen } = require('electron');
const capture = require('./capture');
const native = require('./native-win32');
const D = require('./displays');
const S = require('./services');
const escape = require('./escape');

let session = null;       // the single active selection
const frames = new Map(); // displayId -> { jpg?, png?, item }

const frameFor = (displayId, ext) => {
  const f = frames.get(Number(displayId));
  if (!f) return null;
  if (ext === 'png') return (f.png = f.png || f.item.image.toPNG());
  return (f.jpg = f.jpg || f.item.image.toJPEG(94));
};

// Every overlay window that exists, whichever selection created it: closing "all of them" can never miss one.
const openWins = new Set();

function destroyWins() {
  for (const w of openWins) if (!w.isDestroyed()) w.destroy();
  openWins.clear();
}

/** Leave any selection, whatever state it is in (still grabbing the screen, half loaded, frozen page). */
function cancel() {
  if (session) session.finish({ cancelled: true });
  destroyWins();
}

/** The whole display under the mouse, as if it had been selected. */
function wholeScreen() {
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  return { displayId: d.id, rect: { x: 0, y: 0, width: d.bounds.width, height: d.bounds.height }, action: 'capture' };
}

/** PrintScreen pressed again: keep what is selected, or take the whole screen, and close. */
async function confirm() {
  const cur = session;
  if (!cur || cur.confirming) return;
  cur.confirming = true;
  if (!cur.ready) { cur.confirmWhenReady = true; return; }
  let pick = null;
  for (const w of openWins) {
    if (w.isDestroyed()) continue;
    const st = await Promise.race([w.webContents.executeJavaScript('window.__overlay ? window.__overlay.state : null').catch(() => null), S.sleep(400)]);
    if (st && st.state === 'selected' && st.sel) { pick = { displayId: w.aurumDisplayId, rect: st.sel, action: 'capture' }; break; }
  }
  if (session === cur) cur.done(pick || wholeScreen());
}

/**
 * mode: region | window | lasso | color | ruler | qr | record-region | scroll-region
 * Resolves { cancelled } or { displayId, rect (css), polygon?, window?, action, frame }.
 * keep: stay open until Esc (colour picker, ruler) and stream events to onEvent.
 * Only one selection exists at a time. Asking for the same one again confirms a region selection (and closes the others).
 */
async function select({ mode = 'region', keep = false, onEvent, actions } = {}) {
  if (session) {
    if (session.mode === mode) {
      if (mode === 'region') confirm().catch(() => cancel()); else cancel();
      return { cancelled: true };
    }
    cancel();
  }
  return new Promise((resolve, reject) => {
    // The session and the Esc key exist from this very moment, before anything slow happens.
    const cur = { mode, onEvent, keep, actions, items: [], winList: [], ready: false };
    let done = false, timer = null, restore = null, releaseEsc = null;
    const close = () => {
      if (done) return false;
      done = true;
      clearTimeout(timer);
      if (session === cur) { session = null; destroyWins(); }
      releaseEsc();
      if (restore) restore();
      return true;
    };
    cur.finish = result => { if (close()) resolve(result); };
    cur.done = payload => cur.finish({ ...payload, cancelled: false, frame: cur.items.find(i => i.display.id === Number(payload.displayId)) });
    session = cur;
    releaseEsc = escape.push(cancel);

    (async () => {
      restore = S.hideAppWindows();
      await S.sleep(140);
      if (done) return restore();
      const items = await capture.grabAll();
      if (done) return;
      cur.items = items;
      frames.clear();
      for (const it of items) frames.set(it.display.id, { item: it });
      cur.ready = true;
      if (cur.confirmWhenReady) return cur.done(wholeScreen());
      if (mode === 'region' || mode === 'window' || mode === 'record-region' || mode === 'scroll-region') cur.winList = native.listWindows({ excludeHandles: S.allHandles() });
      openWindows(cur, items);
      // safety net: a selection nobody touches goes away by itself
      timer = setTimeout(() => cur.finish({ cancelled: true, timeout: true }), 2 * 60 * 1000);
    })().catch(e => { if (close()) reject(e); });
  });
}

function openWindows(cur, items) {
  const cursor = screen.getCursorScreenPoint();
  for (const it of items) {
    const d = it.display;
    const win = new BrowserWindow({
      x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
      frame: false, resizable: false, movable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false,
      show: false, fullscreenable: false, enableLargerThanScreen: true, backgroundColor: '#000000',
      webPreferences: { preload: S.PRELOAD, contextIsolation: true, backgroundThrottling: false }
    });
    openWins.add(win);
    win.aurumDisplayId = d.id;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setContentProtection(true);
    win.setBounds(d.bounds);
    // Esc is also caught here, in the main process, so it works even if the page inside is stuck or the global key is taken.
    win.webContents.on('before-input-event', (e, input) => { if (input.key === 'Escape') { e.preventDefault(); cancel(); } });
    win.webContents.on('render-process-gone', () => cancel());
    win.webContents.on('did-fail-load', () => cancel());
    win.on('unresponsive', () => cancel());
    win.on('closed', () => { openWins.delete(win); if (session === cur) cur.finish({ cancelled: true }); });
    win.loadURL(`app://bundle/renderer/overlay/index.html?display=${d.id}&mode=${encodeURIComponent(cur.mode)}&keep=${cur.keep ? 1 : 0}`);
    win.webContents.once('did-finish-load', () => {
      if (session !== cur || win.isDestroyed()) return;
      win.setBounds(d.bounds);
      win.show();
      const inside = cursor.x >= d.bounds.x && cursor.x < d.bounds.x + d.bounds.width && cursor.y >= d.bounds.y && cursor.y < d.bounds.y + d.bounds.height;
      if (inside || items.length === 1) win.focus();
    });
  }
}

/** Called by overlay renderers. */
const rpc = {
  init({ display }) {
    if (!session) return null;
    const it = session.items.find(i => i.display.id === Number(display));
    if (!it) return null;
    const d = it.display;
    const wins = session.winList.map(w => ({ title: w.title, handle: w.handle, ...D.physicalRectToCss(w, d, it.physical) }))
      .filter(w => w.x + w.width > 0 && w.y + w.height > 0 && w.x < d.bounds.width && w.y < d.bounds.height);
    const st = require('./store').settings();
    return { size: { width: d.bounds.width, height: d.bounds.height }, scale: d.scaleFactor, pixels: D.pixelSize(d), windows: wins, mode: session.mode, actions: session.actions || null, colors: st.colors, lang: st.lang };
  },
  done(payload) { if (session) session.done(payload); },
  cancel() { cancel(); },
  event(payload) { if (session && session.onEvent) session.onEvent(payload); }
};

module.exports = { select, cancel, confirm, rpc, frameFor, isActive: () => !!session };
