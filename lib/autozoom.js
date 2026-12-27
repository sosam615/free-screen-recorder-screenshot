// Auto-zoom for recordings ("Screen Studio" style): zoom in on clicks, follow the cursor, ease back out.
// Pure functions. computeKeys() turns the recorded click/cursor timeline into keyframes; buildFilter()
// turns keyframes into an ffmpeg filter (scale eval=frame + crop) driven by smooth-step expressions.

const DEFAULTS = { zoom: 1.8, lead: 0.45, hold: 1.6, ease: 0.55, cluster: 2.2, follow: true, deadzone: 0.5, step: 0.5 };
const r3 = n => Math.round(n * 1000) / 1000;

/** Interpolated cursor position at time t. */
function cursorAt(cursor, t) {
  if (!cursor || !cursor.length) return null;
  if (t <= cursor[0][0]) return { x: cursor[0][1], y: cursor[0][2] };
  for (let i = 1; i < cursor.length; i++) {
    if (cursor[i][0] >= t) {
      const a = cursor[i - 1], b = cursor[i], k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return { x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k };
    }
  }
  const l = cursor[cursor.length - 1];
  return { x: l[1], y: l[2] };
}

/**
 * events: { clicks:[{t,x,y}], cursor:[[t,x,y]], duration, region:{width,height} }  (x,y in video pixels)
 * Returns keyframes [{t, z, cx, cy}] sorted by time, starting at z=1.
 */
function computeKeys(events, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const W = (events.region && events.region.width) || 1920, H = (events.region && events.region.height) || 1080;
  const dur = events.duration || Infinity;
  const clicks = (events.clicks || []).filter(c => c.t >= 0 && c.t <= dur).sort((a, b) => a.t - b.t);
  if (!clicks.length) return [];
  const clusters = [];
  for (const c of clicks) {
    const last = clusters[clusters.length - 1];
    if (last && c.t - last[last.length - 1].t <= o.cluster) last.push(c); else clusters.push([c]);
  }
  const keys = [];
  const clampC = (z, cx, cy) => ({ cx: Math.max(W / (2 * z), Math.min(W - W / (2 * z), cx)), cy: Math.max(H / (2 * z), Math.min(H - H / (2 * z), cy)) });
  for (const cl of clusters) {
    const first = cl[0], lastC = cl[cl.length - 1];
    const t0 = Math.max(0, first.t - o.lead), tEnd = Math.min(dur, lastC.t + o.hold);
    let c = clampC(o.zoom, first.x, first.y);
    const startPrev = keys.length ? keys[keys.length - 1] : null;
    if (startPrev && t0 < startPrev.t + o.ease) continue;      // would overlap the previous zoom-out: skip
    keys.push({ t: r3(t0), z: 1, cx: r3(c.cx), cy: r3(c.cy) });
    keys.push({ t: r3(t0 + o.ease), z: o.zoom, cx: r3(c.cx), cy: r3(c.cy) });
    // pan to each further click, and follow the cursor outside a dead zone
    const times = new Set(cl.slice(1).map(k => r3(k.t)));
    if (o.follow) for (let t = t0 + o.ease + o.step; t < tEnd; t += o.step) times.add(r3(t));
    for (const t of [...times].sort((a, b) => a - b)) {
      const isClick = cl.some(k => r3(k.t) === t);
      const p = isClick ? cl.find(k => r3(k.t) === t) : cursorAt(events.cursor, t);
      if (!p) continue;
      const hw = (W / (2 * o.zoom)) * o.deadzone * 2, hh = (H / (2 * o.zoom)) * o.deadzone * 2;
      let nx = c.cx, ny = c.cy;
      if (isClick) { nx = p.x; ny = p.y; }
      else { if (Math.abs(p.x - c.cx) > hw) nx = p.x - Math.sign(p.x - c.cx) * hw; if (Math.abs(p.y - c.cy) > hh) ny = p.y - Math.sign(p.y - c.cy) * hh; }
      const n = clampC(o.zoom, nx, ny);
      if (Math.abs(n.cx - c.cx) < 2 && Math.abs(n.cy - c.cy) < 2) continue;
      c = n;
      keys.push({ t: r3(Math.max(t - o.ease * 0.6, keys[keys.length - 1].t + 0.05)), z: o.zoom, cx: r3(c.cx), cy: r3(c.cy) });
    }
    keys.push({ t: r3(Math.max(tEnd, keys[keys.length - 1].t + 0.05)), z: o.zoom, cx: r3(c.cx), cy: r3(c.cy) });
    keys.push({ t: r3(Math.max(tEnd, keys[keys.length - 1].t) + o.ease), z: 1, cx: r3(c.cx), cy: r3(c.cy) });
  }
  return keys;
}

