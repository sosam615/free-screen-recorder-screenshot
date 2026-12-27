// Mixed-DPI helpers. Electron reports window bounds in DIPs (device independent pixels),
// but screenshots and recordings are in physical pixels. All conversions live here so every
// feature uses the same maths, and so it can be tested with fake displays (100%, 150%, 200% side by side).

/** Physical pixel size of a display's capture. */
function pixelSize(display) {
  const sf = display.scaleFactor || 1;
  return { width: Math.round(display.size.width * sf), height: Math.round(display.size.height * sf) };
}

/** CSS rect (relative to the display, in DIPs) -> pixel rect inside that display's capture, clamped. */
function cssRectToPixels(rect, display) {
  const sf = display.scaleFactor || 1;
  const { width: W, height: H } = pixelSize(display);
  let x = Math.round(rect.x * sf), y = Math.round(rect.y * sf);
  let r = Math.round((rect.x + rect.width) * sf), b = Math.round((rect.y + rect.height) * sf);
  x = Math.max(0, Math.min(W, x)); y = Math.max(0, Math.min(H, y));
  r = Math.max(0, Math.min(W, r)); b = Math.max(0, Math.min(H, b));
  return { x, y, width: Math.max(0, r - x), height: Math.max(0, b - y) };
}

/** A physical, virtual-desktop rect (e.g. a window from the Win32 API) -> CSS rect relative to a display. */
function physicalRectToCss(rect, display, displayPhysicalOrigin) {
  const sf = display.scaleFactor || 1;
  return {
    x: (rect.x - displayPhysicalOrigin.x) / sf,
    y: (rect.y - displayPhysicalOrigin.y) / sf,
    width: rect.width / sf,
    height: rect.height / sf
  };
}

/** Which display holds the largest part of a physical rect. */
function displayForPhysicalRect(rect, items) {
  let best = null, area = -1;
  for (const it of items) {
    const p = it.physical;
    const w = Math.min(rect.x + rect.width, p.x + p.width) - Math.max(rect.x, p.x);
    const h = Math.min(rect.y + rect.height, p.y + p.height) - Math.max(rect.y, p.y);
    const a = w > 0 && h > 0 ? w * h : 0;
    if (a > area) { area = a; best = it; }
  }
  return area > 0 ? best : null;
}

/** Bounding box of several physical rects. */
function unionRect(rects) {
  const x = Math.min(...rects.map(r => r.x)), y = Math.min(...rects.map(r => r.y));
  const r = Math.max(...rects.map(r => r.x + r.width)), b = Math.max(...rects.map(r => r.y + r.height));
  return { x, y, width: r - x, height: b - y };
}

/** Scale used when composing all displays into one picture: the highest DPI wins so nothing is blurred. */
function composeScale(items) {
  return Math.max(...items.map(it => it.display.scaleFactor || 1));
}

/**
 * Layout for a picture of the whole desktop. Positions come from the DIP layout (how the monitors sit side by side),
 * everything is scaled by the highest DPI so the sharpest display stays sharp.
 * Returns { width, height, scale, placements:[{ index, x, y, width, height }] } in output pixels.
 */
function composeLayout(displays) {
  const S = Math.max(...displays.map(d => d.scaleFactor || 1));
  const minX = Math.min(...displays.map(d => d.bounds.x)), minY = Math.min(...displays.map(d => d.bounds.y));
  const maxX = Math.max(...displays.map(d => d.bounds.x + d.bounds.width)), maxY = Math.max(...displays.map(d => d.bounds.y + d.bounds.height));
  return {
    scale: S,
    width: Math.round((maxX - minX) * S),
    height: Math.round((maxY - minY) * S),
    placements: displays.map((d, index) => ({
      index,
      x: Math.round((d.bounds.x - minX) * S), y: Math.round((d.bounds.y - minY) * S),
      width: Math.round(d.bounds.width * S), height: Math.round(d.bounds.height * S)
    }))
  };
}

module.exports = { pixelSize, cssRectToPixels, physicalRectToCss, displayForPhysicalRect, unionRect, composeScale, composeLayout };
