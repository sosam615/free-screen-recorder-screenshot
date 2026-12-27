// Screen recording: region / window / full screen to MP4, WebM or GIF, with system audio + microphone,
// a camera bubble, click and key highlights, drawing on screen, pause/resume and an event timeline for auto-zoom.
const { BrowserWindow, screen, session, desktopCapturer, app } = require('electron');
const fs = require('fs');
const path = require('path');
const overlay = require('../../main/overlay');
const D = require('../../main/displays');
const S = require('../../main/services');
const store = require('../../main/store');
const ff = require('../../main/ffmpeg');
const input = require('../../main/inputhook');
const escape = require('../../main/escape');

const t = (he, en) => ({ he, en });
const even = n => Math.max(16, Math.floor(n / 2) * 2);

let st = null;   // the active recording, or null
let lastResult = null;

const send = (win, name, data) => { if (win && !win.isDestroyed()) win.webContents.send('ev', name, data); };
const broadcastState = () => { if (st) send(st.bar, 'rec.state', publicState()); };
function publicState() {
  return { status: st.status, startedAt: st.startedAt, pausedMs: st.pausedMs, pausedAt: st.pausedAt, format: st.cfg.format, draw: !!st.draw, mic: st.cfg.audioMic, muted: st.muted, cam: !!st.cam };
}
const clock = () => (st && st.startedAt ? (st.pausedAt || Date.now()) - st.startedAt - st.pausedMs : 0);

async function sourceFor(displayId) {
  const list = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } });
  return list.find(s => String(s.display_id) === String(displayId)) || list[0];
}

function fxWindow(display, name, page, extra = {}) {
  const w = new BrowserWindow({
    x: display.bounds.x, y: display.bounds.y, width: display.bounds.width, height: display.bounds.height,
    frame: false, transparent: true, resizable: false, movable: false, skipTaskbar: true, focusable: false, hasShadow: false, show: false, alwaysOnTop: true,
    webPreferences: { preload: S.PRELOAD, contextIsolation: true, backgroundThrottling: false }, ...extra
  });
  S.track(w);
  w.setAlwaysOnTop(true, 'screen-saver');
  w.setBounds(display.bounds);
  w.loadURL(`app://bundle/renderer/${page}/index.html?display=${display.id}&name=${name}`);
  return w;
}

