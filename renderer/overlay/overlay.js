(async () => {
  const { $, el, call, icon } = UI;
  const display = Number(UI.qs.get('display'));
  const mode = UI.qs.get('mode');
  const keep = UI.qs.get('keep') === '1';

  I18N.add({
    h_region: { he: 'גררו לבחירת אזור · לחיצה על חלון בוחרת אותו · Esc לביטול', en: 'Drag to select · click a window to pick it · Esc to cancel' },
    h_window: { he: 'עברו עם העכבר על חלון ולחצו · Esc לביטול', en: 'Hover a window and click · Esc to cancel' },
    h_lasso: { he: 'צירו צורה חופשית עם העכבר · Esc לביטול', en: 'Draw a free shape with the mouse · Esc to cancel' },
    h_color: { he: 'לחצו כדי להעתיק צבע · C מחליף HEX/RGB · Esc ליציאה', en: 'Click to copy a colour · C switches HEX/RGB · Esc to exit' },
    h_ruler: { he: 'גררו למדידה בפיקסלים · קליק ימני מוחק · Esc ליציאה', en: 'Drag to measure in pixels · right-click clears · Esc to exit' },
    h_record: { he: 'בחרו אזור להקלטה · Esc לביטול', en: 'Select the area to record · Esc to cancel' },
    h_scroll: { he: 'בחרו את האזור שיגלול (למשל חלון הדפדפן) · Esc לביטול', en: 'Select the area that scrolls (e.g. the browser view) · Esc to cancel' },
    b_capture: { he: 'צלם', en: 'Capture' }, b_copy: { he: 'העתק', en: 'Copy' }, b_edit: { he: 'ערוך', en: 'Edit' }, b_pin: { he: 'הצמד', en: 'Pin' }, b_ocr: { he: 'טקסט', en: 'Text' },
    b_scroll: { he: 'גלילה', en: 'Scroll' }, b_record: { he: 'הקלט', en: 'Record' }, b_free: { he: 'חופשי', en: 'Free' }, copiedc: { he: 'הועתק', en: 'Copied' }
  });

  const init = await call('overlay.init', { display });
  if (!init) { call('overlay.cancel'); return; }
  I18N.set(init.lang || 'he');
  document.body.dir = 'ltr';

  const canvas = $('#c'), ctx = canvas.getContext('2d');
  const W = init.size.width, H = init.size.height, SC = init.scale || 1;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  const colorMode = mode === 'color';
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('frame')); img.src = `app://frame/${display}.${colorMode ? 'png' : 'jpg'}`; }).catch(() => call('overlay.cancel'));
  const K = img.naturalWidth / W;                 // image px per css px (= physical px per css px)
  let off = null, offctx = null;
  if (colorMode) { off = document.createElement('canvas'); off.width = img.naturalWidth; off.height = img.naturalHeight; offctx = off.getContext('2d', { willReadFrequently: true }); offctx.drawImage(img, 0, 0); }

  const REGIONISH = ['region', 'record-region', 'scroll-region'].includes(mode);
  const useWindows = REGIONISH || mode === 'window';
  const wins = init.windows || [];
  const hintKey = { region: 'h_region', window: 'h_window', lasso: 'h_lasso', color: 'h_color', ruler: 'h_ruler', 'record-region': 'h_record', 'scroll-region': 'h_scroll' }[mode] || 'h_region';
  $('#hint').textContent = T(hintKey);
  setTimeout(() => { $('#hint').style.opacity = 0; }, 4200);

  // ── state
  let mx = -1, my = -1;
  let state = 'idle';                  // idle | drawing | selected | moving | resizing
  let sel = null;                      // {x,y,width,height} css
  let anchor = null, dragFrom = null, handle = null, orig = null, downAt = null;
  let ratio = 0;                       // 0 = free
  let poly = [];                       // lasso
  let rulers = [], rulerStart = null;  // ruler
  let colorFmt = 'hex', colors = (init.colors || []).slice(0, 12), flashAt = 0;
  let raf = 0;
  const need = () => { if (!raf) raf = requestAnimationFrame(draw); };

  const hit = (x, y) => { for (const w of wins) if (x >= w.x && x < w.x + w.width && y >= w.y && y < w.y + w.height) return w; return null; };
  const clampRect = r => { const x = Math.max(0, r.x), y = Math.max(0, r.y); return { x, y, width: Math.min(W - x, r.x + r.width - x), height: Math.min(H - y, r.y + r.height - y) }; };
  const norm = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });

  // ── drawing
  const GOLD = '#e8b85a', HI = '#f6e7c1';
  function dot(x, y, r, glow) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = HI; if (glow) { ctx.shadowColor = GOLD; ctx.shadowBlur = 10; } ctx.fill(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 6.2832); ctx.strokeStyle = 'rgba(232,184,90,.9)'; ctx.lineWidth = 1; ctx.stroke();
  }
  function label(text, x, y, align) {
    ctx.font = '600 12.5px "Segoe UI", sans-serif';
    const w = ctx.measureText(text).width + 16, h = 24;
    let lx = align === 'right' ? x - w : x; lx = Math.max(4, Math.min(W - w - 4, lx));
    let ly = Math.max(4, Math.min(H - h - 4, y));
    ctx.fillStyle = 'rgba(14,12,9,.92)'; ctx.strokeStyle = 'rgba(232,184,90,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(lx, ly, w, h, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = HI; ctx.textBaseline = 'middle'; ctx.fillText(text, lx + 8, ly + h / 2 + .5);
  }
  const phys = v => Math.round(v * SC);

  function frameBase() {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0, W, H);
  }
  function dimOutside(r) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H);
    if (r) ctx.rect(r.x, r.y, r.width, r.height);
    ctx.fillStyle = 'rgba(4,3,2,.58)'; ctx.fill('evenodd');
    ctx.restore();
  }
  function selection(r, withHandles) {
    // thirds
    ctx.strokeStyle = 'rgba(232,184,90,.22)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 1; i < 3; i++) { ctx.moveTo(r.x + r.width * i / 3, r.y); ctx.lineTo(r.x + r.width * i / 3, r.y + r.height); ctx.moveTo(r.x, r.y + r.height * i / 3); ctx.lineTo(r.x + r.width, r.y + r.height * i / 3); }
    ctx.stroke();
    // border
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.shadowColor = 'rgba(232,184,90,.7)'; ctx.shadowBlur = 8;
    ctx.strokeRect(r.x + .5, r.y + .5, r.width - 1, r.height - 1); ctx.shadowBlur = 0;
    if (withHandles) {
      for (const [hx, hy] of handlePoints(r)) dot(hx, hy, 3.2, true);
    } else { dot(r.x, r.y, 3, true); dot(r.x + r.width, r.y, 3, true); dot(r.x, r.y + r.height, 3, true); dot(r.x + r.width, r.y + r.height, 3, true); }
    const txt = `${phys(r.width)} × ${phys(r.height)}`;
    const below = r.y + r.height + 34 < H;
    label(txt, r.x, below ? r.y + r.height + 8 : r.y - 32);
  }
  const handlePoints = r => [[r.x, r.y], [r.x + r.width / 2, r.y], [r.x + r.width, r.y], [r.x + r.width, r.y + r.height / 2], [r.x + r.width, r.y + r.height], [r.x + r.width / 2, r.y + r.height], [r.x, r.y + r.height], [r.x, r.y + r.height / 2]];
  const HANDLE_NAMES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  function handleAt(x, y) {
    if (!sel) return null;
    const pts = handlePoints(sel);
    for (let i = 0; i < pts.length; i++) if (Math.abs(pts[i][0] - x) <= 8 && Math.abs(pts[i][1] - y) <= 8) return HANDLE_NAMES[i];
    return null;
  }
  const inside = (r, x, y) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;

  function loupe(px, py, N, zoom, extra) {
    // magnified pixels around the cursor, with the pixel grid and a centre mark
    const size = N * zoom;
    let lx = mx + 24, ly = my + 24;
    if (lx + size + 8 > W) lx = mx - size - 24;
    if (ly + size + (extra ? 74 : 40) > H) ly = my - size - (extra ? 80 : 46);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(lx - 3, ly - 3, size + 6, size + (extra ? 72 : 36) + 6, 10); ctx.fillStyle = 'rgba(14,12,9,.95)'; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.rect(lx, ly, size, size); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    const half = Math.floor(N / 2);
    ctx.drawImage(img, px - half, py - half, N, N, lx, ly, size, size);
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i <= N; i++) { ctx.moveTo(lx + i * zoom + .5, ly); ctx.lineTo(lx + i * zoom + .5, ly + size); ctx.moveTo(lx, ly + i * zoom + .5); ctx.lineTo(lx + size, ly + i * zoom + .5); }
    ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(lx + half * zoom, ly + half * zoom, zoom, zoom);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(lx + half * zoom - 1, ly + half * zoom - 1, zoom + 2, zoom + 2);
    ctx.restore();
    ctx.fillStyle = HI; ctx.font = '600 12px "Segoe UI", sans-serif'; ctx.textBaseline = 'top';
    ctx.fillText(`${px}, ${py}`, lx + 4, ly + size + 5);
    if (extra) { ctx.fillStyle = extra.hex; ctx.fillRect(lx + 4, ly + size + 24, 22, 22); ctx.strokeStyle = HI; ctx.strokeRect(lx + 4.5, ly + size + 24.5, 22, 22); ctx.fillStyle = HI; ctx.fillText(extra.text, lx + 34, ly + size + 28); ctx.fillStyle = '#a89c86'; ctx.fillText(extra.sub, lx + 34, ly + size + 44); }
  }
  const pixelAt = (px, py) => { const d = offctx.getImageData(Math.max(0, px), Math.max(0, py), 1, 1).data; return { r: d[0], g: d[1], b: d[2] }; };
  const hexOf = c => '#' + [c.r, c.g, c.b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();

  function crosshair() {
    ctx.strokeStyle = 'rgba(232,184,90,.38)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath();
    ctx.moveTo(0, my + .5); ctx.lineTo(W, my + .5); ctx.moveTo(mx + .5, 0); ctx.lineTo(mx + .5, H); ctx.stroke(); ctx.setLineDash([]);
  }

  function draw() {
    raf = 0;
    ctx.clearRect(0, 0, W, H);
    frameBase();
    const px = Math.max(0, Math.min(img.naturalWidth - 1, Math.round(mx * K))), py = Math.max(0, Math.min(img.naturalHeight - 1, Math.round(my * K)));

    if (mode === 'color') {
      if (mx >= 0) {
        crosshair();
        const c = pixelAt(px, py), hex = hexOf(c);
        loupe(px, py, 15, 11, { hex, text: colorFmt === 'hex' ? hex : `rgb(${c.r}, ${c.g}, ${c.b})`, sub: colorFmt === 'hex' ? `rgb(${c.r}, ${c.g}, ${c.b})` : hex });
      }
      if (Date.now() - flashAt < 900) label(T('copiedc'), mx + 30, my - 40);
      return;
    }
    if (mode === 'ruler') {
      for (const r of rulers) drawRuler(r);
      if (rulerStart) drawRuler(norm(rulerStart, { x: mx, y: my }), true);
      if (mx >= 0) { crosshair(); label(`${px}, ${py}`, mx + 14, my + 14); }
      return;
    }
    if (mode === 'lasso') {
      dimOutside(null);
      if (poly.length > 1) {
        ctx.save(); ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
        ctx.clip(); ctx.drawImage(img, 0, 0, W, H); ctx.restore();
        ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
        ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.shadowColor = GOLD; ctx.shadowBlur = 8; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
        dot(poly[0][0], poly[0][1], 3.2, true);
      }
      return;
    }

    // region / window family
    let shown = null;
    if (sel && (state === 'selected' || state === 'drawing' || state === 'moving' || state === 'resizing')) shown = sel;
    const hover = (!shown || state === 'idle') && useWindows && mx >= 0 ? hit(mx, my) : null;
    if (hover && state === 'idle') {
      const r = clampRect(hover);
      dimOutside(r);
      ctx.fillStyle = 'rgba(232,184,90,.10)'; ctx.fillRect(r.x, r.y, r.width, r.height);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.2; ctx.shadowColor = GOLD; ctx.shadowBlur = 14; ctx.strokeRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2); ctx.shadowBlur = 0;
      label(`${hover.title.slice(0, 46)} · ${phys(r.width)} × ${phys(r.height)}`, r.x + 8, r.y + 8);
    } else if (shown) {
      dimOutside(shown);
      selection(shown, state === 'selected' || state === 'resizing' || state === 'moving');
    } else dimOutside(null);

    if (mode !== 'window' && state !== 'selected' && mx >= 0) {
      if (state === 'idle' && !hover) crosshair();
      if (state === 'idle' || state === 'drawing') loupe(px, py, 11, 11, null);
    }
  }

  function drawRuler(r, live) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.fillStyle = 'rgba(232,184,90,.12)';
    ctx.fillRect(r.x, r.y, r.width, r.height); ctx.strokeRect(r.x + .5, r.y + .5, r.width, r.height);
    ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.width, r.y + r.height); ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
    dot(r.x, r.y, 3, true); dot(r.x + r.width, r.y + r.height, 3, true);
    const dw = phys(r.width), dh = phys(r.height), dg = Math.round(Math.hypot(dw, dh));
    label(`${dw} × ${dh}  ·  ⌀ ${dg}`, r.x + r.width + 10, r.y + r.height + 10);
    if (!live) { /* kept */ }
  }

  // ── toolbar
  function toolbar() {
    const bar = $('#bar');
    if (!sel || state !== 'selected') { bar.classList.add('hide'); return; }
    bar.innerHTML = '';
    const b = (ic, key, action, gold) => el('button', { class: 'btn sm' + (gold ? ' gold' : ''), onclick: e => { e.stopPropagation(); finish(action); } }, el('span', { html: icon(ic) }), T(key));
    if (mode === 'region') {
      bar.append(b('check', 'b_capture', 'capture', true), b('copy', 'b_copy', 'copy'), b('edit', 'b_edit', 'edit'), b('pin', 'b_pin', 'pin'), b('text', 'b_ocr', 'ocr'), b('scroll', 'b_scroll', 'scroll'), b('record', 'b_record', 'record'));
      const s = el('select', { onchange: e => { ratio = Number(e.target.value); if (ratio && sel) { sel.height = sel.width / ratio; sel = clampRect(sel); } need(); toolbar(); }, onmousedown: e => e.stopPropagation() },
        ...[[0, T('b_free')], [1, '1:1'], [4 / 3, '4:3'], [16 / 9, '16:9'], [3 / 2, '3:2'], [9 / 16, '9:16']].map(([v, t]) => el('option', { value: v, selected: Math.abs(v - ratio) < 1e-6 }, t)));
      bar.append(el('span', { class: 'sep' }), s);
    } else if (mode === 'record-region') bar.append(b('record', 'b_record', 'record', true));
    else if (mode === 'scroll-region') bar.append(b('scroll', 'b_scroll', 'scroll', true));
    bar.append(el('button', { class: 'btn sm ghost', onclick: e => { e.stopPropagation(); reset(); }, html: icon('close') }));
    bar.classList.remove('hide');
    const bw = bar.offsetWidth, bh = bar.offsetHeight;
    let x = sel.x + sel.width / 2 - bw / 2, y = sel.y + sel.height + (sel.y + sel.height + 70 < H ? 46 : -bh - 14);
    if (y > H - bh - 8) y = sel.y + sel.height - bh - 12;
    bar.style.left = Math.max(8, Math.min(W - bw - 8, x)) + 'px'; bar.style.top = Math.max(8, y) + 'px';
  }

  function reset() { sel = null; state = 'idle'; $('#bar').classList.add('hide'); need(); }
  function finish(action) {
    if (!sel) return;
    const r = clampRect(sel);
    call('overlay.done', { displayId: display, rect: r, action: action || 'capture' });
  }

  // ── pointer handling
  function applyRatio(a, p) {
    let w = p.x - a.x, h = p.y - a.y;
    if (ratio) { const sx = w < 0 ? -1 : 1, sy = h < 0 ? -1 : 1; const aw = Math.abs(w), ah = Math.abs(h); if (aw / (ah || 1) > ratio) h = sy * aw / ratio; else w = sx * ah * ratio; }
    return norm(a, { x: a.x + w, y: a.y + h });
  }

  function onDown(e) {
    if (e.button === 2) { e.preventDefault(); if (mode === 'ruler') { rulers.pop(); need(); return; } if (mode === 'color' || keep) return call('overlay.cancel'); if (state !== 'idle') return reset(); return call('overlay.cancel'); }
    if (e.button !== 0) return;
    mx = e.clientX; my = e.clientY;
    if (mode === 'lasso') { poly = [[mx, my]]; state = 'drawing'; need(); return; }
    if (mode === 'ruler') { rulerStart = { x: mx, y: my }; need(); return; }
    if (mode === 'color') { pickColor(); return; }
    if (state === 'selected') {
      const h = handleAt(mx, my);
      if (h) { state = 'resizing'; handle = h; orig = { ...sel }; $('#bar').classList.add('hide'); return; }
      if (inside(sel, mx, my)) { state = 'moving'; dragFrom = { x: mx, y: my }; orig = { ...sel }; $('#bar').classList.add('hide'); document.body.style.cursor = 'move'; return; }
    }
    downAt = { x: mx, y: my, win: useWindows ? hit(mx, my) : null };
    anchor = { x: mx, y: my };
    state = 'drawing'; sel = { x: mx, y: my, width: 0, height: 0 };
    $('#bar').classList.add('hide');
    need();
  }

  function onMove(e) {
    mx = e.clientX; my = e.clientY;
    if (mode === 'lasso' && state === 'drawing') { const l = poly[poly.length - 1]; if (Math.hypot(mx - l[0], my - l[1]) > 2) poly.push([mx, my]); }
    else if (state === 'drawing' && anchor) sel = clampRect(applyRatio(anchor, { x: mx, y: my }));
    else if (state === 'moving') {
      const dx = mx - dragFrom.x, dy = my - dragFrom.y;
      sel = { ...orig, x: Math.max(0, Math.min(W - orig.width, orig.x + dx)), y: Math.max(0, Math.min(H - orig.height, orig.y + dy)) };
    } else if (state === 'resizing') sel = clampRect(resizeBy(handle, orig, mx, my));
    if (state === 'selected') { const h = handleAt(mx, my); document.body.style.cursor = h ? ({ nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' })[h] : (inside(sel, mx, my) ? 'move' : 'crosshair'); }
    need();
  }
  function resizeBy(h, o, x, y) {
    let l = o.x, t = o.y, r = o.x + o.width, b = o.y + o.height;
    if (h.includes('w')) l = x; if (h.includes('e')) r = x; if (h.includes('n')) t = y; if (h.includes('s')) b = y;
    let res = norm({ x: l, y: t }, { x: r, y: b });
    if (ratio && h.length === 2) { const w = res.width, hh = w / ratio; res = { ...res, height: hh, y: h.includes('n') ? o.y + o.height - hh : o.y }; }
    return res;
  }

  function onUp(e) {
    if (e.button !== 0) return;
    document.body.style.cursor = '';
    if (mode === 'lasso') {
      if (poly.length > 4) call('overlay.done', { displayId: display, polygon: poly, rect: bounds(poly), action: 'capture' }); else { poly = []; state = 'idle'; need(); }
      return;
    }
    if (mode === 'ruler') { if (rulerStart) { const r = norm(rulerStart, { x: mx, y: my }); if (r.width > 2 || r.height > 2) rulers.push(r); rulerStart = null; need(); } return; }
    if (state === 'drawing') {
      const moved = downAt && Math.hypot(mx - downAt.x, my - downAt.y) > 4;
      if (!moved) {
        const w = downAt && downAt.win;
        if (w) {
          const r = clampRect(w);
          if (mode === 'window') return call('overlay.done', { displayId: display, rect: r, action: 'capture', window: { title: w.title, handle: w.handle } });
          sel = r; state = 'selected'; toolbar(); need(); return;
        }
        reset(); return;
      }
      if (sel.width < 6 || sel.height < 6) return reset();
      state = 'selected'; toolbar(); need();
    } else if (state === 'moving' || state === 'resizing') { state = 'selected'; toolbar(); need(); }
  }
  const bounds = p => { const xs = p.map(a => a[0]), ys = p.map(a => a[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }; };

  function pickColor() {
    const px = Math.max(0, Math.min(img.naturalWidth - 1, Math.round(mx * K))), py = Math.max(0, Math.min(img.naturalHeight - 1, Math.round(my * K)));
    const c = pixelAt(px, py), hex = hexOf(c);
    call('overlay.event', { type: 'color', hex, rgb: `rgb(${c.r}, ${c.g}, ${c.b})`, format: colorFmt });
    colors = [hex, ...colors.filter(x => x !== hex)].slice(0, 12); flashAt = Date.now(); renderSwatches(); need(); setTimeout(need, 950);
  }
  function renderSwatches() {
    const s = $('#swatches'); if (mode !== 'color' || !colors.length) return;
    s.innerHTML = ''; s.classList.remove('hide');
    for (const c of colors) s.append(el('div', { class: 'sw', style: `background:${c}`, title: c, onclick: e => { e.stopPropagation(); call('app.copyText', { text: c }); flashAt = Date.now(); need(); } }));
  }
  renderSwatches();

  window.addEventListener('mousedown', e => { if (e.target.closest('.bar,.swatches')) return; onDown(e); });
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('dblclick', e => { if (e.target.closest('.bar')) return; if (state === 'selected' && sel && inside(sel, e.clientX, e.clientY)) finish(mode === 'region' ? 'capture' : (mode === 'record-region' ? 'record' : 'capture')); });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') return call('overlay.cancel');
    if (mode === 'color' && e.key.toLowerCase() === 'c') { colorFmt = colorFmt === 'hex' ? 'rgb' : 'hex'; need(); }
    if (e.key === 'Enter' && state === 'selected') finish(mode === 'record-region' ? 'record' : 'capture');
    if (state === 'selected' && e.key.startsWith('Arrow') && sel) {
      const d = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
      if (e.ctrlKey) sel = clampRect({ ...sel, width: Math.max(8, sel.width + dx), height: Math.max(8, sel.height + dy) });
      else sel = { ...sel, x: Math.max(0, Math.min(W - sel.width, sel.x + dx)), y: Math.max(0, Math.min(H - sel.height, sel.y + dy)) };
      e.preventDefault(); toolbar(); need();
    }
  });
  window.__overlay = { get state() { return { state, sel, mode, mx, my }; }, setSel(r) { sel = r; state = 'selected'; toolbar(); need(); }, finish, size: { W, H, SC } };
  need();
})();