/** Spans where the picture is zoomed in, for drawing on the timeline. */
function segments(keys) {
  const out = [];
  let start = null;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].z > 1 && start === null) start = keys[i - 1] ? keys[i - 1].t : keys[i].t;
    if (keys[i].z === 1 && start !== null && i > 0 && keys[i - 1].z > 1) { out.push({ t0: start, t1: keys[i].t }); start = null; }
  }
  return out;
}

/** Keep the keyframes of [start, end] and move them so the trimmed clip starts at 0. */
function shiftKeys(keys, start, end) {
  if (!keys.length) return [];
  const inRange = keys.filter(k => k.t >= start - 1e-6 && k.t <= end + 1e-6).map(k => ({ ...k, t: r3(k.t - start) }));
  if (!inRange.length) return [];
  // if the clip starts in the middle of a zoom, begin from the state at that moment
  const before = [...keys].reverse().find(k => k.t < start);
  if (before && inRange[0].t > 0) inRange.unshift({ ...before, t: 0 });
  return inRange;
}

const S = x => `(pow(clip(${x},0,1),2)*(3-2*clip(${x},0,1)))`;      // smooth step 0..1

function series(keys, field, fromKey) {
  // value(t) = v0 + sum over k>=1 of (v_k - v_{k-1}) * smoothstep((t - t_{k-1}) / (t_k - t_{k-1}))
  let e = String(keys[0][field]);
  for (let i = 1; i < keys.length; i++) {
    const d = keys[i][field] - keys[i - 1][field];
    if (Math.abs(d) < 1e-9) continue;
    const dt = Math.max(0.001, keys[i].t - keys[i - 1].t);
    e += `+${r3(d)}*${S(`(${fromKey}-${keys[i - 1].t})/${r3(dt)}`)}`;
  }
  return e;
}

/**
 * ffmpeg video filter. zoompan (one output frame per input frame) crops the zoom window exactly where the keyframes say;
 * the input is first enlarged 2x (up to ~1080p) so its whole-pixel crop positions look smooth instead of jittery.
 * (An earlier scale-eval + crop version kept the right frame size but landed on the wrong area, so it was dropped.)
 */
function buildFilter(keys, W, H, fps = 30) {
  if (!keys.length) return null;
  const pre = W * H > 2100000 ? 1 : 2;
  const Z = `(${series(keys, 'z', 'it')})`;
  const cx = series(keys, 'cx', 'it'), cy = series(keys, 'cy', 'it');
  return `scale=${W * pre}:${H * pre}:flags=bilinear,` +
    `zoompan=z='${Z}':x='clip((${cx})*${pre}-iw/zoom/2,0,iw-iw/zoom)':y='clip((${cy})*${pre}-ih/zoom/2,0,ih-ih/zoom)':d=1:s=${W}x${H}:fps=${fps}`;
}

/** The zoom state at time t (same smooth-step easing the ffmpeg filter uses). Used for the live preview in the editor. */
function sample(keys, t) {
  if (!keys || !keys.length) return { z: 1, cx: 0, cy: 0 };
  if (t <= keys[0].t) return { z: keys[0].z, cx: keys[0].cx, cy: keys[0].cy };
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i].t) {
      const a = keys[i - 1], b = keys[i], x = Math.max(0, Math.min(1, (t - a.t) / Math.max(0.001, b.t - a.t))), k = x * x * (3 - 2 * x);
      return { z: a.z + (b.z - a.z) * k, cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k };
    }
  }
  const l = keys[keys.length - 1];
  return { z: l.z, cx: l.cx, cy: l.cy };
}

module.exports = { DEFAULTS, computeKeys, segments, shiftKeys, buildFilter, cursorAt, sample };
if (typeof window !== 'undefined') window.AutoZoom = module.exports;
