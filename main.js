const { app, BrowserWindow, ipcMain, protocol, net, safeStorage, Notification, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// One stable profile folder (%APPDATA%\Aurum) whether run from source or installed; the MCP server reads control.json there.
app.setName('Aurum');
app.setPath('userData', process.env.AURUM_USERDATA || path.join(app.getPath('appData'), 'Aurum'));   // tests use a throwaway profile

// app:// serves the UI like a normal secure origin, so workers, wasm (OCR) and media streaming all work.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, bypassCSP: false } }]);

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  const store = require('./main/store');
  const registry = require('./main/registry');
  const S = require('./main/services');
  const hotkeys = require('./main/hotkeys');
  const tray = require('./main/tray');
  const overlay = require('./main/overlay');
  const worker = require('./main/worker');

  app.setAppUserModelId('app.aurum.capture');

  // Run any command by id, with errors reported instead of crashing.
  async function run(id, args) {
    const cmd = registry.getCommand(id);
    if (!cmd) throw new Error('unknown command ' + id);
    try { return await cmd.run(args || {}); }
    catch (e) {
      console.error('[aurum] command failed', id, e);
      S.showToast({ kind: 'error', text: String(e && e.message || e) });
      return null;
    }
  }

  app.on('second-instance', (_e, argv) => {
    const c = argv.find(a => a.startsWith('--cmd='));
    if (c) run(c.slice(6)); else S.openHub();
  });

  app.whenReady().then(async () => {
    store.init(app.getPath('userData'));
    store.useSafeStorage(safeStorage);
    // Only the app's own pages can ask; they need the microphone, camera and screen/system audio for recording.
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(['media', 'display-capture', 'clipboard-read', 'clipboard-sanitized-write'].includes(permission) && wc.getURL().startsWith('app://')));
    session.defaultSession.setPermissionCheckHandler((wc, permission) => ['media', 'display-capture', 'clipboard-read', 'clipboard-sanitized-write'].includes(permission));

    const MEDIA_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' };
    const ALLOWED_BUNDLE = ['renderer', 'assets', 'lib', 'build'];

    // Pictures served from memory/disk are read back by <canvas> (export, colour picking), so they must be CORS-clean.
    const withCors = async res => {
      const h = new Headers(res.headers);
      h.set('Access-Control-Allow-Origin', '*');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    };
    protocol.handle('app', async req => withCors(await handleApp(req)));
    async function handleApp(req) {
      const u = new URL(req.url);
      const name = decodeURIComponent(u.pathname).replace(/^\//, '');
      try {
        switch (u.hostname) {
          case 'bundle': {
            const file = path.normalize(path.join(S.ROOT, name));
            const top = path.relative(S.ROOT, file).split(path.sep)[0];
            if (!file.startsWith(S.ROOT) || !ALLOWED_BUNDLE.includes(top)) return new Response('Forbidden', { status: 403 });
            return net.fetch(pathToFileURL(file).toString());
          }
          case 'shot': {
            const buf = S.shotPng(name.replace(/\.png$/, ''));
            return buf ? new Response(buf, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' } }) : new Response('gone', { status: 404 });
          }
          case 'frame': {
            const m = name.match(/^(\d+)\.(jpg|png)$/);
            const buf = m && overlay.frameFor(m[1], m[2]);
            return buf ? new Response(buf, { headers: { 'Content-Type': m[2] === 'png' ? 'image/png' : 'image/jpeg', 'Cache-Control': 'no-store' } }) : new Response('gone', { status: 404 });
          }
          case 'thumb': {
            const file = path.join(S.thumbDir(), path.basename(name));
            return fs.existsSync(file) ? net.fetch(pathToFileURL(file).toString()) : new Response('none', { status: 404 });
          }
          case 'media': {
            const it = store.libGet(name.replace(/\.[a-z0-9]+$/i, ''));
            if (!it || !it.file || !fs.existsSync(it.file)) return new Response('gone', { status: 404 });
            const res = await net.fetch(pathToFileURL(it.file).toString(), { headers: req.headers });
            const h = new Headers(res.headers);
            h.set('Content-Type', MEDIA_TYPES[path.extname(it.file).toLowerCase()] || 'application/octet-stream');
            h.set('Cache-Control', 'no-store');
            return new Response(res.body, { status: res.status, headers: h });
          }
          default: return new Response('Not found', { status: 404 });
        }
      } catch (e) { return new Response(String(e), { status: 500 }); }
    }

    registry.loadAll(path.join(__dirname, 'features'));
    registry.addRpc('overlay.init', overlay.rpc.init);
    registry.addRpc('overlay.done', overlay.rpc.done);
    registry.addRpc('overlay.cancel', overlay.rpc.cancel);
    registry.addRpc('overlay.event', overlay.rpc.event);
    registry.addRpc('worker.result', worker.rpc.result);

    ipcMain.handle('call', async (evt, name, args) => {
      const fn = registry.getRpc(name);
      if (!fn) return { __error: 'unknown call ' + name };
      try { return await fn(args || {}, evt); }
      catch (e) { return { __error: String(e && e.message || e), code: e && e.code }; }
    });

    const refreshAll = () => { const st = hotkeys.registerAll(run); tray.refresh(run); return st; };
    registry.addRpc('app.hotkeys.apply', () => refreshAll());
    registry.addRpc('app.run', ({ id, args }) => run(id, args));

    hotkeys.registerAll(run);
    tray.init(run);
    require('./main/control-server').start({ run });

    const c = process.argv.find(a => a.startsWith('--cmd='));
    if (c) run(c.slice(6)); else if (!process.argv.includes('--hidden')) S.openHub();
  });

  // Aurum lives in the tray: closing windows does not quit it.
  app.on('window-all-closed', () => { /* keep running */ });
  app.on('will-quit', () => { require('electron').globalShortcut.unregisterAll(); });
  void BrowserWindow; void Notification;
}
