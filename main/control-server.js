// Local control API for the MCP server (and any script): 127.0.0.1 only, random token in userData/control.json.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const registry = require('./registry');

let server = null;
let token = '';

function start({ run }) {
  token = crypto.randomBytes(24).toString('hex');
  server = http.createServer(async (req, res) => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.headers.authorization !== 'Bearer ' + token) return send(401, { error: 'unauthorized' });
    if (req.method === 'GET' && req.url === '/tools') {
      return send(200, registry.listMcp().map(t => ({ name: t.name, description: t.description, schema: t.schema })));
    }
    if (req.method === 'GET' && req.url === '/commands') {
      return send(200, registry.listCommands().map(c => ({ id: c.id, title: c.title, group: c.group })));
    }
    if (req.method === 'POST' && (req.url === '/call' || req.url === '/run')) {
      let body = '';
      req.on('data', d => { body += d; if (body.length > 20e6) req.destroy(); });
      req.on('end', async () => {
        try {
          const j = JSON.parse(body || '{}');
          if (req.url === '/run') { await run(j.command, j.args); return send(200, { ok: true }); }
          const tool = registry.listMcp().find(t => t.name === j.name);
          if (!tool) return send(404, { error: 'unknown tool ' + j.name });
          return send(200, { result: await tool.run(j.args || {}) });
        } catch (e) { return send(500, { error: String(e && e.message || e) }); }
      });
      return;
    }
    send(404, { error: 'not found' });
  });
  server.listen(0, '127.0.0.1', () => {
    const info = { port: server.address().port, token, pid: process.pid, started: Date.now() };
    fs.writeFileSync(path.join(store.dir, 'control.json'), JSON.stringify(info));
  });
  server.on('error', e => console.error('[aurum] control server', e));
}

function stop() {
  if (server) server.close();
  try { fs.unlinkSync(path.join(store.dir, 'control.json')); } catch { /* ignore */ }
}

module.exports = { start, stop };
