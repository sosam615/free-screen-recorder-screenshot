/* The lattice: gold nodes and hairlines drifting over black, like the mesh over the face in the artwork. */
(function () {
  function start(canvas, opts = {}) {
    const o = { density: 9000, link: 150, speed: 0.12, mouse: true, alpha: 1, ...opts };
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, nodes = [], mx = -999, my = -999, raf = 0, running = true;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(160, Math.round((w * h) / o.density));
      nodes = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - .5) * o.speed * 2, vy: (Math.random() - .5) * o.speed * 2,
        r: Math.random() < .12 ? 2.2 : 1.1, bright: Math.random() < .15
      }));
    }

    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      const L = o.link;
      for (const p of nodes) {
        if (!reduce) { p.x += p.vx; p.y += p.vy; }
        if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20; else if (p.y > h + 20) p.y = -20;
      }
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 < L * L) {
            const k = 1 - Math.sqrt(d2) / L;
            ctx.strokeStyle = `rgba(232,184,90,${(k * .34 * o.alpha).toFixed(3)})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        if (o.mouse) {
          const dx = a.x - mx, dy = a.y - my, d2 = dx * dx + dy * dy;
          if (d2 < 190 * 190) {
            const k = 1 - Math.sqrt(d2) / 190;
            ctx.strokeStyle = `rgba(246,231,193,${(k * .55 * o.alpha).toFixed(3)})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mx, my); ctx.stroke();
          }
        }
      }
      for (const p of nodes) {
        ctx.fillStyle = p.bright ? 'rgba(255,240,200,.95)' : 'rgba(232,184,90,.75)';
        if (p.bright) { ctx.shadowColor = 'rgba(255,214,120,.9)'; ctx.shadowBlur = 10; } else ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
      }
      ctx.shadowBlur = 0;
      if (!reduce) raf = requestAnimationFrame(frame);
    }

    const ro = new ResizeObserver(() => { resize(); if (reduce) frame(); });
    ro.observe(canvas);
    if (o.mouse) {
      const host = canvas.parentElement || document.body;
      host.addEventListener('mousemove', e => { const r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
      host.addEventListener('mouseleave', () => { mx = my = -999; });
    }
    document.addEventListener('visibilitychange', () => {
      running = !document.hidden;
      if (running && !reduce) raf = requestAnimationFrame(frame);
    });
    resize(); frame();
    return { stop() { running = false; cancelAnimationFrame(raf); ro.disconnect(); } };
  }
  window.Lattice = { start };
})();
