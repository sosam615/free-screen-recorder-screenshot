const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawnSync } = require('child_process');
const AZ = require('../lib/autozoom');
const SRT = require('../lib/srt');
const VA = require('../lib/video-args');

const ffmpeg = require('ffmpeg-static');
const run = (args, cwd) => spawnSync(ffmpeg, ['-hide_banner', '-y', ...args], { encoding: 'utf8', cwd });

const ev = {
  region: { width: 640, height: 360 }, duration: 12,
  clicks: [{ t: 2, x: 500, y: 100 }, { t: 3, x: 520, y: 120 }, { t: 8, x: 100, y: 300 }],
  cursor: [[0, 10, 10], [2, 500, 100], [3, 520, 120], [6, 300, 200], [8, 100, 300], [12, 100, 300]]
};

test('autozoom: two clusters make two zoom-ins that start and end at 1x', () => {
  const keys = AZ.computeKeys(ev);
  assert.ok(keys.length >= 8);
  assert.strictEqual(keys[0].z, 1);
  assert.strictEqual(keys[keys.length - 1].z, 1);
  assert.ok(keys.every((k, i) => i === 0 || k.t >= keys[i - 1].t), 'keyframes are ordered');
  assert.strictEqual(AZ.segments(keys).length, 2);
  for (const k of keys) { assert.ok(k.cx >= 0 && k.cx <= 640 && k.cy >= 0 && k.cy <= 360); }
});

test('autozoom: the zoom centre is clamped so the crop stays inside the picture', () => {
  const keys = AZ.computeKeys({ ...ev, clicks: [{ t: 2, x: 635, y: 358 }] });
  const k = keys.find(x => x.z > 1);
  assert.ok(k.cx <= 640 - 640 / (2 * 1.8) + 0.01 && k.cy <= 360 - 360 / (2 * 1.8) + 0.01);
});

test('autozoom: no clicks, no zoom; trimming shifts keyframes', () => {
  assert.deepStrictEqual(AZ.computeKeys({ ...ev, clicks: [] }), []);
  const keys = AZ.computeKeys(ev);
  const shifted = AZ.shiftKeys(keys, 6, 12);
  assert.ok(shifted[0].t >= 0 && shifted.every(k => k.t <= 6.01));
});

test('autozoom filter zooms onto the clicked spot (white marker lands where the maths says)', () => {
  // 640x360 picture in four coloured quadrants with a white 10px marker at the click (500,100)
  const W = 640, H = 360, FPS = 15;
  const keys = AZ.computeKeys({ region: { width: W, height: H }, duration: 6, clicks: [{ t: 2, x: 500, y: 100 }], cursor: [[0, 5, 5], [2, 500, 100], [6, 500, 100]] });
  const filter = AZ.buildFilter(keys, W, H, FPS);
  const src = `color=c=red:s=${W}x${H}:r=${FPS}:d=6,drawbox=x=320:y=0:w=320:h=180:color=0x00aa00:t=fill,drawbox=x=0:y=180:w=320:h=180:color=blue:t=fill,drawbox=x=320:y=180:w=320:h=180:color=yellow:t=fill,drawbox=x=495:y=95:w=10:h=10:color=white:t=fill`;
  const frame = at => {
    const r = spawnSync(ffmpeg, ['-hide_banner', '-f', 'lavfi', '-i', src, '-vf', filter, '-ss', String(at), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { maxBuffer: 1e8 });
    assert.strictEqual(r.status, 0, String(r.stderr).split('\n').slice(-4).join('\n'));
    assert.strictEqual(r.stdout.length, W * H * 3, 'output keeps the frame size');
    let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < r.stdout.length; i += 3) if (r.stdout[i] > 230 && r.stdout[i + 1] > 230 && r.stdout[i + 2] > 230) { const p = i / 3; sx += p % W; sy += Math.floor(p / W); n++; }
    return n ? [sx / n, sy / n] : null;
  };
  const before = frame(0.5), zoomed = frame(3.0);
  assert.ok(Math.abs(before[0] - 500) < 2 && Math.abs(before[1] - 100) < 2, 'unzoomed before the click: ' + before);
  // zoom 1.8, window x [284.4..640] (clamped), y [0..200]: marker at ((500-284.4)*1.8, 100*1.8) = (388, 180)
  assert.ok(Math.abs(zoomed[0] - 388) < 4 && Math.abs(zoomed[1] - 180) < 4, 'zoomed marker position: ' + zoomed);
});

