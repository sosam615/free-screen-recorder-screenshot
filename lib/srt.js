// SRT subtitles: build from model output, parse, shift/trim for an edited clip, serialise.
const pad = (n, w = 2) => String(n).padStart(w, '0');

function fmt(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
}
function parseTime(s) {
  const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(s);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0').slice(0, 3)) / 1000 : 0;
}

/** segments: [{start,end,text}] (seconds). Cleans, orders, and stops overlaps. */
function normalize(segments, duration = Infinity) {
  const segs = (segments || []).map(s => ({ start: Number(s.start), end: Number(s.end), text: String(s.text || '').replace(/\s+\n/g, '\n').trim() }))
    .filter(s => Number.isFinite(s.start) && Number.isFinite(s.end) && s.text && s.start < duration)
    .sort((a, b) => a.start - b.start);
  for (let i = 0; i < segs.length; i++) {
    if (!(segs[i].end > segs[i].start)) segs[i].end = segs[i].start + 1.5;
    if (i + 1 < segs.length && segs[i].end > segs[i + 1].start) segs[i].end = Math.max(segs[i].start + 0.2, segs[i + 1].start - 0.02);
    segs[i].end = Math.min(segs[i].end, duration);
  }
  return segs.filter(s => s.end > s.start);
}

function toSrt(segments) {
  return normalize(segments).map((s, i) => `${i + 1}\n${fmt(s.start)} --> ${fmt(s.end)}\n${s.text}\n`).join('\n');
}

function parseSrt(text) {
  const out = [];
  for (const block of String(text).replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n').filter(l => l.length);
    const ti = lines.findIndex(l => l.includes('-->'));
    if (ti < 0) continue;
    const [a, b] = lines[ti].split('-->');
    out.push({ start: parseTime(a), end: parseTime(b), text: lines.slice(ti + 1).join('\n') });
  }
  return out;
}

/** Keep cues inside [start, end], move them so the clip begins at 0, and divide by the playback speed. */
function forClip(segments, start, end, speed = 1) {
  return segments.filter(s => s.end > start && s.start < end)
    .map(s => ({ start: Math.max(0, s.start - start) / speed, end: (Math.min(end, s.end) - start) / speed, text: s.text }));
}

module.exports = { fmt, parseTime, normalize, toSrt, parseSrt, forClip };
if (typeof window !== 'undefined') window.SRT = module.exports;
