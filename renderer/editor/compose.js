/* Final composition: beautify (background, padding, shadow, rounded corners, window frame), watermark, PDF. */
(function () {
  const BGS = {
    aurum:  { label: 'Aurum',  paint: (c, w, h) => { const g = c.createRadialGradient(w * .3, h * .2, 0, w * .5, h * .5, Math.max(w, h) * .8); g.addColorStop(0, '#3a2810'); g.addColorStop(.45, '#14100b'); g.addColorStop(1, '#050507'); return g; }, sw: 'radial-gradient(circle at 30% 20%,#3a2810,#14100b 45%,#050507)' },
    gold:   { label: 'Gold',   paint: (c, w, h) => lin(c, w, h, ['#f6e7c1', '#e8b85a', '#a9742a']), sw: 'linear-gradient(135deg,#f6e7c1,#e8b85a,#a9742a)' },
    sunset: { label: 'Sunset', paint: (c, w, h) => lin(c, w, h, ['#ff9a8b', '#ff6a88', '#8e44ad']), sw: 'linear-gradient(135deg,#ff9a8b,#ff6a88,#8e44ad)' },
    ocean:  { label: 'Ocean',  paint: (c, w, h) => lin(c, w, h, ['#43cea2', '#185a9d']), sw: 'linear-gradient(135deg,#43cea2,#185a9d)' },
    forest: { label: 'Forest', paint: (c, w, h) => lin(c, w, h, ['#5a8f3d', '#1b3a2a']), sw: 'linear-gradient(135deg,#5a8f3d,#1b3a2a)' },
    violet: { label: 'Violet', paint: (c, w, h) => lin(c, w, h, ['#a18cd1', '#fbc2eb']), sw: 'linear-gradient(135deg,#a18cd1,#fbc2eb)' },
    mono:   { label: 'Mono',   paint: (c, w, h) => lin(c, w, h, ['#3a3a3c', '#111113']), sw: 'linear-gradient(135deg,#3a3a3c,#111113)' },
    snow:   { label: 'Snow',   paint: () => '#f2f2f7', sw: '#f2f2f7' },
    none:   { label: 'None',   paint: () => null, sw: 'repeating-conic-gradient(#555 0 25%,#333 0 50%) 0 0/10px 10px' }
  };
  function lin(c, w, h, stops) { const g = c.createLinearGradient(0, 0, w, h); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };

  /** o: { bg, color, padding, radius, shadow, frame } — sizes are for a 1000px-wide picture and scale with the image. */
  function beautify(src, o) {
    const s = Math.max(1, src.width / 1000);
    const pad = Math.round((o.padding || 0) * s), rad = Math.round((o.radius || 0) * s);
    const bar = o.frame === 'window' ? Math.round(34 * s) : o.frame === 'browser' ? Math.round(42 * s) : 0;
    const W = src.width + pad * 2, H = src.height + bar + pad * 2;
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const c = out.getContext('2d');
    const bg = o.bg === 'solid' ? o.color : (BGS[o.bg] || BGS.aurum).paint(c, W, H);
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); }
    const x = pad, y = pad, w = src.width, h = src.height + bar;
    if (o.shadow > 0) {
      c.save(); c.shadowColor = `rgba(0,0,0,${Math.min(.75, .25 + o.shadow / 160)})`; c.shadowBlur = o.shadow * s * 1.1; c.shadowOffsetY = o.shadow * s * .28;
      c.fillStyle = '#000'; rr(c, x, y, w, h, rad); c.fill(); c.restore();
    }
    c.save(); rr(c, x, y, w, h, rad); c.clip();
    if (bar) {
      c.fillStyle = o.frame === 'browser' ? '#26221c' : '#2a2620'; c.fillRect(x, y, w, bar);
      const dotR = 6 * s, cy = y + bar / 2;
      ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(x + (18 + i * 20) * s, cy, dotR, 0, 6.2832); c.fill(); });
      if (o.frame === 'browser') {
        const px = x + 90 * s, pw = w - 90 * s - 24 * s, ph = bar * .56;
        c.fillStyle = '#14110e'; rr(c, px, cy - ph / 2, pw, ph, ph / 2); c.fill();
        c.fillStyle = '#a89c86'; c.font = `${Math.round(13 * s)}px "Segoe UI", sans-serif`; c.textBaseline = 'middle'; c.fillText('aurum.app', px + 16 * s, cy + 1);
      }
    }
    c.drawImage(src, x, y + bar);
    c.restore();
    if (bar || o.bg === 'none') { c.save(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = Math.max(1, s); rr(c, x + .5, y + .5, w - 1, h - 1, rad); c.stroke(); c.restore(); }
    return out;
  }

  function watermark(canvas, o) {
    if (!o || !o.text) return canvas;
    const c = canvas.getContext('2d');
    const size = Math.max(14, Math.round(canvas.width * 0.022)), m = Math.round(size * 1.1);
    c.save(); c.globalAlpha = o.opacity == null ? .5 : o.opacity;
    c.font = `600 ${size}px "Segoe UI", sans-serif`; c.textBaseline = 'alphabetic';
    const w = c.measureText(o.text).width;
    const pos = o.pos || 'br';
    const x = pos.includes('l') ? m : pos === 'c' ? (canvas.width - w) / 2 : canvas.width - w - m;
    const y = pos.includes('t') ? m + size : pos === 'c' ? canvas.height / 2 : canvas.height - m;
    c.lineWidth = size / 6; c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineJoin = 'round'; c.strokeText(o.text, x, y);
    c.fillStyle = '#fff'; c.fillText(o.text, x, y);
    c.restore();
    return canvas;
  }

  /** One-page PDF holding a JPEG (the page is the picture's size at 96 dpi). */
  function pdfFromJpeg(jpeg, w, h) {
    const enc = new TextEncoder();
    const pw = (w * 0.75).toFixed(2), ph = (h * 0.75).toFixed(2);
    const parts = [], offsets = [];
    let len = 0;
    const push = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); len += u.length; };
    const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); if (typeof body === 'string') push(body); else body(); push('\nendobj\n'); };
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
    obj(4, () => { push(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); push(jpeg); push('\nendstream'); });
    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    const xref = len;
    push(`xref\n0 6\n0000000000 65535 f \n` + [1, 2, 3, 4, 5].map(n => String(offsets[n]).padStart(10, '0') + ' 00000 n \n').join(''));
    push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    const out = new Uint8Array(len); let p = 0; for (const b of parts) { out.set(b, p); p += b.length; }
    return out;
  }

  const toB64 = bytes => { let s = ''; const CH = 0x8000; for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH)); return btoa(s); };
  const blobB64 = async blob => toB64(new Uint8Array(await blob.arrayBuffer()));
  const toBlob = (canvas, type, q) => new Promise(res => canvas.toBlob(res, type, q));

  /** Encode a canvas: png | jpg | webp | pdf → { b64, ext, mime } */
  async function encode(canvas, fmt, quality = .92) {
    if (fmt === 'pdf') {
      // PDF has no alpha: flatten on white first
      const flat = document.createElement('canvas'); flat.width = canvas.width; flat.height = canvas.height;
      const c = flat.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, flat.width, flat.height); c.drawImage(canvas, 0, 0);
      const jpg = new Uint8Array(await (await toBlob(flat, 'image/jpeg', .95)).arrayBuffer());
      return { b64: toB64(pdfFromJpeg(jpg, flat.width, flat.height)), ext: 'pdf', mime: 'application/pdf' };
    }
    const map = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
    const mime = map[fmt] || 'image/png';
    let src = canvas;
    if (mime === 'image/jpeg') { src = document.createElement('canvas'); src.width = canvas.width; src.height = canvas.height; const c = src.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, src.width, src.height); c.drawImage(canvas, 0, 0); }
    const blob = await toBlob(src, mime, quality);
    return { b64: await blobB64(blob), ext: fmt === 'jpeg' ? 'jpg' : fmt, mime };
  }

  window.Compose = { BGS, beautify, watermark, encode, pdfFromJpeg, toB64 };
})();
