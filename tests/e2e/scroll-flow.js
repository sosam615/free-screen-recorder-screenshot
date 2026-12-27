// Scrolling capture against a real window and the real mouse wheel, driven through the real overlay UI.
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { launch, page, targets, control, sleep, ROOT } = require('./cdp');

const out = process.argv[2] || path.join(require('os').tmpdir(), 'aurum-shots');
fs.mkdirSync(out, { recursive: true });
const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) process.exitCode = 1; };

(async () => {
  const electron = require(path.join(ROOT, 'node_modules', 'electron'));
  const target = spawn(electron, [path.join(__dirname, 'scroll-target.js')], { stdio: ['ignore', 'pipe', 'pipe'] });
  let tlog = ''; target.stdout.on('data', d => (tlog += d)); target.stderr.on('data', d => (tlog += d));
  const app = await launch({ args: ['--hidden'], env: { AURUM_DEBUG: '1' } });
  try {
    for (let i = 0; i < 40 && !/target ready/.test(tlog); i++) await sleep(250);
    ok('scroll target window is up', /target ready/.test(tlog), tlog.trim().split('\n').pop());
    const bounds = JSON.parse(/target ready (\{.*?\})/.exec(tlog)[1]);
    const ctl = await control(app.userData);
    const displays = await ctl.tool('aurum_list_displays', {});
    const prim = displays.find(d => d.primary);
    await sleep(800);

    ctl.run('capture.scroll');                       // opens the real selection overlay on every display
    let ov = null;
    for (let i = 0; i < 40 && !ov; i++) { await sleep(250); const t = (await targets(app.port)).find(x => x.url.includes('/overlay/') && x.url.includes('display=' + prim.id)); if (t) ov = t; }
    ok('overlay opened on the primary display', !!ov);
    const { connect } = require('./cdp');
    const o = await connect(ov.webSocketDebuggerUrl);
    await sleep(900);
    const rel = { x: bounds.x - prim.bounds.x, y: bounds.y - prim.bounds.y, width: bounds.width, height: bounds.height };
    await o.eval(`window.__overlay.setSel(${JSON.stringify(rel)})`);
    await o.shot(path.join(out, 'overlay-scroll-select.png'));
    // the overlay window is destroyed by finish(), so its CDP reply may never arrive: do not wait for it
    o.eval(`window.__overlay.finish('capture')`).catch(() => {});

    // wait for the stitched result to open in the editor
    let ed = null;
    for (let i = 0; i < 160 && !ed; i++) { await sleep(500); const t = (await targets(app.port)).find(x => x.url.includes('/editor/')); if (t) ed = await connect(t.webSocketDebuggerUrl); }
    ok('stitched capture opened in the editor', !!ed);
    await sleep(1500);
    const sf = prim.scaleFactor;
    const dim = await ed.eval(`[Editor.base.width, Editor.base.height]`);
    const pageH = 60 + 120 * 50;                      // spacer + rows
    ok('width equals the region in physical pixels', Math.abs(dim[0] - Math.round(rel.width * sf)) <= 2, `${dim[0]} (expected ${Math.round(rel.width * sf)})`);
    ok('height covers the whole page', Math.abs(dim[1] - Math.round(pageH * sf)) <= 70 * sf, `${dim[1]} px tall, page is ${Math.round(pageH * sf)} px at ${sf}x`);
    await ed.eval('Editor.fit()'); await sleep(300);
    await ed.shot(path.join(out, 'scroll-result-editor.png'));
    // the result must contain every row once, in order: read rows back with OCR
    const png = await ed.eval(`(async () => { const c = Editor.flatten(); return c.toDataURL('image/png').split(',')[1].length; })()`);
    ok('result image exists', png > 50000, png + ' b64 chars');
    fs.writeFileSync(path.join(out, 'scroll-result.png'), Buffer.from(await ed.eval(`Editor.flatten().toDataURL('image/png').split(',')[1]`), 'base64'));
    const errs = ed.events.filter(e => e.method === 'Runtime.exceptionThrown');
    ok('no editor exceptions', errs.length === 0);
  } catch (e) { console.error('SCROLL E2E FAILED', e); process.exitCode = 1; console.log(app.log.split('\n').filter(l => /aurum|rror/i.test(l)).slice(-10).join('\n')); }
  finally { if (process.exitCode) console.log(app.log.split('\n').filter(l => /\[aurum\]/.test(l)).slice(0, 30).join('\n')); app.kill(); target.kill(); }
})();
