// Shared services used by every feature: windows, in-memory shots, saving, the post-capture workflow, toast, pins.
const { app, BrowserWindow, clipboard, nativeImage, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const store = require('./store');

const ROOT = path.join(__dirname, '..');
const RENDERER = path.join(ROOT, 'renderer');
const PRELOAD = path.join(ROOT, 'preload.js');
const ICON = path.join(ROOT, 'build', 'icon.png');

// ── in-memory pictures, served to renderers as app://shot/<id>.png ──
const shots = new Map();
let shotSeq = 0;
function newShot(image, meta = {}) {
  const id = 's' + (++shotSeq) + Math.random().toString(36).slice(2, 6);
  const size = image.getSize();
  shots.set(id, { id, image, png: null, w: size.width, h: size.height, meta });
  if (shots.size > 24) { const first = shots.keys().next().value; shots.delete(first); }
  return shots.get(id);
}
function shotPng(id) {
  const s = shots.get(id);
  if (!s) return null;
  if (!s.png) s.png = s.image.toPNG();
  return s.png;
}
const getShot = id => shots.get(id) || null;
function replaceShot(id, image) {
  const s = shots.get(id); if (!s) return null;
  s.image = image; s.png = null; const sz = image.getSize(); s.w = sz.width; s.h = sz.height;
  return s;
}

// ── windows ──
const wins = new Set();
function track(win) {
  wins.add(win);
  win.on('closed', () => wins.delete(win));
  return win;
}
const allHandles = () => [...wins].filter(w => !w.isDestroyed()).map(w => w.getNativeWindowHandle());

function createWindow(page, { query = {}, ...opts } = {}) {
  const win = new BrowserWindow({
    show: false,
    backgroundColor: '#07070a',
    icon: ICON,
    webPreferences: { preload: PRELOAD, contextIsolation: true, backgroundThrottling: false, ...(opts.webPreferences || {}) },
    ...opts
  });
  track(win);
  const qs = new URLSearchParams(query).toString();
  win.loadURL(`app://bundle/renderer/${page}/index.html${qs ? '?' + qs : ''}`);
  return win;
}

function withTitleBar(extra = {}) {
  return process.platform === 'win32'
    ? { titleBarStyle: 'hidden', titleBarOverlay: { color: '#07070a', symbolColor: '#e8b85a', height: 40 }, ...extra }
    : extra;
}

let hub = null;
function openHub(section) {
  if (hub && !hub.isDestroyed()) {
    if (hub.isMinimized()) hub.restore();
    hub.show(); hub.focus();
    if (section) hub.webContents.send('ev', 'hub.go', section);
    return hub;
  }
  hub = createWindow('hub', { query: section ? { s: section } : {}, width: 1240, height: 800, minWidth: 980, minHeight: 640, ...withTitleBar(), title: 'Aurum' });
  hub.once('ready-to-show', () => hub.show());
  return hub;
}
const getHub = () => (hub && !hub.isDestroyed() ? hub : null);

function openEditor(shotId, libId) {
  const win = createWindow('editor', { query: { shot: shotId, lib: libId || '' }, width: 1360, height: 860, minWidth: 900, minHeight: 600, ...withTitleBar(), title: 'Aurum' });
  win.once('ready-to-show', () => { win.show(); win.focus(); });
  return win;
}

function openVideoEditor(libId) {
  const win = createWindow('videoedit', { query: { lib: libId }, width: 1280, height: 820, minWidth: 980, minHeight: 640, ...withTitleBar(), title: 'Aurum' });
  win.once('ready-to-show', () => { win.show(); win.focus(); });
  return win;
}

/** Hide every normal Aurum window (so it is not in the picture); returns a function that brings them back. */
function hideAppWindows() {
  const hidden = [];
  for (const w of wins) {
    if (w.isDestroyed() || !w.isVisible() || w.isAlwaysOnTop()) continue;
    hidden.push(w);
    w.setOpacity(0);
  }
  return () => hidden.forEach(w => { if (!w.isDestroyed()) { w.setOpacity(1); } });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── paths ──
function picturesDir() {
  const s = store.settings();
  const d = s.saveDir || path.join(app.getPath('pictures'), 'Aurum');
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function videosDir() {
  const s = store.settings();
  const d = s.recordDir || path.join(app.getPath('videos'), 'Aurum');
  fs.mkdirSync(d, { recursive: true });
  return d;
}
const pad = n => String(n).padStart(2, '0');
function fileName(template, meta = {}) {
  const d = new Date();
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;
  return String(template || 'Aurum {date} {time}')
    .replace(/\{date\}/g, date).replace(/\{time\}/g, time)
    .replace(/\{title\}/g, meta.title || '').replace(/\{mode\}/g, meta.mode || '')
    .replace(/\{n\}/g, String(store.libAll().length + 1))
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim() || 'Aurum';
}
function uniquePath(dir, base, ext) {
  let p = path.join(dir, base + '.' + ext), i = 2;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${i++}).${ext}`);
  return p;
}

// ── library ──
const thumbDir = () => { const d = path.join(store.dir, 'thumbs'); fs.mkdirSync(d, { recursive: true }); return d; };
function writeThumb(id, image) {
  try {
    const sz = image.getSize();
    const w = Math.min(420, sz.width);
    const t = image.resize({ width: w, quality: 'good' });
    fs.writeFileSync(path.join(thumbDir(), id + '.jpg'), t.toJPEG(80));
  } catch { /* thumbnails are optional */ }
}

/** Save an image into the library folder. ext: png | jpg */
function saveImage(image, { ext, meta = {}, existingId } = {}) {
  const s = store.settings();
  ext = ext || (s.format === 'jpg' ? 'jpg' : 'png');
  const buf = ext === 'jpg' ? image.toJPEG(s.quality || 92) : image.toPNG();
  const file = uniquePath(picturesDir(), fileName(s.filename, meta), ext);
  fs.writeFileSync(file, buf);
  const sz = image.getSize();
  const item = existingId
    ? store.libUpdate(existingId, { file, w: sz.width, h: sz.height })
    : store.libAdd({ type: 'image', file, w: sz.width, h: sz.height, mode: meta.mode || '', title: meta.title || '' });
  writeThumb(item.id, image);
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('ev', 'library.changed', { id: item.id });
  return item;
}

// ── toast (small card after a capture) ──
let toast = null;
function getToast() {
  if (toast && !toast.isDestroyed()) return toast;
  toast = new BrowserWindow({
    width: 360, height: 200, show: false, frame: false, transparent: true, resizable: false, skipTaskbar: true,
    alwaysOnTop: true, focusable: false, hasShadow: false, icon: ICON,
    webPreferences: { preload: PRELOAD, contextIsolation: true, backgroundThrottling: false }
  });
  toast.setAlwaysOnTop(true, 'screen-saver');
  toast.setContentProtection(true);                 // never appears in screenshots or recordings
  toast.loadURL('app://bundle/renderer/toast/index.html');
  return toast;
}
function placeToast(w, h) {
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  toast.setBounds({ x: wa.x + wa.width - w - 16, y: wa.y + wa.height - h - 16, width: w, height: h });
}
async function showToast(payload) {
  const t = getToast();
  if (t.webContents.isLoading()) await new Promise(r => t.webContents.once('did-finish-load', r));
  placeToast(360, payload.kind === 'video' ? 150 : 220);
  t.webContents.send('ev', 'toast.show', payload);
  t.showInactive();
}
function hideToast() { if (toast && !toast.isDestroyed()) toast.hide(); }
function playSound(name) {
  const t = getToast();
  const go = () => t.webContents.send('ev', 'toast.sound', name);
  if (t.webContents.isLoading()) t.webContents.once('did-finish-load', go); else go();
}

// ── pinned pictures ──
function pinImage(shotId, opts = {}) {
  const s = getShot(shotId);
  if (!s) return null;
  const disp = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const sf = disp.scaleFactor || 1;
  let w = Math.round(s.w / sf), h = Math.round(s.h / sf);
  const maxW = disp.workArea.width * 0.8, maxH = disp.workArea.height * 0.8;
  const k = Math.min(1, maxW / w, maxH / h);
  w = Math.max(80, Math.round(w * k)); h = Math.max(60, Math.round(h * k));
  const win = createWindow('pin', {
    query: { shot: shotId },
    width: w, height: h, x: opts.x, y: opts.y, frame: false, transparent: true, resizable: true, skipTaskbar: true, alwaysOnTop: true,
    hasShadow: true, thickFrame: false, minWidth: 60, minHeight: 40
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.once('ready-to-show', () => win.show());
  return win;
}

// ── clipboard (Electron 44 replaced clipboard.writeImage/readImage with web-style ClipboardItem) ──
const { ClipboardItem } = require('electron');
async function copyImage(image) {
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([image.toPNG()], { type: 'image/png' }) })]);
}
async function readClipboardImage() {
  try {
    for (const item of await clipboard.read()) {
      if (!item.types.includes('image/png')) continue;
      const blob = await item.getType('image/png');
      const img = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()));
      if (!img.isEmpty()) return img;
    }
  } catch { /* nothing usable on the clipboard */ }
  return null;
}

// ── post-capture workflow ──
/** What happens after any screenshot: copy, save, open editor / toast, pin — all configurable. */
async function afterCapture(image, meta = {}) {
  const s = store.settings();
  const after = { ...s.after, ...(meta.after || {}) };
  const shot = newShot(image, meta);
  let item = null;
  if (after.copy) await copyImage(image).catch(e => console.error('[aurum] clipboard', e.message));
  if (after.save) item = saveImage(image, { meta });
  if (s.capture.sound !== false) playSound('shutter');
  if (after.pin) pinImage(shot.id);
  if (after.editor) openEditor(shot.id, item && item.id);
  else if (after.toast) showToast({ kind: 'image', shot: shot.id, lib: item && item.id, file: item && item.file, w: shot.w, h: shot.h, copied: !!after.copy, saved: !!item });
  if (meta.onSaved) meta.onSaved(item, shot);
  return { shot, item };
}

module.exports = {
  ROOT, RENDERER, PRELOAD, ICON, sleep,
  newShot, getShot, shotPng, replaceShot,
  createWindow, withTitleBar, openHub, getHub, openEditor, openVideoEditor, hideAppWindows, allHandles, track,
  picturesDir, videosDir, fileName, uniquePath, saveImage, writeThumb, thumbDir,
  showToast, hideToast, playSound, getToast, pinImage, afterCapture, copyImage, readClipboardImage,
  shell, clipboard, nativeImage
};
