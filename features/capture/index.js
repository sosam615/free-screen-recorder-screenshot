// Screenshot features: region, full screen, all displays, window, active window, free-form (lasso),
// scrolling capture, delayed capture, repeat last area.
const { screen, clipboard } = require('electron');
const escape = require('../../main/escape');
const overlay = require('../../main/overlay');
const capture = require('../../main/capture');
const native = require('../../main/native-win32');
const D = require('../../main/displays');
const S = require('../../main/services');
const store = require('../../main/store');
const { Stitcher } = require('../../lib/stitch');

let lastRegion = null; // { displayId, rect (css) }

async function finishWith(image, mode, extra = {}) {
  return S.afterCapture(image, { mode, ...extra });
}

/** Apply a toolbar action chosen on the overlay to a cropped image. */
async function applyAction(action, image, mode) {
  if (action === 'copy') { return finishWith(image, mode, { after: { copy: true, save: false, editor: false, toast: true, pin: false } }); }
  if (action === 'edit') { return finishWith(image, mode, { after: { editor: true } }); }
  if (action === 'pin') { return finishWith(image, mode, { after: { pin: true, editor: false, toast: false } }); }
  if (action === 'save') { return finishWith(image, mode, { after: { save: true, editor: false, toast: true } }); }
  return finishWith(image, mode);
}

// ── region ──
async function region(opts = {}) {
  const r = await overlay.select({ mode: 'region' });
  if (r.cancelled) return null;
  const px = D.cssRectToPixels(r.rect, r.frame.display);
  if (px.width < 2 || px.height < 2) return null;
  lastRegion = { displayId: r.displayId, rect: r.rect };
  const image = capture.crop(r.frame.image, px);
  if (r.action === 'record') return require('../record').startFromSelection({ frame: r.frame, rect: r.rect, px });
  if (r.action === 'ocr') return require('../ocr').fromImage(image, { copy: true });
  if (r.action === 'scroll') return scrollFrom(r.frame, px);
  return applyAction(r.action || opts.action, image, 'region');
}

async function repeatLast() {
  if (!lastRegion) return region();
  const frame = await capture.grabDisplay(lastRegion.displayId);
  const px = D.cssRectToPixels(lastRegion.rect, frame.display);
  return finishWith(capture.crop(frame.image, px), 'region');
}

// ── full screen / all displays ──
async function fullscreen() {
  const restore = S.hideAppWindows();
  await S.sleep(160);
  try {
    const cur = screen.getCursorScreenPoint();
    const d = screen.getDisplayNearestPoint(cur);
    const f = await capture.grabDisplay(d.id);
    return finishWith(f.image, 'screen');
  } finally { restore(); }
}

async function allDisplays() {
  const restore = S.hideAppWindows();
  await S.sleep(160);
  try { return finishWith(capture.composeAll(await capture.grabAll()), 'all'); } finally { restore(); }
}

// ── windows ──
function windowImage(frames, w) {
  const hit = D.displayForPhysicalRect(w, frames);
  if (!hit) return null;
  const local = { x: w.x - hit.physical.x, y: w.y - hit.physical.y, width: w.width, height: w.height };
  const x = Math.max(0, local.x), y = Math.max(0, local.y);
  const r = { x, y, width: Math.min(hit.physical.width - x, local.width - (x - local.x)), height: Math.min(hit.physical.height - y, local.height - (y - local.y)) };
  return r.width > 1 && r.height > 1 ? capture.crop(hit.image, r) : null;
}

async function windowPick() {
  const r = await overlay.select({ mode: 'window' });
  if (r.cancelled) return null;
  const px = D.cssRectToPixels(r.rect, r.frame.display);
  return finishWith(capture.crop(r.frame.image, px), 'window', { title: r.window && r.window.title });
}

async function activeWindow() {
  const restore = S.hideAppWindows();
  await S.sleep(160);
  try {
    const list = native.listWindows({ excludeHandles: S.allHandles() });
    if (!list.length) return fullscreen();
    const frames = await capture.grabAll();
    const img = windowImage(frames, list[0]);
    return img ? finishWith(img, 'window', { title: list[0].title }) : null;
  } finally { restore(); }
}

/** For MCP: capture a window by handle or title without an overlay. */
async function windowByHandle({ handle, title }) {
  const restore = S.hideAppWindows();
  await S.sleep(160);
  try {
    const list = native.listWindows({ excludeHandles: S.allHandles() });
    const w = list.find(x => (handle && x.handle === String(handle)) || (title && x.title.toLowerCase().includes(String(title).toLowerCase())));
    if (!w) throw new Error('window not found');
    const img = windowImage(await capture.grabAll(), w);
    if (!img) throw new Error('window is off screen');
    return { image: img, title: w.title };
  } finally { restore(); }
}

