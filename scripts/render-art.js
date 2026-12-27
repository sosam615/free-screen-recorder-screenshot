// Renders build/logo.svg into build/icon.png (512) and a multi-size build/icon.ico. Run: npx electron scripts/render-art.js
// Draws through a <canvas> inside a hidden page, so no screen capture (and no GPU path) is involved.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

setTimeout(() => { console.error('render-art timed out'); process.exit(2); }, 60000).unref();
process.on('unhandledRejection', e => { console.error('render-art failed', e); process.exit(1); });

app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(__dirname, '..', 'build', 'logo.svg'), 'utf8');
  const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
  const win = new BrowserWindow({ show: false, width: 600, height: 600, webPreferences: { backgroundThrottling: false } });
  await win.loadURL('data:text/html;charset=utf-8,<html><body></body></html>');
  const b64 = Buffer.from(svg).toString('base64');
  const out = await win.webContents.executeJavaScript(`(async () => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;base64,${b64}'; });
    const res = {};
    for (const s of ${JSON.stringify(sizes)}) {
      const c = document.createElement('canvas'); c.width = s; c.height = s;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, s, s);
      res[s] = c.toDataURL('image/png').split(',')[1];
    }
    return res;
  })()`);
  const pngs = {};
  for (const s of sizes) pngs[s] = Buffer.from(out[s], 'base64');
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.png'), pngs[512]);
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'logo-256.png'), pngs[256]);
  // ICO with embedded PNGs (Vista and later)
  const list = [16, 24, 32, 48, 64, 128, 256];
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(list.length, 4);
  let offset = 6 + list.length * 16;
  const dir = [], data = [];
  for (const s of list) {
    const e = Buffer.alloc(16);
    e[0] = s === 256 ? 0 : s; e[1] = s === 256 ? 0 : s; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(pngs[s].length, 8); e.writeUInt32LE(offset, 12);
    offset += pngs[s].length; dir.push(e); data.push(pngs[s]);
  }
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.ico'), Buffer.concat([head, ...dir, ...data]));
  console.log('art ready');
  app.quit();
});
