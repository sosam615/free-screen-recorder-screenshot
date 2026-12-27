// ffmpeg wrapper (ffmpeg-static): run with progress, probe a file, build common command lines.
const { spawn } = require('child_process');

function bin() {
  let p = require('ffmpeg-static');
  return p.replace('app.asar' + require('path').sep, 'app.asar.unpacked' + require('path').sep).replace('app.asar/', 'app.asar.unpacked/');
}

/** Run ffmpeg. onProgress(0..1) is called when `duration` (seconds) is known. */
function run(args, { onProgress, duration, cwd } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin(), ['-hide_banner', '-y', '-nostats', '-progress', 'pipe:1', ...args], { cwd, windowsHide: true });
    let err = '', buf = '';
    p.stdout.on('data', d => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
        if (m && onProgress && duration) onProgress(Math.max(0, Math.min(1, Number(m[1]) / 1e6 / duration)));
      }
    });
    p.stderr.on('data', d => { err += d; if (err.length > 20000) err = err.slice(-10000); });
    p.on('error', reject);
    p.on('close', code => (code === 0 ? resolve({ stderr: err }) : reject(new Error('ffmpeg failed (' + code + '): ' + err.split('\n').slice(-6).join('\n')))));
  });
}

/** Duration, size, fps and audio of a media file (parsed from `ffmpeg -i`). */
function probe(file) {
  return new Promise(resolve => {
    const p = spawn(bin(), ['-hide_banner', '-i', file], { windowsHide: true });
    let err = '';
    p.stderr.on('data', d => (err += d));
    p.on('close', () => {
      const dur = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(err);
      const size = /Video:.*?,\s*(\d{2,5})x(\d{2,5})/.exec(err);
      const fps = /(\d+(?:\.\d+)?)\s*fps/.exec(err);
      resolve({
        duration: dur ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]) : 0,
        width: size ? Number(size[1]) : 0, height: size ? Number(size[2]) : 0,
        fps: fps ? Number(fps[1]) : 0, hasAudio: /Audio:/.test(err), hasVideo: /Video:/.test(err), raw: err
      });
    });
    p.on('error', () => resolve({ duration: 0, width: 0, height: 0, fps: 0, hasAudio: false, hasVideo: false, raw: '' }));
  });
}

const QUALITY = { high: { crf: 19, preset: 'veryfast', abr: '192k' }, medium: { crf: 24, preset: 'veryfast', abr: '128k' }, low: { crf: 30, preset: 'faster', abr: '96k' } };
const EVEN = 'scale=trunc(iw/2)*2:trunc(ih/2)*2';

/** Args that turn a MediaRecorder .webm into mp4 / webm / gif. */
function convertArgs(input, output, { format = 'mp4', quality = 'high', fps = 30, gifWidth = 960, gifFps = 15, ss = 0 } = {}) {
  const q = QUALITY[quality] || QUALITY.high;
  const seek = ss > 0.01 ? ['-ss', String(Math.round(ss * 1000) / 1000)] : [];     // cut the lead-in off the start
  if (format === 'gif') {
    return [...seek, '-i', input, '-vf', `fps=${gifFps},scale='min(${gifWidth},iw)':-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5`, '-loop', '0', output];
  }
  if (format === 'webm') return [...seek, '-i', input, '-vf', EVEN, '-r', String(fps), '-c:v', 'libvpx-vp9', '-crf', String(q.crf + 8), '-b:v', '0', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', '-c:a', 'libopus', output];
  return [...seek, '-i', input, '-vf', EVEN, '-r', String(fps), '-fps_mode', 'cfr', '-c:v', 'libx264', '-preset', q.preset, '-crf', String(q.crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', q.abr, '-movflags', '+faststart', output];
}

module.exports = { bin, run, probe, convertArgs, QUALITY, EVEN };