// ── free-form ──
async function lasso() {
  const r = await overlay.select({ mode: 'lasso' });
  if (r.cancelled || !r.polygon || r.polygon.length < 3) return null;
  const sf = r.frame.display.scaleFactor || 1;
  const poly = r.polygon.map(([x, y]) => [x * sf, y * sf]);
  return finishWith(capture.maskPolygon(r.frame.image, poly), 'lasso', { after: { editor: true } });
}

// ── delayed ──
async function delayed(seconds, what = 'fullscreen') {
  for (let i = seconds; i > 0; i--) {
    S.showToast({ kind: 'countdown', n: i });
    await S.sleep(1000);
  }
  S.hideToast();
  await S.sleep(120);
  return what === 'region' ? region() : fullscreen();
}

// ── scrolling capture ──
let scrollAbort = null;

async function scrollFrom(frame, px) {
  const sf = frame.display.scaleFactor || 1;
  if (!native.available()) throw new Error('Scrolling capture needs the Windows helper (koffi) which did not load.');
  const cx = frame.physical.x + px.x + px.width / 2, cy = frame.physical.y + px.y + px.height / 2;
  const st = new Stitcher();
  scrollAbort = false;
  // The window under the region must be in front for the whole capture; closing the overlay can hand focus to another window.
  const under = () => native.listWindows({ excludeHandles: S.allHandles() }).find(w => cx >= w.x && cx < w.x + w.width && cy >= w.y && cy < w.y + w.height);
  const target = under();
  if (target) native.activate(target.handle);
  const releaseEsc = escape.push(() => { scrollAbort = true; });
  S.showToast({ kind: 'progress', text: 'scroll', n: 1 });
  let notches = 3, bad = 0, stalls = 0, since = 0, maxHeight = 40000;   // since = wheel notches sent after the last accepted frame
  try {
    await S.sleep(450);
    // The first frame is taken now, not from the frozen overlay picture: the page may have repainted since (slow-loading
    // sites, animations), and every later frame is compared with this one.
    const f0 = await capture.grabDisplay(frame.display.id);
    st.add(capture.toRGBA(capture.crop(f0.image, px)));
    for (let i = 0; i < 80 && !scrollAbort; i++) {
      native.moveCursor(cx, cy);
      native.wheel(-notches); since += notches;
      await S.sleep(420);
      const f = await capture.grabDisplay(frame.display.id);
      const status = st.add(capture.toRGBA(capture.crop(f.image, px)));
      if (process.env.AURUM_DEBUG) console.log('[aurum] scroll step', i, status, 'notches', notches, 'shifts', st.shifts.join(','));
      if (process.env.AURUM_DEBUG_FRAMES && i < 3) {
        require('fs').writeFileSync(require('path').join(process.env.AURUM_DEBUG_FRAMES, `scroll-live-${i}-${status}.png`), capture.crop(f.image, px).toPNG());
        if (i === 0) require('fs').writeFileSync(require('path').join(process.env.AURUM_DEBUG_FRAMES, 'scroll-first.png'), capture.crop(f0.image, px).toPNG());
      }
      if (status === 'end') {
        // "nothing moved" is believed only after another try: the first wheel tick can be swallowed (window not yet listening,
        // lazy-loaded content). The step stays the same: a bigger one could overshoot the overlap.
        if (stalls < (st.shifts.length ? 1 : 3)) { stalls++; await S.sleep(500); continue; }
        break;
      }
      stalls = 0;
      if (status === 'nomatch') {
        // The page moved further than the last good frame can overlap (or was still animating). Go back to the last good
        // position with a smaller step, instead of walking further away from it.
        if (++bad > 4 || (notches === 1 && bad > 2)) break;
        if (target) native.activate(target.handle);           // something may have come in front
        native.wheel(since); since = 0; notches = Math.max(1, Math.ceil(notches / 2));
        await S.sleep(750);
        continue;
      }
      bad = 0; since = 0;
      const moved = st.shifts[st.shifts.length - 1];
      if (moved) notches = Math.max(1, Math.min(12, Math.round(notches * (px.height * 0.6) / moved)));
      S.showToast({ kind: 'progress', text: 'scroll', n: st.shifts.length + 1 });
      if (st.height > maxHeight) break;
    }
  } finally { releaseEsc(); S.hideToast(); }
  const out = st.finish();
  const img = capture.fromRGBA(out);
  return finishWith(img, 'scroll', { after: { editor: true } });
}

async function scrollPick() {
  const r = await overlay.select({ mode: 'scroll-region' });
  if (r.cancelled) return null;
  const px = D.cssRectToPixels(r.rect, r.frame.display);
  if (px.width < 20 || px.height < 40) return null;
  return scrollFrom(r.frame, px);
}

// ── QR ──
async function qr() {
  const r = await overlay.select({ mode: 'region' });
  if (r.cancelled) return null;
  const image = capture.crop(r.frame.image, D.cssRectToPixels(r.rect, r.frame.display));
  return require('../qr').fromImage(image);
}

