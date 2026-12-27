/* Right-hand panels of the editor: Beautify (+ watermark) and Smart (OCR, hide sensitive data, QR, AI). */
(() => {
  const { $, el, call, icon, flash, paintIcons } = UI;
  const E = window.Editor;

  I18N.add({
    b_apply: { he: 'החל הייפוי בייצוא, העתקה ושמירה', en: 'Apply on export, copy and save' }, b_bg: { he: 'רקע', en: 'Background' }, b_pad: { he: 'ריווח', en: 'Padding' }, b_rad: { he: 'פינות', en: 'Corners' }, b_sha: { he: 'צל', en: 'Shadow' }, b_frame: { he: 'מסגרת', en: 'Frame' },
    fr_none: { he: 'ללא', en: 'None' }, fr_window: { he: 'חלון', en: 'Window' }, fr_browser: { he: 'דפדפן', en: 'Browser' }, b_prev: { he: 'תצוגה מקדימה', en: 'Preview' },
    wm_h: { he: 'סימן מים', en: 'Watermark' }, wm_on: { he: 'הוסף סימן מים', en: 'Add watermark' }, wm_text: { he: 'טקסט', en: 'Text' }, wm_op: { he: 'שקיפות', en: 'Opacity' }, wm_pos: { he: 'מיקום', en: 'Position' },
    pos_tl: { he: 'שמאל למעלה', en: 'Top left' }, pos_tr: { he: 'ימין למעלה', en: 'Top right' }, pos_bl: { he: 'שמאל למטה', en: 'Bottom left' }, pos_br: { he: 'ימין למטה', en: 'Bottom right' }, pos_c: { he: 'מרכז', en: 'Center' },
    s_ocr: { he: 'זיהוי טקסט (OCR)', en: 'Text recognition (OCR)' }, s_ocr_run: { he: 'זהה טקסט בתמונה', en: 'Recognise text' }, s_copy: { he: 'העתק טקסט', en: 'Copy text' }, s_astext: { he: 'הוסף כשכבת טקסט', en: 'Add as text layer' }, s_none: { he: 'לא נמצא טקסט', en: 'No text found' },
    s_sens: { he: 'הסתרת מידע רגיש', en: 'Hide sensitive data' }, s_sens_run: { he: 'מצא והסתר', en: 'Find and hide' }, s_sens_note: { he: 'זיהוי לפי OCR. ההסתרה היא קופסאות שחורות שאפשר לערוך או למחוק, ולכן כדאי לעבור על התוצאה.', en: 'Detected with OCR. Hidden with solid black boxes you can edit or delete, so check the result.' },
    sc_email: { he: 'אימייל', en: 'Email' }, sc_card: { he: 'כרטיס אשראי', en: 'Credit card' }, sc_iban: { he: 'IBAN', en: 'IBAN' }, sc_ip: { he: 'כתובת IP', en: 'IP address' }, sc_key: { he: 'מפתחות API', en: 'API keys' }, sc_secret: { he: 'מחרוזות סודיות', en: 'Secret strings' }, sc_phone: { he: 'טלפון', en: 'Phone' }, sc_nid: { he: 'תעודת זהות', en: 'Israeli ID' },
    s_found: { he: 'נמצאו {n} פריטים והוסתרו', en: 'Found {n} items and hid them' }, s_nothing: { he: 'לא נמצא מידע רגיש', en: 'Nothing sensitive found' },
    s_qr: { he: 'קוד QR', en: 'QR code' }, s_qr_run: { he: 'קרא קוד QR', en: 'Read QR code' }, s_noqr: { he: 'לא נמצא קוד QR', en: 'No QR code found' }, s_open: { he: 'פתח קישור', en: 'Open link' },
    s_ai: { he: 'בינה מלאכותית', en: 'Artificial intelligence' }, s_desc: { he: 'תאר את התמונה', en: 'Describe' }, s_ask: { he: 'שאל', en: 'Ask' }, s_ask_ph: { he: 'שאלה על התמונה…', en: 'A question about the picture…' }, s_tr: { he: 'תרגם', en: 'Translate' }, s_name: { he: 'שם ותגיות חכמים', en: 'Smart name & tags' },
    s_nokey: { he: 'אין מפתח API. הוסיפו מפתח (אפשר חינמי של Gemini) בהגדרות.', en: 'No API key. Add one (a free Gemini key works) in Settings.' }, s_gosettings: { he: 'פתח הגדרות', en: 'Open settings' }, s_named: { he: 'נשמר: {t}', en: 'Saved: {t}' }, s_working: { he: 'עובד…', en: 'Working…' },
    s_alt: { he: 'טקסט חלופי', en: 'Alt text' }, s_hebrew: { he: 'עברית', en: 'Hebrew' }, s_english: { he: 'אנגלית', en: 'English' }, s_arabic: { he: 'ערבית', en: 'Arabic' }, s_russian: { he: 'רוסית', en: 'Russian' }, s_french: { he: 'צרפתית', en: 'French' }, s_spanish: { he: 'ספרדית', en: 'Spanish' }, s_german: { he: 'גרמנית', en: 'German' }
  });

  let rev = 0, wordsRev = -1, words = [], ocrText = '';
  E.listeners.push(() => { rev++; schedulePreview(); });

  // ───────────────────────── persistence of defaults
  let saveT;
  function persist() { clearTimeout(saveT); saveT = setTimeout(() => call('app.settings.set', { patch: { beautify: { ...E.beauty }, watermark: { ...E.wm } } }).catch(() => {}), 500); }

  // ───────────────────────── beautify pane
  let prevCanvas = null, prevT;
  function schedulePreview() { clearTimeout(prevT); prevT = setTimeout(drawPreview, 120); }
  function drawPreview() {
    const host = $('#beauty-prev'); if (!host || !E.base || !$('#pane-beauty').classList.contains('on')) return;
    const flat = E.flatten();
    const k = Math.min(1, 900 / flat.width);
    const small = document.createElement('canvas'); small.width = Math.max(1, Math.round(flat.width * k)); small.height = Math.max(1, Math.round(flat.height * k)); small.getContext('2d').drawImage(flat, 0, 0, small.width, small.height);
    let out = Compose.beautify(small, { ...E.beauty, padding: E.beauty.padding * (small.width / Math.max(1, small.width)) });
    if (E.wm.on && E.wm.text) out = Compose.watermark(out, E.wm);
    host.innerHTML = ''; host.append(out); prevCanvas = out;
  }

  const row = (label, ...kids) => el('div', { class: 'f' }, el('label', {}, label), ...kids);
  const sl = (label, obj, key, min, max, step = 1) => { const v = el('span', { class: 'val' }, String(obj[key])); return row(label, el('input', { type: 'range', min, max, step, value: obj[key], oninput: e => { obj[key] = Number(e.target.value); v.textContent = e.target.value; schedulePreview(); }, onchange: persist }), v); };

  function renderBeauty() {
    const host = $('#pane-beauty'); host.innerHTML = '';
    host.append(el('div', { class: 'grp' }, el('h4', {}, T('b_prev')), el('div', { class: 'prev', id: 'beauty-prev' })));
    host.append(el('div', { class: 'grp' },
      row(T('b_apply'), el('input', { type: 'checkbox', checked: E.beauty.on, onchange: e => { E.beauty.on = e.target.checked; persist(); schedulePreview(); } })),
      el('h4', {}, T('b_bg')),
      el('div', { class: 'bgs' }, ...Object.entries(Compose.BGS).map(([k, v]) => el('div', { class: 'bgp' + (E.beauty.bg === k ? ' on' : ''), title: v.label, style: `background:${v.sw}`, onclick: () => { E.beauty.bg = k; persist(); renderBeauty(); drawPreview(); } })),
        el('input', { type: 'color', value: E.beauty.color, class: 'bgp' + (E.beauty.bg === 'solid' ? ' on' : ''), style: 'padding:0;width:100%;height:auto;aspect-ratio:4/3', onchange: e => { E.beauty.bg = 'solid'; E.beauty.color = e.target.value; persist(); renderBeauty(); drawPreview(); } })),
      sl(T('b_pad'), E.beauty, 'padding', 0, 200, 4), sl(T('b_rad'), E.beauty, 'radius', 0, 60), sl(T('b_sha'), E.beauty, 'shadow', 0, 100),
      row(T('b_frame'), el('div', { class: 'chips' }, ...[['none', 'fr_none'], ['window', 'fr_window'], ['browser', 'fr_browser']].map(([v, k]) => el('button', { class: 'chip' + (E.beauty.frame === v ? ' on' : ''), onclick: () => { E.beauty.frame = v; persist(); renderBeauty(); drawPreview(); } }, T(k)))))));
    host.append(el('div', { class: 'grp' }, el('h4', {}, T('wm_h')),
      row(T('wm_on'), el('input', { type: 'checkbox', checked: E.wm.on, onchange: e => { E.wm.on = e.target.checked; persist(); schedulePreview(); } })),
      row(T('wm_text'), el('input', { type: 'text', value: E.wm.text, oninput: e => { E.wm.text = e.target.value; schedulePreview(); }, onchange: persist })),
      sl(T('wm_op'), E.wm, 'opacity', 0.1, 1, 0.05),
      row(T('wm_pos'), el('select', { onchange: e => { E.wm.pos = e.target.value; persist(); schedulePreview(); } }, ...['tl', 'tr', 'bl', 'br', 'c'].map(p => el('option', { value: p, selected: E.wm.pos === p }, T('pos_' + p)))))));
    paintIcons(host); drawPreview();
  }

  // ───────────────────────── smart pane
  const cats = (window.RedactRules && RedactRules.CATEGORIES) || [];
  let chosen = new Set(['email', 'card', 'iban', 'key', 'secret', 'phone', 'nid']);

  async function pngB64(maxSide) {
    let flat = E.flatten();
    if (maxSide && Math.max(flat.width, flat.height) > maxSide) { const k = maxSide / Math.max(flat.width, flat.height); const c = document.createElement('canvas'); c.width = Math.round(flat.width * k); c.height = Math.round(flat.height * k); c.getContext('2d').drawImage(flat, 0, 0, c.width, c.height); flat = c; }
    return (await Compose.encode(flat, 'png')).b64;
  }
  async function guarded(btn, fn) {
    const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spin" style="width:14px;height:14px;border-width:2px"></span>${T('s_working')}`;
    try { return await fn(); }
    catch (e) {
      if (e.code === 'NO_KEY' || /NO_KEY/.test(e.message)) showAiError(); else flash(String(e.message || e).slice(0, 160), 'error');
    } finally { btn.disabled = false; btn.innerHTML = old; paintIcons(btn); }
  }
  function showAiError() {
    const out = $('#ai-out'); if (out) out.value = T('s_nokey');
    flash(T('s_nokey'), 'error');
  }
  const btn = (ic, label, fn, cls = '') => { const b = el('button', { class: 'btn sm ' + cls, onclick: () => guarded(b, fn), html: icon(ic) + `<span>${label}</span>` }); return b; };

  async function ensureOcr() {
    if (wordsRev === rev && words.length) return;
    const shot = await call('editor.stash', { dataBase64: await pngB64() });
    const r = await call('ocr.shot', { shot, langs: 'heb+eng' });
    words = r.words || []; ocrText = (r.text || '').trim(); wordsRev = rev;
  }

  function renderSmart() {
    const host = $('#pane-smart'); host.innerHTML = '';
    // OCR
    const ocrOut = el('textarea', { class: 'out', id: 'ocr-out', placeholder: '…', value: ocrText }); ocrOut.value = ocrText;
    host.append(el('div', { class: 'grp' }, el('h4', {}, T('s_ocr')),
      el('div', { class: 'chips' },
        btn('text', T('s_ocr_run'), async () => { wordsRev = -1; await ensureOcr(); ocrOut.value = ocrText || T('s_none'); if (E.libItem) call('editor.ocrText', { lib: E.libItem.id, text: ocrText }); }, 'gold'),
        el('button', { class: 'btn sm', onclick: async () => { await call('app.copyText', { text: ocrOut.value }); flash(T('copied')); } }, T('s_copy')),
        el('button', { class: 'btn sm', onclick: () => { if (!ocrOut.value.trim()) return; E.addObject({ type: 'text', x: 40, y: 40, text: ocrOut.value, size: E.style.size * .6, color: '#ffffff', bold: false, bgText: true, outline: false, opacity: 1, w: 10, h: 10 }, true); E.commit(); E.setTool('select'); } }, T('s_astext'))),
      el('div', { style: 'height:8px' }), ocrOut));

    // sensitive
    const found = el('div', { id: 'sens-out' });
    host.append(el('div', { class: 'grp' }, el('h4', {}, T('s_sens')),
      el('div', { class: 'chips' }, ...cats.map(c => el('button', { class: 'chip' + (chosen.has(c) ? ' on' : ''), onclick: ev => { chosen.has(c) ? chosen.delete(c) : chosen.add(c); ev.currentTarget.classList.toggle('on'); } }, T('sc_' + c)))),
      el('div', { style: 'height:10px' }),
      btn('shield', T('s_sens_run'), async () => {
        await ensureOcr();
        const hits = RedactRules.findSensitive(words, { types: [...chosen] });
        found.innerHTML = '';
        if (!hits.length) { found.append(el('div', { class: 'note' }, T('s_nothing'))); return; }
        for (const h of hits) E.addObject({ type: 'redact', x: h.bbox.x, y: h.bbox.y, w: h.bbox.width, h: h.bbox.height, color: '#000000', opacity: 1 });
        E.commit(); wordsRev = -1;
        found.append(el('div', { class: 'note' }, T('s_found', { n: hits.length })));
        for (const h of hits) found.append(el('div', { class: 'found' }, el('b', {}, T('sc_' + h.type)), el('span', { class: 'muted' }, h.text.replace(/./g, (c, i) => (i < 2 ? c : '•')))));
      }, 'gold'), el('div', { class: 'note' }, T('s_sens_note')), found));

    // QR
    const qrOut = el('div', { id: 'qr-out' });
    host.append(el('div', { class: 'grp' }, el('h4', {}, T('s_qr')),
      btn('qr', T('s_qr_run'), async () => {
        const shot = await call('editor.stash', { dataBase64: await pngB64() });
        const r = await call('qr.decodeShot', { shot });
        qrOut.innerHTML = '';
        if (!r) { qrOut.append(el('div', { class: 'note' }, T('s_noqr'))); return; }
        qrOut.append(el('textarea', { class: 'out', style: 'min-height:60px', readonly: true }, r.text));
        qrOut.append(el('div', { class: 'chips', style: 'margin-top:6px' }, el('button', { class: 'btn sm', onclick: async () => { await call('app.copyText', { text: r.text }); flash(T('copied')); } }, T('copy')), /^https?:\/\//i.test(r.text) ? el('button', { class: 'btn sm', onclick: () => call('app.openExternal', { url: r.text }) }, T('s_open')) : ''));
      }), qrOut));

    // AI
    const aiOut = el('textarea', { class: 'out', id: 'ai-out', placeholder: '…' });
    const q = el('input', { type: 'text', placeholder: T('s_ask_ph'), style: 'flex:1' });
    const toSel = el('select', {}, ...[['Hebrew', 's_hebrew'], ['English', 's_english'], ['Arabic', 's_arabic'], ['Russian', 's_russian'], ['French', 's_french'], ['Spanish', 's_spanish'], ['German', 's_german']].map(([v, k]) => el('option', { value: v }, T(k))));
    const show = r => { aiOut.value = r.text + (r.alt ? `\n\n${T('s_alt')}: ${r.alt}` : '') + `\n\n— ${r.provider} · ${r.model}`; };
    host.append(el('div', { class: 'grp' }, el('h4', {}, T('s_ai')),
      el('div', { class: 'chips' },
        btn('eye', T('s_desc'), async () => show(await call('ai.describe', { dataBase64: await pngB64(1800) }))),
        btn('wand', T('s_name'), async () => { const r = await call('ai.smartName', { dataBase64: await pngB64(1400) }); if (E.libItem) { await call('ai.applyName', { lib: E.libItem.id, title: r.title, tags: r.tags }); } aiOut.value = T('s_named', { t: r.title }) + '\n#' + r.tags.join(' #'); })),
      el('div', { class: 'f', style: 'margin-top:10px' }, q, btn('ai', T('s_ask'), async () => { if (!q.value.trim()) return; show(await call('ai.ask', { dataBase64: await pngB64(1800), question: q.value.trim() })); })),
      el('div', { class: 'f' }, toSel, btn('translate', T('s_tr'), async () => show(await call('ai.translate', { dataBase64: await pngB64(1800), to: toSel.value })))),
      aiOut, el('div', { class: 'chips', style: 'margin-top:6px' }, el('button', { class: 'btn sm', onclick: async () => { await call('app.copyText', { text: aiOut.value }); flash(T('copied')); } }, T('copy')), el('button', { class: 'btn sm ghost', onclick: () => call('app.hub.open', { section: 'settings' }) }, T('s_gosettings')))));
    paintIcons(host);
  }

  function render() { renderBeauty(); renderSmart(); }
  window.Panels = { init() { render(); }, render, onTab(tab) { if (tab === 'beauty') drawPreview(); } };
})();
