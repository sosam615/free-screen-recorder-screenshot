// Builds the ffmpeg command for the video editor: trim, speed, crop, zoom, burned subtitles, mute, format, quality.
const AZ = require('./autozoom');

const EVEN = 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
const QUALITY = { high: { crf: 19, preset: 'veryfast', abr: '192k' }, medium: { crf: 24, preset: 'veryfast', abr: '128k' }, low: { crf: 30, preset: 'faster', abr: '96k' } };

/** atempo only accepts 0.5..2 per stage, so chain stages for other speeds. */
function atempoChain(speed) {
  const parts = [];
  let s = speed;
  while (s > 2) { parts.push('atempo=2'); s /= 2; }
  while (s < 0.5) { parts.push('atempo=0.5'); s /= 0.5; }
  parts.push(`atempo=${Math.round(s * 10000) / 10000}`);
  return parts.join(',');
}

/**
 * opts: { input, output, duration, width, height, hasAudio, trim:{start,end}, speed, crop:{x,y,w,h}, mute,
 *         format:'mp4'|'webm', quality, fps, zoomKeys:[...], subtitleFile }
 * Returns { args, vf, af, outDuration }. Everything is in the clip's own timeline after trimming (zoom keys and subtitles
 * are expected to be already shifted by the caller with AZ.shiftKeys / SRT.forClip).
 */
function build(opts) {
  const o = { speed: 1, format: 'mp4', quality: 'high', fps: 30, ...opts };
  const start = o.trim ? o.trim.start : 0;
  const end = o.trim && o.trim.end ? o.trim.end : o.duration;
  const clipLen = Math.max(0.05, (end || 0) - start);
  const vf = [];
  let W = o.width, H = o.height;
  if (o.crop) {
    const cw = Math.max(16, Math.floor(o.crop.w / 2) * 2), ch = Math.max(16, Math.floor(o.crop.h / 2) * 2);
    vf.push(`crop=${cw}:${ch}:${Math.max(0, Math.round(o.crop.x))}:${Math.max(0, Math.round(o.crop.y))}`);
    W = cw; H = ch;
  }
  if (o.zoomKeys && o.zoomKeys.length && W && H) vf.push(AZ.buildFilter(o.zoomKeys, W, H, o.srcFps || o.fps));
  if (o.subtitleFile) vf.push(`subtitles=${o.subtitleFile}:force_style='FontName=Segoe UI,FontSize=22,PrimaryColour=&H00FFFFFF,OutlineColour=&H00101010,BorderStyle=1,Outline=2,Shadow=0,MarginV=34'`);
  if (o.speed !== 1) vf.push(`setpts=PTS/${o.speed}`);
  vf.push(EVEN);

  const q = QUALITY[o.quality] || QUALITY.high;
  const args = [];
  if (start > 0) args.push('-ss', String(start));
  if (o.trim && o.trim.end) args.push('-t', String(clipLen));
  args.push('-i', o.input);
  args.push('-vf', vf.join(','));
  const useAudio = o.hasAudio && !o.mute;
  if (useAudio) { if (o.speed !== 1) args.push('-af', atempoChain(o.speed)); } else args.push('-an');
  args.push('-r', String(o.fps));
  if (o.format === 'webm') args.push('-c:v', 'libvpx-vp9', '-crf', String(q.crf + 8), '-b:v', '0', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', ...(useAudio ? ['-c:a', 'libopus'] : []));
  else args.push('-c:v', 'libx264', '-preset', q.preset, '-crf', String(q.crf), '-pix_fmt', 'yuv420p', ...(useAudio ? ['-c:a', 'aac', '-b:a', q.abr] : []), '-movflags', '+faststart');
  args.push(o.output);
  return { args, vf: vf.join(','), outDuration: clipLen / o.speed };
}

module.exports = { build, atempoChain, QUALITY };
