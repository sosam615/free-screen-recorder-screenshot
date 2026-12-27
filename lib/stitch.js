// Stitching for scrolling screenshots. Pure functions on RGBA buffers, no Electron needed (so it is unit-tested).
//
// Scrolling a page down by s pixels means: prev rows [s, h) == next rows [0, h - s).
// We find s with a template match (a strip of `next`, searched inside `prev`), confirm it on the whole
// overlap, and skip sticky headers/footers (rows that never change between frames).

function toGray(f, colStep) {
  const { data, width, height } = f;
  const cols = Math.ceil(width / colStep);
  const g = new Uint8Array(cols * height);
  for (let y = 0; y < height; y++) {
    for (let c = 0; c < cols; c++) {
      const i = (y * width + c * colStep) * 4;
      g[y * cols + c] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    }
  }
  return { g, cols, height };
}

function rowDiff(a, b, ay, by, cols) {
  let s = 0;
  const ao = ay * cols, bo = by * cols;
  for (let c = 0; c < cols; c++) s += Math.abs(a[ao + c] - b[bo + c]);
  return s / cols;
}

function stickyRows(A, B, fromTop, tol = 1.5) {
  let n = 0;
  const h = A.height;
  if (fromTop) { while (n < h * 0.4 && rowDiff(A.g, B.g, n, n, A.cols) <= tol) n++; }
  else { while (n < h * 0.4 && rowDiff(A.g, B.g, h - 1 - n, h - 1 - n, A.cols) <= tol) n++; }
  return n;
}

/** Mean abs difference over the overlap of shift s (rows sampled every `rs`). */
function overlapScore(A, B, s, top, bottom, rs = 2) {
  const h = A.height;
  let sum = 0, n = 0;
  for (let y = top; y < h - bottom - s; y += rs) { sum += rowDiff(A.g, B.g, y + s, y, A.cols); n++; }
  return n ? sum / n : 255;
}

/**
 * Compare two consecutive frames.
 * Returns { shift, score, fixedTop, fixedBottom } where shift is how far the content moved up
 * (0 = nothing moved), or null when no believable match exists.
 */
function detectShift(prev, next, { colStep = 3, maxScore = 6 } = {}) {
  if (prev.width !== next.width || prev.height !== next.height) return null;
  const A = toGray(prev, colStep), B = toGray(next, colStep);
  const h = A.height;
  const fixedTop = stickyRows(A, B, true), fixedBottom = stickyRows(A, B, false);
  // identical frames: reached the end
  const same = overlapScore(A, B, 0, 0, 0, 3);
  if (same < 0.6) return { shift: 0, score: same, fixedTop, fixedBottom };

  // The template sits right under the sticky header so even big scroll steps (up to ~85% of the view) can be found.
  const K = Math.min(40, Math.floor(h * 0.1));
  const t0 = Math.min(h - fixedBottom - K - 2, fixedTop + 2);
  if (t0 < 0 || K < 8) return null;
  const maxShift = h - fixedBottom - t0 - K;       // shift s needs t0 + s + K <= h - fixedBottom
  const minOverlapRows = Math.floor(h * 0.12);
  const cand = [];
  for (let s = 1; s <= maxShift; s++) {
    // strip of next [t0, t0+K) should equal prev [t0+s, t0+s+K)
    let ssd = 0;
    for (let r = 0; r < K; r += 2) ssd += rowDiff(A.g, B.g, t0 + s + r, t0 + r, A.cols);
    cand.push([ssd / Math.ceil(K / 2), s]);
  }
  if (!cand.length) return null;
  cand.sort((a, b) => a[0] - b[0]);
  const best = cand[0][0];
  const pool = cand.filter(c => c[0] <= best * 1.5 + 1.2).slice(0, 24);
  let pick = null;
  for (const [, s] of pool) {
    if (h - fixedBottom - s - fixedTop < minOverlapRows) continue;
    const sc = overlapScore(A, B, s, fixedTop, fixedBottom);
    if (!pick || sc < pick.score - 0.01 || (Math.abs(sc - pick.score) <= 0.01 && s > pick.shift)) pick = { shift: s, score: sc };
  }
  if (!pick || pick.score > maxScore) return null;
  return { ...pick, fixedTop, fixedBottom };
}

function copyRows(f, y0, y1) {
  const stride = f.width * 4;
  return Buffer.from(f.data.subarray(y0 * stride, y1 * stride));
}

/**
 * Incremental stitcher: feed frames one by one and keep only the new rows, so a long page
 * does not keep every full frame in memory.
 * add() -> 'first' | 'moved' | 'end' (page stopped moving) | 'nomatch' (frame ignored)
 */
class Stitcher {
  constructor() { this.prev = null; this.head = null; this.parts = []; this.footer = null; this.shifts = []; this.fixedBottom = 0; this.fixedTop = 0; this.height = 0; }
  add(f) {
    if (!this.prev) { this.prev = f; this.head = copyRows(f, 0, f.height); this.width = f.width; this.frameH = f.height; this.height = f.height; return 'first'; }
    const r = detectShift(this.prev, f);
    if (!r) return 'nomatch';
    if (r.shift === 0) return 'end';
    if (!this.shifts.length) { this.fixedBottom = r.fixedBottom; this.fixedTop = r.fixedTop; }
    const h = f.height, contentEnd = h - this.fixedBottom;
    this.parts.push(copyRows(f, contentEnd - r.shift, contentEnd));
    this.footer = this.fixedBottom ? copyRows(f, contentEnd, h) : null;
    this.shifts.push(r.shift);
    this.prev = f;
    this.height = this.height - (this.shifts.length === 1 ? this.fixedBottom : 0) + r.shift;
    return 'moved';
  }
  /** The stitched picture so far (footer attached once, at the end). */
  finish() {
    if (!this.head) throw new Error('no frames');
    const w = this.width, stride = w * 4;
    const headRows = this.shifts.length ? this.frameH - this.fixedBottom : this.frameH;
    const bufs = [this.head.subarray(0, headRows * stride), ...this.parts];
    if (this.footer) bufs.push(this.footer);
    const data = Buffer.concat(bufs);
    return { data, width: w, height: data.length / stride, shifts: this.shifts.slice(), frames: this.shifts.length + 1 };
  }
}

/** Join frames (RGBA) into one tall picture. `ended` tells whether the page stopped moving before the frames ran out. */
function stitch(frames) {
  if (!frames.length) throw new Error('no frames');
  const st = new Stitcher();
  let ended = false;
  for (const f of frames) { if (st.add(f) === 'end') { ended = true; break; } }
  return { ...st.finish(), ended };
}

module.exports = { detectShift, stitch, Stitcher, toGray };
