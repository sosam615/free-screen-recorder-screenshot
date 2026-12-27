// Record a real region for a few seconds as MP4 and GIF through the MCP tools, then verify the files with ffmpeg.
const path = require('path');
const fs = require('fs');
const { launch, control, sleep } = require('./cdp');
const ff = require('../../main/ffmpeg');

const out = process.argv[2] || path.join(require('os').tmpdir(), 'aurum-shots');
fs.mkdirSync(out, { recursive: true });
const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) process.exitCode = 1; };

(async () => {
  const dir = path.join(require('os').tmpdir(), 'aurum-rec-out-' + Date.now());
  fs.mkdirSync(dir, { recursive: true });
  const app = await launch({ args: ['--hidden'], settings: { recordDir: dir, record: { countdown: 0, fps: 30, format: 'mp4', audioSystem: true, audioMic: false, clicks: true, keys: true, cursor: true, quality: 'medium' } } });
  try {
    const ctl = await control(app.userData);
    const t0 = Date.now();
    const started = await ctl.tool('aurum_record_start', { mode: 'region', x: 100, y: 100, width: 800, height: 450, format: 'mp4' });
    ok('recording started', started.started === true, `${Date.now() - t0} ms`);
    await sleep(3500);
    const r = await ctl.tool('aurum_record_stop', {});
    ok('mp4 written', r && fs.existsSync(r.file) && r.bytes > 5000, r && `${r.bytes} bytes`);
    const p = await ff.probe(r.file);
    ok('mp4 size is the region', p.width === 800 && p.height === 450, `${p.width}x${p.height}`);
    ok('mp4 duration ~3.5s (lead-in cut off)', p.duration > 3.0 && p.duration < 4.4, `${p.duration}s`);
    ok('mp4 has video, h264', p.hasVideo && /h264/.test(p.raw), (/Video: (\w+)/.exec(p.raw) || [])[1]);
    console.log('audio track:', p.hasAudio);
    const ev = JSON.parse(fs.readFileSync(r.events, 'utf8'));
    ok('events timeline saved', Array.isArray(ev.cursor) && ev.region.width === 800, `${ev.cursor.length} cursor points`);
    await ff.run(['-ss', '1.5', '-i', r.file, '-frames:v', '1', path.join(out, 'record-frame.png')]);

    const lib = await ctl.tool('aurum_history', { type: 'video' });
    ok('recording is in the library', lib.length === 1, lib[0] && lib[0].file);

    await ctl.tool('aurum_record_start', { mode: 'region', x: 0, y: 0, width: 640, height: 360, format: 'gif', seconds: 2 });
    await sleep(2600);
    const g = await ctl.tool('aurum_record_stop', {});
    ok('gif written', g && /\.gif$/.test(g.file) && g.bytes > 3000, g && `${g.bytes} bytes`);
    const gp = await ff.probe(g.file);
    ok('gif is 640 wide', gp.width === 640, `${gp.width}x${gp.height}`);
  } catch (e) { console.error('RECORD E2E FAILED', e); process.exitCode = 1; console.log(app.log.split('\n').slice(-25).join('\n')); }
  finally { app.kill(); }
})();
