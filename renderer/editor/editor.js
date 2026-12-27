(() => {
  const { $, $$, el, call, icon, flash, paintIcons } = UI;
  const shotId = UI.qs.get('shot'), libId = UI.qs.get('lib');

  I18N.add({
    e_undo: { he: 'בטל (Ctrl+Z)', en: 'Undo (Ctrl+Z)' }, e_redo: { he: 'חזור (Ctrl+Y)', en: 'Redo (Ctrl+Y)' }, e_export: { he: 'ייצוא', en: 'Export' },
    t_props: { he: 'כלי', en: 'Tool' }, t_beauty: { he: 'הייפוי', en: 'Beautify' }, t_smart: { he: 'חכם', en: 'Smart' },
    tool_select: { he: 'בחירה והזזה', en: 'Select & move' }, tool_crop: { he: 'חיתוך', en: 'Crop' }, tool_arrow: { he: 'חץ', en: 'Arrow' }, tool_line: { he: 'קו', en: 'Line' }, tool_rect: { he: 'מלבן', en: 'Rectangle' }, tool_ellipse: { he: 'אליפסה', en: 'Ellipse' },
    tool_text: { he: 'טקסט', en: 'Text' }, tool_marker: { he: 'מרקר', en: 'Highlighter' }, tool_pen: { he: 'עט', en: 'Pen' }, tool_step: { he: 'מספור שלבים', en: 'Step number' }, tool_bubble: { he: 'בועת הסבר', en: 'Callout' },
    tool_blur: { he: 'טשטוש', en: 'Blur' }, tool_pixel: { he: 'פיקסול', en: 'Pixelate' }, tool_redact: { he: 'הסתרה (שחור)', en: 'Redact (solid)' }, tool_spot: { he: 'זרקור', en: 'Spotlight' }, tool_magnify: { he: 'זכוכית מגדלת', en: 'Magnifier' }, tool_eyedrop: { he: 'דוגם צבע', en: 'Eyedropper' },
    p_color: { he: 'צבע', en: 'Colour' }, p_width: { he: 'עובי', en: 'Thickness' }, p_fill: { he: 'מילוי', en: 'Fill' }, p_size: { he: 'גודל', en: 'Size' }, p_opacity: { he: 'שקיפות', en: 'Opacity' }, p_blur: { he: 'עוצמת טשטוש', en: 'Blur strength' }, p_pixel: { he: 'גודל פיקסל', en: 'Pixel size' }, p_zoom: { he: 'הגדלה', en: 'Zoom' },
    fill_none: { he: 'ללא', en: 'None' }, fill_tint: { he: 'שקוף', en: 'Tint' }, fill_solid: { he: 'מלא', en: 'Solid' }, p_bold: { he: 'מודגש', en: 'Bold' }, p_bgtext: { he: 'רקע לטקסט', en: 'Text background' }, p_outline: { he: 'קו מתאר', en: 'Outline' },
    p_next: { he: 'המספר הבא', en: 'Next number' }, p_shape: { he: 'צורה', en: 'Shape' }, shape_rect: { he: 'מלבן', en: 'Rectangle' }, shape_ellipse: { he: 'עיגול', en: 'Circle' }, p_dash: { he: 'מקווקו', en: 'Dashed' },
    layers: { he: 'שכבות', en: 'Layers' }, transform: { he: 'המרה', en: 'Transform' }, rot_l: { he: 'סובב שמאלה', en: 'Rotate left' }, rot_r: { he: 'סובב ימינה', en: 'Rotate right' }, flip_h: { he: 'הפוך אופקית', en: 'Flip horizontal' }, flip_v: { he: 'הפוך אנכית', en: 'Flip vertical' },
    crop_apply: { he: 'החל חיתוך (Enter)', en: 'Apply crop (Enter)' }, crop_cancel: { he: 'בטל', en: 'Cancel' }, del: { he: 'מחק', en: 'Delete' }, dup: { he: 'שכפל', en: 'Duplicate' }, front: { he: 'הבא לחזית', en: 'Bring to front' }, back: { he: 'שלח אחורה', en: 'Send back' },
    h_select: { he: 'לחצו על עצם כדי לבחור, גררו להזזה. Delete מוחק.', en: 'Click an object to select, drag to move. Delete removes it.' }, h_draw: { he: 'גררו על התמונה. Esc חוזר לבחירה.', en: 'Drag on the picture. Esc returns to select.' }, h_text: { he: 'לחצו כדי להקליד. Ctrl+Enter מסיים.', en: 'Click to type. Ctrl+Enter finishes.' }, h_step: { he: 'לחצו להוספת מספר.', en: 'Click to add a number.' }, h_crop: { he: 'גררו אזור, Enter להחלה.', en: 'Drag an area, Enter to apply.' }, h_eyedrop: { he: 'לחצו כדי לדגום צבע לכלי.', en: 'Click to pick a colour for the tools.' },
    nm_arrow: { he: 'חץ', en: 'Arrow' }, nm_line: { he: 'קו', en: 'Line' }, nm_rect: { he: 'מלבן', en: 'Rectangle' }, nm_ellipse: { he: 'אליפסה', en: 'Ellipse' }, nm_text: { he: 'טקסט', en: 'Text' }, nm_marker: { he: 'מרקר', en: 'Highlighter' }, nm_pen: { he: 'עט', en: 'Pen' }, nm_step: { he: 'שלב', en: 'Step' }, nm_bubble: { he: 'בועה', en: 'Callout' }, nm_blur: { he: 'טשטוש', en: 'Blur' }, nm_pixel: { he: 'פיקסול', en: 'Pixelate' }, nm_redact: { he: 'הסתרה', en: 'Redact' }, nm_spot: { he: 'זרקור', en: 'Spotlight' }, nm_magnify: { he: 'מגדלת', en: 'Magnifier' }, nm_image: { he: 'תמונה', en: 'Image' },
    saved_ok: { he: 'נשמר', en: 'Saved' }, copied_ok: { he: 'הועתק ללוח', en: 'Copied to clipboard' }, exported: { he: 'יוצא', en: 'Exported' }, busy_save: { he: 'שומר…', en: 'Saving…' },
    fmt_png: { he: 'PNG', en: 'PNG' }, saveas: { he: 'שמור בשם…', en: 'Save as…' }
  });

  // ───────────────────────── model
  const E = window.Editor = {
    base: null, objects: [], assets: new Map(), selId: null, tool: 'select', zoom: 1, pan: { x: 0, y: 0 },
    stepN: 1, history: [], future: [], dirty: false, libItem: null, settings: null,
    style: { color: '#ff3b30', width: 5, fill: 0, size: 34, bold: true, bgText: false, outline: false, opacity: 1, blur: 14, pixel: 12, zoomLens: 2.2, shape: 'rect', dash: false },
    beauty: { on: false, bg: 'aurum', color: '#14100b', padding: 64, radius: 14, shadow: 40, frame: 'none' },
    wm: { on: false, text: '', opacity: .5, pos: 'br' },
    words: null, listeners: []
  };
  const onChange = f => E.listeners.push(f);
  const fire = () => E.listeners.forEach(f => f());
  let uid = 1;
  const newId = () => 'o' + (uid++);

  const cv = $('#cv'), ui = $('#ui'), stage = $('#stage');
  const ctx = cv.getContext('2d'), uctx = ui.getContext('2d');

  // ───────────────────────── drawing of objects
  const lum = hex => { const c = hex.replace('#', ''); const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16); return (r * 299 + g * 587 + b * 114) / 1000; };
  const contrast = hex => (lum(hex) > 150 ? '#14110e' : '#ffffff');
  const norm = o => { if (o.w < 0) { o.x += o.w; o.w = -o.w; } if (o.h < 0) { o.y += o.h; o.h = -o.h; } return o; };
  const hasRTL = s => /[֐-׿؀-ۿ]/.test(s);

  function fontOf(o) { return `${o.bold ? '700 ' : '400 '}${o.size}px "Segoe UI", "Heebo", Arial, sans-serif`; }
  function measureText(c, o) {
    c.save(); c.font = fontOf(o);
    const lines = String(o.text || '').split('\n');
    const lh = o.size * 1.25;
    const w = Math.max(8, ...lines.map(l => c.measureText(l).width));
    c.restore();
    return { lines, lh, w, h: lines.length * lh };
  }
  function drawLines(c, o, x, y, boxW, color) {
    const m = measureText(c, o);
    const rtl = hasRTL(o.text || '');
    c.font = fontOf(o); c.textBaseline = 'top'; c.direction = rtl ? 'rtl' : 'ltr'; c.textAlign = rtl ? 'right' : 'left';
    const tx = rtl ? x + boxW : x;
    m.lines.forEach((l, i) => {
      if (o.outline) { c.lineWidth = Math.max(3, o.size / 6); c.strokeStyle = contrast(color) === '#ffffff' ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.85)'; c.lineJoin = 'round'; c.strokeText(l, tx, y + i * m.lh); }
      c.fillStyle = color; c.fillText(l, tx, y + i * m.lh);
    });
  }

  function arrowPath(c, o) {
    const dx = o.x2 - o.x1, dy = o.y2 - o.y1, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, hl = Math.min(len * .9, Math.max(16, o.width * 4.6)), hw = hl * .46;
    const bx = o.x2 - ux * hl * .78, by = o.y2 - uy * hl * .78;
    c.lineCap = 'round'; c.lineWidth = o.width; c.strokeStyle = o.color; c.fillStyle = o.color;
    c.beginPath(); c.moveTo(o.x1, o.y1); c.lineTo(bx, by); c.stroke();
    c.beginPath(); c.moveTo(o.x2, o.y2); c.lineTo(o.x2 - ux * hl + uy * hw, o.y2 - uy * hl - ux * hw); c.lineTo(o.x2 - ux * hl - uy * hw, o.y2 - uy * hl + ux * hw); c.closePath(); c.fill();
  }

  function bubbleGeom(o) {
    // attach point of the tail on the box edge nearest to the tip
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    const dx = o.tx - cx, dy = o.ty - cy;
    const k = Math.min(Math.abs(o.w / 2 / (dx || 1e-6)), Math.abs(o.h / 2 / (dy || 1e-6)));
    const ax = cx + dx * Math.min(1, k) * .98, ay = cy + dy * Math.min(1, k) * .98;
    return { ax, ay };
  }

  function drawObj(c, o) {
    if (o.editing) return;
    c.save(); c.globalAlpha = o.opacity == null ? 1 : o.opacity;
    switch (o.type) {
      case 'arrow': arrowPath(c, o); break;
      case 'line': c.lineCap = 'round'; c.lineWidth = o.width; c.strokeStyle = o.color; if (o.dash) c.setLineDash([o.width * 2.4, o.width * 1.8]); c.beginPath(); c.moveTo(o.x1, o.y1); c.lineTo(o.x2, o.y2); c.stroke(); break;
      case 'rect': case 'ellipse': {
        c.lineWidth = o.width; c.strokeStyle = o.color; c.lineJoin = 'round'; if (o.dash) c.setLineDash([o.width * 2.4, o.width * 1.8]);
        c.beginPath();
        if (o.type === 'rect') c.roundRect(o.x, o.y, o.w, o.h, Math.min(o.w, o.h) * .05 + o.width * .6); else c.ellipse(o.x + o.w / 2, o.y + o.h / 2, Math.abs(o.w / 2), Math.abs(o.h / 2), 0, 0, 6.2832);
        if (o.fill === 1) { c.save(); c.globalAlpha *= .2; c.fillStyle = o.color; c.fill(); c.restore(); }
        if (o.fill === 2) { c.fillStyle = o.color; c.fill(); }
        c.stroke(); break;
      }
      case 'text': {
        const m = measureText(c, o); o.w = m.w; o.h = m.h;
        if (o.bgText) { const p = o.size * .28; c.fillStyle = contrast(o.color) === '#ffffff' ? 'rgba(0,0,0,.72)' : 'rgba(255,255,255,.88)'; c.beginPath(); c.roundRect(o.x - p, o.y - p * .6, m.w + p * 2, m.h + p * 1.2, p); c.fill(); }
        drawLines(c, o, o.x, o.y, m.w, o.color); break;
      }
      case 'marker': case 'pen': {
        const pts = o.pts; if (pts.length < 1) break;
        c.lineCap = o.type === 'marker' ? 'butt' : 'round'; c.lineJoin = 'round'; c.strokeStyle = o.color;
        c.lineWidth = o.type === 'marker' ? o.width * 3.2 : o.width;
        if (o.type === 'marker') c.globalAlpha *= .4;
        c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
        if (pts.length === 1) c.lineTo(pts[0][0] + .01, pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
        if (pts.length > 1) c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        c.stroke(); break;
      }
      case 'step': {
        const r = o.size * .8;
        c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = r * .4; c.shadowOffsetY = r * .12;
        c.fillStyle = o.color; c.beginPath(); c.arc(o.x, o.y, r, 0, 6.2832); c.fill(); c.shadowColor = 'transparent';
        c.lineWidth = Math.max(2, r * .1); c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
        c.fillStyle = contrast(o.color); c.font = `700 ${r * 1.05}px "Segoe UI", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(o.n), o.x, o.y + r * .06); break;
      }
      case 'bubble': {
        const m = measureText(c, { ...o, bold: o.bold }); const pad = o.size * .5;
        o.w = Math.max(o.w, 0); o.h = Math.max(o.h, 0);
        if (o.auto) { o.w = m.w + pad * 2; o.h = m.h + pad * 1.2; }
        const g = bubbleGeom(o), tw = Math.min(o.size * .8, Math.min(o.w, o.h) * .45);
        c.lineJoin = 'round'; c.lineWidth = Math.max(2, o.width * .6); c.strokeStyle = o.color; c.fillStyle = contrast(o.color) === '#ffffff' ? '#ffffff' : '#14110e';
        c.fillStyle = '#fffdf5'; c.strokeStyle = o.color;
        c.beginPath(); c.roundRect(o.x, o.y, o.w, o.h, Math.min(o.w, o.h) * .22); c.fill(); c.stroke();
        // tail
        const horiz = Math.abs(g.ax - (o.x + o.w / 2)) / (o.w / 2 || 1) > Math.abs(g.ay - (o.y + o.h / 2)) / (o.h / 2 || 1);
        const t1 = horiz ? [g.ax, g.ay - tw / 2] : [g.ax - tw / 2, g.ay], t2 = horiz ? [g.ax, g.ay + tw / 2] : [g.ax + tw / 2, g.ay];
        c.beginPath(); c.moveTo(t1[0], t1[1]); c.lineTo(o.tx, o.ty); c.lineTo(t2[0], t2[1]); c.closePath(); c.fillStyle = '#fffdf5'; c.fill(); c.stroke();
        c.beginPath(); c.moveTo(t1[0], t1[1]); c.lineTo(t2[0], t2[1]); c.strokeStyle = '#fffdf5'; c.lineWidth = c.lineWidth * 1.6; c.stroke();
        drawLines(c, { ...o, outline: false }, o.x + pad, o.y + pad * .6, o.w - pad * 2, '#14110e'); break;
      }
      case 'blur': c.save(); c.beginPath(); c.rect(o.x, o.y, o.w, o.h); c.clip(); c.filter = `blur(${o.blur}px)`; c.drawImage(c.canvas, 0, 0); c.restore(); break;
      case 'pixel': {
        const p = Math.max(2, o.pixel), w = Math.max(1, Math.round(o.w / p)), h = Math.max(1, Math.round(o.h / p));
        const t = document.createElement('canvas'); t.width = w; t.height = h; const tc = t.getContext('2d');
        tc.drawImage(c.canvas, o.x, o.y, o.w, o.h, 0, 0, w, h);
        c.save(); c.beginPath(); c.rect(o.x, o.y, o.w, o.h); c.clip(); c.imageSmoothingEnabled = false; c.drawImage(t, 0, 0, w, h, o.x, o.y, w * p, h * p); c.restore(); break;
      }
      case 'redact': c.fillStyle = o.color; c.beginPath(); c.roundRect(o.x, o.y, o.w, o.h, Math.min(o.w, o.h) * .12); c.fill(); break;
      case 'spot': {
        c.save(); c.beginPath(); c.rect(0, 0, c.canvas.width, c.canvas.height);
        if (o.shape === 'ellipse') c.ellipse(o.x + o.w / 2, o.y + o.h / 2, Math.abs(o.w / 2), Math.abs(o.h / 2), 0, 0, 6.2832); else c.roundRect(o.x, o.y, o.w, o.h, 8);
        c.fillStyle = 'rgba(0,0,0,.66)'; c.fill('evenodd'); c.restore(); break;
      }
      case 'magnify': {
        const r = Math.min(o.w, o.h) / 2, cx = o.x + o.w / 2, cy = o.y + o.h / 2, z = o.zoom;
        c.save(); c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.clip();
        const snap = document.createElement('canvas'); snap.width = c.canvas.width; snap.height = c.canvas.height; snap.getContext('2d').drawImage(c.canvas, 0, 0);
        c.drawImage(snap, cx - r / z, cy - r / z, 2 * r / z, 2 * r / z, cx - r, cy - r, 2 * r, 2 * r); c.restore();
        c.save(); c.lineWidth = Math.max(3, r * .05); c.strokeStyle = o.color; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = r * .18; c.shadowOffsetY = r * .05; c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.stroke(); c.restore(); break;
      }
      case 'image': { const a = E.assets.get(o.asset); if (a) c.drawImage(a, o.x, o.y, o.w, o.h); break; }
      default: break;
    }
    c.restore();
  }

  // ───────────────────────── geometry helpers
  function bbox(o) {
    switch (o.type) {
      case 'arrow': case 'line': { const x = Math.min(o.x1, o.x2), y = Math.min(o.y1, o.y2); return { x, y, w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) }; }
      case 'marker': case 'pen': { const xs = o.pts.map(p => p[0]), ys = o.pts.map(p => p[1]); const pad = (o.type === 'marker' ? o.width * 1.6 : o.width / 2); const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad; return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y }; }
      case 'step': { const r = o.size * .8; return { x: o.x - r, y: o.y - r, w: r * 2, h: r * 2 }; }
      case 'text': { const m = measureText(ctx, o); return { x: o.x, y: o.y, w: m.w, h: m.h }; }
      case 'bubble': { const g = bubbleGeom(o); const x = Math.min(o.x, o.tx), y = Math.min(o.y, o.ty); return { x, y, w: Math.max(o.x + o.w, o.tx) - x, h: Math.max(o.y + o.h, o.ty) - y, g }; }
      default: return { x: o.x, y: o.y, w: o.w, h: o.h };
    }
  }
  const RECTLIKE = ['rect', 'ellipse', 'blur', 'pixel', 'redact', 'spot', 'magnify', 'bubble', 'image'];
  const distSeg = (px, py, x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy; let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)); };

  function hit(o, x, y) {
    const tol = 8 / E.zoom;
    switch (o.type) {
      case 'arrow': case 'line': return distSeg(x, y, o.x1, o.y1, o.x2, o.y2) <= o.width / 2 + tol;
      case 'marker': case 'pen': { const w = (o.type === 'marker' ? o.width * 1.6 : o.width / 2) + tol; for (let i = 0; i < o.pts.length - 1; i++) if (distSeg(x, y, o.pts[i][0], o.pts[i][1], o.pts[i + 1][0], o.pts[i + 1][1]) <= w) return true; return o.pts.length === 1 && Math.hypot(x - o.pts[0][0], y - o.pts[0][1]) <= w; }
      case 'step': return Math.hypot(x - o.x, y - o.y) <= o.size * .8 + tol;
      case 'ellipse': case 'rect': {
        const inside = x >= o.x - tol && x <= o.x + o.w + tol && y >= o.y - tol && y <= o.y + o.h + tol;
        if (!inside) return false;
        if (o.fill) return true;
        const inner = x > o.x + tol * 1.5 && x < o.x + o.w - tol * 1.5 && y > o.y + tol * 1.5 && y < o.y + o.h - tol * 1.5;
        return !inner;
      }
      case 'bubble': { const b = bbox(o); return x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol; }
      case 'spot': return x >= o.x - tol && x <= o.x + o.w + tol && y >= o.y - tol && y <= o.y + o.h + tol;
      default: { const b = bbox(o); return x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol; }
    }
  }
  const topAt = (x, y) => { for (let i = E.objects.length - 1; i >= 0; i--) if (hit(E.objects[i], x, y)) return E.objects[i]; return null; };

  function moveObj(o, dx, dy) {
    if ('x1' in o) { o.x1 += dx; o.y1 += dy; o.x2 += dx; o.y2 += dy; }
    else if (o.pts) o.pts = o.pts.map(p => [p[0] + dx, p[1] + dy]);
    else { o.x += dx; o.y += dy; }
    if ('tx' in o) { o.tx += dx; o.ty += dy; }
  }

  // ───────────────────────── render
  let raf = 0;
  function redraw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }
  function paint() {
    if (!E.base) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(E.base, 0, 0);
    for (const o of E.objects) drawObj(ctx, o);
    drawUI();
    $('#st-size').textContent = `${cv.width} × ${cv.height}`;
  }
  function handlesOf(o) {
    if (o.type === 'arrow' || o.type === 'line') return [{ n: 'p1', x: o.x1, y: o.y1 }, { n: 'p2', x: o.x2, y: o.y2 }];
    if (!RECTLIKE.includes(o.type)) return [];
    const b = bbox(o), x = o.x, y = o.y, w = o.w, h = o.h; void b;
    const hs = [{ n: 'nw', x, y }, { n: 'n', x: x + w / 2, y }, { n: 'ne', x: x + w, y }, { n: 'e', x: x + w, y: y + h / 2 }, { n: 'se', x: x + w, y: y + h }, { n: 's', x: x + w / 2, y: y + h }, { n: 'sw', x, y: y + h }, { n: 'w', x, y: y + h / 2 }];
    if (o.type === 'bubble') hs.push({ n: 'tail', x: o.tx, y: o.ty });
    if (o.type === 'magnify') return hs.filter(h2 => h2.n.length === 2);
    return hs;
  }
  function drawUI() {
    uctx.clearRect(0, 0, ui.width, ui.height);
    const z = E.zoom, gold = '#e8b85a';
    const sel = E.objects.find(o => o.id === E.selId);
    if (sel && E.tool === 'select') {
      const b = bbox(sel);
      uctx.save(); uctx.strokeStyle = gold; uctx.lineWidth = 1.4 / z; uctx.setLineDash([5 / z, 4 / z]); uctx.strokeRect(b.x - 3 / z, b.y - 3 / z, b.w + 6 / z, b.h + 6 / z); uctx.setLineDash([]);
      for (const h of handlesOf(sel)) { uctx.beginPath(); uctx.arc(h.x, h.y, 5 / z, 0, 6.2832); uctx.fillStyle = '#f6e7c1'; uctx.fill(); uctx.strokeStyle = gold; uctx.lineWidth = 1.5 / z; uctx.stroke(); }
      uctx.restore();
    }
    if (crop) {
      const r = crop;
      uctx.save(); uctx.fillStyle = 'rgba(0,0,0,.6)'; uctx.beginPath(); uctx.rect(0, 0, ui.width, ui.height); uctx.rect(r.x, r.y, r.w, r.h); uctx.fill('evenodd');
      uctx.strokeStyle = gold; uctx.lineWidth = 1.5 / z; uctx.strokeRect(r.x, r.y, r.w, r.h);
      uctx.strokeStyle = 'rgba(232,184,90,.35)'; uctx.beginPath(); for (let i = 1; i < 3; i++) { uctx.moveTo(r.x + r.w * i / 3, r.y); uctx.lineTo(r.x + r.w * i / 3, r.y + r.h); uctx.moveTo(r.x, r.y + r.h * i / 3); uctx.lineTo(r.x + r.w, r.y + r.h * i / 3); } uctx.stroke();
      for (const [hx, hy] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h], [r.x + r.w / 2, r.y], [r.x + r.w / 2, r.y + r.h], [r.x, r.y + r.h / 2], [r.x + r.w, r.y + r.h / 2]]) { uctx.beginPath(); uctx.arc(hx, hy, 5 / z, 0, 6.2832); uctx.fillStyle = '#f6e7c1'; uctx.fill(); uctx.stroke(); }
      uctx.fillStyle = '#f6e7c1'; uctx.font = `${13 / z}px "Segoe UI"`; uctx.fillText(`${Math.round(r.w)} × ${Math.round(r.h)}`, r.x + 6 / z, r.y - 8 / z);
      uctx.restore();
    }
  }

  // ───────────────────────── view
  function applyView() {
    const t = `translate(${E.pan.x}px, ${E.pan.y}px) scale(${E.zoom})`;
    cv.style.transform = t; ui.style.transform = t;
    stage.classList.toggle('pix', E.zoom >= 3);
    $('#zfit').textContent = Math.round(E.zoom * 100) + '%';
    positionEditor();
    drawUI();
  }
  function fit() {
    const r = stage.getBoundingClientRect();
    const z = Math.min(1, (r.width - 80) / cv.width, (r.height - 80) / cv.height);
    E.zoom = Math.max(0.02, z);
    E.pan.x = (r.width - cv.width * E.zoom) / 2; E.pan.y = (r.height - cv.height * E.zoom) / 2;
    applyView();
  }
  function zoomAt(f, cx, cy) {
    const r = stage.getBoundingClientRect();
    cx = cx == null ? r.width / 2 : cx - r.left; cy = cy == null ? r.height / 2 : cy - r.top;
    const nz = Math.max(0.02, Math.min(32, E.zoom * f));
    E.pan.x = cx - (cx - E.pan.x) * (nz / E.zoom); E.pan.y = cy - (cy - E.pan.y) * (nz / E.zoom);
    E.zoom = nz; applyView();
  }
  const toImg = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / E.zoom, y: (e.clientY - r.top) / E.zoom }; };

  // ───────────────────────── history
  const snap = () => ({ base: E.base, objects: JSON.parse(JSON.stringify(E.objects)), stepN: E.stepN });
  function commit() { E.history.push(snap()); if (E.history.length > 80) E.history.shift(); E.future = []; E.dirty = true; syncHist(); fire(); }
  function restore(s) { E.base = s.base; E.objects = JSON.parse(JSON.stringify(s.objects)); E.stepN = s.stepN; if (cv.width !== E.base.width || cv.height !== E.base.height) setCanvasSize(); E.selId = null; crop = null; redraw(); syncHist(); buildProps(); fire(); }
  function undo() { if (E.history.length < 2) return; E.future.push(E.history.pop()); restore(E.history[E.history.length - 1]); E.dirty = true; }
  function redo() { const s = E.future.pop(); if (!s) return; E.history.push(s); restore(s); E.dirty = true; }
  function syncHist() { $('#undo').disabled = E.history.length < 2; $('#redo').disabled = !E.future.length; }
  function setCanvasSize() { cv.width = ui.width = E.base.width; cv.height = ui.height = E.base.height; cv.style.width = ui.style.width = E.base.width + 'px'; cv.style.height = ui.style.height = E.base.height + 'px'; }

  // ───────────────────────── tools
  const TOOLS = [
    ['select', 'select', 'V'], ['crop', 'crop', 'C'], null,
    ['arrow', 'arrow', 'A'], ['line', 'line', 'L'], ['rect', 'rect', 'R'], ['ellipse', 'ellipse', 'O'], ['text', 'text', 'T'], ['marker', 'marker', 'H'], ['pen', 'pen', 'P'], ['step', 'step', 'N'], ['bubble', 'bubble', 'B'], null,
    ['blur', 'blur', 'U'], ['pixel', 'pixel', 'X'], ['redact', 'shield', 'D'], ['spot', 'spot', 'S'], ['magnify', 'magnify', 'M'], null, ['eyedrop', 'drop', 'I']
  ];
  function buildTools() {
    const host = $('#tools'); host.innerHTML = '';
    for (const t of TOOLS) {
      if (!t) { host.append(el('div', { class: 'sep' })); continue; }
      host.append(el('button', { class: 'tool' + (E.tool === t[0] ? ' on' : ''), 'data-tool': t[0], title: `${T('tool_' + (t[0] === 'magnify' ? 'magnify' : t[0]))} (${t[2]})`, onclick: () => setTool(t[0]), html: icon(t[1]) + `<span class="key">${t[2]}</span>` }));
    }
  }
  function setTool(t) {
    if (crop && t !== 'crop') crop = null;
    E.tool = t; $$('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    if (t !== 'select') E.selId = null;
    stage.style.cursor = t === 'select' ? 'default' : t === 'eyedrop' ? 'copy' : 'crosshair';
    $('#st-hint').textContent = T(t === 'select' ? 'h_select' : t === 'text' ? 'h_text' : t === 'step' ? 'h_step' : t === 'crop' ? 'h_crop' : t === 'eyedrop' ? 'h_eyedrop' : 'h_draw');
    buildProps(); redraw();
  }

  const PALETTE = ['#ff3b30', '#ff9f0a', '#ffd60a', '#34c759', '#0a84ff', '#bf5af2', '#ff375f', '#e8b85a', '#ffffff', '#8e8e93', '#1c1c1e', '#000000', '#5ac8fa', '#a2845e'];

  function curObj() { return E.objects.find(o => o.id === E.selId) || null; }
  function setProp(k, v, live) {
    E.style[k] = v;
    const o = curObj();
    if (o && (k in o || ['color', 'width', 'size', 'opacity', 'fill', 'bold', 'bgText', 'outline', 'blur', 'pixel', 'dash', 'shape'].includes(k))) {
      const map = { zoomLens: 'zoom', bgText: 'bgText' };
      const key = map[k] || k;
      if (key in o || k in o) { o[key] = v; redraw(); if (!live) commit(); }
    }
  }
  const slider = (label, key, min, max, step = 1, fmt = v => v) => {
    const o = curObj(); const v = o && (key in o) ? o[key] : E.style[key];
    const val = el('span', { class: 'val' }, String(fmt(v)));
    return el('div', { class: 'f' }, el('label', {}, label), el('input', { type: 'range', min, max, step, value: v, oninput: e => { val.textContent = fmt(Number(e.target.value)); setProp(key, Number(e.target.value), true); }, onchange: e => { setProp(key, Number(e.target.value), false); } }), val);
  };
  const check = (label, key) => { const o = curObj(); const v = o && (key in o) ? o[key] : E.style[key]; return el('div', { class: 'f' }, el('label', {}, label), el('input', { type: 'checkbox', checked: !!v, onchange: e => setProp(key, e.target.checked) })); };
  const chips = (label, key, opts) => { const o = curObj(); const v = o && (key in o) ? o[key] : E.style[key]; return el('div', { class: 'f' }, el('label', {}, label), el('div', { class: 'chips' }, ...opts.map(([val, t]) => el('button', { class: 'chip' + (v === val ? ' on' : ''), onclick: () => { setProp(key, val); buildProps(); } }, t)))); };

  function buildProps() {
    const host = $('#pane-props'); host.innerHTML = '';
    const sel = curObj();
    const type = sel ? sel.type : E.tool;
    const colorBox = el('div', { class: 'grp' }, el('h4', {}, T('p_color')),
      el('div', { class: 'swatches' }, ...PALETTE.map(c => el('div', { class: 'swatch' + ((sel ? sel.color : E.style.color) === c ? ' on' : ''), style: `background:${c}`, onclick: () => { setProp('color', c); buildProps(); } })),
        el('input', { type: 'color', value: (sel ? sel.color : E.style.color) || '#ff3b30', style: 'width:100%;height:100%;aspect-ratio:1;padding:0', oninput: e => setProp('color', e.target.value, true), onchange: e => { setProp('color', e.target.value); buildProps(); } })));
    const grp = (...kids) => el('div', { class: 'grp' }, ...kids);
    if (['arrow', 'line', 'rect', 'ellipse', 'marker', 'pen', 'text', 'step', 'bubble', 'magnify', 'redact'].includes(type)) host.append(colorBox);
    const body = [];
    if (['arrow', 'line', 'pen', 'marker'].includes(type)) body.push(slider(T('p_width'), 'width', 1, 40));
    if (['rect', 'ellipse'].includes(type)) body.push(slider(T('p_width'), 'width', 1, 40), chips(T('p_fill'), 'fill', [[0, T('fill_none')], [1, T('fill_tint')], [2, T('fill_solid')]]));
    if (['line', 'rect', 'ellipse'].includes(type)) body.push(check(T('p_dash'), 'dash'));
    if (['text', 'bubble'].includes(type)) body.push(slider(T('p_size'), 'size', 10, 160), check(T('p_bold'), 'bold'));
    if (type === 'text') body.push(check(T('p_bgtext'), 'bgText'), check(T('p_outline'), 'outline'));
    if (type === 'step') { body.push(slider(T('p_size'), 'size', 14, 120)); if (!sel) body.push(el('div', { class: 'f' }, el('label', {}, T('p_next')), el('input', { type: 'number', min: 0, max: 999, value: E.stepN, style: 'width:80px', onchange: e => { E.stepN = Number(e.target.value) || 1; } }))); else body.push(el('div', { class: 'f' }, el('label', {}, '#'), el('input', { type: 'number', value: sel.n, style: 'width:80px', onchange: e => { sel.n = Number(e.target.value) || 0; redraw(); commit(); } }))); }
    if (type === 'blur') body.push(slider(T('p_blur'), 'blur', 2, 60));
    if (type === 'pixel') body.push(slider(T('p_pixel'), 'pixel', 4, 60));
    if (type === 'magnify') body.push(slider(T('p_zoom'), 'zoomLens', 1.2, 6, 0.1, v => v.toFixed(1) + '×'));
    if (type === 'spot') body.push(chips(T('p_shape'), 'shape', [['rect', T('shape_rect')], ['ellipse', T('shape_ellipse')]]));
    if (['arrow', 'line', 'rect', 'ellipse', 'text', 'marker', 'pen', 'step', 'bubble'].includes(type)) body.push(slider(T('p_opacity'), 'opacity', 0.1, 1, 0.05, v => Math.round(v * 100) + '%'));
    if (body.length) host.append(grp(...body));

    if (sel) {
      host.append(grp(el('h4', {}, T('nm_' + sel.type)), el('div', { class: 'chips' },
        el('button', { class: 'chip', onclick: dupSel }, T('dup')), el('button', { class: 'chip', onclick: () => zOrder(1) }, T('front')), el('button', { class: 'chip', onclick: () => zOrder(-1) }, T('back')), el('button', { class: 'chip', onclick: delSel }, T('del')))));
    }
    if (crop) host.append(grp(el('div', { class: 'chips' }, el('button', { class: 'chip on', onclick: applyCrop }, T('crop_apply')), el('button', { class: 'chip', onclick: () => { crop = null; redraw(); buildProps(); } }, T('crop_cancel')))));
    host.append(grp(el('h4', {}, T('transform')), el('div', { class: 'chips' },
      el('button', { class: 'chip', title: T('rot_l'), onclick: () => transform('rotl'), html: icon('rotate') }), el('button', { class: 'chip', title: T('rot_r'), onclick: () => transform('rotr'), html: icon('rotate') + '' }),
      el('button', { class: 'chip', title: T('flip_h'), onclick: () => transform('fliph'), html: icon('flip') }), el('button', { class: 'chip', title: T('flip_v'), onclick: () => transform('flipv'), html: icon('flip') }))));
    const lay = el('div', { class: 'layers' });
    [...E.objects].reverse().forEach(o => lay.append(el('div', { class: 'layer' + (o.id === E.selId ? ' on' : ''), onclick: () => { setTool('select'); E.selId = o.id; buildProps(); redraw(); } }, el('span', { html: icon(layerIcon(o.type)) }), el('span', { class: 'nm' }, T('nm_' + o.type) + (o.type === 'text' ? ' · ' + String(o.text).slice(0, 18) : '') + (o.type === 'step' ? ' ' + o.n : '')))));
    host.append(grp(el('h4', {}, T('layers') + ` (${E.objects.length})`), lay));
    paintIcons(host);
    // the rotate-right icon is the left one mirrored
    const rr = host.querySelectorAll('.chip svg'); if (rr[1]) rr[1].style.transform = 'scaleX(-1)'; if (rr[3]) rr[3].style.transform = 'rotate(90deg)';
  }
  const layerIcon = t => ({ arrow: 'arrow', line: 'line', rect: 'rect', ellipse: 'ellipse', text: 'text', marker: 'marker', pen: 'pen', step: 'step', bubble: 'bubble', blur: 'blur', pixel: 'pixel', redact: 'shield', spot: 'spot', magnify: 'magnify', image: 'camera' })[t] || 'layers';

  function delSel() { if (!E.selId) return; E.objects = E.objects.filter(o => o.id !== E.selId); E.selId = null; commit(); buildProps(); redraw(); }
  function dupSel() { const o = curObj(); if (!o) return; const c = JSON.parse(JSON.stringify(o)); c.id = newId(); moveObj(c, 20 / E.zoom, 20 / E.zoom); E.objects.push(c); E.selId = c.id; commit(); buildProps(); redraw(); }
  function zOrder(d) { const i = E.objects.findIndex(o => o.id === E.selId); if (i < 0) return; const [o] = E.objects.splice(i, 1); E.objects.splice(d > 0 ? E.objects.length : 0, 0, o); commit(); buildProps(); redraw(); }

  // ───────────────────────── creating / editing objects
  let drag = null, crop = null, spaceDown = false, panning = null;
  const SIZE_FOR = () => ({ width: E.style.width, size: E.style.size });

  function startObject(tool, p) {
    const s = E.style, base = { id: newId(), opacity: s.opacity, color: s.color };
    switch (tool) {
      case 'arrow': case 'line': return { ...base, type: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, width: s.width, dash: s.dash };
      case 'rect': case 'ellipse': return { ...base, type: tool, x: p.x, y: p.y, w: 0, h: 0, width: s.width, fill: s.fill, dash: s.dash };
      case 'marker': case 'pen': return { ...base, type: tool, pts: [[p.x, p.y]], width: s.width };
      case 'blur': return { ...base, type: 'blur', x: p.x, y: p.y, w: 0, h: 0, blur: s.blur };
      case 'pixel': return { ...base, type: 'pixel', x: p.x, y: p.y, w: 0, h: 0, pixel: s.pixel };
      case 'redact': return { ...base, type: 'redact', x: p.x, y: p.y, w: 0, h: 0, color: s.color === '#ff3b30' ? '#000000' : s.color };
      case 'spot': return { ...base, type: 'spot', x: p.x, y: p.y, w: 0, h: 0, shape: s.shape };
      case 'magnify': return { ...base, type: 'magnify', x: p.x, y: p.y, w: 0, h: 0, zoom: s.zoomLens, color: s.color === '#ff3b30' ? '#e8b85a' : s.color };
      case 'bubble': return { ...base, type: 'bubble', x: p.x, y: p.y, w: 0, h: 0, tx: p.x, ty: p.y, text: '', size: s.size * .7, bold: false, width: s.width, auto: false };
      default: return null;
    }
  }
  function updateObject(o, p, start, shift) {
    if (o.type === 'arrow' || o.type === 'line') {
      let x = p.x, y = p.y;
      if (shift) { const dx = x - o.x1, dy = y - o.y1; const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), l = Math.hypot(dx, dy); x = o.x1 + Math.cos(a) * l; y = o.y1 + Math.sin(a) * l; }
      o.x2 = x; o.y2 = y;
    } else if (o.pts) { const l = o.pts[o.pts.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) > 1.2 / E.zoom) o.pts.push([p.x, p.y]); if (shift && o.type === 'marker') { o.pts = [o.pts[0], [p.x, o.pts[0][1]]]; } }
    else { let w = p.x - start.x, h = p.y - start.y; if (shift && ['rect', 'ellipse', 'magnify'].includes(o.type) || o.type === 'magnify') { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; } o.x = start.x; o.y = start.y; o.w = w; o.h = h; if (o.type === 'bubble') { o.tx = start.x + w * .25; o.ty = start.y + h + Math.max(24, Math.abs(h) * .6); } }
  }
  const tiny = o => (o.pts ? false : 'x1' in o ? Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 4 / E.zoom : Math.abs(o.w) < 4 / E.zoom && Math.abs(o.h) < 4 / E.zoom);

  function handleHit(o, p) {
    const r = 9 / E.zoom;
    for (const h of handlesOf(o)) if (Math.hypot(p.x - h.x, p.y - h.y) <= r) return h.n;
    return null;
  }
  function resizeObj(o, h, p, orig) {
    if (h === 'p1') { o.x1 = p.x; o.y1 = p.y; return; }
    if (h === 'p2') { o.x2 = p.x; o.y2 = p.y; return; }
    if (h === 'tail') { o.tx = p.x; o.ty = p.y; return; }
    let l = orig.x, t = orig.y, r = orig.x + orig.w, b = orig.y + orig.h;
    if (h.includes('w')) l = p.x; if (h.includes('e')) r = p.x; if (h.includes('n')) t = p.y; if (h.includes('s')) b = p.y;
    o.x = Math.min(l, r); o.y = Math.min(t, b); o.w = Math.abs(r - l); o.h = Math.abs(b - t);
    if (o.type === 'bubble') o.auto = false;
  }

  function onDown(e) {
    if (e.target.closest('textarea')) return;
    if (e.button === 1 || (e.button === 0 && spaceDown)) { panning = { x: e.clientX, y: e.clientY, px: E.pan.x, py: E.pan.y }; stage.style.cursor = 'grabbing'; e.preventDefault(); return; }
    if (e.button !== 0 || !E.base) return;
    const p = toImg(e);
    if (E.tool === 'eyedrop') { const d = ctx.getImageData(Math.max(0, Math.min(cv.width - 1, Math.round(p.x))), Math.max(0, Math.min(cv.height - 1, Math.round(p.y))), 1, 1).data; const hex = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join(''); E.style.color = hex; const o = curObj(); if (o && 'color' in o) { o.color = hex; commit(); } buildProps(); redraw(); flash(hex); return; }
    if (E.tool === 'crop') {
      if (crop) { const hh = cropHandle(p); if (hh) { drag = { kind: 'crop-resize', h: hh, orig: { ...crop } }; return; } if (p.x > crop.x && p.x < crop.x + crop.w && p.y > crop.y && p.y < crop.y + crop.h) { drag = { kind: 'crop-move', from: p, orig: { ...crop } }; return; } }
      drag = { kind: 'crop-new', start: p }; crop = { x: p.x, y: p.y, w: 0, h: 0 }; return;
    }
    if (E.tool === 'select') {
      const sel = curObj();
      if (sel) { const h = handleHit(sel, p); if (h) { drag = { kind: 'resize', h, orig: JSON.parse(JSON.stringify(sel)) }; return; } }
      const o = topAt(p.x, p.y);
      E.selId = o ? o.id : null; buildProps(); redraw();
      if (o) drag = { kind: 'move', last: p, moved: false };
      return;
    }
    if (E.tool === 'text') {
      const o = { id: newId(), type: 'text', x: p.x, y: p.y, text: '', size: E.style.size, color: E.style.color, bold: E.style.bold, bgText: E.style.bgText, outline: E.style.outline, opacity: E.style.opacity, w: 20, h: E.style.size * 1.25 };
      E.objects.push(o); E.selId = o.id; startEdit(o, true); return;
    }
    if (E.tool === 'step') {
      const o = { id: newId(), type: 'step', x: p.x, y: p.y, n: E.stepN++, size: Math.max(14, E.style.size * .8), color: E.style.color === '#ff3b30' ? '#ff3b30' : E.style.color, opacity: E.style.opacity };
      E.objects.push(o); E.selId = o.id; commit(); buildProps(); redraw(); return;
    }
    const o = startObject(E.tool, p);
    if (!o) return;
    E.objects.push(o); drag = { kind: 'create', o, start: p };
  }

  function cropHandle(p) {
    const r = crop, t = 10 / E.zoom;
    const near = (x, y) => Math.abs(p.x - x) <= t && Math.abs(p.y - y) <= t;
    const pts = { nw: [r.x, r.y], ne: [r.x + r.w, r.y], sw: [r.x, r.y + r.h], se: [r.x + r.w, r.y + r.h], n: [r.x + r.w / 2, r.y], s: [r.x + r.w / 2, r.y + r.h], w: [r.x, r.y + r.h / 2], e: [r.x + r.w, r.y + r.h / 2] };
    for (const [k, [x, y]] of Object.entries(pts)) if (near(x, y)) return k;
    return null;
  }
  const clampCrop = c => { const x = Math.max(0, c.x), y = Math.max(0, c.y); return { x, y, w: Math.min(cv.width - x, c.x + c.w - x), h: Math.min(cv.height - y, c.y + c.h - y) }; };

  function onMove(e) {
    if (panning) { E.pan.x = panning.px + e.clientX - panning.x; E.pan.y = panning.py + e.clientY - panning.y; applyView(); return; }
    const p = toImg(e);
    $('#st-pos').textContent = E.base ? `${Math.round(p.x)}, ${Math.round(p.y)}` : '';
    if (!drag) return;
    if (drag.kind === 'create') { updateObject(drag.o, p, drag.start, e.shiftKey); redraw(); }
    else if (drag.kind === 'move') { const o = curObj(); if (o) { moveObj(o, p.x - drag.last.x, p.y - drag.last.y); drag.last = p; drag.moved = true; redraw(); } }
    else if (drag.kind === 'resize') { const o = curObj(); if (o) { resizeObj(o, drag.h, p, drag.orig); redraw(); } }
    else if (drag.kind === 'crop-new') { crop = clampCrop({ x: Math.min(drag.start.x, p.x), y: Math.min(drag.start.y, p.y), w: Math.abs(p.x - drag.start.x), h: Math.abs(p.y - drag.start.y) }); redraw(); }
    else if (drag.kind === 'crop-move') { const dx = p.x - drag.from.x, dy = p.y - drag.from.y; crop = { ...drag.orig, x: Math.max(0, Math.min(cv.width - drag.orig.w, drag.orig.x + dx)), y: Math.max(0, Math.min(cv.height - drag.orig.h, drag.orig.y + dy)) }; redraw(); }
    else if (drag.kind === 'crop-resize') { const o = drag.orig; let l = o.x, t = o.y, r = o.x + o.w, b = o.y + o.h; const h = drag.h; if (h.includes('w')) l = p.x; if (h.includes('e')) r = p.x; if (h.includes('n')) t = p.y; if (h.includes('s')) b = p.y; crop = clampCrop({ x: Math.min(l, r), y: Math.min(t, b), w: Math.abs(r - l), h: Math.abs(b - t) }); redraw(); }
  }

  function onUp() {
    if (panning) { panning = null; stage.style.cursor = E.tool === 'select' ? 'default' : 'crosshair'; return; }
    if (!drag) return;
    const d = drag; drag = null;
    if (d.kind === 'create') {
      const o = d.o;
      if (tiny(o)) { E.objects = E.objects.filter(x => x !== o); redraw(); return; }
      if (['rect', 'ellipse', 'blur', 'pixel', 'redact', 'spot', 'magnify', 'bubble'].includes(o.type)) norm(o);
      E.selId = o.id;
      if (o.type === 'bubble') { o.auto = false; startEdit(o, true); return; }
      commit(); buildProps(); redraw();
    } else if (d.kind === 'move') { if (d.moved) commit(); }
    else if (d.kind === 'resize') { const o = curObj(); if (o && RECTLIKE.includes(o.type)) norm(o); commit(); redraw(); }
    else if (d.kind.startsWith('crop')) { if (crop && (crop.w < 8 || crop.h < 8)) crop = null; buildProps(); redraw(); }
  }

  // ───────────────────────── text editing
  let editing = null;
  function startEdit(o, isNew) {
    finishEdit();
    o.editing = true; editing = { o, isNew };
    redraw();
    const ta = el('textarea', { spellcheck: false });
    ta.value = o.text || '';
    $('#edit-host').append(ta);
    editing.ta = ta; positionEditor();
    ta.addEventListener('input', positionEditor);
    ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') finishEdit(true); else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) finishEdit(); });
    ta.addEventListener('blur', () => finishEdit());
    setTimeout(() => { ta.focus(); ta.select(); }, 0);
  }
  function positionEditor() {
    if (!editing) return;
    const { o, ta } = editing, z = E.zoom;
    const isB = o.type === 'bubble', pad = isB ? o.size * .5 : 0;
    ta.style.left = (E.pan.x + (o.x + pad) * z) + 'px'; ta.style.top = (E.pan.y + (o.y + pad * .6) * z) + 'px';
    ta.style.font = `${o.bold ? 700 : 400} ${o.size * z}px "Segoe UI", "Heebo", Arial, sans-serif`;
    ta.style.color = isB ? '#14110e' : o.color; ta.style.background = isB ? 'rgba(255,253,245,.9)' : 'rgba(0,0,0,.28)';
    ta.style.lineHeight = '1.25'; ta.style.minWidth = (40 * z) + 'px';
    ta.style.width = '10px'; ta.style.height = '10px';
    ta.style.width = Math.max(isB ? Math.max(0, o.w - pad * 2) * z : 0, ta.scrollWidth + 6) + 'px'; ta.style.height = Math.max(isB ? Math.max(0, o.h - pad * 1.2) * z : 0, ta.scrollHeight + 2) + 'px';
  }
  function finishEdit(cancel) {
    if (!editing) return;
    const { o, ta, isNew } = editing; editing = null;
    const txt = cancel ? (o.text || '') : ta.value;
    ta.remove(); o.editing = false; o.text = txt;
    if (!txt.trim()) { E.objects = E.objects.filter(x => x !== o); E.selId = null; if (!isNew) commit(); }
    else { if (o.type === 'bubble') { const m = measureText(ctx, o), pad = o.size * .5; o.w = Math.max(o.w, m.w + pad * 2); o.h = Math.max(o.h, m.h + pad * 1.2); } commit(); }
    buildProps(); redraw();
  }

  // ───────────────────────── canvas transforms
  function flatten() { const c = document.createElement('canvas'); c.width = E.base.width; c.height = E.base.height; const x = c.getContext('2d'); x.drawImage(E.base, 0, 0); for (const o of E.objects) drawObj(x, o); return c; }
  E.flatten = flatten;
  function transform(kind) {
    if (!E.base) return;
    const f = flatten(); const w = f.width, h = f.height;
    const out = document.createElement('canvas');
    const rot = kind === 'rotl' || kind === 'rotr';
    out.width = rot ? h : w; out.height = rot ? w : h;
    const c = out.getContext('2d');
    if (kind === 'rotr') { c.translate(h, 0); c.rotate(Math.PI / 2); } else if (kind === 'rotl') { c.translate(0, w); c.rotate(-Math.PI / 2); } else if (kind === 'fliph') { c.translate(w, 0); c.scale(-1, 1); } else if (kind === 'flipv') { c.translate(0, h); c.scale(1, -1); }
    c.drawImage(f, 0, 0);
    E.base = out; E.objects = []; E.selId = null; setCanvasSize(); commit(); buildProps(); fit(); redraw();
  }
  function applyCrop() {
    if (!crop || crop.w < 4 || crop.h < 4) return;
    const r = { x: Math.round(crop.x), y: Math.round(crop.y), w: Math.round(crop.w), h: Math.round(crop.h) };
    const out = document.createElement('canvas'); out.width = r.w; out.height = r.h;
    out.getContext('2d').drawImage(E.base, -r.x, -r.y);
    for (const o of E.objects) moveObj(o, -r.x, -r.y);
    E.base = out; crop = null; setCanvasSize(); commit(); buildProps(); fit(); redraw();
  }
  E.setBase = (canvas, keepObjects) => { E.base = canvas; if (!keepObjects) E.objects = []; setCanvasSize(); commit(); fit(); redraw(); buildProps(); };

  // ───────────────────────── add objects from outside (panels)
  E.addObject = (o, select) => { o.id = o.id || newId(); E.objects.push(o); if (select) E.selId = o.id; };
  E.commit = () => { commit(); buildProps(); redraw(); };
  E.redraw = redraw; E.drawObj = drawObj; E.newId = newId; E.buildProps = buildProps; E.setTool = setTool; E.fit = fit;

  // ───────────────────────── output
  E.renderFinal = ({ beautify = E.beauty.on, watermark = E.wm.on } = {}) => {
    let out = flatten();
    if (beautify) out = Compose.beautify(out, E.beauty);
    if (watermark && E.wm.text) out = Compose.watermark(out, E.wm);
    return out;
  };
  const b64Of = async (fmt, o) => (await Compose.encode(E.renderFinal(o), fmt, (E.settings.quality || 92) / 100));

  async function busy(text, fn) {
    const b = el('div', { class: 'busy' }, el('div', { class: 'box' }, el('div', { class: 'spin' }), text));
    document.body.append(b);
    try { return await fn(); } finally { b.remove(); }
  }

  async function doCopy() {
    const r = await b64Of('png'); await call('editor.copy', { dataBase64: r.b64 }); flash(T('copied_ok'));
  }
  async function doSave() {
    const ext = E.libItem ? (E.libItem.file.split('.').pop().toLowerCase()) : 'png';
    await busy(T('busy_save'), async () => {
      const r = await b64Of(['png', 'jpg', 'jpeg', 'webp'].includes(ext) ? ext : 'png');
      const item = await call('library.saveEdited', { lib: libId, shot: shotId, dataBase64: r.b64, ext: r.ext });
      E.libItem = item;
    });
    E.dirty = false; flash(T('saved_ok'));
  }
  async function doExport(fmt) {
    const r = await b64Of(fmt);
    const res = await call('editor.saveAs', { dataBase64: r.b64, ext: r.ext, name: E.libItem ? E.libItem.file.split(/[\\/]/).pop().replace(/\.[^.]+$/, '') : 'Aurum' });
    if (res && res.file) flash(T('exported') + ' · ' + res.file.split(/[\\/]/).pop());
  }
  async function doPin() { const r = await b64Of('png'); await call('editor.pin', { dataBase64: r.b64 }); }
  E.save = doSave; E.copy = doCopy;

  $('#a-save').onclick = () => doSave().catch(e => flash(e.message, 'error'));
  $('#a-copy').onclick = () => doCopy().catch(e => flash(e.message, 'error'));
  $('#a-pin').onclick = () => doPin().catch(e => flash(e.message, 'error'));
  $('#a-export').onclick = ev => {
    const menu = $('#menu'); menu.innerHTML = '';
    for (const [f, label] of [['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP'], ['pdf', 'PDF']]) menu.append(el('button', { onclick: () => { menu.classList.add('hide'); doExport(f).catch(e => flash(e.message, 'error')); } }, el('span', { html: icon('download') }), label));
    const r = ev.currentTarget.getBoundingClientRect(); menu.style.top = r.bottom + 6 + 'px'; menu.style.left = Math.max(8, r.left) + 'px'; menu.classList.remove('hide'); ev.stopPropagation();
  };
  document.addEventListener('click', () => $('#menu').classList.add('hide'));
  $('#undo').onclick = undo; $('#redo').onclick = redo;
  $('#zin').onclick = () => zoomAt(1.25); $('#zout').onclick = () => zoomAt(1 / 1.25);
  $('#zfit').onclick = () => { if (Math.abs(E.zoom - 1) < .001) fit(); else { E.zoom = 1; const r = stage.getBoundingClientRect(); E.pan.x = (r.width - cv.width) / 2; E.pan.y = (r.height - cv.height) / 2; applyView(); } };

  // ───────────────────────── input wiring
  stage.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  stage.addEventListener('dblclick', e => { const p = toImg(e); const o = topAt(p.x, p.y); if (o && (o.type === 'text' || o.type === 'bubble')) { setTool('select'); E.selId = o.id; startEdit(o, false); } });
  stage.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); else { E.pan.x -= e.shiftKey ? e.deltaY : e.deltaX; E.pan.y -= e.shiftKey ? 0 : e.deltaY; applyView(); } }, { passive: false });
  window.addEventListener('resize', () => { if (E.base) applyView(); });
  window.addEventListener('keyup', e => { if (e.code === 'Space') { spaceDown = false; stage.style.cursor = E.tool === 'select' ? 'default' : 'crosshair'; } });
  window.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select')) return;
    const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    if (e.code === 'Space') { spaceDown = true; stage.style.cursor = 'grab'; e.preventDefault(); return; }
    if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (ctrl && k === 'y') { e.preventDefault(); redo(); return; }
    if (ctrl && k === 's') { e.preventDefault(); doSave().catch(er => flash(er.message, 'error')); return; }
    if (ctrl && k === 'c') { if (!window.getSelection().toString()) { e.preventDefault(); doCopy().catch(er => flash(er.message, 'error')); } return; }
    if (ctrl && k === 'd') { e.preventDefault(); dupSel(); return; }
    if (k === 'delete' || k === 'backspace') { if (E.selId) { e.preventDefault(); delSel(); } return; }
    if (k === 'enter' && crop) { applyCrop(); return; }
    if (k === 'escape') { if (crop) { crop = null; buildProps(); redraw(); } else if (E.tool !== 'select') setTool('select'); else { E.selId = null; buildProps(); redraw(); } return; }
    if (k.startsWith('arrow') && E.selId) { const o = curObj(); const d = e.shiftKey ? 10 : 1; moveObj(o, k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0, k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0); redraw(); clearTimeout(E._nt); E._nt = setTimeout(commit, 400); e.preventDefault(); return; }
    if (k === '+' || k === '=') { zoomAt(1.25); return; }
    if (k === '-') { zoomAt(1 / 1.25); return; }
    if (k === '0') { fit(); return; }
    if (k === '1') { $('#zfit').click(); return; }
    if (!ctrl) { const t = TOOLS.find(t2 => t2 && t2[2].toLowerCase() === k); if (t) setTool(t[0]); }
  });
  window.addEventListener('paste', async e => {
    if (e.target.closest('input, textarea')) return;
    const item = [...(e.clipboardData ? e.clipboardData.items : [])].find(i => i.type.startsWith('image/'));
    if (!item) return;
    const bmp = await createImageBitmap(item.getAsFile());
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
    const id = newId(); E.assets.set(id, c);
    const k = Math.min(1, cv.width * .6 / c.width, cv.height * .6 / c.height);
    E.objects.push({ id: newId(), type: 'image', asset: id, x: (cv.width - c.width * k) / 2, y: (cv.height - c.height * k) / 2, w: c.width * k, h: c.height * k, opacity: 1 });
    E.selId = E.objects[E.objects.length - 1].id; setTool('select'); commit(); buildProps(); redraw();
  });
  // drop an image file on the editor to place it as a layer
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('drop', async e => {
    e.preventDefault(); const f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/')); if (!f) return;
    const bmp = await createImageBitmap(f); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
    const id = newId(); E.assets.set(id, c); const p = toImg(e); const k = Math.min(1, cv.width * .5 / c.width, cv.height * .5 / c.height);
    E.objects.push({ id: newId(), type: 'image', asset: id, x: p.x - c.width * k / 2, y: p.y - c.height * k / 2, w: c.width * k, h: c.height * k, opacity: 1 });
    E.selId = E.objects[E.objects.length - 1].id; setTool('select'); commit(); buildProps(); redraw();
  });
  window.addEventListener('beforeunload', e => { if (E.dirty && E.history.length > 1) { /* the library keeps the original; edits are lost unless saved */ } });

  // ───────────────────────── boot
  async function loadImage(url) { const img = new Image(); img.crossOrigin = 'anonymous'; await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; }); return img; }
  (async () => {
    const S = await call('app.settings.get'); E.settings = S.settings;
    I18N.set(S.settings.lang); document.documentElement.style.zoom = String(S.settings.uiZoom || 1);
    E.beauty = { ...E.beauty, ...S.settings.beautify }; E.wm = { ...E.wm, ...S.settings.watermark };
    if (libId) { try { E.libItem = await call('library.get', { id: libId }); } catch { /* new shot */ } }
    let img;
    try { img = await loadImage(`app://shot/${shotId}.png`); }
    catch { if (E.libItem) img = await loadImage(`app://media/${libId}.png?${Date.now()}`); }
    if (!img) { flash('Could not load the picture', 'error'); return; }
    const base = document.createElement('canvas'); base.width = img.naturalWidth; base.height = img.naturalHeight; base.getContext('2d').drawImage(img, 0, 0);
    E.base = base; setCanvasSize();
    E.style.width = Math.max(3, Math.min(12, Math.round(base.width / 360))); E.style.size = Math.max(20, Math.min(72, Math.round(base.width / 42)));
    E.history = [snap()]; syncHist();
    buildTools(); paintIcons(document); I18N.apply(); setTool('select'); fit(); redraw();
    if (window.Panels) window.Panels.init();
    document.title = 'Aurum · ' + (E.libItem ? E.libItem.file.split(/[\\/]/).pop() : 'Editor');
  })().catch(e => { console.error(e); flash(String(e.message || e), 'error'); });

  I18N.onChange(() => { buildTools(); buildProps(); paintIcons(document); if (window.Panels) window.Panels.render(); });
  $$('.tab').forEach(t => t.addEventListener('click', () => { $$('.tab').forEach(x => x.classList.toggle('on', x === t)); $$('.pane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + t.dataset.tab)); if (window.Panels) window.Panels.onTab(t.dataset.tab); }));
})();
