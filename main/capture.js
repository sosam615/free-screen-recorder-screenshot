// Screen grabbing at physical resolution, plus cropping, masking and composing helpers.
const { screen, desktopCapturer, nativeImage } = require('electron');
const D = require('./displays');

/** Capture every display. Returns [{ display, image (NativeImage, physical px), physical:{x,y,width,height} }]. */
async function grabAll() {
  const displays = screen.getAllDisplays();
  const sizes = displays.map(D.pixelSize);
  const thumb = { width: Math.max(...sizes.map(s => s.width)), height: Math.max(...sizes.map(s => s.height)) };
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: thumb, fetchWindowIcons: false });
  const out = [];
  for (let i = 0; i < displays.length; i++) {
    const d = displays[i];
    const want = sizes[i];
    let src = sources.find(s => String(s.display_id) === String(d.id)) || sources[i];
    if (!src) continue;
    let img = src.thumbnail;
    const got = img.getSize();
    if (got.width !== want.width || got.height !== want.height) img = img.resize({ width: want.width, height: want.height, quality: 'best' });
    const origin = screen.dipToScreenRect(null, d.bounds);
    out.push({ display: d, image: img, physical: { x: origin.x, y: origin.y, width: want.width, height: want.height }, sourceId: src.id });
  }
  return out;
}

async function grabDisplay(displayId) {
  const all = await grabAll();
  return all.find(x => x.display.id === displayId) || all[0];
}

/** Crop a NativeImage by a pixel rect. */
function crop(image, rect) { return image.crop({ x: rect.x, y: rect.y, width: rect.width, height: rect.height }); }

/** NativeImage -> RGBA Buffer (Electron gives BGRA on Windows). */
function toRGBA(image) {
  const { width, height } = image.getSize();
  const bgra = image.toBitmap();
  const rgba = Buffer.allocUnsafe(bgra.length);
  for (let i = 0; i < bgra.length; i += 4) { rgba[i] = bgra[i + 2]; rgba[i + 1] = bgra[i + 1]; rgba[i + 2] = bgra[i]; rgba[i + 3] = bgra[i + 3]; }
  return { data: rgba, width, height };
}

function fromRGBA({ data, width, height }) {
  const bgra = Buffer.allocUnsafe(data.length);
  for (let i = 0; i < data.length; i += 4) { bgra[i] = data[i + 2]; bgra[i + 1] = data[i + 1]; bgra[i + 2] = data[i]; bgra[i + 3] = data[i + 3]; }
  return nativeImage.createFromBitmap(bgra, { width, height });
}

/** Cut a polygon (pixel coords relative to the image) out of an image, transparent outside. */
function maskPolygon(image, poly) {
  const { data, width, height } = toRGBA(image);
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const minX = Math.max(0, Math.floor(Math.min(...xs))), maxX = Math.min(width, Math.ceil(Math.max(...xs)));
  const minY = Math.max(0, Math.floor(Math.min(...ys))), maxY = Math.min(height, Math.ceil(Math.max(...ys)));
  const w = maxX - minX, h = maxY - minY;
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    // scanline fill (even-odd) at the pixel centre
    const py = y + minY + 0.5;
    const hits = [];
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
      if ((y1 <= py && y2 > py) || (y2 <= py && y1 > py)) hits.push(x1 + (py - y1) / (y2 - y1) * (x2 - x1));
    }
    hits.sort((a, b) => a - b);
    for (let k = 0; k + 1 < hits.length; k += 2) {
      const from = Math.max(minX, Math.round(hits[k])), to = Math.min(maxX, Math.round(hits[k + 1]));
      for (let x = from; x < to; x++) {
        const si = ((y + minY) * width + x) * 4, di = (y * w + (x - minX)) * 4;
        out[di] = data[si]; out[di + 1] = data[si + 1]; out[di + 2] = data[si + 2]; out[di + 3] = 255;
      }
    }
  }
  return fromRGBA({ data: out, width: w, height: h });
}

/** Put the captures of all displays on one picture at the highest DPI (lower-DPI displays are upscaled). */
function composeAll(items) {
  if (items.length === 1) return items[0].image;
  const layout = D.composeLayout(items.map(i => i.display));
  const out = Buffer.alloc(layout.width * layout.height * 4);   // BGRA, transparent where no display exists
  for (const p of layout.placements) {
    let img = items[p.index].image;
    const sz = img.getSize();
    if (sz.width !== p.width || sz.height !== p.height) img = img.resize({ width: p.width, height: p.height, quality: 'best' });
    const src = img.toBitmap();
    for (let y = 0; y < p.height; y++) {
      if (p.y + y >= layout.height) break;
      src.copy(out, ((p.y + y) * layout.width + p.x) * 4, y * p.width * 4, (y + 1) * p.width * 4);
    }
  }
  return nativeImage.createFromBitmap(out, { width: layout.width, height: layout.height });
}

module.exports = { grabAll, grabDisplay, crop, toRGBA, fromRGBA, maskPolygon, composeAll };
