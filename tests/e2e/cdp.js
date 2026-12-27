// Minimal Chrome DevTools Protocol client for driving the running app in tests (Node 24 has WebSocket built in).
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ROOT = path.join(__dirname, '..', '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function getJSON(url) {
  return new Promise((res, rej) => http.get(url, r => { let b = ''; r.on('data', d => (b += d)); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej));
}

async function launch({ port = 9333, args = [], env = {}, settings = null } = {}) {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-test-'));
  // tests never write into the real Pictures / Videos folders
  fs.writeFileSync(path.join(userData, 'settings.json'), JSON.stringify({ saveDir: path.join(userData, 'pics'), recordDir: path.join(userData, 'vids'), ...(settings || {}) }));
  // AURUM_TEST_EXE = test the packaged app (dist/win-unpacked/Aurum.exe) instead of the source tree
  const packaged = process.env.AURUM_TEST_EXE;
  const electron = packaged || require(path.join(ROOT, 'node_modules', 'electron'));
  const child = spawn(electron, [...(packaged ? [] : [ROOT]), `--remote-debugging-port=${port}`, ...args], { env: { ...process.env, AURUM_USERDATA: userData, ELECTRON_ENABLE_LOGGING: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', d => (log += d)); child.stderr.on('data', d => (log += d));
  for (let i = 0; i < 80; i++) { try { await getJSON(`http://127.0.0.1:${port}/json/version`); break; } catch { await sleep(250); } }
  return { child, port, userData, get log() { return log; }, kill() { try { child.kill(); } catch { /* gone */ } } };
}

async function targets(port) { return (await getJSON(`http://127.0.0.1:${port}/json`)).filter(t => t.type === 'page'); }

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const events = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); } else if (d.method) events.push(d); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const api = {
    send, events, close: () => ws.close(),
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text); return r.result.value; },
    async shot(file) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; }
  };
  await send('Runtime.enable'); await send('Page.enable');
  return api;
}

async function page(port, match, timeout = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const t = (await targets(port)).find(x => x.url.includes(match));
    if (t) return connect(t.webSocketDebuggerUrl);
    await sleep(250);
  }
  throw new Error('no page matching ' + match);
}

/** Talk to the app's local control API (what the MCP server uses). */
async function control(userData) {
  let info;
  for (let i = 0; i < 40; i++) { try { info = JSON.parse(fs.readFileSync(path.join(userData, 'control.json'), 'utf8')); break; } catch { await sleep(250); } }
  if (!info) throw new Error('control.json never appeared');
  const call = (method, url, body) => new Promise((res, rej) => {
    const req = http.request({ host: '127.0.0.1', port: info.port, path: url, method, headers: { Authorization: 'Bearer ' + info.token, 'Content-Type': 'application/json' } }, r => { let b = ''; r.on('data', d => (b += d)); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); });
    req.on('error', rej); if (body) req.write(JSON.stringify(body)); req.end();
  });
  return { tools: () => call('GET', '/tools'), tool: async (name, args) => { const r = await call('POST', '/call', { name, args }); if (r.error) throw new Error(r.error); return r.result; }, run: (command, args) => call('POST', '/run', { command, args }), info };
}

module.exports = { launch, page, targets, connect, sleep, control, ROOT };
