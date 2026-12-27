// The app shell: settings, hotkey editing, AI keys, folder pickers, toast actions, system info.
const { app, dialog, shell, screen, BrowserWindow, clipboard, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const store = require('../../main/store');
const S = require('../../main/services');
const registry = require('../../main/registry');
const hotkeys = require('../../main/hotkeys');
const ai = require('../../main/ai');
const native = require('../../main/native-win32');
const D = require('../../main/displays');

const t = (he, en) => ({ he, en });

function ffmpegPath() {
  try { return require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked'); } catch { return null; }
}

function broadcast(name, data) {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('ev', name, data);
}

module.exports = {
  id: 'app',
  group: 'tools',
  title: t('Aurum', 'Aurum'),
  commands: [
    { id: 'app.hub', title: t('פתח את Aurum', 'Open Aurum'), icon: 'home', hotkey: 'Control+Shift+A', hidden: true, run: () => S.openHub() },
    { id: 'app.settings', title: t('הגדרות', 'Settings'), icon: 'gear', hotkey: '', hidden: true, run: () => S.openHub('settings') }
  ],
  rpc: {
    'settings.get'() {
      return {
        settings: store.settings(), defaults: store.DEFAULTS, version: app.getVersion(),
        commands: registry.listCommands().map(c => ({ id: c.id, title: c.title, group: c.group, icon: c.icon, hotkey: c.hotkey, hidden: !!c.hidden, effective: hotkeys.effective(c) })),
        hotkeyStatus: hotkeys.getStatus(), paths: { pictures: S.picturesDir(), videos: S.videosDir() }
      };
    },
    'settings.set'({ patch }) { const s = store.setSettings(patch); broadcast('settings.changed', s); return s; },
    'settings.reset'() { const s = store.resetSettings(); broadcast('settings.changed', s); return s; },
    'hotkey.set'({ id, accelerator }) {
      const cur = store.settings().hotkeys || {};
      store.setSettings({ hotkeys: { ...cur, [id]: accelerator } });
      return registry.getRpc('app.hotkeys.apply')();
    },
    'hotkey.reset'() { store.setRaw('hotkeys', {}); return registry.getRpc('app.hotkeys.apply')(); },
    'commands.list'() { return registry.listCommands().filter(c => !c.hidden || c.id === 'app.settings').map(c => ({ id: c.id, title: c.title, group: c.group, icon: c.icon, hotkey: hotkeys.effective(c) })); },
    'command.run'({ id }) { setTimeout(() => registry.getRpc('app.run')({ id }), 60); return true; },

    'ai.providers'() { return ai.providers(); },
    'ai.keys'() { return store.keyStatus(); },
    'ai.setKey'({ provider, key, accountId }) { store.setKey(provider, key, accountId); return store.keyStatus(); },
    async 'ai.testKey'({ provider, key, accountId }) {
      const k = key || store.getKeys().keys[provider];
      if (!k) throw new Error('no key');
      return ai.testKey(provider, k, accountId || store.getKeys().accountIds[provider]);
    },
    'ai.tasks'() { return ai.tasks(); },

    async 'pickFolder'({ title }) {
      const r = await dialog.showOpenDialog({ title: title || 'Folder', properties: ['openDirectory', 'createDirectory'] });
      return r.canceled ? null : r.filePaths[0];
    },
    'open'({ file }) { return shell.openPath(file); },
    'reveal'({ file }) { shell.showItemInFolder(file); return true; },
    'openExternal'({ url }) { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return true; },
    'copyText'({ text }) { clipboard.writeText(String(text || '')); return true; },
    'sys.info'() {
      return {
        native: native.available(), nativeError: native.lastError() && String(native.lastError()),
        ffmpeg: ffmpegPath(), electron: process.versions.electron,
        // the installed app ships one self-contained bundle; a source checkout uses the plain file
        mcp: (fs.existsSync(path.join(S.ROOT, 'mcp', 'dist', 'aurum-mcp.cjs')) ? path.join(S.ROOT, 'mcp', 'dist', 'aurum-mcp.cjs') : path.join(S.ROOT, 'mcp', 'aurum-mcp.cjs')).replace('app.asar', 'app.asar.unpacked'),
        skill: path.join(S.ROOT, 'skill', 'SKILL.md').replace('app.asar', 'app.asar.unpacked'),
        displays: screen.getAllDisplays().map(d => ({ id: d.id, bounds: d.bounds, scaleFactor: d.scaleFactor, pixels: D.pixelSize(d), primary: d.id === screen.getPrimaryDisplay().id })),
        userData: store.dir
      };
    },
    'mics'() { return true; },

    // toast card actions
    async 'toast.action'({ action, shot, lib, file, url }) {
      switch (action) {
        case 'edit': { const s = S.getShot(shot); if (s) S.openEditor(shot, lib); else if (lib) { const it = store.libGet(lib); if (it) { const img = nativeImage.createFromPath(it.file); const ns = S.newShot(img); S.openEditor(ns.id, lib); } } break; }
        case 'copy': { const s = S.getShot(shot); if (s) await S.copyImage(s.image); break; }
        case 'pin': S.pinImage(shot); break;
        case 'folder': if (file) shell.showItemInFolder(file); break;
        case 'open': if (file) shell.openPath(file); break;
        case 'video': S.openVideoEditor(lib); break;
        case 'url': if (url && /^https?:\/\//i.test(url)) shell.openExternal(url); break;
        case 'delete': { if (lib) { const it = store.libRemove(lib); if (it && it.file) { try { shell.trashItem(it.file); } catch { /* ignore */ } } } break; }
        default: break;
      }
      if (action !== 'keep') S.hideToast();
      return true;
    },
    'toast.hide'() { S.hideToast(); return true; },
    'hub.open'({ section }) { S.openHub(section); return true; }
  },
  mcp: [{
    name: 'aurum_status',
    description: 'Is Aurum running, which version, library size and AI keys that are configured.',
    schema: {},
    async run() { return { running: true, version: app.getVersion(), library: store.libAll().length, aiKeys: Object.keys(store.keyStatus()), pictures: S.picturesDir(), videos: S.videosDir(), native: native.available() }; }
  }]
};
void fs; void path;