const t = (he, en) => ({ he, en });
module.exports = {
  id: 'capture',
  group: 'capture',
  title: t('צילום', 'Capture'),
  commands: [
    { id: 'capture.region', title: t('צילום אזור', 'Capture region'), icon: 'crop', hotkey: 'PrintScreen', run: () => region() },
    { id: 'capture.fullscreen', title: t('צילום מסך מלא', 'Capture full screen'), icon: 'monitor', hotkey: 'Control+PrintScreen', run: () => fullscreen() },
    { id: 'capture.window', title: t('צילום חלון', 'Capture window'), icon: 'window', hotkey: 'Alt+PrintScreen', run: () => windowPick() },
    { id: 'capture.activewindow', title: t('צילום החלון הפעיל', 'Capture active window'), icon: 'window', hotkey: 'Alt+Shift+PrintScreen', run: () => activeWindow() },
    { id: 'capture.scroll', title: t('צילום עם גלילה', 'Scrolling capture'), icon: 'scroll', hotkey: 'Control+Shift+PrintScreen', run: () => scrollPick() },
    { id: 'capture.all', title: t('צילום כל המסכים', 'Capture all displays'), icon: 'displays', hotkey: 'Control+Alt+PrintScreen', run: () => allDisplays() },
    { id: 'capture.lasso', title: t('צילום בצורה חופשית', 'Free-form capture'), icon: 'lasso', hotkey: '', run: () => lasso() },
    { id: 'capture.repeat', title: t('חזרה על האזור האחרון', 'Repeat last region'), icon: 'repeat', hotkey: 'Control+Shift+L', run: () => repeatLast() },
    { id: 'capture.delay3', title: t('צילום מושהה 3 שניות', 'Delayed capture 3s'), icon: 'timer', hotkey: '', run: () => delayed(3) },
    { id: 'capture.delay5', title: t('צילום מושהה 5 שניות', 'Delayed capture 5s'), icon: 'timer', hotkey: '', run: () => delayed(5) },
    { id: 'capture.delay10', title: t('צילום מושהה 10 שניות', 'Delayed capture 10s'), icon: 'timer', hotkey: '', run: () => delayed(10) },
    { id: 'capture.qr', title: t('קריאת קוד QR', 'Scan QR code'), icon: 'qr', hotkey: '', run: () => qr() }
  ],
  rpc: {},
  api: { region, fullscreen, allDisplays, windowPick, activeWindow, windowByHandle, lasso, scrollPick, delayed, repeatLast },
  mcp: [
    {
      name: 'aurum_capture',
      description: 'Take a screenshot with Aurum. mode: "screen" (display under the cursor), "all" (every display), "window" (use window = title text or handle), "region" (give x,y,width,height in physical pixels of the primary display). Returns the saved file path and the image.',
      schema: { mode: { type: 'string', enum: ['screen', 'all', 'window', 'region'] }, window: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' }, width: { type: 'number' }, height: { type: 'number' }, openEditor: { type: 'boolean' } },
      async run(args) {
        const mode = args.mode || 'screen';
        const meta = { mode, after: { copy: false, save: true, editor: !!args.openEditor, toast: false, pin: false } };
        let image;
        if (mode === 'all') { const restore = S.hideAppWindows(); await S.sleep(160); try { image = capture.composeAll(await capture.grabAll()); } finally { restore(); } }
        else if (mode === 'window') { const w = await windowByHandle({ handle: /^\d+$/.test(args.window || '') ? args.window : null, title: args.window }); image = w.image; meta.title = w.title; }
        else if (mode === 'region') {
          const f = await capture.grabDisplay(screen.getPrimaryDisplay().id);
          image = capture.crop(f.image, { x: args.x | 0, y: args.y | 0, width: Math.max(1, args.width | 0), height: Math.max(1, args.height | 0) });
        } else {
          const restore = S.hideAppWindows(); await S.sleep(160);
          try { image = (await capture.grabDisplay(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id)).image; } finally { restore(); }
        }
        const { item, shot } = await S.afterCapture(image, meta);
        return { file: item && item.file, width: shot.w, height: shot.h, id: item && item.id, png: shot.image.toPNG().toString('base64') };
      }
    },
    {
      name: 'aurum_list_windows',
      description: 'List the visible windows (title, handle, bounds in physical pixels).',
      schema: {},
      async run() { return native.listWindows({ excludeHandles: S.allHandles() }); }
    },
    {
      name: 'aurum_list_displays',
      description: 'List the displays with their size, DPI scale and position.',
      schema: {},
      async run() {
        return screen.getAllDisplays().map(d => ({ id: d.id, primary: d.id === screen.getPrimaryDisplay().id, bounds: d.bounds, scaleFactor: d.scaleFactor, pixels: D.pixelSize(d), rotation: d.rotation }));
      }
    }
  ]
};
void clipboard;
void store;
