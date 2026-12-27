// Run against the PACKAGED app (AURUM_TEST_EXE): asar serving, unpacked native modules, ffmpeg, OCR assets, MCP bundle.
const path = require('path');
const fs = require('fs');
const { launch, page, control, sleep } = require('./cdp');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');

const exe = process.env.AURUM_TEST_EXE;
const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) process.exitCode = 1; };
if (!exe || !fs.existsSync(exe)) { console.error('set AURUM_TEST_EXE to dist\\win-unpacked\\Aurum.exe'); process.exit(2); }

(async () => {
  const app = await launch({ args: ['--hidden'], settings: { record: { countdown: 0, fps: 30, format: 'mp4', audioSystem: true, audioMic: false, clicks: true, keys: true, cursor: true, quality: 'medium' } } });
  let mc;
  try {
    const ctl = await control(app.userData);
    const wins = await ctl.tool('aurum_list_windows', {});
    ok('packaged: koffi window list works', wins.length >= 1, `${wins.length} windows`);
    const cap = await ctl.tool('aurum_capture', { mode: 'screen' });
    ok('packaged: capture', cap.width > 800 && fs.existsSync(cap.file));
    const o = await ctl.tool('aurum_ocr', { file: cap.file });
    ok('packaged: OCR assets bundled and working', o.words.length > 5, `${o.words.length} words`);
    const started = await ctl.tool('aurum_record_start', { mode: 'region', x: 50, y: 50, width: 640, height: 360, format: 'mp4' });
    await sleep(2500);
    const r = await ctl.tool('aurum_record_stop', {});
    ok('packaged: ffmpeg recording', started.started && r.bytes > 3000 && /\.mp4$/.test(r.file), `${r.bytes} bytes`);
    // the hub UI loads from app.asar over app://
    await ctl.run('app.hub');                         // the app was started hidden, so open the main window
    const h = await page(app.port, '/hub/');
    await sleep(1500);
    ok('packaged: hub renders from asar', await h.eval(`document.querySelectorAll('.tile').length`) >= 20);
    const info = await h.eval(`window.aurum.call('app.sys.info')`);
    ok('packaged: MCP bundle path is the unpacked one', /app\.asar\.unpacked/.test(info.mcp) && fs.existsSync(info.mcp), info.mcp);
    ok('packaged: ffmpeg path is unpacked', /app\.asar\.unpacked/.test(info.ffmpeg) && fs.existsSync(info.ffmpeg));
    // the shipped MCP bundle must work with plain node, no node_modules around it
    const transport = new StdioClientTransport({ command: process.execPath, args: [info.mcp], env: { ...process.env, AURUM_USERDATA: app.userData } });
    mc = new Client({ name: 't', version: '1' }); await mc.connect(transport);
    const tools = await mc.listTools();
    ok('packaged: shipped MCP bundle lists tools', tools.tools.length >= 14, `${tools.tools.length} tools`);
    ok('packaged: skill file shipped', fs.existsSync(info.skill));
    h.close();
  } catch (e) { console.error('PACKAGED E2E FAILED', e); process.exitCode = 1; console.log(app.log.split('\n').filter(l => /aurum|rror/i.test(l)).slice(-12).join('\n')); }
  finally { if (mc) await mc.close().catch(() => {}); app.kill(); }
})();
