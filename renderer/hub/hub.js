(() => {
  const { $, $$, el, call, icon, paintIcons, flash } = UI;

  I18N.add({
    palette: { he: 'חיפוש פקודות', en: 'Search commands' }, palette_ph: { he: 'הקלד פקודה…', en: 'Type a command…' },
    nav_home: { he: 'צילום', en: 'Capture' }, nav_library: { he: 'ספרייה', en: 'Library' }, nav_shortcuts: { he: 'קיצורי מקלדת', en: 'Shortcuts' }, nav_settings: { he: 'הגדרות', en: 'Settings' }, nav_about: { he: 'אודות', en: 'About' },
    hero_eyebrow: { he: 'סטודיו צילום והקלטה', en: 'Capture & recording studio' },
    hero_sub: { he: 'צילום מסך, הקלטת וידאו, עריכה, זיהוי טקסט ו-AI. הכול במקום אחד, בקליק אחד.', en: 'Screenshots, screen recording, editing, OCR and AI. Everything in one place, one click away.' },
    cmd_region: { he: 'צילום אזור', en: 'Capture region' }, cmd_record: { he: 'הקלטת וידאו', en: 'Record video' },
    recent: { he: 'אחרונים', en: 'Recent' }, see_all: { he: 'הכול', en: 'See all' },
    g_capture: { he: 'צילום', en: 'Capture' }, g_record: { he: 'הקלטה', en: 'Record' }, g_smart: { he: 'חכם', en: 'Smart' }, g_tools: { he: 'כלים', en: 'Tools' },
    lib_search: { he: 'חיפוש בשם, תג או טקסט שבתמונה…', en: 'Search by name, tag or text in the picture…' },
    lib_merge: { he: 'איחוד נבחרים', en: 'Merge selected' }, lib_empty: { he: 'עדיין אין כלום. לחצו PrintScreen כדי לצלם.', en: 'Nothing yet. Press PrintScreen to capture.' },
    f_all: { he: 'הכול', en: 'All' }, f_image: { he: 'תמונות', en: 'Images' }, f_video: { he: 'וידאו', en: 'Videos' }, f_gif: { he: 'GIF', en: 'GIFs' }, f_fav: { he: 'מועדפים', en: 'Favourites' },
    hk_reset: { he: 'איפוס כל הקיצורים', en: 'Reset all shortcuts' },
    hk_help: { he: 'לחצו על שדה ואז על צירוף המקשים הרצוי. Backspace מנקה, Esc מבטל.', en: 'Click a field, then press the keys you want. Backspace clears, Esc cancels.' },
    hk_press: { he: 'לחצו מקשים…', en: 'Press keys…' }, hk_none: { he: 'ללא', en: 'None' }, hk_fail: { he: 'תפוס על ידי תוכנה אחרת', en: 'Taken by another app' },
    s_general: { he: 'כללי', en: 'General' }, s_after: { he: 'אחרי צילום', en: 'After capture' }, s_record: { he: 'הקלטה', en: 'Recording' }, s_ai: { he: 'בינה מלאכותית', en: 'Artificial intelligence' }, s_beauty: { he: 'הייפוי וסימן מים', en: 'Beautify and watermark' }, s_claude: { he: 'חיבור ל-Claude', en: 'Connect to Claude' }, s_adv: { he: 'מתקדם', en: 'Advanced' },
    s_lang: { he: 'שפה', en: 'Language' }, s_zoom: { he: 'גודל הממשק', en: 'Interface size' }, s_savedir: { he: 'תיקיית צילומים', en: 'Screenshots folder' }, s_recdir: { he: 'תיקיית הקלטות', en: 'Recordings folder' },
    s_format: { he: 'פורמט שמירה', en: 'Save format' }, s_quality: { he: 'איכות JPG', en: 'JPG quality' }, s_filename: { he: 'תבנית שם קובץ', en: 'File name template' }, s_filename_h: { he: 'אפשר: {date} {time} {title} {mode} {n}', en: 'Use: {date} {time} {title} {mode} {n}' },
    a_copy: { he: 'העתק ללוח', en: 'Copy to clipboard' }, a_save: { he: 'שמור לספרייה', en: 'Save to library' }, a_editor: { he: 'פתח בעורך', en: 'Open in editor' }, a_toast: { he: 'הצג כרטיס קטן אם העורך סגור', en: 'Show a small card when the editor is off' }, a_pin: { he: 'הצמד למסך', en: 'Pin to screen' }, a_sound: { he: 'צליל צילום', en: 'Shutter sound' },
    r_fps: { he: 'קצב פריימים', en: 'Frame rate' }, r_format: { he: 'פורמט', en: 'Format' }, r_quality: { he: 'איכות', en: 'Quality' }, r_sys: { he: 'שמע מהמחשב', en: 'System audio' }, r_mic: { he: 'מיקרופון', en: 'Microphone' }, r_count: { he: 'ספירה לאחור (שניות)', en: 'Countdown (seconds)' }, r_clicks: { he: 'הדגשת קליקים', en: 'Highlight clicks' }, r_keys: { he: 'הצגת מקשים', en: 'Show keystrokes' }, r_webcam: { he: 'בועת מצלמה', en: 'Camera bubble' }, r_cursor: { he: 'הצג סמן עכבר', en: 'Show mouse cursor' },
    q_high: { he: 'גבוהה', en: 'High' }, q_med: { he: 'בינונית', en: 'Medium' }, q_low: { he: 'נמוכה (קובץ קטן)', en: 'Low (small file)' },
    ai_intro: { he: 'המפתחות נשמרים מוצפנים במחשב שלך ונשלחים רק לספק שבחרת. אפשר להשתמש במפתח חינמי של Gemini.', en: 'Keys are stored encrypted on this PC and only sent to the provider you choose. A free Gemini key works.' },
    ai_key: { he: 'מפתח API', en: 'API key' }, ai_test: { he: 'בדוק', en: 'Test' }, ai_set: { he: 'מוגדר', en: 'Set' }, ai_empty: { he: 'לא מוגדר', en: 'Not set' }, ai_ok: { he: 'עובד', en: 'Works' }, ai_remove: { he: 'הסר', en: 'Remove' }, ai_tasks: { he: 'איזה מודל עושה מה', en: 'Which model does what' }, ai_account: { he: 'מזהה חשבון', en: 'Account id' },
    b_on: { he: 'הייפוי פעיל כברירת מחדל', en: 'Beautify on by default' }, b_pad: { he: 'ריווח', en: 'Padding' }, b_radius: { he: 'פינות מעוגלות', en: 'Corner radius' }, b_shadow: { he: 'צל', en: 'Shadow' }, w_on: { he: 'סימן מים בייצוא', en: 'Watermark on export' }, w_text: { he: 'טקסט הסימן', en: 'Watermark text' }, w_op: { he: 'שקיפות', en: 'Opacity' },
    c_intro: { he: 'כך Claude יוכל לצלם, להקליט ולחפש בספרייה שלך. הפעילו פעם אחת:', en: 'This lets Claude capture, record and search your library. Run once:' }, c_skill: { he: 'מיקום ה-Skill', en: 'Skill location' },
    reset_all: { he: 'איפוס כל ההגדרות', en: 'Reset all settings' }, reset_confirm: { he: 'לאפס את כל ההגדרות?', en: 'Reset all settings?' }, browse: { he: 'בחירה…', en: 'Browse…' },
    about_text: { he: 'Aurum הוא סטודיו צילום והקלטה ל-Windows: צילום אזור וחלון וגלילה, הקלטת וידאו ו-GIF עם זום אוטומטי, עורך הערות, הסתרת מידע רגיש, OCR, תרגום ו-AI. עובד גם מתוך Claude.', en: 'Aurum is a capture and recording studio for Windows: region, window and scrolling capture, video and GIF with auto-zoom, an annotation editor, sensitive-data redaction, OCR, translation and AI. It also works from inside Claude.' },
    del_confirm: { he: 'להעביר לפח?', en: 'Move to the recycle bin?' }, merged: { he: 'האיחוד נפתח בעורך', en: 'Merged picture opened in the editor' },
    mic_device: { he: 'התקן מיקרופון', en: 'Microphone device' }, mic_default: { he: 'ברירת מחדל של המערכת', en: 'System default' },
    tag_add: { he: 'הוסף תג…', en: 'Add tag…' }, title_edit: { he: 'שם חדש', en: 'New name' }, ocr_run: { he: 'זהה טקסט', en: 'Recognise text' }
  });

  let S = null, cmds = [], lib = [], libFilter = { type: '', fav: false, tag: '' }, selected = new Set(), hkStatus = {};

  const kb = a => String(a || '').replace(/Control/g, 'Ctrl').replace(/Super/g, 'Win') || '';

  // ───────── navigation
  function go(sec) {
    $$('.sec').forEach(s => s.classList.toggle('on', s.id === 'sec-' + sec));
    $$('.nav').forEach(n => n.classList.toggle('on', n.dataset.go === sec));
    if (sec === 'library') loadLibrary();
    if (sec === 'home') loadRecent();
    $('.main').scrollTop = 0;
  }
  document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); });
  window.aurum.on('hub.go', go);

  // ───────── home
  const GROUPS = ['capture', 'record', 'smart', 'tools'];
  function renderGroups() {
    const host = $('#groups'); host.innerHTML = '';
    for (const g of GROUPS) {
      const list = cmds.filter(c => c.group === g && c.id !== 'app.settings' && c.id !== 'app.hub');
      if (!list.length) continue;
      host.append(el('div', { class: 'sec-head' }, el('h3', {}, T('g_' + g))));
      const grid = el('div', { class: 'tiles' });
      for (const c of list) {
        grid.append(el('button', { class: 'tile', onclick: () => call('app.command.run', { id: c.id }) },
          el('div', { class: 'row' }, el('span', { class: 'ti', html: icon(c.icon || 'info') }), c.hotkey ? el('span', { class: 'kbd' }, kb(c.hotkey)) : ''),
          el('b', {}, I18N.pick(c.title))));
      }
      host.append(grid);
    }
    const reg = cmds.find(c => c.id === 'capture.region'), rec = cmds.find(c => c.id === 'record.start');
    $('#hero-region-key').textContent = reg ? kb(reg.hotkey) : '';
    $('#hero-record-key').textContent = rec ? kb(rec.hotkey) : '';
    $('#hero-record').classList.toggle('hide', !rec);
  }
  $('#hero-region').onclick = () => call('app.command.run', { id: 'capture.region' });
  $('#hero-record').onclick = () => call('app.command.run', { id: 'record.start' });

  async function loadRecent() {
    const items = await call('library.list', { q: '' });
    const host = $('#recent'); host.innerHTML = '';
    if (!items.length) { host.append(el('div', { class: 'muted', style: 'grid-column:1/-1;padding:14px 0' }, T('lib_empty'))); return; }
    for (const it of items.slice(0, 8)) {
      host.append(el('div', { class: 'thumb', style: `background-image:url("${it.thumb}")`, onclick: () => call('library.edit', { id: it.id }) },
        it.type !== 'image' ? el('span', { class: 'tag' }, it.type.toUpperCase()) : ''));
    }
  }

  // ───────── library
  const FILTERS = [['', 'f_all'], ['image', 'f_image'], ['video', 'f_video'], ['gif', 'f_gif'], ['fav', 'f_fav']];
  function renderChips() {
    const host = $('#lib-chips'); host.innerHTML = '';
    for (const [k, label] of FILTERS) {
      const on = k === 'fav' ? libFilter.fav : (!libFilter.fav && libFilter.type === k);
      host.append(el('button', { class: 'chip' + (on ? ' on' : ''), onclick: () => { libFilter = { type: k === 'fav' ? '' : k, fav: k === 'fav', tag: libFilter.tag }; loadLibrary(); } }, T(label)));
    }
  }
  const fmtDate = t => new Date(t).toLocaleString(I18N.lang === 'he' ? 'he-IL' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });

  async function loadLibrary() {
    renderChips();
    const q = $('#lib-q').value;
    lib = await call('library.list', { q, filter: { type: libFilter.type, fav: libFilter.fav, tag: libFilter.tag } });
    const tags = await call('library.tags');
    const tb = $('#lib-tags'); tb.innerHTML = '';
    for (const { tag, n } of tags.slice(0, 18)) tb.append(el('button', { class: 'chip' + (libFilter.tag === tag ? ' on' : ''), onclick: () => { libFilter.tag = libFilter.tag === tag ? '' : tag; loadLibrary(); } }, `#${tag} · ${n}`));
    const grid = $('#lib-grid'); grid.innerHTML = '';
    $('#lib-empty').classList.toggle('hide', lib.length > 0);
    for (const it of lib) grid.append(libCard(it));
    updateMerge();
  }

  function libCard(it) {
    const sel = selected.has(it.id);
    const name = it.title || (it.file ? it.file.split(/[\\/]/).pop() : '');
    const card = el('div', { class: 'lcard' + (sel ? ' sel' : ''), 'data-id': it.id },
      el('div', { class: 'img', style: `background-image:url("${it.thumb}")`, ondblclick: () => call('library.edit', { id: it.id }), onclick: e => { if (e.ctrlKey || e.shiftKey || selected.size) toggleSel(it.id, card); else call('library.edit', { id: it.id }); } }),
      el('input', { type: 'checkbox', class: 'selbox', checked: sel, onclick: e => { e.stopPropagation(); toggleSel(it.id, card); } }),
      it.type !== 'image' ? el('span', { class: 'badge' }, it.type.toUpperCase()) : '',
      el('div', { class: 'acts' },
        el('button', { class: 'btn icon sm fav', title: T('f_fav'), html: icon('star'), onclick: async () => { await call('library.update', { id: it.id, patch: { fav: !it.fav } }); loadLibrary(); } }),
        it.type === 'image' ? el('button', { class: 'btn icon sm', title: T('copy'), html: icon('copy'), onclick: async () => { await call('library.copy', { id: it.id }); flash(T('copied')); } }) : '',
        it.type === 'image' ? el('button', { class: 'btn icon sm', title: T('pin'), html: icon('pin'), onclick: () => call('library.pin', { id: it.id }) }) : '',
        el('button', { class: 'btn icon sm', title: T('folder'), html: icon('folder'), onclick: () => call('library.reveal', { id: it.id }) }),
        el('button', { class: 'btn icon sm danger', title: T('delete'), html: icon('trash'), onclick: async () => { if (confirm(T('del_confirm'))) { await call('library.remove', { id: it.id }); loadLibrary(); } } })),
      el('div', { class: 'meta' },
        el('div', { class: 't', title: name, ondblclick: async () => { const v = prompt(T('title_edit'), it.title || ''); if (v != null) { await call('library.update', { id: it.id, patch: { title: v } }); loadLibrary(); } } }, name),
        el('div', { class: 's' }, `${fmtDate(it.created)}${it.w ? ' · ' + it.w + '×' + it.h : ''}${it.exists === false ? ' · ✗' : ''}`),
        el('div', { class: 's', style: 'display:flex;gap:4px;flex-wrap:wrap' },
          ...(it.tags || []).map(tg => el('span', { class: 'kbd', style: 'cursor:pointer', title: T('delete'), onclick: async () => { await call('library.update', { id: it.id, patch: { tags: it.tags.filter(x => x !== tg) } }); loadLibrary(); } }, '#' + tg)),
          el('span', { class: 'kbd', style: 'cursor:pointer;opacity:.7', onclick: async () => { const v = prompt(T('tag_add')); if (v && v.trim()) { await call('library.update', { id: it.id, patch: { tags: [...new Set([...(it.tags || []), v.trim().replace(/^#/, '')])] } }); loadLibrary(); } } }, '+'))));
    return card;
  }
  function toggleSel(id, card) { if (selected.has(id)) selected.delete(id); else selected.add(id); card.classList.toggle('sel', selected.has(id)); const cb = card.querySelector('.selbox'); if (cb) cb.checked = selected.has(id); updateMerge(); }
  function updateMerge() { const b = $('#lib-merge'); b.disabled = selected.size < 2; b.querySelector('[data-t]').textContent = T('lib_merge') + (selected.size ? ` (${selected.size})` : ''); }
  $('#lib-merge').onclick = async () => { await call('library.merge', { ids: [...selected], options: { layout: 'vertical' } }); selected.clear(); flash(T('merged')); loadLibrary(); };
  $('#lib-folder').onclick = () => call('app.open', { file: S.paths.pictures });
  let qT; $('#lib-q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(loadLibrary, 180); });
  window.aurum.on('library.changed', () => { if ($('#sec-library').classList.contains('on')) loadLibrary(); else loadRecent(); });
  window.addEventListener('focus', () => { if ($('#sec-library').classList.contains('on')) loadLibrary(); else if ($('#sec-home').classList.contains('on')) loadRecent(); });

  // ───────── shortcuts
  function toAccel(e) {
    const code = e.code; let key = null;
    if (/^Key[A-Z]$/.test(code)) key = code.slice(3);
    else if (/^Digit\d$/.test(code)) key = code.slice(5);
    else if (/^F\d{1,2}$/.test(code)) key = code;
    else if (/^Numpad\d$/.test(code)) key = 'num' + code.slice(6);
    else key = { PrintScreen: 'PrintScreen', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Space: 'Space', Enter: 'Return', Tab: 'Tab', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' }[code] || null;
    if (!key) return null;
    const mods = [];
    if (e.ctrlKey) mods.push('Control'); if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift'); if (e.metaKey) mods.push('Super');
    const bare = key === 'PrintScreen' || /^F\d/.test(key);
    if (!mods.length && !bare) return null;
    return [...mods, key].join('+');
  }
  function renderHotkeys() {
    const host = $('#hk-list'); host.innerHTML = '';
    for (const c of cmds) {
      const st = hkStatus[c.id] || {};
      const input = el('input', { type: 'text', readonly: true, value: kb(c.hotkey) || T('hk_none') });
      input.addEventListener('focus', () => { input.classList.add('rec'); input.value = T('hk_press'); });
      input.addEventListener('blur', () => { input.classList.remove('rec'); input.value = kb(c.hotkey) || T('hk_none'); });
      input.addEventListener('keydown', async e => {
        e.preventDefault(); e.stopPropagation();
        if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
        if (e.key === 'Escape') return input.blur();
        let acc = (e.key === 'Backspace' || e.key === 'Delete') ? '' : toAccel(e);
        if (acc === null) return;
        hkStatus = await call('app.hotkey.set', { id: c.id, accelerator: acc });
        S = await call('app.settings.get'); cmds = S.commands.map(x => ({ ...x, hotkey: x.effective })); hkStatus = S.hotkeyStatus;
        renderHotkeys(); renderGroups();
      });
      host.append(el('div', { class: 'hk' }, el('div', { class: 'name' }, el('span', { html: icon(c.icon || 'info') }), I18N.pick(c.title)), st.ok === false ? el('span', { class: 'bad' }, T('hk_fail')) : '', input));
    }
  }
  $('#hk-reset').onclick = async () => { hkStatus = await call('app.hotkey.reset'); await refresh(); renderHotkeys(); };

  // ───────── settings
  function get(path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), S.settings); }
  function patchOf(path, v) { const ks = path.split('.'); const root = {}; let o = root; ks.forEach((k, i) => { o[k] = i === ks.length - 1 ? v : {}; o = o[k]; }); return root; }
  async function save(path, v) { S.settings = await call('app.settings.set', { patch: patchOf(path, v) }); }

  const row = (label, hint, ctl) => el('div', { class: 'set-row' }, el('div', { class: 'lab' }, label, hint ? el('small', {}, hint) : ''), ctl);
  const toggle = (path, label, hint) => row(label, hint, el('input', { type: 'checkbox', checked: !!get(path), onchange: e => save(path, e.target.checked) }));
  const select = (path, label, opts, hint, cast) => row(label, hint, el('select', { onchange: e => save(path, cast ? cast(e.target.value) : e.target.value) }, ...opts.map(([v, t]) => el('option', { value: v, selected: String(get(path)) === String(v) }, t))));
  const text = (path, label, hint, ph) => row(label, hint, el('input', { type: 'text', value: get(path) || '', placeholder: ph || '', onchange: e => save(path, e.target.value) }));
  const range = (path, label, min, max, step) => row(label, '', el('div', { class: 'row' }, el('input', { type: 'range', min, max, step: step || 1, value: get(path), style: 'width:180px', oninput: e => { e.target.nextSibling.textContent = e.target.value; }, onchange: e => save(path, Number(e.target.value)) }), el('span', { class: 'kbd' }, String(get(path)))));
  const group = (title, iconName, ...rows) => el('div', { class: 'set-group' }, el('h3', { html: icon(iconName) + '<span>' + title + '</span>' }), el('div', { class: 'card set-card' }, ...rows));
  const folderRow = (path, label) => row(label, '', el('div', { class: 'row' }, el('input', { type: 'text', value: get(path) || '', placeholder: path === 'saveDir' ? S.paths.pictures : S.paths.videos, readonly: true }), el('button', { class: 'btn sm', onclick: async () => { const d = await call('app.pickFolder', {}); if (d) { await save(path, d); renderSettings(); } } }, T('browse')), get(path) ? el('button', { class: 'btn sm ghost', onclick: async () => { await save(path, ''); renderSettings(); } }, T('reset')) : ''));

  async function renderSettings() {
    const host = $('#settings'); host.innerHTML = '';
    const info = await call('app.sys.info');
    const keys = await call('app.ai.keys');
    const providers = await call('app.ai.providers');
    const tasks = await call('app.ai.tasks');

    host.append(
      group(T('s_general'), 'gear',
        select('lang', T('s_lang'), [['he', 'עברית'], ['en', 'English']], '', v => v),
        select('uiZoom', T('s_zoom'), [[0.9, '90%'], [1, '100%'], [1.1, '110%'], [1.25, '125%'], [1.5, '150%']], '', Number),
        folderRow('saveDir', T('s_savedir')), folderRow('recordDir', T('s_recdir')),
        select('format', T('s_format'), [['png', 'PNG'], ['jpg', 'JPG']]), range('quality', T('s_quality'), 50, 100),
        text('filename', T('s_filename'), T('s_filename_h'))),
      group(T('s_after'), 'check',
        toggle('after.copy', T('a_copy')), toggle('after.save', T('a_save')), toggle('after.editor', T('a_editor')), toggle('after.toast', T('a_toast')), toggle('after.pin', T('a_pin')), toggle('capture.sound', T('a_sound'))),
      group(T('s_record'), 'record',
        select('record.fps', T('r_fps'), [[15, '15'], [24, '24'], [30, '30'], [60, '60']], '', Number),
        select('record.format', T('r_format'), [['mp4', 'MP4'], ['webm', 'WebM'], ['gif', 'GIF']]),
        select('record.quality', T('r_quality'), [['high', T('q_high')], ['medium', T('q_med')], ['low', T('q_low')]]),
        toggle('record.audioSystem', T('r_sys')), toggle('record.audioMic', T('r_mic')), micRow(), toggle('record.cursor', T('r_cursor')), toggle('record.clicks', T('r_clicks')), toggle('record.keys', T('r_keys')), toggle('record.webcam', T('r_webcam')),
        select('record.countdown', T('r_count'), [[0, '0'], [3, '3'], [5, '5'], [10, '10']], '', Number)),
      aiGroup(providers, keys, tasks),
      group(T('s_beauty'), 'wand',
        toggle('beautify.on', T('b_on')), range('beautify.padding', T('b_pad'), 0, 160, 4), range('beautify.radius', T('b_radius'), 0, 40), range('beautify.shadow', T('b_shadow'), 0, 100),
        toggle('watermark.on', T('w_on')), text('watermark.text', T('w_text')), range('watermark.opacity', T('w_op'), 0.1, 1, 0.05)),
      claudeGroup(info),
      group(T('s_adv'), 'sliders',
        row(T('reset_all'), '', el('button', { class: 'btn danger', onclick: async () => { if (confirm(T('reset_confirm'))) { await call('app.settings.reset'); await refresh(); renderSettings(); } } }, T('reset'))))
    );
    paintIcons(host);
  }

  // microphone list: device names are only visible once the page has been granted the microphone
  function micRow() {
    const sel = el('select', { onchange: e => save('record.mic', e.target.value) }, el('option', { value: '' }, T('mic_default')));
    (async () => {
      try {
        try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); } catch { /* names may be blank */ }
        const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
        for (const d of devs) sel.append(el('option', { value: d.deviceId, selected: get('record.mic') === d.deviceId }, d.label || d.deviceId.slice(0, 8)));
      } catch { /* no devices */ }
    })();
    return row(T('mic_device'), '', sel);
  }

  function aiGroup(providers, keys, tasks) {
    const rows = [el('div', { class: 'muted', style: 'padding:12px 0' }, T('ai_intro'))];
    for (const p of providers.filter(p => ['gemini', 'anthropic', 'openai', 'openrouter', 'groq', 'mistral', 'github', 'cerebras', 'cloudflare'].includes(p.id))) {
      const st = el('span', { class: 'state ' + (keys[p.id] ? 'ok' : '') }, keys[p.id] ? T('ai_set') + ' …' + keys[p.id].tail : T('ai_empty'));
      const input = el('input', { type: 'password', placeholder: T('ai_key'), autocomplete: 'off' });
      const acct = p.needsAccountId ? el('input', { type: 'text', placeholder: T('ai_account'), style: 'width:140px' }) : null;
      const testBtn = el('button', { class: 'btn sm', onclick: async () => {
        testBtn.disabled = true; st.className = 'state'; st.textContent = '…';
        try { await call('app.ai.testKey', { provider: p.id, key: input.value.trim() || undefined, accountId: acct && acct.value.trim() }); st.className = 'state ok'; st.textContent = T('ai_ok'); }
        catch (e) { st.className = 'state bad'; st.textContent = String(e.message).slice(0, 60); }
        testBtn.disabled = false;
      } }, T('ai_test'));
      input.addEventListener('change', async () => { if (!input.value.trim()) return; const k = await call('app.ai.setKey', { provider: p.id, key: input.value.trim(), accountId: acct && acct.value.trim() }); input.value = ''; Object.assign(keys, k); st.className = 'state ok'; st.textContent = T('ai_set') + ' …' + (k[p.id] ? k[p.id].tail : ''); });
      rows.push(el('div', { class: 'set-row keyrow' }, el('div', { class: 'lab' }, el('b', {}, `${p.icon || ''} ${p.name}`), el('small', {}, p.tagline || '')), acct || '', input, testBtn, st,
        keys[p.id] ? el('button', { class: 'btn sm ghost', onclick: async () => { await call('app.ai.setKey', { provider: p.id, key: '' }); renderSettings(); } }, T('ai_remove')) : ''));
    }
    rows.push(el('div', { class: 'lab', style: 'padding:14px 0 4px;color:var(--gold-hi)' }, T('ai_tasks')));
    for (const t of tasks) rows.push(el('div', { class: 'set-row' }, el('div', { class: 'lab' }, I18N.pick(t.label)), el('span', { class: 'muted' }, t.assigned ? `${t.assigned.provider} · ${t.assigned.model}` : '—')));
    return group(T('s_ai'), 'ai', ...rows);
  }

  function claudeGroup(info) {
    const mcp = info.mcp || '';
    const cmd = `claude mcp add aurum -- node "${mcp}"`;
    return group(T('s_claude'), 'wand',
      el('div', { style: 'padding:12px 0' }, el('div', { class: 'muted', style: 'margin-bottom:8px' }, T('c_intro')), el('code', { class: 'snip' }, cmd),
        el('div', { class: 'row', style: 'margin-top:10px' }, el('button', { class: 'btn sm', onclick: async () => { await call('app.copyText', { text: cmd }); flash(T('copied')); } }, el('span', { html: icon('copy') }), T('copy')))),
      row(T('c_skill'), '', el('code', { class: 'kbd', style: 'direction:ltr;max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, info.skill || '')));
  }

  // ───────── about
  function renderAbout() {
    const list = $('#about-list'); list.innerHTML = '';
    const n = cmds.length;
    [`${n} ${I18N.lang === 'he' ? 'פקודות' : 'commands'} · Windows`, 'Mixed-DPI · PNG / JPG / WebP / PDF', 'MP4 · WebM · GIF', 'OCR עברית + English', 'MCP · Skill'].forEach(t => list.append(el('li', {}, t)));
  }

  // ───────── palette
  let palIdx = 0, palItems = [];
  function openPalette() { $('#palette').classList.remove('hide'); $('#palette-q').value = ''; renderPalette(); $('#palette-q').focus(); }
  function closePalette() { $('#palette').classList.add('hide'); }
  function renderPalette() {
    const q = $('#palette-q').value.trim().toLowerCase();
    const navs = [['home', 'nav_home', 'home'], ['library', 'nav_library', 'grid'], ['shortcuts', 'nav_shortcuts', 'keyboard'], ['settings', 'nav_settings', 'gear'], ['about', 'nav_about', 'info']].map(([id, k, ic]) => ({ nav: id, title: T(k), icon: ic }));
    palItems = [...cmds.filter(c => !c.hidden || c.id === 'app.settings').map(c => ({ cmd: c.id, title: I18N.pick(c.title), icon: c.icon, hotkey: c.hotkey })), ...navs]
      .filter(x => !q || x.title.toLowerCase().includes(q) || (x.cmd || '').includes(q)).slice(0, 14);
    palIdx = Math.min(palIdx, Math.max(0, palItems.length - 1));
    const list = $('#palette-list'); list.innerHTML = '';
    palItems.forEach((x, i) => list.append(el('div', { class: 'pitem' + (i === palIdx ? ' on' : ''), onclick: () => runPal(x) }, el('span', { html: icon(x.icon || 'info') }), x.title, el('span', { class: 'spacer' }), x.hotkey ? el('span', { class: 'kbd' }, kb(x.hotkey)) : '')));
  }
  function runPal(x) { closePalette(); if (x.nav) go(x.nav); else call('app.command.run', { id: x.cmd }); }
  $('#palette-btn').onclick = openPalette;
  $('#palette-q').addEventListener('input', () => { palIdx = 0; renderPalette(); });
  $('#palette').addEventListener('mousedown', e => { if (e.target.id === 'palette') closePalette(); });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if ($('#palette').classList.contains('hide')) return;
    if (e.key === 'Escape') closePalette();
    else if (e.key === 'ArrowDown') { palIdx = Math.min(palItems.length - 1, palIdx + 1); renderPalette(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { palIdx = Math.max(0, palIdx - 1); renderPalette(); e.preventDefault(); }
    else if (e.key === 'Enter' && palItems[palIdx]) runPal(palItems[palIdx]);
  });

  // ───────── boot
  async function refresh() {
    S = await call('app.settings.get');
    cmds = S.commands.map(c => ({ ...c, hotkey: c.effective }));
    hkStatus = S.hotkeyStatus;
    I18N.set(S.settings.lang);
    document.documentElement.style.zoom = String(S.settings.uiZoom || 1);
    $('#lang-label').textContent = S.settings.lang === 'he' ? 'EN' : 'עב';
    $('#version').textContent = 'Aurum ' + S.version;
  }
  async function rerender() { renderGroups(); renderHotkeys(); renderAbout(); await renderSettings(); I18N.apply(); paintIcons(document); loadRecent(); }

  $('#lang-btn').onclick = async () => { await call('app.settings.set', { patch: { lang: I18N.lang === 'he' ? 'en' : 'he' } }); };
  window.aurum.on('settings.changed', async () => { const old = S && S.settings.lang; await refresh(); if (old !== S.settings.lang) { await rerender(); if ($('#sec-library').classList.contains('on')) loadLibrary(); } else document.documentElement.style.zoom = String(S.settings.uiZoom || 1); });

  (async () => {
    await refresh();
    $('#logo').innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e7c1"/><stop offset="1" stop-color="#c98c32"/></linearGradient></defs><g stroke="url(#lg)" stroke-width="1.2" fill="none"><path d="M12 2 21 8v8l-9 6-9-6V8l9-6Z"/><path d="M12 2v20M3 8l18 8M21 8 3 16"/></g><g fill="#f6e7c1"><circle cx="12" cy="2" r="1.4"/><circle cx="21" cy="8" r="1.4"/><circle cx="21" cy="16" r="1.4"/><circle cx="12" cy="22" r="1.4"/><circle cx="3" cy="16" r="1.4"/><circle cx="3" cy="8" r="1.4"/><circle cx="12" cy="12" r="1.8"/></g></svg>';
    await rerender();
    Lattice.start($('#hero-lattice'), { density: 7500 });
    Lattice.start($('#about-lattice'), { density: 12000, alpha: .7 });
    const sec = UI.qs.get('s'); if (sec) go(sec);
    setTimeout(() => document.body.classList.add('ready'), 50);
  })();
})();
