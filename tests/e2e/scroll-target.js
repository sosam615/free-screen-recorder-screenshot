// A frameless window with a tall page (sticky header, 120 uniquely coloured rows), parked at a known place on the primary display.
// Used to test scrolling capture against real pixels and a real mouse wheel. Run: electron tests/e2e/scroll-target.js
const { app, BrowserWindow, screen } = require('electron');
const path = require('path');
const os = require('os');

app.setPath('userData', path.join(os.tmpdir(), 'aurum-scroll-target'));
app.whenReady().then(() => {
  const wa = screen.getPrimaryDisplay().workArea;
  const win = new BrowserWindow({ x: wa.x + 60, y: wa.y + 60, width: 800, height: 600, frame: false, resizable: false, alwaysOnTop: true, show: true, webPreferences: { backgroundThrottling: false } });
  const rows = Array.from({ length: 120 }, (_, i) => `<div class="r" style="background:hsl(${(i * 47) % 360},55%,${i % 2 ? 32 : 40}%)"><b>ROW ${String(i + 1).padStart(4, '0')}</b><span>${'■'.repeat((i * 7) % 23 + 3)}</span></div>`).join('');
  win.setAlwaysOnTop(true, 'screen-saver');     // above everything else the machine is doing, so tests do not depend on focus
  const html = `<html><body style="margin:0;font:700 22px Segoe UI;color:#fff"><style>.r{height:50px;box-sizing:border-box;padding:10px 18px;display:flex;justify-content:space-between;border-bottom:1px solid #000}header{position:fixed;top:0;left:0;right:0;height:60px;background:#111;color:#e8b85a;display:flex;align-items:center;padding:0 18px;z-index:2}</style><header>STICKY HEADER</header><div style="height:60px"></div>${rows}</body></html>`;
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  win.webContents.on('did-finish-load', () => console.log('target ready', JSON.stringify(win.getBounds()), 'scale', screen.getPrimaryDisplay().scaleFactor));
});