test('srt: build, parse, normalise overlaps and clip to a trim', () => {
  const segs = [{ start: 0.5, end: 3, text: 'שלום עולם' }, { start: 2.5, end: 5, text: 'Second line' }, { start: 9, end: 11, text: 'late' }];
  const n = SRT.normalize(segs);
  assert.ok(n[0].end <= n[1].start);
  const text = SRT.toSrt(segs);
  assert.match(text, /00:00:00,500 --> /);
  const back = SRT.parseSrt(text);
  assert.strictEqual(back.length, 3);
  assert.strictEqual(back[0].text, 'שלום עולם');
  const clip = SRT.forClip(n, 2, 10, 2);
  // all three cues touch [2,10]; the first one starts before the cut so it begins at 0 and is shortened; speed 2 halves times
  assert.strictEqual(clip.length, 3);
  assert.strictEqual(clip[0].start, 0);
  assert.ok(Math.abs(clip[0].end - (n[0].end - 2) / 2) < 1e-9 && clip.every(c => c.end > c.start));
  assert.strictEqual(SRT.forClip(n, 6, 8, 1).length, 0);
  assert.strictEqual(SRT.fmt(3725.5), '01:02:05,500');
});

test('video-args: trim, speed, crop and audio tempo chain', () => {
  assert.strictEqual(VA.atempoChain(1.5), 'atempo=1.5');
  assert.strictEqual(VA.atempoChain(4), 'atempo=2,atempo=2');
  assert.strictEqual(VA.atempoChain(0.25), 'atempo=0.5,atempo=0.5');
  const r = VA.build({ input: 'in.mp4', output: 'out.mp4', duration: 20, width: 1280, height: 720, hasAudio: true, trim: { start: 2, end: 12 }, speed: 2, crop: { x: 10, y: 20, w: 801, h: 451 } });
  assert.deepStrictEqual(r.args.slice(0, 5), ['-ss', '2', '-t', '10', '-i']);
  assert.match(r.vf, /^crop=800:450:10:20,setpts=PTS\/2,scale=/);
  assert.ok(r.args.includes('atempo=2'));
  assert.strictEqual(r.outDuration, 5);
  const m = VA.build({ input: 'in.mp4', output: 'out.mp4', duration: 20, width: 1280, height: 720, hasAudio: true, mute: true });
  assert.ok(m.args.includes('-an'));
});

test('video-args: a full edit (trim + speed + crop + zoom) encodes with ffmpeg', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-va-'));
  const src = path.join(dir, 'src.mp4');
  assert.strictEqual(run(['-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=15:duration=8', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=8', '-shortest', '-pix_fmt', 'yuv420p', src]).status, 0);
  const keys = AZ.shiftKeys(AZ.computeKeys({ ...ev, duration: 8, clicks: [{ t: 3, x: 400, y: 150 }] }), 1, 7);
  const srtFile = path.join(dir, 's.srt');
  fs.writeFileSync(srtFile, SRT.toSrt([{ start: 0.2, end: 2, text: 'Hello' }]));
  const out = path.join(dir, 'out.mp4');
  const b = VA.build({ input: src, output: out, duration: 8, width: 640, height: 360, hasAudio: true, trim: { start: 1, end: 7 }, speed: 1.5, crop: { x: 0, y: 0, w: 600, h: 340 }, zoomKeys: keys, subtitleFile: 's.srt' });
  const r = run(b.args, dir);
  assert.strictEqual(r.status, 0, r.stderr.split('\n').slice(-8).join('\n'));
  const info = spawnSync(ffmpeg, ['-hide_banner', '-i', out], { encoding: 'utf8' }).stderr;
  assert.match(info, /600x340/);
  const d = /Duration: 00:00:0?(\d+(?:\.\d+)?)/.exec(info);
  assert.ok(d && Math.abs(Number(d[1]) - 4) < 0.6, 'duration ~ 6s / 1.5 = 4s, got ' + (d && d[1]));
});
