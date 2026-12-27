(() => {
  const { $, call, icon } = UI;
  const shot = UI.qs.get('shot');
  $('#pic').style.backgroundImage = `url(app://shot/${shot}.png)`;
  $('#through').innerHTML = icon('cursor'); $('#copy').innerHTML = icon('copy'); $('#close').innerHTML = icon('close'); $('#unlock').innerHTML = icon('cursor') + ' ✕';

  $('#close').onclick = () => call('pin.close');
  $('#op').oninput = e => call('pin.opacity', { value: Number(e.target.value) / 100 });
  $('#copy').onclick = async () => {
    const b = await (await fetch(`app://shot/${shot}.png`)).blob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
  };
  // click-through: the window ignores the mouse, but still gets hover events so the corner button can release it
  let through = false;
  function setThrough(on) { through = on; document.body.classList.toggle('through', on); call('pin.clickThrough', { on }); }
  $('#through').onclick = () => setThrough(true);
  $('#unlock').onclick = () => setThrough(false);
  document.addEventListener('mousemove', e => {
    if (!through) return;
    const r = $('#unlock').getBoundingClientRect();
    const over = e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6;
    call('pin.ignore', { on: !over });
  });
  document.addEventListener('dblclick', e => { if (!e.target.closest('#tools')) call('pin.close'); });
  document.addEventListener('wheel', e => {
    if (e.ctrlKey || e.altKey) { const v = Math.max(15, Math.min(100, Number($('#op').value) + (e.deltaY < 0 ? 5 : -5))); $('#op').value = v; call('pin.opacity', { value: v / 100 }); }
    else call('pin.zoom', { factor: e.deltaY < 0 ? 1.08 : 1 / 1.08 });
    e.preventDefault();
  }, { passive: false });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') call('pin.close'); });
})();
