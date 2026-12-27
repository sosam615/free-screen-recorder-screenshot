// Video editing in the main process: probe, export (trim / speed / crop / auto-zoom / burned subtitles / mute / format),
// AI subtitles (audio -> api.js -> SRT), and the tools Claude can call on recordings.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { BrowserWindow } = require('electron');
const S = require('../../main/services');
const store = require('../../main/store');
const ff = require('../../main/ffmpeg');
const ai = require('../../main/ai');
const AZ = require('../../lib/autozoom');
const SRT = require('../../lib/srt');
const VA = require('../../lib/video-args');
const { PROMPTS } = require('../../lib/ai-tasks');

const t = (he, en) => ({ he, en });

function readEvents(file) { try { return file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null; } catch { return null; } }

/** A library id or a file path -> { file, item, events } */
function resolveSource(arg) {
  const item = store.libGet(arg);
  if (item) return { file: item.file, item, events: readEvents(item.events) };
  const file = path.resolve(String(arg));
  if (!fs.existsSync(file)) throw new Error('video not found: ' + arg);
  return { file, item: store.libAll().find(i => i.file === file) || null, events: readEvents(file.replace(/\.[^.]+$/, '') + '.events.json') };
}

async function info({ lib }) {
  const src = resolveSource(lib);
  const p = await ff.probe(src.file);
  const keys = src.events ? AZ.computeKeys({ ...src.events, duration: p.duration }) : [];
  return { item: src.item, file: src.file, duration: p.duration, width: p.width, height: p.height, fps: p.fps, hasAudio: p.hasAudio, events: src.events ? { clicks: src.events.clicks, cursor: src.events.cursor, keys: src.events.keys, region: src.events.region } : null, zoomKeys: keys, hasClicks: !!(src.events && src.events.clicks && src.events.clicks.length) };
}

async function exportVideo(a, notify) {
  const src = resolveSource(a.lib || a.file);
  const p = await ff.probe(src.file);
  const start = Math.max(0, Number(a.start) || 0), end = Math.min(p.duration, Number(a.end) || p.duration);
  if (end - start < 0.1) throw new Error('empty range');
  const speed = Math.max(0.25, Math.min(8, Number(a.speed) || 1));
  const format = ['mp4', 'webm', 'gif'].includes(a.format) ? a.format : 'mp4';
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-exp-'));
  try {
    let zoomKeys = [];
    if (a.autozoom && src.events) {
      const all = AZ.computeKeys({ ...src.events, duration: p.duration }, a.zoomOptions || {});
      zoomKeys = AZ.shiftKeys(all, start, end);
    }
    let subtitleFile = null;
    if (a.subtitles && a.subtitles.length && a.burn !== false) {
      const cues = SRT.forClip(SRT.normalize(a.subtitles), start, end, speed);
      if (cues.length) { fs.writeFileSync(path.join(work, 's.srt'), SRT.toSrt(cues), 'utf8'); subtitleFile = 's.srt'; }
    }
    const inter = format === 'gif' ? path.join(work, 'inter.mp4') : null;
    const outExt = format;
    const out = inter || S.uniquePath(S.videosDir(), S.fileName(store.settings().filename, { mode: 'edit' }) + ' edit', outExt);
    const b = VA.build({
      input: src.file, output: out, duration: p.duration, width: p.width, height: p.height, hasAudio: p.hasAudio,
      trim: { start, end }, speed, crop: a.crop || null, mute: !!a.mute, format: format === 'gif' ? 'mp4' : format, quality: a.quality || 'high',
      fps: Math.round(a.fps || p.fps || 30), srcFps: Math.round(a.fps || p.fps || 30), zoomKeys, subtitleFile
    });
    await ff.run(b.args, { cwd: work, duration: b.outDuration, onProgress: pr => notify && notify(format === 'gif' ? pr * 0.6 : pr) });
    let final = out;
    if (format === 'gif') {
      final = S.uniquePath(S.videosDir(), S.fileName(store.settings().filename, { mode: 'edit' }) + ' edit', 'gif');
      await ff.run(ff.convertArgs(inter, final, { format: 'gif', gifWidth: a.gifWidth || 960, gifFps: Math.min(20, a.gifFps || 15) }), { duration: b.outDuration, onProgress: pr => notify && notify(0.6 + pr * 0.4) });
    }
    const pi = await ff.probe(final);
    const item = store.libAdd({ type: format === 'gif' ? 'gif' : 'video', file: final, w: pi.width, h: pi.height, duration: pi.duration, mode: 'edit', title: (src.item && src.item.title) || '' });
    try { await ff.run(['-ss', String(Math.min(0.4, pi.duration / 2)), '-i', final, '-frames:v', '1', '-vf', 'scale=420:-2', '-q:v', '4', path.join(S.thumbDir(), item.id + '.jpg')]); } catch { /* optional */ }
    for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('ev', 'library.changed', { id: item.id });
    return { id: item.id, file: final, duration: pi.duration, width: pi.width, height: pi.height, bytes: fs.statSync(final).size };
  } finally { try { fs.rmSync(work, { recursive: true, force: true }); } catch { /* temp */ } }
}

