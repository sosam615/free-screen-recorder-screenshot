// Draw on the screen while recording. "pen" strokes stay until cleared, "laser" strokes fade away.
(() => {
  const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
  const W = innerWidth, H = innerHeight, dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let mode = false, strokes = [], cur = null, raf = 0;
  const COLORS = ['#ff3b30', '#e8b85a', '#34c759', '#0a84ff', '#ffffff'];
  let ci = 0;

  function paint() {
    raf = 0; ctx.clearRect(0, 0, W, H);
    const now = performance.now();
    strokes = strokes.filter(s => !s.laser || !s.end || now - s.end < 1400);
    for (const s of strokes) {
      const fade = s.laser && s.end ? Math.max(0, 1 - (now - s.end) / 1400) : 1;
      ctx.globalAlpha = fade; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color; ctx.lineWidth = s.laser ? 7 : 5;
      if (s.laser) { ctx.shadowColor = s.color; ctx.shadowBlur = 18; } else ctx.shadowBlur = 0;
      ctx.beginPath(); s.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + .1, s.pts[0][1]); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    if (strokes.some(s => s.laser) || cur) raf = requestAnimationFrame(paint);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };

  addEventListener('mousedown', e => { if (!mode || e.button !== 0) return; cur = { pts: [[e.clientX, e.clientY]], color: mode === 'laser' ? '#ff3b30' : COLORS[ci], laser: mode === 'laser' }; strokes.push(cur); kick(); });
  addEventListener('mousemove', e => { if (cur) { cur.pts.push([e.clientX, e.clientY]); kick(); } });
  addEventListener('mouseup', () => { if (cur) { cur.end = performance.now(); cur = null; kick(); } });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') UI.call('record.draw', { mode: 'off' });
    else if (/^[1-5]$/.test(e.key)) ci = Number(e.key) - 1;
    else if (e.key.toLowerCase() === 'c') { strokes = []; kick(); }
  });
  window.aurum.on('draw.mode', m => { mode = m; canvas.style.cursor = m ? 'crosshair' : 'default'; });
  window.aurum.on('draw.clear', () => { strokes = []; kick(); });
})();