// ───────────────────────── start
async function begin({ display, rect = null, format, seconds, label }) {
  if (st) throw new Error('already recording');
  const s = store.settings();
  const cfg = { ...s.record, ...(format ? { format } : {}) };
  if (cfg.format === 'gif') { cfg.fps = Math.min(cfg.fps, 15); cfg.audioSystem = false; cfg.audioMic = false; }
  const full = D.pixelSize(display);
  const css = rect || { x: 0, y: 0, width: display.bounds.width, height: display.bounds.height };
  let px = D.cssRectToPixels(css, display);
  px = { x: px.x, y: px.y, width: even(px.width), height: even(px.height) };
  if (px.x + px.width > full.width) px.x = Math.max(0, full.width - px.width);
  if (px.y + px.height > full.height) px.y = Math.max(0, full.height - px.height);

  const src = await sourceFor(display.id);
  if (!src) throw new Error('no screen source');
  const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'aurum-rec-'));
  const raw = path.join(dir, 'raw.webm');
  st = {
    status: 'starting', display, css, px, full, cfg, dir, raw, out: fs.createWriteStream(raw), seconds, label,
    startedAt: 0, pausedMs: 0, pausedAt: 0, events: { cursor: [], clicks: [], keys: [] }, muted: false, draw: false, cam: false,
    win: null, bar: null, fx: null, drawWin: null, camWin: null, poll: null, chain: Promise.resolve()
  };

  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    const sel = { video: src };
    if (st && st.cfg.audioSystem) sel.audio = 'loopback';
    cb(sel);
  }, { useSystemPicker: false });

  st.win = new BrowserWindow({ show: false, width: 400, height: 300, webPreferences: { preload: S.PRELOAD, contextIsolation: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  S.track(st.win);
  st.win.loadURL('app://bundle/renderer/recorder/index.html');
  await new Promise(r => st.win.webContents.once('did-finish-load', r));
  // warm up the capture while the countdown runs
  const ready = new Promise(res => { st.readyResolve = res; });
  send(st.win, 'rec.prepare', { fps: cfg.fps, px, fullW: full.width, fullH: full.height, audioSystem: cfg.audioSystem, audioMic: cfg.audioMic, mic: cfg.mic, cursor: cfg.cursor, quality: cfg.quality, format: cfg.format });

  // control bar (never captured)
  const wa = display.workArea;
  st.bar = new BrowserWindow({
    width: 520, height: 64, x: Math.round(wa.x + wa.width / 2 - 260), y: wa.y + wa.height - 84, frame: false, transparent: true, resizable: false, skipTaskbar: true, focusable: false,
    alwaysOnTop: true, hasShadow: false, show: false, webPreferences: { preload: S.PRELOAD, contextIsolation: true, backgroundThrottling: false }
  });
  S.track(st.bar);
  st.bar.setAlwaysOnTop(true, 'screen-saver'); st.bar.setContentProtection(true);
  st.bar.loadURL('app://bundle/renderer/recbar/index.html');
  st.bar.once('ready-to-show', () => { if (st) { st.bar.showInactive(); broadcastState(); } });

  // countdown
  const count = cfg.countdown || 0;
  for (let i = count; i > 0; i--) { if (!st) return null; S.showToast({ kind: 'countdown', n: i }); S.playSound('tick'); await S.sleep(1000); }
  S.hideToast();
  if (!st) return null;
  await ready;                       // usually already done; the first capture frame can take a few seconds
  if (!st || st.error) throw new Error((st && st.error) || 'recording cancelled');

  // effects that must be visible in the recording are plain windows on the display
  if (cfg.clicks || cfg.keys) {
    st.fx = fxWindow(display, 'fx', 'fx');
    st.fx.once('ready-to-show', () => { if (st && st.fx) { st.fx.setIgnoreMouseEvents(true); st.fx.showInactive(); send(st.fx, 'fx.config', { clicks: cfg.clicks, keys: cfg.keys, region: css }); } });
  }
  if (cfg.webcam) toggleCamera(true);

  S.playSound('start');
  send(st.win, 'rec.go');
  return new Promise((resolve, reject) => { st.resolveStart = resolve; st.rejectStart = reject; });
}

function onStarted() {
  if (!st || st.status !== 'starting') return;
  st.status = 'recording'; st.startedAt = Date.now();
  const d = st.display, sf = d.scaleFactor || 1;
  // cursor timeline (30 Hz while it moves) in region pixels
  let last = '';
  st.poll = setInterval(() => {
    if (!st || st.status !== 'recording') return;
    const p = screen.getCursorScreenPoint();
    const key = p.x + ',' + p.y;
    if (key !== last) {
      last = key;
      st.events.cursor.push([clock(), Math.round((p.x - d.bounds.x) * sf - st.px.x), Math.round((p.y - d.bounds.y) * sf - st.px.y)]);
      if (st.fx && st.cfg.clicks) send(st.fx, 'fx.cursor', { x: p.x - d.bounds.x, y: p.y - d.bounds.y });
    }
  }, 33);
  if (st.cfg.clicks || st.cfg.keys) {
    input.start(ev => {
      if (!st || st.status !== 'recording') return;
      if (ev.type === 'click' && ev.displayId === d.id) {
        st.events.clicks.push({ t: clock(), x: Math.round(ev.dx * sf - st.px.x), y: Math.round(ev.dy * sf - st.px.y), button: ev.button });
        if (st.fx && st.cfg.clicks) send(st.fx, 'fx.click', { x: ev.dx, y: ev.dy, button: ev.button });
      } else if (ev.type === 'key') {
        st.events.keys.push({ t: clock(), text: ev.text });
        if (st.fx && st.cfg.keys) send(st.fx, 'fx.key', ev);
      }
    });
  }
  // the bar's own end-of-recording timer for MCP callers
  if (st.seconds) st.autoStop = setTimeout(() => stop().catch(() => {}), st.seconds * 1000);
  broadcastState();
  if (st.resolveStart) { st.resolveStart({ started: true }); st.resolveStart = null; }
}

// ───────────────────────── pause / camera / drawing
function pause() {
  if (!st) return false;
  if (st.status === 'recording') { st.status = 'paused'; st.pausedAt = Date.now(); send(st.win, 'rec.pause'); }
  else if (st.status === 'paused') { st.pausedMs += Date.now() - st.pausedAt; st.pausedAt = 0; st.status = 'recording'; send(st.win, 'rec.resume'); }
  broadcastState(); return true;
}
function mute() { if (!st) return false; st.muted = !st.muted; send(st.win, 'rec.mute', st.muted); broadcastState(); return true; }

function toggleCamera(on) {
  if (!st) return false;
  on = on === undefined ? !st.cam : on;
  if (on && !st.camWin) {
    const wa = st.display.workArea, size = 220;
    st.camWin = new BrowserWindow({ width: size, height: size, x: wa.x + 30, y: wa.y + wa.height - size - 110, frame: false, transparent: true, resizable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false, focusable: false, webPreferences: { preload: S.PRELOAD, contextIsolation: true, backgroundThrottling: false } });
    S.track(st.camWin);
    st.camWin.setAlwaysOnTop(true, 'screen-saver');
    st.camWin.loadURL('app://bundle/renderer/webcam/index.html?size=' + size);
    st.camWin.once('ready-to-show', () => st && st.camWin && st.camWin.showInactive());
    st.camWin.on('closed', () => { if (st) { st.camWin = null; st.cam = false; broadcastState(); } });
  } else if (!on && st.camWin) { st.camWin.destroy(); st.camWin = null; }
  st.cam = on; broadcastState(); return on;
}

function toggleDraw(mode) {
  if (!st) return false;
  if (!st.drawWin) {
    st.drawWin = fxWindow(st.display, 'draw', 'draw', { focusable: true });
    st.drawWin.once('ready-to-show', () => st && st.drawWin && st.drawWin.showInactive());
    st.drawWin.on('closed', () => { if (st) { st.drawWin = null; st.draw = false; broadcastState(); } });
  }
  const on = mode === 'off' ? false : mode ? mode : (st.draw ? false : 'pen');
  st.draw = on;
  // drawing covers the whole screen, so Esc must always leave it, even when the drawing window does not have the keyboard
  if (st.releaseEsc) { st.releaseEsc(); st.releaseEsc = null; }
  if (on) st.releaseEsc = escape.push(() => toggleDraw('off'));
  const apply = () => { if (!st || !st.drawWin) return; st.drawWin.setIgnoreMouseEvents(!on); if (on) st.drawWin.focus(); send(st.drawWin, 'draw.mode', on); };
  if (st.drawWin.webContents.isLoading()) st.drawWin.webContents.once('did-finish-load', apply); else apply();
  broadcastState(); return on;
}

// ───────────────────────── stop and convert
async function stop() {
  if (!st) return null;
  if (st.status === 'starting') { cleanup(); return null; }
  if (st.status === 'stopping') return st.donePromise;
  const cur = st;
  cur.status = 'stopping';
  clearInterval(cur.poll); clearTimeout(cur.autoStop);
  if (cur.pausedAt) { cur.pausedMs += Date.now() - cur.pausedAt; cur.pausedAt = 0; }
  const duration = clock() / 1000;
  cur.donePromise = new Promise(res => { cur.finish = res; });
  send(cur.win, 'rec.stop');
  setTimeout(() => { if (st === cur && cur.status === 'stopping' && cur.finish) onStopped({ duration }); }, 8000);   // never hang
  return cur.donePromise;
}

async function onStopped({ duration }) {
  const cur = st;
  if (!cur || cur.status !== 'stopping' || cur.converting) return;
  cur.converting = true;
  await cur.chain;
  await new Promise(r => cur.out.end(r));
  input.stop();
  if (cur.releaseEsc) cur.releaseEsc();
  for (const w of [cur.fx, cur.drawWin, cur.camWin, cur.bar]) if (w && !w.isDestroyed()) w.destroy();
  if (cur.win && !cur.win.isDestroyed()) cur.win.destroy();
  S.playSound('stop');
  let result = null;
  try { result = await finalize(cur, duration); }
  catch (e) { console.error('[aurum] finalize failed', e); S.showToast({ kind: 'error', text: String(e.message || e) }); }
  if (st === cur) st = null;
  lastResult = result;
  cur.finish(result);
}

async function finalize(cur, duration) {
  const { cfg } = cur;
  const ext = cfg.format === 'gif' ? 'gif' : cfg.format === 'webm' ? 'webm' : 'mp4';
  const file = S.uniquePath(S.videosDir(), S.fileName(store.settings().filename, { mode: cfg.format === 'gif' ? 'gif' : 'video' }), ext);
  S.showToast({ kind: 'progress', text: 'convert', n: 0 });
  const probeIn = await ff.probe(cur.raw);
  // MediaRecorder's webm has no duration header (ffmpeg reports N/A), so the length is the lead-in plus what the recorder measured
  const lead = probeIn.duration ? Math.min(cur.leadIn || 0, Math.max(0, probeIn.duration - 0.2)) : (cur.leadIn || 0);   // countdown / warm-up footage to cut off
  if (process.env.AURUM_DEBUG) console.log('[aurum] finalize: raw', probeIn.duration, 's, measured', duration, 's, lead-in', cur.leadIn);
  const dur = Math.max(0.5, probeIn.duration ? probeIn.duration - lead : (duration || 1));
  await ff.run(ff.convertArgs(cur.raw, file, { format: ext, quality: cfg.quality, fps: cfg.fps, ss: lead }), { duration: dur, onProgress: p => S.showToast({ kind: 'progress', text: 'convert', n: Math.round(p * 100) }) });
  const info = await ff.probe(file);
  // thumbnail + events next to the file
  const item = store.libAdd({ type: ext === 'gif' ? 'gif' : 'video', file, w: info.width, h: info.height, duration: info.duration || duration, mode: 'record', title: cur.label || '' });
  try { await ff.run(['-ss', String(Math.min(0.4, (info.duration || 1) / 2)), '-i', file, '-frames:v', '1', '-vf', 'scale=420:-2', '-q:v', '4', path.join(S.thumbDir(), item.id + '.jpg')]); } catch { /* thumbnail is optional */ }
  const evFile = file.replace(/\.[^.]+$/, '') + '.events.json';
  fs.writeFileSync(evFile, JSON.stringify({ version: 1, region: cur.px, full: cur.full, scale: cur.display.scaleFactor, duration: info.duration || duration, ...cur.events }));
  store.libUpdate(item.id, { events: evFile });
  try { fs.rmSync(cur.dir, { recursive: true, force: true }); } catch { /* temp */ }
  const dtxt = (info.duration || duration) >= 60 ? `${Math.floor((info.duration || duration) / 60)}:${String(Math.round((info.duration || duration) % 60)).padStart(2, '0')}` : `${Math.round(info.duration || duration)}s`;
  S.showToast({ kind: 'video', lib: item.id, file, duration: dtxt });
  for (const w of require('electron').BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('ev', 'library.changed', { id: item.id });
  return { id: item.id, file, duration: info.duration || duration, width: info.width, height: info.height, bytes: fs.statSync(file).size, events: evFile };
}

function cleanup() {
  if (!st) return;
  clearInterval(st.poll); clearTimeout(st.autoStop); input.stop();
  if (st.releaseEsc) st.releaseEsc();
  for (const w of [st.fx, st.drawWin, st.camWin, st.bar, st.win]) if (w && !w.isDestroyed()) w.destroy();
  try { st.out.destroy(); fs.rmSync(st.dir, { recursive: true, force: true }); } catch { /* temp */ }
  if (st.rejectStart) st.rejectStart(new Error('recording cancelled'));
  st = null;
}

// ───────────────────────── commands
async function startRegion(opts = {}) {
  if (st) return stop();
  const r = await overlay.select({ mode: 'record-region' });
  if (r.cancelled) return null;
  return begin({ display: r.frame.display, rect: r.rect, ...opts });
}
async function startScreen(opts = {}) {
  if (st) return stop();
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  return begin({ display: d, ...opts });
}
/** Called from the region capture toolbar ("Record"). */
function startFromSelection({ frame, rect }) { return begin({ display: frame.display, rect }); }

module.exports = {
  id: 'record',
  group: 'record',
  title: t('הקלטה', 'Record'),
  commands: [
    { id: 'record.start', title: t('הקלטת אזור או חלון', 'Record region or window'), icon: 'record', hotkey: 'Control+Shift+R', run: () => startRegion() },
    { id: 'record.screen', title: t('הקלטת מסך מלא', 'Record full screen'), icon: 'video', hotkey: 'Control+Alt+R', run: () => startScreen() },
    { id: 'record.gif', title: t('הקלטה ל-GIF', 'Record to GIF'), icon: 'gif', hotkey: 'Control+Shift+G', run: () => startRegion({ format: 'gif' }) },
    { id: 'record.pause', title: t('השהיה / המשך הקלטה', 'Pause / resume recording'), icon: 'pause', hotkey: 'Control+Shift+Space', run: () => pause() },
    { id: 'record.draw', title: t('ציור על המסך בזמן הקלטה', 'Draw on screen while recording'), icon: 'pen', hotkey: 'Control+Shift+D', run: () => toggleDraw() }
  ],
  startFromSelection, begin, stop, pause,
  rpc: {
    log({ m }) { if (process.env.AURUM_DEBUG) console.log('[aurum] rec: ' + m); return true; },
    ready() { if (st && st.readyResolve) { st.readyResolve(); st.readyResolve = null; } return true; },
    started({ offset } = {}) { if (st) st.leadIn = Math.max(0, Number(offset) || 0); onStarted(); return true; },
    async chunk({ buf }) { if (!st) return false; const b = Buffer.from(buf); if (process.env.AURUM_DEBUG) console.log('[aurum] chunk', b.length); st.chain = st.chain.then(() => new Promise(res => st.out.write(b, res))); return true; },
    stopped(args) { if (process.env.AURUM_DEBUG) console.log('[aurum] renderer stopped', JSON.stringify(args)); onStopped(args || {}); return true; },
    error({ message }) {
      S.showToast({ kind: 'error', text: String(message) });
      if (st) { st.error = String(message); if (st.readyResolve) { st.readyResolve(); st.readyResolve = null; } if (st.rejectStart) st.rejectStart(new Error(message)); }
      cleanup(); return true;
    },
    level({ v }) { if (st) send(st.bar, 'rec.level', v); return true; },
    stop() { return stop().then(r => !!r); },
    pause() { return pause(); },
    mute() { return mute(); },
    camera() { return toggleCamera(); },
    draw({ mode }) { return toggleDraw(mode); },
    drawClear() { if (st && st.drawWin) send(st.drawWin, 'draw.clear'); return true; },
    state() { return st ? publicState() : { status: 'idle' }; },
    camResize({ size }, evt) { const w = BrowserWindow.fromWebContents(evt.sender); if (w) { const b = w.getBounds(); w.setBounds({ x: b.x, y: b.y, width: size, height: size }); } return true; }
  },
  mcp: [
    {
      name: 'aurum_record_start',
      description: 'Start a screen recording. mode "screen" records the display under the cursor; "region" needs x,y,width,height in physical pixels of the primary display. format: mp4 | webm | gif. Optional seconds auto-stops it; otherwise call aurum_record_stop. Returns when recording has begun.',
      schema: { mode: { type: 'string', enum: ['screen', 'region'] }, x: { type: 'number' }, y: { type: 'number' }, width: { type: 'number' }, height: { type: 'number' }, format: { type: 'string', enum: ['mp4', 'webm', 'gif'] }, seconds: { type: 'number' } },
      async run(a) {
        if (st) throw new Error('already recording');
        const display = a.mode === 'region' ? screen.getPrimaryDisplay() : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
        const sf = display.scaleFactor || 1;
        const rect = a.mode === 'region' ? { x: a.x / sf, y: a.y / sf, width: a.width / sf, height: a.height / sf } : null;
        const started = await begin({ display, rect, format: a.format, seconds: a.seconds, label: 'mcp' });
        return { ...started, autoStopSeconds: a.seconds || null };
      }
    },
    {
      name: 'aurum_record_stop',
      description: 'Stop the current recording and wait until the file is written. Returns the saved file path, duration and size.',
      schema: {},
      async run() {
        if (!st) { if (lastResult) return { ...lastResult, note: 'already finished' }; throw new Error('not recording'); }
        const r = await stop();
        return r;
      }
    }
  ]
};
