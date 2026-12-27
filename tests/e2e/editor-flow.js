// Capture a real region, open it in the editor, draw with every tool family, export all formats, OCR, redact.
const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { launch, page, control, sleep } = require('./cdp');

const out = process.argv[2] || path.join(require('os').tmpdir(), 'aurum-shots');
fs.mkdirSync(out, { recursive: true });
const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) process.exitCode = 1; };

(async () => {
  const app = await launch({ args: ['--hidden'] });
  try {
    const ctl = await control(app.userData);
    const tools = await ctl.tools();
    ok('MCP tools registered', tools.length >= 8, tools.map(t => t.name).join(','));

    const displays = await ctl.tool('aurum_list_displays', {});
    ok('displays listed', displays.length >= 1, JSON.stringify(displays.map(d => ({ w: d.pixels.width, h: d.pixels.height, sf: d.scaleFactor }))));
    const wins = await ctl.tool('aurum_list_windows', {});
    ok('windows listed through koffi', wins.length >= 1, `${wins.length} windows`);

    const cap = await ctl.tool('aurum_capture', { mode: 'region', x: 0, y: 0, width: 1100, height: 650, openEditor: true });
    ok('region capture saved', cap.file && fs.existsSync(cap.file) && cap.width === 1100 && cap.height === 650, `${cap.width}x${cap.height} ${cap.file}`);
    const full = await ctl.tool('aurum_capture', { mode: 'screen' });
    const d0 = displays.find(d => d.primary) || displays[0];
    ok('full screen is in physical pixels', full.width === d0.pixels.width && full.height === d0.pixels.height, `${full.width}x${full.height} expected ${d0.pixels.width}x${d0.pixels.height}`);

    const ed = await page(app.port, '/editor/');
    await sleep(1500);
    ok('editor loaded the capture', await ed.eval('Editor.base && Editor.base.width') === 1100);

    // synthesize real mouse input on the stage
    const send = (type, x, y, extra = {}) => ed.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
    const rect = await ed.eval(`(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.left, y: r.top, z: Editor.zoom }; })()`);
    const at = (ix, iy) => [rect.x + ix * rect.z, rect.y + iy * rect.z];
    async function drag(tool, a, b) {
      await ed.eval(`Editor.setTool('${tool}')`);
      const [x1, y1] = at(...a), [x2, y2] = at(...b);
      await send('mousePressed', x1, y1); for (let i = 1; i <= 6; i++) await send('mouseMoved', x1 + (x2 - x1) * i / 6, y1 + (y2 - y1) * i / 6); await send('mouseReleased', x2, y2);
    }
    await drag('rect', [60, 60], [320, 200]);
    await drag('ellipse', [360, 60], [560, 200]);
    await drag('arrow', [100, 300], [400, 260]);
    await drag('line', [100, 340], [400, 380]);
    await drag('pen', [450, 280], [700, 360]);
    await drag('marker', [450, 400], [800, 410]);
    await drag('blur', [600, 60], [800, 180]);
    await drag('pixel', [820, 60], [1000, 180]);
    await drag('redact', [820, 220], [1000, 270]);
    await drag('spot', [100, 450], [260, 560]);
    await drag('magnify', [300, 450], [420, 560]);
    await drag('bubble', [480, 470], [700, 560]);
    // finish the bubble text edit
    await sleep(200);
    await ed.eval(`(() => { const t = document.querySelector('#edit-host textarea'); if (t) { t.value = 'שלום Aurum'; t.dispatchEvent(new Event('input')); t.blur(); } })()`);
    // step numbers
    await ed.eval(`Editor.setTool('step')`);
    for (const [ix, iy] of [[900, 400], [940, 400], [980, 400]]) { const [x, y] = at(ix, iy); await send('mousePressed', x, y); await send('mouseReleased', x, y); }
    // text tool
    await ed.eval(`Editor.setTool('text')`);
    { const [x, y] = at(700, 600 - 40); await send('mousePressed', x, y); await send('mouseReleased', x, y); await sleep(150); await ed.eval(`(() => { const t = document.querySelector('#edit-host textarea'); t.value = 'Hello Aurum'; t.dispatchEvent(new Event('input')); t.blur(); })()`); }
    await sleep(300);

    const types = await ed.eval(`Editor.objects.map(o => o.type)`);
    for (const t of ['rect', 'ellipse', 'arrow', 'line', 'pen', 'marker', 'blur', 'pixel', 'redact', 'spot', 'magnify', 'bubble', 'step', 'text']) ok('tool created ' + t, types.includes(t));
    ok('three step numbers counted 1,2,3', JSON.stringify(await ed.eval(`Editor.objects.filter(o => o.type==='step').map(o => o.n)`)) === '[1,2,3]');
    await ed.eval(`Editor.setTool('select')`);
    await sleep(300);
    await ed.shot(path.join(out, 'editor-annotated.png'));

    // undo / redo
    const n0 = await ed.eval('Editor.objects.length');
    await ed.eval('document.getElementById("undo").click()'); await sleep(100);
    ok('undo removes the last object', await ed.eval('Editor.objects.length') === n0 - 1);
    await ed.eval('document.getElementById("redo").click()'); await sleep(100);
    ok('redo brings it back', await ed.eval('Editor.objects.length') === n0);

    // select + move through the real UI
    {
      const o = await ed.eval(`(() => { const r = Editor.objects.find(o => o.type === 'rect'); return { x: r.x, y: r.y, w: r.w, h: r.h }; })()`);
      const [x, y] = at(o.x, o.y + o.h / 2); const [x2, y2] = at(o.x + 30, o.y + o.h / 2 + 40);
      await send('mousePressed', x, y); await send('mouseMoved', x2, y2); await send('mouseReleased', x2, y2);
      const moved = await ed.eval(`(() => { const r = Editor.objects.find(o => o.type === 'rect'); return { x: r.x, y: r.y }; })()`);
      ok('select tool moves an object', Math.abs(moved.x - (o.x + 30)) < 2 && Math.abs(moved.y - (o.y + 40)) < 2, JSON.stringify(moved));
    }

    // exports in every format
    for (const fmt of ['png', 'jpg', 'webp', 'pdf']) {
      const r = await ed.eval(`(async () => { const e = await Compose.encode(Editor.renderFinal({ beautify: false, watermark: false }), '${fmt}'); return { ext: e.ext, head: atob(e.b64.slice(0, 16)).slice(0, 8), len: e.b64.length }; })()`);
      const sig = { png: '\x89PNG', jpg: '\xff\xd8', webp: 'RIFF', pdf: '%PDF' }[fmt];
      ok('export ' + fmt, r.head.startsWith(sig) && r.len > 1000, `${r.len} b64 chars`);
    }
    // beautify composes bigger output
    const bsz = await ed.eval(`(() => { Editor.beauty = { on: true, bg: 'aurum', color: '#000', padding: 64, radius: 14, shadow: 40, frame: 'window' }; const c = Editor.renderFinal({ beautify: true }); return [c.width, c.height, Editor.base.width, Editor.base.height]; })()`);
    ok('beautify adds padding and frame', bsz[0] > bsz[2] && bsz[1] > bsz[3], JSON.stringify(bsz));
    await ed.eval(`document.querySelector('[data-tab="beauty"]').click()`); await sleep(600);
    await ed.shot(path.join(out, 'editor-beautify.png'));
    await ed.eval(`document.querySelector('[data-tab="smart"]').click()`); await sleep(400);
    await ed.shot(path.join(out, 'editor-smart.png'));

    // crop
    await ed.eval(`Editor.beauty.on = false; Editor.setTool('crop')`);
    { const [x1, y1] = at(10, 10), [x2, y2] = at(510, 310); await send('mousePressed', x1, y1); await send('mouseMoved', x2, y2); await send('mouseReleased', x2, y2); await ed.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await ed.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); }
    await sleep(300);
    const sz = await ed.eval(`[Editor.base.width, Editor.base.height]`);
    ok('crop resizes the picture', sz[0] >= 495 && sz[0] <= 505 && sz[1] >= 295 && sz[1] <= 305, JSON.stringify(sz));
    await ed.eval(`Editor.setTool('select'); document.getElementById('a-save').click()`); await sleep(1200);
    const lib = await ctl.tool('aurum_history', { limit: 5 });
    ok('library lists the saved capture', lib.length >= 1, `${lib.length} items`);
    const saved = fs.statSync(lib[lib.length - 1].file);
    ok('saved file exists', saved.size > 1000, `${saved.size} bytes`);

    const errs = ed.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    ok('no console errors in the editor', errs.length === 0, errs.slice(0, 3).map(e => JSON.stringify(e.params).slice(0, 200)).join(' | '));
    ed.close();
  } catch (e) { console.error('E2E FAILED', e); process.exitCode = 1; }
  finally { app.kill(); }
})();
