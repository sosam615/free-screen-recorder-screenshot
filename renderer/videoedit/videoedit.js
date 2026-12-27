(() => {
  const { $, $$, el, call, icon, flash, paintIcons } = UI;
  const libId = UI.qs.get('lib');

  I18N.add({
    v_export: { he: 'ייצוא', en: 'Export' }, v_edit: { he: 'עריכה', en: 'Edit' }, v_zoom: { he: 'זום', en: 'Zoom' }, v_subs: { he: 'כתוביות', en: 'Subtitles' }, v_loop: { he: 'לולאה', en: 'Loop' },
    v_clicks: { he: 'קליקים', en: 'Clicks' }, v_zoomspan: { he: 'זום אוטומטי', en: 'Auto-zoom' },
    v_trim: { he: 'חיתוך', en: 'Trim' }, v_start: { he: 'התחלה', en: 'Start' }, v_end: { he: 'סוף', en: 'End' }, v_sethere: { he: 'קבע כאן', en: 'Set here' }, v_len: { he: 'אורך אחרי עריכה', en: 'Length after edit' },
    v_speed: { he: 'מהירות', en: 'Speed' }, v_mute: { he: 'השתק שמע', en: 'Mute audio' }, v_noaudio: { he: 'אין שמע בהקלטה', en: 'No audio in this recording' },
    v_crop: { he: 'חיתוך מסגרת', en: 'Crop frame' }, v_none: { he: 'ללא', en: 'None' }, v_free: { he: 'חופשי', en: 'Free' },
    z_title: { he: 'זום אוטומטי לקליקים', en: 'Auto-zoom on clicks' }, z_on: { he: 'הפעל זום אוטומטי', en: 'Enable auto-zoom' }, z_strength: { he: 'עוצמה', en: 'Strength' }, z_hold: { he: 'משך החזקה', en: 'Hold time' }, z_follow: { he: 'מעקב אחרי העכבר', en: 'Follow the cursor' },
    z_spots: { he: 'נקודות זום שזוהו', en: 'Detected zoom spots' }, z_none: { he: 'אין קליקים בהקלטה הזו, אז אין מה להגדיל. הקלטות חדשות שומרות קליקים אוטומטית.', en: 'No clicks in this recording, so nothing to zoom on. New recordings keep clicks automatically.' },
    z_note: { he: 'הזום מוצג בתצוגה המקדימה ומוחל בייצוא.', en: 'Shown in the preview and applied on export.' },
    s_lang: { he: 'שפת הדיבור', en: 'Spoken language' }, s_auto: { he: 'זיהוי אוטומטי', en: 'Auto-detect' }, s_gen: { he: 'צור כתוביות ב-AI', en: 'Generate with AI' }, s_add: { he: 'הוסף כתובית כאן', en: 'Add cue here' }, s_burn: { he: 'צרוב את הכתוביות בווידאו', en: 'Burn subtitles into the video' }, s_save: { he: 'שמור קובץ SRT', en: 'Save SRT file' }, s_none: { he: 'אין כתוביות עדיין', en: 'No subtitles yet' }, s_working: { he: 'מתמלל…', en: 'Transcribing…' },
    s_nokey: { he: 'אין מפתח API. הוסיפו מפתח (אפשר חינמי של Gemini) בהגדרות.', en: 'No API key. Add one (a free Gemini key works) in Settings.' }, s_saved: { he: 'נשמר', en: 'Saved' },
    o_format: { he: 'פורמט', en: 'Format' }, o_quality: { he: 'איכות', en: 'Quality' }, o_fps: { he: 'קצב פריימים', en: 'Frame rate' }, o_go: { he: 'ייצא עכשיו', en: 'Export now' }, o_working: { he: 'מייצא…', en: 'Exporting…' }, o_done: { he: 'הקובץ נשמר', en: 'File saved' }, o_open: { he: 'פתח', en: 'Open' }, o_folder: { he: 'תיקייה', en: 'Folder' },
    q_high: { he: 'גבוהה', en: 'High' }, q_med: { he: 'בינונית', en: 'Medium' }, q_low: { he: 'קטנה', en: 'Small' },
    h_crop: { he: 'גררו את המסגרת לחיתוך', en: 'Drag the frame to crop' }, g_gif: { he: 'GIF בלי שמע, עד כ-15 פריימים לשנייה', en: 'GIF has no audio, about 15 frames per second' }
  });

  const V = { info: null, dur: 0, start: 0, end: 0, speed: 1, crop: null, cropRatio: 0, mute: false, loop: false, zoom: { on: false, zoom: 1.8, hold: 1.6, follow: true }, keys: [], subs: [], burn: true, format: 'mp4', quality: 'high', fps: 30, lang: '' };
  const v = $('#v');
  const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`; };

  // ───────── layout of the video inside the player
  let k = 1;
  function layout() {
    if (!V.info) return;
    const box = $('#player').getBoundingClientRect();
    const vw = V.info.width, vh = V.info.height;
    k = Math.min((box.width - 24) / vw, (box.height - 24) / vh, 1.6);
    $('#vwrap').style.width = Math.round(vw * k) + 'px'; $('#vwrap').style.height = Math.round(vh * k) + 'px';
    v.style.width = Math.round(vw * k) + 'px'; v.style.height = Math.round(vh * k) + 'px';
    drawCrop();
  }
  window.addEventListener('resize', layout);

  // ───────── zoom preview + keys
  function recomputeKeys() {
    const ev = V.info && V.info.events;
    V.keys = ev && ev.clicks && ev.clicks.length ? AutoZoom.computeKeys({ ...ev, duration: V.dur }, { zoom: V.zoom.zoom, hold: V.zoom.hold, follow: V.zoom.follow }) : [];
    drawTimeline();
  }
  function applyPreview() {
    if (!V.info) return;
    if (!V.zoom.on || !V.keys.length) { v.style.transform = ''; return; }
    const s = AutoZoom.sample(V.keys, v.currentTime), W = V.info.width, H = V.info.height;
    const left = Math.max(0, Math.min(W - W / s.z, s.cx - W / (2 * s.z))), top = Math.max(0, Math.min(H - H / s.z, s.cy - H / (2 * s.z)));
    v.style.transform = `scale(${s.z}) translate(${-left * k / 1}px, ${-top * k / 1}px)`;
    // translate is applied before scale in CSS order "scale translate": px values are in the unscaled space
  }

  // ───────── timeline
  const track = $('#track');
  const px = t => (V.dur ? (t / V.dur) * 100 : 0) + '%';
  function drawTimeline() {
    if (!V.dur) return;
    $('#tl-range').style.left = px(V.start); $('#tl-range').style.width = (((V.end - V.start) / V.dur) * 100) + '%';
    $('#h-start').style.left = px(V.start); $('#h-end').style.left = px(V.end);
    const zs = $('#tl-zoom'); zs.innerHTML = '';
    if (V.zoom.on) for (const s of AutoZoom.segments(V.keys)) zs.append(el('i', { style: `left:${px(s.t0)};width:${((s.t1 - s.t0) / V.dur) * 100}%` }));
    const mk = $('#tl-marks'); mk.innerHTML = '';
    const ev = V.info.events;
    if (ev && ev.clicks) for (const c of ev.clicks) mk.append(el('b', { style: `left:${px(c.t)}` }));
    for (const s of V.subs) mk.append(el('u', { style: `left:${px(s.start)};width:${Math.max(0.4, ((s.end - s.start) / V.dur) * 100)}%` }));
    headMove();
    updateLen();
  }
  function headMove() { $('#head').style.left = px(v.currentTime || 0); $('#time').textContent = `${fmt(v.currentTime || 0)} / ${fmt(V.dur)}`; }
  const tAt = e => { const r = track.getBoundingClientRect(); return Math.max(0, Math.min(V.dur, ((e.clientX - r.left) / r.width) * V.dur)); };
  let dragH = null;
  track.addEventListener('mousedown', e => {
    if (e.target.id === 'h-start') dragH = 'start'; else if (e.target.id === 'h-end') dragH = 'end'; else { v.currentTime = tAt(e); dragH = 'seek'; }
    e.preventDefault();
  });
  window.addEventListener('mousemove', e => {
    if (!dragH) return;
    const t = tAt(e);
    if (dragH === 'start') { V.start = Math.min(t, V.end - 0.2); v.currentTime = V.start; syncEdit(); }
    else if (dragH === 'end') { V.end = Math.max(t, V.start + 0.2); v.currentTime = V.end; syncEdit(); }
    else v.currentTime = t;
    drawTimeline();
  });
  window.addEventListener('mouseup', () => { dragH = null; });

  // ───────── transport
  const setPlayIcon = () => { $('#b-play').innerHTML = icon(v.paused ? 'play' : 'pause'); };
  function toggle() { if (v.paused) { if (v.currentTime >= V.end - 0.05 || v.currentTime < V.start) v.currentTime = V.start; v.play(); } else v.pause(); }
  $('#b-play').onclick = toggle;
  $('#b-back').onclick = () => { v.currentTime = Math.max(0, v.currentTime - 1); };
  $('#b-fwd').onclick = () => { v.currentTime = Math.min(V.dur, v.currentTime + 1); };
  $('#b-loop').onclick = e => { V.loop = !V.loop; e.currentTarget.classList.toggle('on', V.loop); };
  $('#b-vol').onclick = () => { v.muted = !v.muted; $('#b-vol').innerHTML = icon(v.muted ? 'minus' : 'speaker'); };
  v.addEventListener('play', setPlayIcon); v.addEventListener('pause', setPlayIcon);
  v.addEventListener('click', toggle);
  v.addEventListener('seeked', () => { headMove(); applyPreview(); });
  function frame() {
    if (V.info) {
      if (!v.paused && v.currentTime >= V.end) { if (V.loop) v.currentTime = V.start; else { v.pause(); v.currentTime = V.end; } }
      v.playbackRate = V.speed;
      headMove(); applyPreview();
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select')) return;
    const kk = e.key.toLowerCase();
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (kk === 'arrowleft') v.currentTime = Math.max(0, v.currentTime - (e.shiftKey ? 0.1 : 1));
    else if (kk === 'arrowright') v.currentTime = Math.min(V.dur, v.currentTime + (e.shiftKey ? 0.1 : 1));
    else if (kk === 'i') { V.start = Math.min(v.currentTime, V.end - 0.2); syncEdit(); drawTimeline(); }
    else if (kk === 'o') { V.end = Math.max(v.currentTime, V.start + 0.2); syncEdit(); drawTimeline(); }
    else if (kk === 'home') v.currentTime = V.start; else if (kk === 'end') v.currentTime = V.end;
  });

  // ───────── crop overlay
  function drawCrop() {
    const c = $('#crop');
    if (!V.crop) { c.classList.add('hide'); return; }
    c.classList.remove('hide'); c.innerHTML = '';
    c.style.left = V.crop.x * k + 'px'; c.style.top = V.crop.y * k + 'px'; c.style.width = V.crop.w * k + 'px'; c.style.height = V.crop.h * k + 'px';
    for (const [n, x, y] of [['nw', 0, 0], ['ne', 1, 0], ['sw', 0, 1], ['se', 1, 1]]) c.append(el('i', { 'data-h': n, style: `left:${x ? 'calc(100% - 6px)' : '-6px'};top:${y ? 'calc(100% - 6px)' : '-6px'};cursor:${n === 'nw' || n === 'se' ? 'nwse' : 'nesw'}-resize` }));
  }
  let cd = null;
  $('#crop').addEventListener('mousedown', e => { e.stopPropagation(); e.preventDefault(); cd = { h: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, o: { ...V.crop } }; });
  window.addEventListener('mousemove', e => {
    if (!cd || !V.crop) return;
    const dx = (e.clientX - cd.x) / k, dy = (e.clientY - cd.y) / k, W = V.info.width, H = V.info.height, o = cd.o;
    let { x, y, w, h } = o;
    if (cd.h === 'move') { x = Math.max(0, Math.min(W - w, o.x + dx)); y = Math.max(0, Math.min(H - h, o.y + dy)); }
    else {
      let l = o.x, t = o.y, r = o.x + o.w, b = o.y + o.h;
      if (cd.h.includes('w')) l = Math.max(0, Math.min(r - 32, o.x + dx)); if (cd.h.includes('e')) r = Math.min(W, Math.max(l + 32, o.x + o.w + dx));
      if (cd.h.includes('n')) t = Math.max(0, Math.min(b - 32, o.y + dy)); if (cd.h.includes('s')) b = Math.min(H, Math.max(t + 32, o.y + o.h + dy));
      w = r - l; h = b - t; x = l; y = t;
      if (V.cropRatio) { h = w / V.cropRatio; if (cd.h.includes('n')) y = b - h; if (y + h > H) { h = H - y; w = h * V.cropRatio; } }
    }
    V.crop = { x, y, w, h }; drawCrop(); updateLen();
  });
  window.addEventListener('mouseup', () => { cd = null; });
  function setCropRatio(r) {
    V.cropRatio = r;
    if (r === null) { V.crop = null; V.cropRatio = 0; }
    else {
      const W = V.info.width, H = V.info.height;
      let w = W * .8, h = r ? w / r : H * .8;
      if (h > H * .9) { h = H * .9; w = r ? h * r : w; }
      V.crop = { x: (W - w) / 2, y: (H - h) / 2, w, h };
    }
    drawCrop(); buildEdit();
  }

  // ───────── panes
  const row = (label, ...kids) => el('div', { class: 'f' }, el('label', {}, label), ...kids);
  const chips = (list, cur, on) => el('div', { class: 'chips' }, ...list.map(([val, text]) => el('button', { class: 'chip' + (String(cur) === String(val) ? ' on' : ''), onclick: () => on(val) }, text)));
  const outLen = () => Math.max(0, (V.end - V.start) / V.speed);
  function updateLen() { const n = $('#len-val'); if (n) n.textContent = fmt(outLen()); }
  function syncEdit() { const a = $('#in-start'), b = $('#in-end'); if (a) a.value = V.start.toFixed(1); if (b) b.value = V.end.toFixed(1); updateLen(); }

  function buildEdit() {
    const h = $('#pane-edit'); h.innerHTML = '';
    h.append(el('div', { class: 'grp' }, el('h4', {}, T('v_trim')),
      row(T('v_start'), el('input', { type: 'number', id: 'in-start', min: 0, step: .1, value: V.start.toFixed(1), onchange: e => { V.start = Math.max(0, Math.min(V.end - .2, Number(e.target.value))); drawTimeline(); } }), el('button', { class: 'btn sm', onclick: () => { V.start = Math.min(v.currentTime, V.end - .2); syncEdit(); drawTimeline(); } }, T('v_sethere'))),
      row(T('v_end'), el('input', { type: 'number', id: 'in-end', min: 0, step: .1, value: V.end.toFixed(1), onchange: e => { V.end = Math.min(V.dur, Math.max(V.start + .2, Number(e.target.value))); drawTimeline(); } }), el('button', { class: 'btn sm', onclick: () => { V.end = Math.max(v.currentTime, V.start + .2); syncEdit(); drawTimeline(); } }, T('v_sethere'))),
      el('div', { class: 'f' }, el('label', {}, T('v_len')), el('b', { id: 'len-val', style: 'color:var(--gold-hi)' }, fmt(outLen())))));
    h.append(el('div', { class: 'grp' }, el('h4', {}, T('v_speed')), chips([[0.5, '0.5×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×'], [2, '2×'], [3, '3×'], [4, '4×']], V.speed, s => { V.speed = s; buildEdit(); updateLen(); })));
    h.append(el('div', { class: 'grp' }, el('h4', {}, T('v_crop')), chips([[null, T('v_none')], [16 / 9, '16:9'], [4 / 3, '4:3'], [1, '1:1'], [9 / 16, '9:16'], [0, T('v_free')]], V.crop ? V.cropRatio : null, r => setCropRatio(r)), V.crop ? el('div', { class: 'note' }, `${Math.round(V.crop.w)} × ${Math.round(V.crop.h)}`) : ''));
    h.append(el('div', { class: 'grp' }, V.info.hasAudio ? row(T('v_mute'), el('input', { type: 'checkbox', checked: V.mute, onchange: e => { V.mute = e.target.checked; } })) : el('div', { class: 'note' }, T('v_noaudio'))));
    paintIcons(h);
  }

  function buildZoom() {
    const h = $('#pane-zoom'); h.innerHTML = '';
    const has = V.info.hasClicks;
    h.append(el('div', { class: 'grp' }, el('h4', {}, T('z_title')),
      has ? [
        row(T('z_on'), el('input', { type: 'checkbox', checked: V.zoom.on, onchange: e => { V.zoom.on = e.target.checked; recomputeKeys(); applyPreview(); } })),
        row(T('z_strength'), el('input', { type: 'range', min: 1.2, max: 3, step: .1, value: V.zoom.zoom, oninput: e => { V.zoom.zoom = Number(e.target.value); e.target.nextSibling.textContent = V.zoom.zoom.toFixed(1) + '×'; recomputeKeys(); } }), el('span', { class: 'val' }, V.zoom.zoom.toFixed(1) + '×')),
        row(T('z_hold'), el('input', { type: 'range', min: .6, max: 4, step: .1, value: V.zoom.hold, oninput: e => { V.zoom.hold = Number(e.target.value); e.target.nextSibling.textContent = V.zoom.hold.toFixed(1) + 's'; recomputeKeys(); } }), el('span', { class: 'val' }, V.zoom.hold.toFixed(1) + 's')),
        row(T('z_follow'), el('input', { type: 'checkbox', checked: V.zoom.follow, onchange: e => { V.zoom.follow = e.target.checked; recomputeKeys(); } })),
        el('div', { class: 'note' }, T('z_note'))
      ] : el('div', { class: 'note' }, T('z_none'))));
    if (has && V.keys.length) {
      h.append(el('div', { class: 'grp' }, el('h4', {}, T('z_spots')), el('div', { class: 'chips' }, ...AutoZoom.segments(V.keys).map(s => el('button', { class: 'chip', onclick: () => { v.currentTime = s.t0; } }, fmt(s.t0))))));
    }
  }

  function buildSubs() {
    const h = $('#pane-subs'); h.innerHTML = '';
    const list = el('div', { id: 'cues' });
    const msg = el('div', { class: 'note' });
    h.append(el('div', { class: 'grp' }, el('h4', {}, T('v_subs')),
      row(T('s_lang'), el('select', { onchange: e => { V.lang = e.target.value; } }, ...[['', T('s_auto')], ['Hebrew', 'עברית'], ['English', 'English'], ['Arabic', 'العربية'], ['Russian', 'Русский'], ['Spanish', 'Español'], ['French', 'Français'], ['German', 'Deutsch']].map(([val, t2]) => el('option', { value: val, selected: V.lang === val }, t2)))),
      el('div', { class: 'chips' },
        (() => { const b = el('button', { class: 'btn sm gold', html: icon('ai') + `<span>${T('s_gen')}</span>`, onclick: async () => {
          b.disabled = true; msg.textContent = T('s_working');
          try { const r = await call('video.subtitles', { lib: libId, lang: V.lang }); V.subs = r.segments; msg.textContent = `${r.segments.length} · ${r.provider}`; renderCues(); drawTimeline(); await call('video.saveSubs', { lib: libId, segments: V.subs }); }
          catch (e) { msg.textContent = (e.code === 'NO_KEY' || /NO_KEY/.test(e.message)) ? T('s_nokey') : String(e.message).slice(0, 200); }
          b.disabled = false; } }); return b; })(),
        el('button', { class: 'btn sm', onclick: () => { V.subs.push({ start: v.currentTime, end: Math.min(V.dur, v.currentTime + 2.5), text: '' }); V.subs.sort((a, b) => a.start - b.start); renderCues(); drawTimeline(); } }, T('s_add'))),
      msg, row(T('s_burn'), el('input', { type: 'checkbox', checked: V.burn, onchange: e => { V.burn = e.target.checked; } })), list,
      el('div', { class: 'chips', style: 'margin-top:10px' }, el('button', { class: 'btn sm', onclick: async () => { const r = await call('video.saveSrt', { lib: libId, segments: SRT.normalize(V.subs) }); flash(T('s_saved') + ' · ' + r.file.split(/[\\/]/).pop()); } }, T('s_save')))));
    paintIcons(h); renderCues();
    function renderCues() {
      list.innerHTML = '';
      if (!V.subs.length) { list.append(el('div', { class: 'note' }, T('s_none'))); return; }
      V.subs.forEach((s, i) => list.append(el('div', { class: 'cue' },
        el('input', { type: 'text', value: s.start.toFixed(1), onchange: e => { s.start = Number(e.target.value) || 0; drawTimeline(); }, onfocus: () => { v.currentTime = s.start; } }),
        el('input', { type: 'text', value: s.end.toFixed(1), onchange: e => { s.end = Number(e.target.value) || s.start + 1; drawTimeline(); } }),
        el('span'), el('button', { class: 'btn icon sm ghost danger', html: icon('close'), onclick: () => { V.subs.splice(i, 1); renderCues(); drawTimeline(); } }),
        el('textarea', { onchange: e => { s.text = e.target.value; call('video.saveSubs', { lib: libId, segments: V.subs }); } }, s.text))));
    }
  }

  function buildOut() {
    const h = $('#pane-out'); h.innerHTML = '';
    const bar = el('div', { class: 'bar hide' }, el('i')), res = el('div');
    const go = el('button', { class: 'btn gold', style: 'width:100%;justify-content:center', html: icon('download') + `<span>${T('o_go')}</span>`, onclick: async () => {
      go.disabled = true; bar.classList.remove('hide'); bar.firstChild.style.width = '2%'; res.innerHTML = ''; go.querySelector('span').textContent = T('o_working');
      try {
        const r = await call('video.export', { lib: libId, start: V.start, end: V.end, speed: V.speed, crop: V.crop ? { x: V.crop.x, y: V.crop.y, w: V.crop.w, h: V.crop.h } : null, mute: V.mute, format: V.format, quality: V.quality, fps: V.fps, autozoom: V.zoom.on, zoomOptions: { zoom: V.zoom.zoom, hold: V.zoom.hold, follow: V.zoom.follow }, subtitles: V.subs, burn: V.burn });
        bar.firstChild.style.width = '100%';
        res.append(el('div', { class: 'result' }, el('b', {}, T('o_done')), el('div', { class: 'note', style: 'direction:ltr;word-break:break-all' }, r.file), el('div', { class: 'note' }, `${r.width}×${r.height} · ${fmt(r.duration)} · ${(r.bytes / 1048576).toFixed(1)} MB`),
          el('div', { class: 'chips' }, el('button', { class: 'btn sm', onclick: () => call('app.open', { file: r.file }) }, T('o_open')), el('button', { class: 'btn sm', onclick: () => call('app.reveal', { file: r.file }) }, T('o_folder')))));
      } catch (e) { flash(String(e.message).slice(0, 200), 'error'); bar.classList.add('hide'); }
      go.disabled = false; go.querySelector('span').textContent = T('o_go');
    } });
    h.append(el('div', { class: 'grp' }, el('h4', {}, T('v_export')),
      row(T('o_format'), chips([['mp4', 'MP4'], ['webm', 'WebM'], ['gif', 'GIF']], V.format, f => { V.format = f; buildOut(); })),
      V.format === 'gif' ? el('div', { class: 'note' }, T('g_gif')) : row(T('o_quality'), chips([['high', T('q_high')], ['medium', T('q_med')], ['low', T('q_low')]], V.quality, q => { V.quality = q; buildOut(); })),
      row(T('o_fps'), chips([[24, '24'], [30, '30'], [60, '60']], V.fps, f => { V.fps = f; buildOut(); })),
      el('div', { class: 'f' }, el('label', {}, T('v_len')), el('b', { id: 'len-val', style: 'color:var(--gold-hi)' }, fmt(outLen()))),
      bar, go, res));
    paintIcons(h);
  }
  window.aurum.on('video.progress', p => { const b = document.querySelector('#pane-out .bar i'); if (b) b.style.width = Math.round(p * 100) + '%'; });
  $('#export-top').onclick = () => { $$('.tab').find(t => t.dataset.tab === 'out').click(); };

  function rebuild() { buildEdit(); buildZoom(); buildSubs(); buildOut(); paintIcons(document); I18N.apply(); }
  I18N.onChange(rebuild);
  $$('.tab').forEach(t => t.addEventListener('click', () => { $$('.tab').forEach(x => x.classList.toggle('on', x === t)); $$('.pane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + t.dataset.tab)); if (t.dataset.tab === 'out') buildOut(); }));

  // ───────── boot
  (async () => {
    const S = await call('app.settings.get'); I18N.set(S.settings.lang); document.documentElement.style.zoom = String(S.settings.uiZoom || 1);
    const info = await call('video.info', { lib: libId });
    V.info = info; V.dur = info.duration; V.end = info.duration; V.fps = Math.round(info.fps) || 30; V.format = info.item && info.item.type === 'gif' ? 'mp4' : (S.settings.record.format === 'gif' ? 'mp4' : S.settings.record.format);
    V.subs = (info.item && info.item.subtitles) || [];
    $('#vtitle').textContent = info.file.split(/[\\/]/).pop();
    document.title = 'Aurum · ' + $('#vtitle').textContent;
    v.src = `app://media/${libId}${info.file.slice(info.file.lastIndexOf('.'))}`;
    await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; });
    if (info.duration && isFinite(v.duration) && v.duration > 0 && Math.abs(v.duration - info.duration) > 1) V.dur = V.end = v.duration;
    $('#b-play').innerHTML = icon('play'); $('#b-back').innerHTML = icon('rotate'); $('#b-fwd').innerHTML = icon('rotate'); $('#b-fwd svg').style.transform = 'scaleX(-1)'; $('#b-vol').innerHTML = icon('speaker');
    recomputeKeys(); layout(); rebuild(); drawTimeline(); requestAnimationFrame(frame);
    $('#vhint').textContent = ''; setTimeout(layout, 100);
  })().catch(e => flash(String(e.message || e), 'error'));
})();
