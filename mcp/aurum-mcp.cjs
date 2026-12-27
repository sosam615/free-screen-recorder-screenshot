#!/usr/bin/env node
// Aurum MCP server (stdio). Lets Claude take screenshots, record the screen, OCR, redact, edit video and search the library.
// It does not do any of that itself: it talks to the running Aurum app over its local control API
// (127.0.0.1, random token in %APPDATA%\Aurum\control.json) and starts Aurum when it is not running.
// The tool list is not hard-coded here: it is whatever the app's feature registry exposes, so new features appear automatically.
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');

const userData = process.env.AURUM_USERDATA || path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Aurum');
const controlFile = path.join(userData, 'control.json');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
function readControl() {
  try { const c = JSON.parse(fs.readFileSync(controlFile, 'utf8')); return alive(c.pid) ? c : null; } catch { return null; }
}

function findApp() {
  if (process.env.AURUM_EXE && fs.existsSync(process.env.AURUM_EXE)) return { exe: process.env.AURUM_EXE, args: ['--hidden'] };
  const local = process.env.LOCALAPPDATA || '';
  for (const p of [path.join(local, 'Programs', 'Aurum', 'Aurum.exe'), 'C:\\Program Files\\Aurum\\Aurum.exe']) if (fs.existsSync(p)) return { exe: p, args: ['--hidden'] };
  // development checkout: <repo>/mcp/aurum-mcp.cjs next to <repo>/node_modules/electron
  for (const repo of [path.join(__dirname, '..'), path.join(__dirname, '..', '..')]) {   // source file, or the bundle in mcp/dist
    const electron = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe');
    if (fs.existsSync(electron) && fs.existsSync(path.join(repo, 'main.js'))) return { exe: electron, args: [repo, '--hidden'] };
  }
  return null;
}

async function ensureRunning() {
  let c = readControl();
  if (c) return c;
  const app = findApp();
  if (!app) throw new Error('Aurum is not running and could not be found. Start Aurum, or set AURUM_EXE to its path.');
  spawn(app.exe, app.args, { detached: true, stdio: 'ignore', windowsHide: false }).unref();
  for (let i = 0; i < 80; i++) { await sleep(250); c = readControl(); if (c) { await sleep(400); return c; } }
  throw new Error('Aurum was started but did not become ready in 20 seconds.');
}

function request(c, method, url, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: c.port, path: url, method, headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' } }, res => {
      let b = ''; res.on('data', d => (b += d));
      res.on('end', () => { try { const j = JSON.parse(b); if (res.statusCode >= 400) reject(new Error(j.error || 'HTTP ' + res.statusCode)); else resolve(j); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}
async function api(method, url, body) {
  let c = await ensureRunning();
  try { return await request(c, method, url, body); }
  catch (e) { if (/ECONNREFUSED|ECONNRESET/.test(String(e.code || e.message))) { try { fs.unlinkSync(controlFile); } catch { /* stale */ } c = await ensureRunning(); return request(c, method, url, body); } throw e; }
}

/** The registry describes parameters as { name: { type, enum, description } }; turn that into zod. */
function toZod(def) {
  let s;
  if (def.enum) s = z.enum(def.enum);
  else if (def.type === 'number') s = z.number();
  else if (def.type === 'boolean') s = z.boolean();
  else if (def.type === 'array') s = z.array(def.items && def.items.enum ? z.enum(def.items.enum) : z.any());
  else if (def.type === 'object') s = z.record(z.any());
  else s = z.string();
  return (def.description ? s.describe(def.description) : s).optional();
}

function toContent(result) {
  const out = [];
  if (result && typeof result === 'object' && typeof result.png === 'string') {
    const { png, ...rest } = result;
    out.push({ type: 'text', text: JSON.stringify(rest, null, 2) });
    out.push({ type: 'image', data: png, mimeType: 'image/png' });
  } else out.push({ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result, null, 2) });
  return out;
}

async function main() {
  const server = new McpServer({ name: 'aurum', version: '1.0.0' });
  // Tools are read from the app on start. If the app is not up yet we start it so the list is complete.
  const tools = (await api('GET', '/tools'));
  for (const t of tools) {
    const shape = {};
    for (const [k, def] of Object.entries(t.schema || {})) shape[k] = toZod(def);
    server.tool(t.name, t.description, shape, async args => {
      try { const r = await api('POST', '/call', { name: t.name, args }); return { content: toContent(r.result) }; }
      catch (e) { return { isError: true, content: [{ type: 'text', text: String(e.message || e) }] }; }
    });
  }
  await server.connect(new StdioServerTransport());
}

main().catch(e => { process.stderr.write('aurum-mcp: ' + (e && e.stack || e) + '\n'); process.exit(1); });
