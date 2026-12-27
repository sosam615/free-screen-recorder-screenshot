const test = require('node:test');
const assert = require('node:assert');
const D = require('../main/displays');

// three monitors side by side: 100%, 150% and 200%
const d1 = { id: 1, scaleFactor: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, size: { width: 1920, height: 1080 } };
const d2 = { id: 2, scaleFactor: 1.5, bounds: { x: 1920, y: 0, width: 1280, height: 720 }, size: { width: 1280, height: 720 } };       // 1920x1080 physical
const d3 = { id: 3, scaleFactor: 2, bounds: { x: 3200, y: -200, width: 1920, height: 1080 }, size: { width: 1920, height: 1080 } };   // 3840x2160 physical

test('pixel size of each display', () => {
  assert.deepStrictEqual(D.pixelSize(d1), { width: 1920, height: 1080 });
  assert.deepStrictEqual(D.pixelSize(d2), { width: 1920, height: 1080 });
  assert.deepStrictEqual(D.pixelSize(d3), { width: 3840, height: 2160 });
});

test('a CSS selection becomes the right physical rectangle on every DPI', () => {
  const sel = { x: 100, y: 50, width: 400, height: 200 };
  assert.deepStrictEqual(D.cssRectToPixels(sel, d1), { x: 100, y: 50, width: 400, height: 200 });
  assert.deepStrictEqual(D.cssRectToPixels(sel, d2), { x: 150, y: 75, width: 600, height: 300 });
  assert.deepStrictEqual(D.cssRectToPixels(sel, d3), { x: 200, y: 100, width: 800, height: 400 });
});

test('selections are clamped to the display and rounded to whole pixels', () => {
  const r = D.cssRectToPixels({ x: 1200, y: 700, width: 500, height: 500 }, d2);
  assert.deepStrictEqual(r, { x: 1800, y: 1050, width: 120, height: 30 });
  const odd = D.cssRectToPixels({ x: 10.3, y: 10.3, width: 33.3, height: 33.3 }, d2);
  assert.ok(Number.isInteger(odd.x) && Number.isInteger(odd.width));
  assert.deepStrictEqual(D.cssRectToPixels({ x: -50, y: -50, width: 100, height: 100 }, d1), { x: 0, y: 0, width: 50, height: 50 });
});

test('a Win32 window rectangle maps into the CSS space of its display', () => {
  // display 2 starts at physical x=1920; a window at physical (2220,150) 600x300 -> css (200,100) 400x200
  const css = D.physicalRectToCss({ x: 2220, y: 150, width: 600, height: 300 }, d2, { x: 1920, y: 0 });
  assert.deepStrictEqual(css, { x: 200, y: 100, width: 400, height: 200 });
});

test('the display holding most of a window is chosen', () => {
  const items = [{ id: 1, physical: { x: 0, y: 0, width: 1920, height: 1080 } }, { id: 2, physical: { x: 1920, y: 0, width: 1920, height: 1080 } }];
  assert.strictEqual(D.displayForPhysicalRect({ x: 1800, y: 100, width: 500, height: 300 }, items).id, 2);
  assert.strictEqual(D.displayForPhysicalRect({ x: 1000, y: 100, width: 500, height: 300 }, items).id, 1);
  assert.strictEqual(D.displayForPhysicalRect({ x: 9000, y: 9000, width: 10, height: 10 }, items), null);
});

test('all-displays picture keeps the monitors in place and the sharpest DPI', () => {
  const L = D.composeLayout([d1, d2, d3]);
  assert.strictEqual(L.scale, 2);
  // desktop spans x 0..5120 (DIP), y -200..1080 -> 10240 x 2560 output pixels
  assert.strictEqual(L.width, 10240);
  assert.strictEqual(L.height, 2560);
  assert.deepStrictEqual(L.placements[0], { index: 0, x: 0, y: 400, width: 3840, height: 2160 });
  assert.deepStrictEqual(L.placements[1], { index: 1, x: 3840, y: 400, width: 2560, height: 1440 });
  assert.deepStrictEqual(L.placements[2], { index: 2, x: 6400, y: 0, width: 3840, height: 2160 });
});

test('single display compose layout is the display itself', () => {
  const L = D.composeLayout([d2]);
  assert.deepStrictEqual([L.width, L.height, L.scale], [1920, 1080, 1.5]);
});
