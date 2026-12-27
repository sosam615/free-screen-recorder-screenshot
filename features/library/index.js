// The library: every screenshot / recording, searchable (also by the text OCR found in it), tags, favourites, merge.
const { nativeImage, shell, clipboard } = require('electron');
const fs = require('fs');
const path = require('path');
const store = require('../../main/store');
const S = require('../../main/services');

const t = (he, en) => ({ he, en });

function view(it) {
  return { ...it, exists: !!it.file && fs.existsSync(it.file), thumb: `app://thumb/${it.id}.jpg`, media: `app://media/${it.id}${path.extname(it.file || '')}` };
}

/** Join several library pictures into one: vertical, horizontal or a grid. */
function merge(ids, { layout = 'vertical', gap = 16, bg = '#07070a', cols = 2 } = {}) {
  const imgs = ids.map(id => store.libGet(id)).filter(it => it && it.type === 'image' && fs.existsSync(it.file)).map(it => nativeImage.createFromPath(it.file));
  if (imgs.length < 2) throw new Error('select at least two pictures');
  const sizes = imgs.map(i => i.getSize());
  let place = [], W = 0, H = 0;
  if (layout === 'horizontal') {
    const h = Math.max(...sizes.map(s => s.height));
    let x = 0; for (let i = 0; i < imgs.length; i++) { place.push({ x, y: Math.round((h - sizes[i].height) / 2) }); x += sizes[i].width + gap; }
    W = x - gap; H = h;
  } else if (layout === 'grid') {
    const c = Math.max(1, Math.min(cols, imgs.length)), rows = Math.ceil(imgs.length / c);
    const cw = Math.max(...sizes.map(s => s.width)), ch = Math.max(...sizes.map(s => s.height));
    for (let i = 0; i < imgs.length; i++) place.push({ x: (i % c) * (cw + gap) + Math.round((cw - sizes[i].width) / 2), y: Math.floor(i / c) * (ch + gap) + Math.round((ch - sizes[i].height) / 2) });
    W = c * cw + (c - 1) * gap; H = rows * ch + (rows - 1) * gap;
  } else {
    const w = Math.max(...sizes.map(s => s.width));
    let y = 0; for (let i = 0; i < imgs.length; i++) { place.push({ x: Math.round((w - sizes[i].width) / 2), y }); y += sizes[i].height + gap; }
    W = w; H = y - gap;
  }
  const out = Buffer.alloc(W * H * 4);
  const hex = bg.replace('#', ''); const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  for (let i = 0; i < out.length; i += 4) { out[i] = b; out[i + 1] = g; out[i + 2] = r; out[i + 3] = 255; }
  imgs.forEach((img, k) => {
    const bm = img.toBitmap(), { width, height } = sizes[k];
    for (let y = 0; y < height; y++) bm.copy(out, ((place[k].y + y) * W + place[k].x) * 4, y * width * 4, (y + 1) * width * 4);
  });
  return nativeImage.createFromBitmap(out, { width: W, height: H });
}

