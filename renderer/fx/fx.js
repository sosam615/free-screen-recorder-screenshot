// Click ripples, a soft halo around the cursor, and key badges. This window is on screen during a recording, so the recorder sees it.
(() => {
  const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
  const keysEl = document.getElementById('keys');
  let W = innerWidth, H = innerHeight, dpr = window.devicePixelRatio || 1;
  function size() { W = innerWidth; H = innerHeight; dpr = window.devicePixelRatio || 1; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  size(); addEventListener('resize', size);
  let cfg = { clicks: true, keys: true, region: null }, cur = null, ripples = [], raf = 0, typed = '', typedEl = null, typedT = 0;

  function loop() {
    raf = 0; ctx.clearRect(0, 0, W, H);
    const now = performance.now();
    if (cfg.clicks && cur) {
      const g = ctx.createRadialGradient(cur.x, cur.y, 2, cur.x, cur.y, 26);
      g.addColorStop(0, 'rgba(232,184,90,.34)'); g.addColorStop(1, 'rgba(232,184,90,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cur.x, cur.y, 26, 0, 6.2832); ctx.fill();
    }
    ripples = ripples.filter(r => now - r.t < 650);
    for (const r of ripples) {
      const k = (now - r.t) / 650, rad = 10 + k * 46;
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 6.2832);
      ctx.strokeStyle = r.button === 2 ? `rgba(120,190,255,${1 - k})` : `rgba(246,231,193,${1 - k})`; ctx.lineWidth = 4 * (1 - k) + 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(r.x, r.y, rad * .55, 0, 6.2832); ctx.fillStyle = r.button === 2 ? `rgba(120,190,255,${.28 * (1 - k)})` : `rgba(232,184,90,${.34 * (1 - k)})`; ctx.fill();
    }
    if (ripples.length || (cfg.clicks && cur)) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  function placeKeys() {
    const r = cfg.region || { x: 0, y: 0, width: W, height: H };
    keysEl.style.left = (r.x + r.width / 2) + 'px'; keysEl.style.transform = 'translateX(-50%)';
    keysEl.style.bottom = Math.max(18, H - (r.y + r.height) + 40) + 'px';
  }
  function badge(text, ttl) {
    const k = document.createElement('div'); k.className = 'key'; k.textContent = text; keysEl.append(k);
    while (keysEl.children.length > 3) keysEl.firstChild.remove();
    setTimeout(() => { k.style.opacity = 0; setTimeout(() => k.remove(), 380); }, ttl);
    return k;
  }

  window.aurum.on('fx.config', c => { cfg = { ...cfg, ...c }; placeKeys(); kick(); });
  window.aurum.on('fx.cursor', p => { cur = p; kick(); });
  window.aurum.on('fx.click', p => { ripples.push({ ...p, t: performance.now() }); kick(); });
  window.aurum.on('fx.key', e => {
    if (!cfg.keys) return;
    placeKeys();
    const now = Date.now();
    if (e.plain) {
      // consecutive letters form one running badge
      if (!typedEl || now - typedT > 1400 || !typedEl.isConnected) { typed = ''; typedEl = badge('', 1800); }
      typed = (typed + e.plain).slice(-16); typedEl.textContent = typed; typedT = now;
      clearTimeout(typedEl._h); typedEl.style.opacity = 1; typedEl._h = setTimeout(() => { typedEl.style.opacity = 0; }, 1500);
    } else { typedEl = null; badge(e.text, 1700); }
  });
})();
