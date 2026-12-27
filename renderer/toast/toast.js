(() => {
  const { $, el, call, icon } = UI;
  I18N.add({
    tcopied: { he: 'הועתק ללוח', en: 'Copied' }, tsaved: { he: 'נשמר', en: 'Saved' }, tedit: { he: 'ערוך', en: 'Edit' }, tcopy: { he: 'העתק', en: 'Copy' }, tpin: { he: 'הצמד', en: 'Pin' },
    tfolder: { he: 'תיקייה', en: 'Folder' }, tdel: { he: 'מחק', en: 'Delete' }, topen: { he: 'פתח', en: 'Open' }, trecognising: { he: 'מזהה טקסט…', en: 'Recognising text…' },
    tscroll: { he: 'מצלם עם גלילה… Esc לסיום', en: 'Scrolling capture… Esc to finish' }, tframes: { he: 'פריימים', en: 'frames' }, tnotext: { he: 'לא נמצא טקסט', en: 'No text found' }, tnoqr: { he: 'לא נמצא קוד QR', en: 'No QR code found' },
    tvideo: { he: 'ההקלטה נשמרה', en: 'Recording saved' }, tconverting: { he: 'מעבד את הווידאו…', en: 'Processing video…' }, tcount: { he: 'מצלם בעוד', en: 'Capturing in' }, topenlink: { he: 'פתח קישור', en: 'Open link' }
  });
  let timer = null, hover = false, ttl = 6500;
  const wrap = $('#wrap');

  function arm(ms) {
    clearTimeout(timer); ttl = ms;
    if (!ms) return;
    const tick = () => { if (hover) { timer = setTimeout(tick, 400); return; } call('app.toast.hide'); };
    timer = setTimeout(tick, ms);
  }
  const act = (ic, key, action, payload) => el('button', { class: 'btn sm' + (action === 'delete' ? ' danger' : ''), title: T(key), onclick: () => call('app.toast.action', { action, ...payload }), html: icon(ic) + '<span>' + T(key) + '</span>' });
  const close = () => el('button', { class: 'btn ghost icon sm x', onclick: () => call('app.toast.hide'), html: icon('close') });

  function show(p) {
    wrap.innerHTML = '';
    let card;
    if (p.kind === 'image') {
      const sizeTxt = `${p.w} × ${p.h}`;
      card = el('div', { class: 't' }, close(),
        el('div', { class: 'pic', style: `background-image:url(app://shot/${p.shot}.png)`, onclick: () => call('app.toast.action', { action: 'edit', shot: p.shot, lib: p.lib }) }),
        el('div', { class: 'info' }, el('b', {}, sizeTxt), el('span', {}, [p.copied ? T('tcopied') : '', p.saved ? T('tsaved') : ''].filter(Boolean).join(' · '))),
        el('div', { class: 'acts' }, act('edit', 'tedit', 'edit', p), act('copy', 'tcopy', 'copy', p), act('pin', 'tpin', 'pin', p), p.file ? act('folder', 'tfolder', 'folder', p) : '', p.lib ? act('trash', 'tdel', 'delete', p) : ''),
        el('div', { class: 'bar', style: `animation:bar ${ttl}ms linear forwards` }));
      arm(6500);
    } else if (p.kind === 'video') {
      card = el('div', { class: 't' }, close(),
        el('div', { class: 'info' }, el('b', {}, T('tvideo')), el('span', {}, p.duration || '')),
        el('div', { class: 'acts' }, act('edit', 'tedit', 'video', p), act('play', 'topen', 'open', p), act('folder', 'tfolder', 'folder', p), act('trash', 'tdel', 'delete', p)));
      arm(9000);
    } else if (p.kind === 'countdown') {
      card = el('div', { class: 't' }, el('div', { class: 'info' }, el('span', {}, T('tcount'))), el('div', { class: 'big' }, String(p.n)));
      arm(0);
    } else if (p.kind === 'progress') {
      card = el('div', { class: 't' }, el('div', { class: 'spin' }), el('div', { class: 'info', style: 'justify-content:center' }, el('b', {}, p.text === 'ocr' ? T('trecognising') : p.text === 'convert' ? `${T('tconverting')} ${p.n || 0}%` : T('tscroll') + (p.n ? ` · ${p.n} ${T('tframes')}` : ''))));
      arm(0);
    } else if (p.kind === 'text') {
      card = el('div', { class: 't' }, close(), el('div', { class: 'info' }, el('b', {}, p.title || ''), el('span', {}, p.copied ? T('tcopied') : '')),
        el('div', { class: 'txt' }, p.empty ? (p.title === 'QR' ? T('tnoqr') : T('tnotext')) : p.text),
        p.url ? el('div', { class: 'acts' }, el('button', { class: 'btn sm', onclick: () => call('app.toast.action', { action: 'url', url: p.url }), html: icon('globe') + '<span>' + T('topenlink') + '</span>' })) : '');
      arm(9000);
    } else {
      card = el('div', { class: 't' }, close(), el('div', { class: 'txt err' }, p.text || 'Error'));
      arm(8000);
    }
    wrap.append(card);
    card.addEventListener('mouseenter', () => { hover = true; });
    card.addEventListener('mouseleave', () => { hover = false; });
  }

  const style = document.createElement('style');
  style.textContent = '@keyframes bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}';
  document.head.append(style);

  // tiny synthesized shutter so no audio asset is needed
  let ac = null;
  function sound(name) {
    try {
      ac = ac || new AudioContext();
      const t = ac.currentTime;
      const click = (f, at, dur, vol) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(f * .4, t + at + dur); g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + at + dur); o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + dur + .02); };
      if (name === 'shutter') { click(2400, 0, .045, .06); click(1300, .055, .07, .05); }
      else if (name === 'start') { click(880, 0, .12, .05); click(1320, .1, .16, .05); }
      else if (name === 'stop') { click(1320, 0, .1, .05); click(660, .09, .18, .05); }
      else if (name === 'tick') click(1000, 0, .05, .04);
    } catch { /* audio is optional */ }
  }

  window.aurum.on('toast.show', async p => { try { const s = await call('app.settings.get'); I18N.set(s.settings.lang); } catch { /* keep language */ } show(p); });
  window.aurum.on('toast.sound', sound);
  I18N.set('he');
})();