module.exports = {
  id: 'library',
  group: 'tools',
  title: t('ספרייה', 'Library'),
  commands: [{ id: 'library.open', title: t('פתח ספרייה', 'Open library'), icon: 'grid', hotkey: '', run: () => S.openHub('library') }],
  rpc: {
    list({ q, filter }) { return store.libSearch(q, filter || {}).slice(0, 600).map(view); },
    get({ id }) { const it = store.libGet(id); return it && view(it); },
    update({ id, patch }) {
      const allowed = {};
      for (const k of ['title', 'tags', 'fav', 'ocrText', 'aiText']) if (k in patch) allowed[k] = patch[k];
      const it = store.libUpdate(id, allowed); return it && view(it);
    },
    async remove({ id, trash = true }) {
      const it = store.libRemove(id);
      if (it && it.file && trash) { try { await shell.trashItem(it.file); } catch { /* already gone */ } }
      return !!it;
    },
    reveal({ id }) { const it = store.libGet(id); if (it && it.file) shell.showItemInFolder(it.file); return true; },
    open({ id }) { const it = store.libGet(id); if (it && it.file) shell.openPath(it.file); return true; },
    async copy({ id }) { const it = store.libGet(id); if (it && it.type !== 'video') await S.copyImage(nativeImage.createFromPath(it.file)); return true; },
    edit({ id }) {
      const it = store.libGet(id);
      if (!it) return false;
      if (it.type === 'video' || it.type === 'gif') { S.openVideoEditor(id); return true; }
      const shot = S.newShot(nativeImage.createFromPath(it.file), { mode: it.mode });
      S.openEditor(shot.id, id); return true;
    },
    pin({ id }) { const it = store.libGet(id); if (!it) return false; const shot = S.newShot(nativeImage.createFromPath(it.file)); S.pinImage(shot.id); return true; },
    merge({ ids, options }) {
      const img = merge(ids, options);
      return S.afterCapture(img, { mode: 'merge', after: { editor: true, copy: false, save: true } }).then(r => ({ id: r.item && r.item.id }));
    },
    tags() {
      const c = {};
      for (const it of store.libAll()) for (const tg of it.tags || []) c[tg] = (c[tg] || 0) + 1;
      return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([tag, n]) => ({ tag, n }));
    },
    stats() {
      const all = store.libAll();
      return { total: all.length, images: all.filter(i => i.type === 'image').length, videos: all.filter(i => i.type === 'video').length, gifs: all.filter(i => i.type === 'gif').length, favs: all.filter(i => i.fav).length };
    },
    /** Save an edited picture sent by the editor (PNG/JPG bytes as base64). */
    saveEdited({ lib, shot, dataBase64, ext, saveAs }) {
      const buf = Buffer.from(dataBase64, 'base64');
      const e = ['png', 'jpg', 'jpeg', 'webp', 'pdf'].includes(ext) ? ext : 'png';
      const img = e === 'pdf' ? null : nativeImage.createFromBuffer(buf);
      let item = lib && !saveAs ? store.libGet(lib) : null;
      if (item && path.extname(item.file).slice(1).toLowerCase() === (e === 'jpeg' ? 'jpg' : e)) {
        fs.writeFileSync(item.file, buf);
      } else {
        const file = S.uniquePath(S.picturesDir(), S.fileName(store.settings().filename, { mode: 'edit' }), e === 'jpeg' ? 'jpg' : e);
        fs.writeFileSync(file, buf);
        const sz = img ? img.getSize() : { width: 0, height: 0 };
        item = item && !saveAs ? store.libUpdate(item.id, { file, w: sz.width, h: sz.height }) : store.libAdd({ type: 'image', file, w: sz.width, h: sz.height, mode: 'edit' });
      }
      if (img && !img.isEmpty()) { S.writeThumb(item.id, img); store.libUpdate(item.id, { w: img.getSize().width, h: img.getSize().height }); }
      return view(store.libGet(item.id));
    },
    exportAs({ dataBase64, ext, name }) {
      const file = S.uniquePath(S.picturesDir(), (name || S.fileName(store.settings().filename, { mode: 'export' })), ext);
      fs.writeFileSync(file, Buffer.from(dataBase64, 'base64'));
      return { file };
    }
  },
  mcp: [{
    name: 'aurum_history',
    description: 'Search the Aurum library (screenshots and recordings). q matches file names, tags, recognised text and AI descriptions.',
    schema: { q: { type: 'string' }, type: { type: 'string', enum: ['image', 'video', 'gif'] }, limit: { type: 'number' } },
    async run({ q, type, limit }) {
      return store.libSearch(q, { type }).slice(0, limit || 20).map(i => ({ id: i.id, file: i.file, type: i.type, created: new Date(i.created).toISOString(), w: i.w, h: i.h, tags: i.tags, title: i.title, ocrText: (i.ocrText || '').slice(0, 300) }));
    }
  }]
};
