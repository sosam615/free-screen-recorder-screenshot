const { Tray, Menu, nativeImage } = require('electron');
const fs = require('fs');
const S = require('./services');
const registry = require('./registry');
const store = require('./store');

let tray = null;

const GROUP_ORDER = ['capture', 'record', 'smart', 'tools'];
const GROUP_LABEL = { capture: { he: 'צילום', en: 'Capture' }, record: { he: 'הקלטה', en: 'Record' }, smart: { he: 'חכם', en: 'Smart' }, tools: { he: 'כלים', en: 'Tools' } };

function build(run) {
  const lang = store.settings().lang === 'en' ? 'en' : 'he';
  const T = (he, en) => (lang === 'he' ? he : en);
  const items = [{ label: T('פתח את Aurum', 'Open Aurum'), click: () => S.openHub() }, { type: 'separator' }];
  const byGroup = {};
  for (const c of registry.listCommands()) (byGroup[c.group || 'tools'] = byGroup[c.group || 'tools'] || []).push(c);
  for (const g of GROUP_ORDER) {
    if (!byGroup[g]) continue;
    items.push({ label: GROUP_LABEL[g][lang], enabled: false });
    for (const c of byGroup[g].filter(c => !c.hidden)) items.push({ label: '   ' + c.title[lang], click: () => run(c.id) });
    items.push({ type: 'separator' });
  }
  items.push({ label: T('ספרייה', 'Library'), click: () => S.openHub('library') });
  items.push({ label: T('הגדרות', 'Settings'), click: () => S.openHub('settings') });
  items.push({ type: 'separator' });
  items.push({ label: T('יציאה', 'Quit'), role: 'quit' });
  return Menu.buildFromTemplate(items);
}

function init(run) {
  let img = nativeImage.createEmpty();
  if (fs.existsSync(S.ICON)) img = nativeImage.createFromPath(S.ICON).resize({ width: 20, height: 20 });
  if (img.isEmpty()) img = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAMElEQVR4nGNgGAWjYBSMglEwCkbBKBgFo2AUjIJRMApGwSgYBaNgFIyCUTAKAAAwAAH+kNZhAAAAAElFTkSuQmCC');
  tray = new Tray(img);
  tray.setToolTip('Aurum');
  tray.setContextMenu(build(run));
  tray.on('click', () => S.openHub());
  return tray;
}

function refresh(run) { if (tray) tray.setContextMenu(build(run)); }

module.exports = { init, refresh };
