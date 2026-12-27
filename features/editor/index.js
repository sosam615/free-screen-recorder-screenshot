// Editor support in the main process: clipboard, save dialog, pin, stash for OCR/AI, and the redaction tool for Claude.
const { dialog, clipboard, nativeImage, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const S = require('../../main/services');
const store = require('../../main/store');
const capture = require('../../main/capture');
const rules = require('../../lib/redact-rules');

const t = (he, en) => ({ he, en });
const img64 = b64 => nativeImage.createFromBuffer(Buffer.from(b64, 'base64'));

/** Cover boxes (pixel rects) with solid black in a NativeImage. */
function blackOut(image, boxes, color = [0, 0, 0]) {
  const { data, width, height } = capture.toRGBA(image);
  for (const b of boxes) {
    const x0 = Math.max(0, Math.floor(b.x)), y0 = Math.max(0, Math.floor(b.y)), x1 = Math.min(width, Math.ceil(b.x + b.width)), y1 = Math.min(height, Math.ceil(b.y + b.height));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * width + x) * 4; data[i] = color[0]; data[i + 1] = color[1]; data[i + 2] = color[2]; data[i + 3] = 255; }
  }
  return capture.fromRGBA({ data, width, height });
}

async function redactFile(file, types) {
  const image = nativeImage.createFromPath(path.resolve(file));
  if (image.isEmpty()) throw new Error('cannot read image');
  const shot = S.newShot(image, { mode: 'mcp' });
  const ocr = await require('../../main/worker').run('ocr', { shot: shot.id, langs: 'heb+eng' });
  const hits = rules.findSensitive(ocr.words || [], types && types.length ? { types } : {});
  const out = blackOut(image, hits.map(h => h.bbox));
  const dest = S.uniquePath(path.dirname(path.resolve(file)), path.basename(file, path.extname(file)) + ' (redacted)', 'png');
  fs.writeFileSync(dest, out.toPNG());
  return { file: dest, found: hits.map(h => ({ type: h.type, text: h.text.replace(/./g, (c, i) => (i < 2 ? c : '•')), bbox: h.bbox })) };
}

module.exports = {
  id: 'editor',
  group: 'tools',
  title: t('עורך', 'Editor'),
  commands: [{
    id: 'editor.clipboard', title: t('ערוך תמונה מהלוח', 'Edit clipboard image'), icon: 'edit', hotkey: '', group: 'tools',
    async run() {
      const img = await S.readClipboardImage();
      if (!img) { S.showToast({ kind: 'error', text: 'Clipboard has no image' }); return null; }
      const shot = S.newShot(img, { mode: 'clipboard' });
      return S.openEditor(shot.id);
    }
  }],
  blackOut,
  rpc: {
    async copy({ dataBase64 }) { await S.copyImage(img64(dataBase64)); return true; },
    pin({ dataBase64 }) { const shot = S.newShot(img64(dataBase64), { mode: 'pin' }); S.pinImage(shot.id); return shot.id; },
    stash({ dataBase64 }) { return S.newShot(img64(dataBase64), { mode: 'stash' }).id; },
    async saveAs({ dataBase64, ext, name }, evt) {
      const win = BrowserWindow.fromWebContents(evt.sender);
      const r = await dialog.showSaveDialog(win, { defaultPath: path.join(S.picturesDir(), `${name || 'Aurum'}.${ext}`), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
      if (r.canceled || !r.filePath) return null;
      fs.writeFileSync(r.filePath, Buffer.from(dataBase64, 'base64'));
      return { file: r.filePath };
    },
    ocrText({ lib, text }) { if (lib) store.libUpdate(lib, { ocrText: String(text || '').slice(0, 20000) }); return true; }
  },
  mcp: [
    {
      name: 'aurum_redact',
      description: 'Find sensitive data in a screenshot (emails, phones, credit cards, Israeli ID, IBAN, IPs, API keys) with OCR and cover it with black boxes. Writes a new "(redacted)" file next to the original and returns what was found.',
      schema: { file: { type: 'string' }, types: { type: 'array', items: { type: 'string', enum: rules.CATEGORIES } } },
      run: ({ file, types }) => redactFile(file, types)
    },
    {
      name: 'aurum_open_editor',
      description: 'Open an image file in the Aurum editor window.',
      schema: { file: { type: 'string' } },
      async run({ file }) { const img = nativeImage.createFromPath(path.resolve(file)); if (img.isEmpty()) throw new Error('cannot read image'); const shot = S.newShot(img); S.openEditor(shot.id); return { opened: true }; }
    }
  ]
};
