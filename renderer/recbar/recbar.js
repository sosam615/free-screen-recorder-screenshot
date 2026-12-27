(() => {
  const { $, call, icon } = UI;
  let state = { status: 'starting', startedAt: 0, pausedMs: 0, pausedAt: 0 };
  $('#b-pause').innerHTML = icon('pause'); $('#b-draw').innerHTML = icon('pen'); $('#b-laser').innerHTML = icon('spot'); $('#b-clear').innerHTML = icon('trash');
  $('#b-mic').innerHTML = icon('mic'); $('#b-cam').innerHTML = icon('camera'); $('#b-stop').innerHTML = icon('stop');

  const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  function tick() {
    const el = state.startedAt ? ((state.pausedAt || Date.now()) - state.startedAt - state.pausedMs) : 0;
    $('#time').textContent = fmt(el);
  }
  setInterval(tick, 250);

  function paint() {
    $('#bar').classList.toggle('paused', state.status === 'paused');
    $('#bar').classList.toggle('starting', state.status === 'starting');
    $('#b-pause').innerHTML = icon(state.status === 'paused' ? 'play' : 'pause');
    $('#b-draw').classList.toggle('on', state.draw === 'pen');
    $('#b-laser').classList.toggle('on', state.draw === 'laser');
    $('#b-cam').classList.toggle('on', !!state.cam);
    $('#b-mic').classList.toggle('on', !!state.mic && !state.muted);
    $('#b-mic').style.opacity = state.mic ? 1 : .35;
    $('#meterbox').style.display = state.mic ? '' : 'none';
    $('#b-mic').innerHTML = icon('mic') + (state.muted ? '<span style="position:absolute;width:20px;height:2px;background:#ff6b5a;transform:rotate(-40deg)"></span>' : '');
    $('#b-mic').style.position = 'relative';
    tick();
  }

  $('#b-stop').onclick = () => call('record.stop');
  $('#b-pause').onclick = () => call('record.pause');
  $('#b-draw').onclick = () => call('record.draw', { mode: state.draw === 'pen' ? 'off' : 'pen' });
  $('#b-laser').onclick = () => call('record.draw', { mode: state.draw === 'laser' ? 'off' : 'laser' });
  $('#b-clear').onclick = () => call('record.drawClear');
  $('#b-mic').onclick = () => call('record.mute');
  $('#b-cam').onclick = () => call('record.camera');

  window.aurum.on('rec.state', s => { state = s; paint(); });
  window.aurum.on('rec.level', v => { $('#meter').style.width = Math.round(v * 100) + '%'; });
  call('app.settings.get').then(r => { I18N_set(r.settings.lang); }).catch(() => {});
  function I18N_set(l) { document.documentElement.dir = l === 'he' ? 'rtl' : 'ltr'; document.body.className = l === 'he' ? 'rtl' : 'ltr'; }
  paint();
})();
