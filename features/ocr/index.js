// OCR (Hebrew + English) through the hidden worker window, plus the "capture straight to text" mode.
const { clipboard, nativeImage } = require('electron');
const path = require('path');
const worker = require('../../main/worker');
const S = require('../../main/services');
const store = require('../../main/store');

async function ocrShot(shotId, langs = 'heb+eng') {
  return worker.run('ocr', { shot: shotId, langs });
}

/** Capture-to-text: recognise, copy the text, show it in a toast. */
async function fromImage(image, { copy = true } = {}) {
  const shot = S.newShot(image, { mode: 'ocr' });
  S.showToast({ kind: 'progress', text: 'ocr' });
  try {
    const r = await ocrShot(shot.id);
    const text = (r.text || '').trim();
    if (copy && text) clipboard.writeText(text);
    S.showToast({ kind: 'text', title: 'OCR', text: text || '—', copied: copy && !!text, empty: !text });
    return { text, shot: shot.id };
  } catch (e) {
    S.showToast({ kind: 'error', text: String(e.message || e) });
    return null;
  }
}

async function pickAndRead() {
  const overlay = require('../../main/overlay');
  const D = require('../../main/displays');
  const capture = require('../../main/capture');
  const r = await overlay.select({ mode: 'region' });
  if (r.cancelled) return null;
  return fromImage(capture.crop(r.frame.image, D.cssRectToPixels(r.rect, r.frame.display)));
}

const t = (he, en) => ({ he, en });
module.exports = {
  id: 'ocr',
  group: 'smart',
  title: t('זיהוי טקסט', 'Text recognition'),
  commands: [{ id: 'ocr.region', title: t('צילום לטקסט (OCR)', 'Capture to text (OCR)'), icon: 'text', hotkey: 'Control+Shift+T', run: pickAndRead }],
  fromImage, ocrShot,
  rpc: {
    async shot({ shot, langs }) { return ocrShot(shot, langs); }
  },
  mcp: [{
    name: 'aurum_ocr',
    description: 'Recognise the text in an image file (Hebrew and English). Returns the text and word boxes.',
    schema: { file: { type: 'string' }, langs: { type: 'string', description: 'tesseract codes, default heb+eng' } },
    async run({ file, langs }) {
      const img = nativeImage.createFromPath(path.resolve(file));
      if (img.isEmpty()) throw new Error('cannot read image');
      const shot = S.newShot(img, { mode: 'mcp' });
      const r = await ocrShot(shot.id, langs || 'heb+eng');
      return { text: r.text, words: (r.words || []).slice(0, 2000) };
    }
  }]
};
void store;
