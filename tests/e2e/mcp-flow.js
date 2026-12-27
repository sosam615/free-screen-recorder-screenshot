// Drive Aurum exactly like Claude does: through the stdio MCP server, using the official MCP client.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');
const { launch, control, sleep, ROOT } = require('./cdp');

const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) process.exitCode = 1; };
const bundle = process.argv[2] === 'source' ? path.join(ROOT, 'mcp', 'aurum-mcp.cjs') : path.join(ROOT, 'mcp', 'dist', 'aurum-mcp.cjs');

async function client(userData) {
  const transport = new StdioClientTransport({ command: process.execPath, args: [bundle], env: { ...process.env, AURUM_USERDATA: userData } });
  const c = new Client({ name: 'aurum-test', version: '1.0.0' });
  await c.connect(transport);
  return c;
}

(async () => {
  console.log('MCP server:', bundle);
  // 1) the app is already running
  const app = await launch({ args: ['--hidden'] });
  let c;
  try {
    await control(app.userData);
    c = await client(app.userData);
    const list = await c.listTools();
    const names = list.tools.map(t => t.name);
    ok('tools exposed over MCP', names.length >= 14, `${names.length}: ${names.join(', ')}`);
    for (const n of ['aurum_capture', 'aurum_record_start', 'aurum_record_stop', 'aurum_ocr', 'aurum_redact', 'aurum_video_export', 'aurum_history', 'aurum_list_windows']) ok('has ' + n, names.includes(n));
    const cap = list.tools.find(t => t.name === 'aurum_capture');
    ok('capture schema has a mode enum', JSON.stringify(cap.inputSchema).includes('"enum"') && JSON.stringify(cap.inputSchema).includes('window'));

    const st = await c.callTool({ name: 'aurum_status', arguments: {} });
    ok('status', JSON.parse(st.content[0].text).running === true);
    const shot = await c.callTool({ name: 'aurum_capture', arguments: { mode: 'screen' } });
    const img = shot.content.find(x => x.type === 'image');
    const meta = JSON.parse(shot.content.find(x => x.type === 'text').text);
    ok('capture returns an image Claude can see', !!img && img.mimeType === 'image/png' && img.data.length > 20000, `${meta.width}x${meta.height}, ${img && img.data.length} b64 chars`);
    ok('capture saved a file', fs.existsSync(meta.file), meta.file);

    const ocr = await c.callTool({ name: 'aurum_ocr', arguments: { file: meta.file } });
    const o = JSON.parse(ocr.content[0].text);
    ok('OCR through MCP finds words on a real screen', o.words.length > 5, `${o.words.length} words; first: ${o.text.slice(0, 60).replace(/\s+/g, ' ')}`);

    const red = await c.callTool({ name: 'aurum_redact', arguments: { file: meta.file } });
    const r = JSON.parse(red.content[0].text);
    ok('redact writes a new file', fs.existsSync(r.file) && r.file.includes('(redacted)'), `${r.found.length} items covered`);

    const hist = await c.callTool({ name: 'aurum_history', arguments: { limit: 5 } });
    ok('history lists the capture', JSON.parse(hist.content[0].text).length >= 1);

    const bad = await c.callTool({ name: 'aurum_capture', arguments: { mode: 'window', window: 'no-such-window-xyz' } });
    ok('errors come back as isError, not a crash', bad.isError === true, bad.content[0].text);
    await c.close(); c = null;
  } catch (e) { console.error('MCP E2E FAILED', e); process.exitCode = 1; }
  finally { if (c) await c.close().catch(() => {}); app.kill(); }

  // 2) the app is NOT running: the MCP server must start it
  await sleep(1500);
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-mcp-cold-'));
  let c2;
  try {
    c2 = await client(ud);
    const t0 = Date.now();
    const st = await c2.callTool({ name: 'aurum_status', arguments: {} });
    ok('MCP starts Aurum when it is not running', JSON.parse(st.content[0].text).running === true, `${Date.now() - t0} ms`);
    const info = JSON.parse(fs.readFileSync(path.join(ud, 'control.json'), 'utf8'));
    await c2.close(); c2 = null;
    try { process.kill(info.pid); } catch { /* gone */ }
  } catch (e) { console.error('COLD START FAILED', e); process.exitCode = 1; }
  finally { if (c2) await c2.close().catch(() => {}); }
})();
