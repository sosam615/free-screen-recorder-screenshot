// QR code reader (jsQR runs in the main process on the raw pixels).
const { clipboard } = require('electron');
const path = require('path');
const capture = require('../../main/capture');
const S = require('../../main/services');

let jsQR = null;
function load() { if (!jsQR) jsQR = require('jsqr'); return jsQR; }

/** Decode a NativeImage. Tries the original size, then a downscaled copy (big pictures confuse the finder). */
function decode(image) {
  const dec = load();
  for (const w of [0, 1400, 900, 500]) {
    let img = image;
    const sz = image.getSize();
    if (w && sz.width > w) img = image.resize({ width: w, quality: 'best' });
    else if (w) continue;
    const { data, width, height } = capture.toRGBA(img);
    const r = dec(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), width, height, { inversionAttempts: 'attemptBoth' });
    if (r && r.data !== undefined) return { text: r.data };
  }
  return null;
}

async function fromImage(image) {
  const r = decode(image);
  if (!r) { S.showToast({ kind: 'text', title: 'QR', text: '—', empty: true }); return null; }
  clipboard.writeText(r.text);
  S.showToast({ kind: 'text', title: 'QR', text: r.text, copied: true, url: /^https?:\/\//i.test(r.text) ? r.text : '' });
  return r;
}

const t = (he, en) => ({ he, en });
module.exports = {
  id: 'qr',
  group: 'smart',
  title: t('קוד QR', 'QR codes'),
  commands: [],
  fromImage, decode,
  rpc: {
    async decodeShot({ shot }) { const s = S.getShot(shot); return s ? decode(s.image) : null; }
  },
  mcp: [{
    name: 'aurum_read_qr',
    description: 'Read a QR code from an image file path (png/jpg).',
    schema: { file: { type: 'string' } },
    async run({ file }) {
      const { nativeImage } = require('electron');
      const img = nativeImage.createFromPath(path.resolve(file));
      if (img.isEmpty()) throw new Error('cannot read image');
      return decode(img) || { text: null };
    }
  }]
};