async function makeSubtitles({ lib, lang }) {
  const src = resolveSource(lib);
  const p = await ff.probe(src.file);
  if (!p.hasAudio) throw new Error('This video has no audio track.');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-sub-'));
  try {
    const mp3 = path.join(work, 'a.mp3');
    await ff.run(['-i', src.file, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', mp3]);
    const buf = fs.readFileSync(mp3);
    if (buf.length > 18 * 1024 * 1024) throw new Error('Audio is longer than about 50 minutes; trim the video first.');
    const r = await ai.run('aurum_subtitles', { messages: [{ role: 'user', content: PROMPTS.subtitles(lang || store.settings().lang === 'he' ? 'Hebrew' : '') }], files: [{ mime: 'audio/mp3', data: buf.toString('base64') }], json: true });
    const segs = SRT.normalize(((r.json && r.json.segments) || []).map(s => ({ start: s.start, end: s.end, text: s.text })), p.duration);
    return { segments: segs, provider: r.provider, model: r.model };
  } finally { try { fs.rmSync(work, { recursive: true, force: true }); } catch { /* temp */ } }
}

module.exports = {
  id: 'video',
  group: 'record',
  title: t('עורך וידאו', 'Video editor'),
  commands: [],
  exportVideo, info, makeSubtitles,
  rpc: {
    info,
    async export(args, evt) {
      const win = BrowserWindow.fromWebContents(evt.sender);
      return exportVideo(args, pr => { if (win && !win.isDestroyed()) win.webContents.send('ev', 'video.progress', pr); });
    },
    subtitles: makeSubtitles,
    saveSrt({ lib, segments }) {
      const src = resolveSource(lib);
      const file = src.file.replace(/\.[^.]+$/, '') + '.srt';
      fs.writeFileSync(file, SRT.toSrt(segments), 'utf8');
      return { file };
    },
    async saveSubs({ lib, segments }) { store.libUpdate(lib, { subtitles: segments }); return true; }
  },
  mcp: [
    {
      name: 'aurum_video_export',
      description: 'Edit a recording and save the result as a new file. source is a library id or a file path. Options: start/end (seconds), speed, mute, format (mp4|webm|gif), quality (high|medium|low), autozoom (zoom in on clicks, needs the recording\'s .events.json), crop {x,y,w,h} in video pixels.',
      schema: { source: { type: 'string' }, start: { type: 'number' }, end: { type: 'number' }, speed: { type: 'number' }, mute: { type: 'boolean' }, format: { type: 'string', enum: ['mp4', 'webm', 'gif'] }, quality: { type: 'string', enum: ['high', 'medium', 'low'] }, autozoom: { type: 'boolean' }, crop: { type: 'object' } },
      run: a => exportVideo({ ...a, lib: a.source })
    },
    {
      name: 'aurum_video_subtitles',
      description: 'Transcribe a recording with AI (needs an API key in Aurum > Settings) and write an .srt file next to it. Returns the cues.',
      schema: { source: { type: 'string' }, lang: { type: 'string' } },
      async run({ source, lang }) {
        const r = await makeSubtitles({ lib: source, lang });
        const src = resolveSource(source);
        const file = src.file.replace(/\.[^.]+$/, '') + '.srt';
        fs.writeFileSync(file, SRT.toSrt(r.segments), 'utf8');
        return { file, cues: r.segments.length, segments: r.segments.slice(0, 200) };
      }
    }
  ]
};
