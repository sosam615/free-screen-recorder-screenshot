// Pin a picture on top of everything (opacity, click-through, resize), plus the clipboard pin.
const { BrowserWindow, clipboard, screen } = require('electron');
const S = require('../../main/services');

const t = (he, en) => ({ he, en });
const win = evt => BrowserWindow.fromWebContents(evt.sender);

module.exports = {
  id: 'pin',
  group: 'tools',
  title: t('הצמדה למסך', 'Pin to screen'),
  commands: [{
    id: 'pin.clipboard', title: t('הצמד תמונה מהלוח', 'Pin clipboard image'), icon: 'pin', hotkey: 'Control+Shift+P',
    async run() {
      const img = await S.readClipboardImage();
      if (!img) { S.showToast({ kind: 'error', text: 'Clipboard has no image' }); return null; }
      const shot = S.newShot(img, { mode: 'pin' });
      S.pinImage(shot.id); return shot.id;
    }
  }],
  rpc: {
    close(_a, evt) { const w = win(evt); if (w) w.close(); return true; },
    opacity({ value }, evt) { const w = win(evt); if (w) w.setOpacity(Math.max(0.1, Math.min(1, value))); return true; },
    clickThrough({ on }, evt) { const w = win(evt); if (w) w.setIgnoreMouseEvents(!!on, { forward: true }); return true; },
    ignore({ on }, evt) { const w = win(evt); if (w) w.setIgnoreMouseEvents(!!on, { forward: true }); return true; },
    zoom({ factor }, evt) {
      const w = win(evt); if (!w) return false;
      const b = w.getBounds();
      const wa = screen.getDisplayMatching(b).workArea;
      const nw = Math.max(60, Math.min(wa.width, Math.round(b.width * factor))), nh = Math.max(40, Math.round(b.height * nw / b.width));
      w.setBounds({ x: Math.round(b.x - (nw - b.width) / 2), y: Math.round(b.y - (nh - b.height) / 2), width: nw, height: nh });
      return true;
    },
    info({ shot }) { const s = S.getShot(shot); return s ? { w: s.w, h: s.h } : null; }
  }
};
