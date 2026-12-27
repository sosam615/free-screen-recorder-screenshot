/* Shared UI helpers: call(), icons, el(), toast text, language, lattice hookup. */
(function () {
  const ICONS = {
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
    monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    window: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><circle cx="6.5" cy="6.5" r=".6"/>',
    scroll: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 7v4m-2-2 2 2 2-2M12 17v-2m-2 0 2-2 2 2" transform="translate(0 0)"/>',
    displays: '<rect x="2" y="5" width="12" height="9" rx="1.5"/><rect x="10" y="9" width="12" height="9" rx="1.5"/>',
    lasso: '<path d="M12 4c5 0 9 2.2 9 5s-4 5-9 5-9-2.200-9-5 4-5 9-5Z"/><path d="M8 14c-1 2 0 4 2.500 4.500"/><circle cx="10.500" cy="19" r="1.300"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2M9 2h6"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h3m3-3v4"/>',
    text: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
    pin: '<path d="M9 3h6l-1 6 3 3H7l3-3-1-6ZM12 12v9"/>',
    drop: '<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11Z"/>',
    ruler: '<rect x="2" y="8" width="20" height="8" rx="1.500"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
    record: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.500" fill="currentColor"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    play: '<path d="M7 4l13 8-13 8V4Z" fill="currentColor"/>',
    camera: '<path d="M3 8a2 2 0 0 1 2-2h2l1.500-2h7L17 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z"/><circle cx="12" cy="13" r="3.500"/>',
    video: '<rect x="2.500" y="6" width="13" height="12" rx="2"/><path d="m15.500 10 6-3v10l-6-3"/>',
    gif: '<rect x="2.500" y="5" width="19" height="14" rx="3"/><path d="M8.500 10.500H7a1.500 1.500 0 0 0 0 3h1.500V12M12 10v4M15 14v-4h2.500M15 12h2"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.500"/><rect x="14" y="3" width="7" height="7" rx="1.500"/><rect x="3" y="14" width="7" height="7" rx="1.500"/><rect x="14" y="14" width="7" height="7" rx="1.500"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.700 1.700 0 0 0 .3 1.800l.1.100a2 2 0 1 1-2.800 2.800l-.1-.1a1.700 1.700 0 0 0-1.800-.3 1.700 1.700 0 0 0-1 1.500V21a2 2 0 1 1-4 0v-.1a1.700 1.700 0 0 0-1.100-1.500 1.700 1.700 0 0 0-1.800.3l-.1.100a2 2 0 1 1-2.800-2.800l.1-.1a1.700 1.700 0 0 0 .3-1.800 1.700 1.700 0 0 0-1.500-1H3a2 2 0 1 1 0-4h.1a1.700 1.700 0 0 0 1.500-1.100 1.700 1.700 0 0 0-.3-1.800l-.1-.1a2 2 0 1 1 2.800-2.800l.1.100a1.700 1.700 0 0 0 1.800.3H9a1.700 1.700 0 0 0 1-1.500V3a2 2 0 1 1 4 0v.1a1.700 1.700 0 0 0 1 1.500 1.700 1.700 0 0 0 1.800-.3l.1-.1a2 2 0 1 1 2.800 2.800l-.1.100a1.700 1.700 0 0 0-.3 1.800V9a1.700 1.700 0 0 0 1.500 1H21a2 2 0 1 1 0 4h-.1a1.700 1.700 0 0 0-1.500 1Z"/>',
    home: '<path d="M3 11 12 3l9 8M5 10v10h14V10"/>',
    star: '<path d="m12 3 2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9L12 3Z"/>',
    trash: '<path d="M4 7h16M10 3h4M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4ZM13.500 6.500l4 4"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"/>',
    ai: '<path d="m12 3 1.800 4.700L18.500 9.500 13.800 11.300 12 16l-1.800-4.700L5.500 9.500l4.700-1.800L12 3ZM18 15l.8 2.200L21 18l-2.200.8L18 21l-.8-2.200L15 18l2.200-.8L18 15Z"/>',
    translate: '<path d="M4 5h9M8.500 3v2M6 5c0 4 3 7 6 8M12 5c0 3-3 7-7 8.500M13 21l4-10 4 10M14.500 18h5"/>',
    eye: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    arrow: '<path d="M5 19 19 5M9 5h10v10"/>',
    line: '<path d="M5 19 19 5"/>',
    rect: '<rect x="4" y="5" width="16" height="14" rx="1.500"/>',
    ellipse: '<ellipse cx="12" cy="12" rx="9" ry="7"/>',
    marker: '<path d="m4 20 4-1 11-11-3-3L5 16l-1 4ZM14 7l3 3"/>',
    pen: '<path d="M3 21c3-1 5-6 8-6s2 4 5 2 2-9 5-13"/>',
    step: '<circle cx="12" cy="12" r="9"/><path d="M10 9.500 12 8v8"/>',
    bubble: '<path d="M4 5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>',
    blur: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>',
    pixel: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="9" y="14" width="6" height="6"/>',
    spot: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    magnify: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m16 16 5 5M10.500 8v5M8 10.500h5"/>',
    select: '<path d="m5 3 14 8-6 2-2 6L5 3Z"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    save: '<path d="M5 3h11l4 4v14H5V3ZM8 3v6h7V3M8 21v-7h8v7"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M4 21h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    cursor: '<path d="m5 3 14 8-6 2-2 6L5 3Z" fill="currentColor"/>',
    mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    speaker: '<path d="M4 9v6h4l5 4V5L8 9H4ZM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/>',
    zoom: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500M8 11h6M11 8v6"/>',
    subtitle: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M7 14h4M13 14h4M7 10h2M11 10h6"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.500 8 20 19M8.500 16 20 5"/>',
    speed: '<path d="M12 14l4-5"/><path d="M3.500 17a9 9 0 1 1 17 0"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5M3 17.500 12 22.500l9-5"/>',
    shield: '<path d="M12 3 4 6v6c0 4.500 3.400 8 8 9 4.600-1 8-4.500 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
    wand: '<path d="m4 20 12-12 3 3L7 23ZM14 6l1-3M18 8l3-1M17 4l2-2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.01"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    flip: '<path d="M12 3v18M8 7 3 12l5 5V7ZM16 7l5 5-5 5V7Z"/>',
    rotate: '<path d="M20 11a8 8 0 1 0-2.300 6M20 4v7h-7"/>',
    move: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'
  };
  const icon = (n, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.info}</svg>`;

  async function call(name, args) {
    const r = await window.aurum.call(name, args || {});
    if (r && typeof r === 'object' && r.__error) { const e = new Error(r.__error); e.code = r.code; throw e; }
    return r;
  }

  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
    return e;
  }

  const qs = new URLSearchParams(location.search);
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

  /** Fill icons: <i data-i="crop"></i> becomes the svg. */
  function paintIcons(root) { $$('[data-i]', root).forEach(n => { n.innerHTML = icon(n.dataset.i); n.removeAttribute('data-i'); }); }

  /** A small in-window message. */
  function flash(text, kind) {
    let host = $('#flash');
    if (!host) { host = el('div', { id: 'flash', style: 'position:fixed;bottom:18px;inset-inline:0;display:flex;justify-content:center;pointer-events:none;z-index:9999' }); document.body.append(host); }
    const n = el('div', { style: `pointer-events:none;background:rgba(20,17,14,.94);border:1px solid ${kind === 'error' ? 'var(--danger)' : 'var(--line2)'};color:var(--ink);padding:9px 16px;border-radius:10px;box-shadow:0 6px 30px rgba(0,0,0,.6);transition:opacity .3s;margin-top:6px;max-width:80vw` }, text);
    host.append(n);
    setTimeout(() => { n.style.opacity = 0; setTimeout(() => n.remove(), 320); }, kind === 'error' ? 5200 : 2200);
  }

  window.UI = { ICONS, icon, call, el, qs, $, $$, paintIcons, flash };
})();
