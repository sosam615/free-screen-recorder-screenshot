// A hidden window that runs browser-only engines (OCR with tesseract.js) for the main process and the MCP server.
const { BrowserWindow } = require('electron');
const S = require('./services');

let win = null, ready = null, seq = 0;
const pending = new Map();

function ensure() {
  if (win && !win.isDestroyed()) return ready;
  win = new BrowserWindow({ show: false, webPreferences: { preload: S.PRELOAD, contextIsolation: true, backgroundThrottling: false } });
  S.track(win);
  win.on('closed', () => { win = null; ready = null; for (const [, p] of pending) p.reject(new Error('worker closed')); pending.clear(); });
  win.loadURL('app://bundle/renderer/worker/index.html');
  ready = new Promise(r => win.webContents.once('did-finish-load', r));
  return ready;
}

/** job: 'ocr' { shot, langs } -> { text, words, lines } */
async function run(job, payload, timeoutMs = 120000) {
  await ensure();
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { pending.delete(id); reject(new Error(job + ' timed out')); }, timeoutMs);
    pending.set(id, { resolve: v => { clearTimeout(t); resolve(v); }, reject: e => { clearTimeout(t); reject(e); } });
    win.webContents.send('ev', 'worker.job', { id, job, payload });
  });
}

const rpc = {
  result({ id, ok, value, error }) {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    if (ok) p.resolve(value); else p.reject(new Error(error || 'worker error'));
  }
};

module.exports = { run, rpc };
