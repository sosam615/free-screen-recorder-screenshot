const test = require('node:test');
const assert = require('node:assert');
const { stitch, detectShift } = require('../lib/stitch');

// A tall synthetic "page": every row is unique noise-like text so a wrong overlap cannot match by accident.
function makePage(w, h, seed = 7) {
  const data = Buffer.alloc(w * h * 4);
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < h; y++) {
    const band = Math.floor(y / 14);                       // 14px "text lines"
    const on = ((band * 2654435761) >>> 0) % 5 !== 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const ink = on && ((x * 31 + band * 17) % 23 < 15) && (y % 14) > 3 && (y % 14) < 11;
      const v = ink ? 30 + Math.floor(rnd() * 40) : 235 + Math.floor(rnd() * 12);
      data[i] = v; data[i + 1] = v; data[i + 2] = v + (band % 7); data[i + 3] = 255;
    }
  }
  return { data, width: w, height: h };
}

function viewport(page, top, vh, header = 0, footer = 0, headerPage) {
  const { width: w } = page;
  const out = Buffer.alloc(w * vh * 4);
  const stride = w * 4;
  const body = vh - header - footer;
  page.data.copy(out, header * stride, (top + header) * stride, (top + header + body) * stride);
  if (header) (headerPage || page).data.copy(out, 0, 0, header * stride);
  if (footer) {
    for (let i = (vh - footer) * stride; i < vh * stride; i++) out[i] = 200;
  }
  return { data: out, width: w, height: vh };
}

test('detects a plain scroll shift', () => {
  const page = makePage(320, 1600);
  const a = viewport(page, 0, 400), b = viewport(page, 237, 400);
  const r = detectShift(a, b);
  assert.ok(r, 'a shift was found');
  assert.strictEqual(r.shift, 237);
});

test('reports an unchanged frame as the end of the page', () => {
  const page = makePage(320, 800);
  const a = viewport(page, 100, 400);
  const r = detectShift(a, viewport(page, 100, 400));
  assert.strictEqual(r.shift, 0);
});

test('rebuilds the page exactly from overlapping frames', () => {
  const page = makePage(320, 1500);
  const frames = [0, 280, 560, 840, 1100].map(top => viewport(page, top, 400));
  const out = stitch(frames);
  assert.strictEqual(out.width, 320);
  assert.strictEqual(out.height, 1500);
  assert.ok(out.data.equals(page.data), 'stitched picture equals the original page');
});

test('stops when the page stops moving', () => {
  const page = makePage(320, 1000);
  const frames = [0, 300, 600, 600, 600].map(top => viewport(page, top, 400));
  const out = stitch(frames);
  assert.strictEqual(out.height, 1000);
  assert.ok(out.ended);
});

test('ignores a sticky header and footer', () => {
  const page = makePage(320, 2000);
  const header = makePage(320, 60, 99);
  const mk = top => viewport(page, top, 500, 60, 40, header);
  const frames = [0, 300, 600, 900].map(mk);
  const out = stitch(frames);
  // header once at the top (from frame 0), footer once at the bottom, the body continuous in between
  const expectedBody = 300 * 3 + (500 - 60 - 40);
  assert.strictEqual(out.height, 60 + expectedBody + 40);
  assert.ok(out.shifts.every(s => s === 300));
});

test('returns null for unrelated frames', () => {
  const a = makePage(320, 400, 1), b = makePage(320, 400, 2);
  assert.strictEqual(detectShift(a, b), null);
});
