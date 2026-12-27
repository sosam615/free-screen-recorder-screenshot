// Hidden recording engine: screen (+ system audio) -> crop canvas -> MediaRecorder, microphone mixed in.
// Chunks stream to the main process, which writes them to a temp .webm and converts with ffmpeg on stop.
(() => {
  const { call } = UI;
  const dbg = (...a) => call('record.log', { m: `[${Math.round(performance.now() - (t0 || performance.now()))}ms] ` + a.join(' ') }).catch(() => {});
  let ready = null;
  let rec = null, canvas = null, timer = 0, video = null, streams = [], audioCtx = null, micGain = null, levelTimer = 0, queue = Promise.resolve(), t0 = 0;

  const BITRATE = { high: 14e6, medium: 7e6, low: 3e6 };

  async function start(cfg) {
    try {
      const disp = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: cfg.fps, cursor: cfg.cursor ? 'always' : 'never' }, audio: !!cfg.audioSystem });
      streams.push(disp);
      const vTrack = disp.getVideoTracks()[0];
      video = document.createElement('video'); video.muted = true; video.srcObject = new MediaStream([vTrack]);
      await video.play();
      for (let i = 0; i < 100 && !video.videoWidth; i++) await new Promise(r => setTimeout(r, 30));
      const k = video.videoWidth / cfg.fullW;
      const sx = Math.round(cfg.px.x * k), sy = Math.round(cfg.px.y * k), sw = Math.round(cfg.px.width * k), sh = Math.round(cfg.px.height * k);
      canvas = document.createElement('canvas'); canvas.width = cfg.px.width; canvas.height = cfg.px.height;
      const c = canvas.getContext('2d', { alpha: false });
      // The recorder window is hidden, and a hidden page gets no compositor-driven canvas capture, so frames are pushed by hand:
      // captureStream(0) + requestFrame() after every draw is deterministic and does not depend on painting.
      const out = canvas.captureStream(0);
      const cTrack = out.getVideoTracks()[0];
      const draw = () => { c.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height); cTrack.requestFrame(); };
      draw();
      timer = setInterval(draw, Math.max(8, Math.round(1000 / cfg.fps)));

      // audio: system (loopback) + microphone, mixed
      const mix = [];
      audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      const analyser = audioCtx.createAnalyser(); analyser.fftSize = 512;
      let haveAudio = false;
      // System loopback delivers samples only while something is playing, and a recorder whose audio track is silent-by-starvation
      // can stall. A constant (silent) source keeps the destination producing samples all the time.
      const keepAlive = audioCtx.createConstantSource(); keepAlive.offset.value = 0; keepAlive.connect(dest); keepAlive.start();
      const sysTracks = disp.getAudioTracks();
      if (cfg.audioSystem && sysTracks.length) { const s = audioCtx.createMediaStreamSource(new MediaStream([sysTracks[0]])); s.connect(dest); s.connect(analyser); haveAudio = true; }
      if (cfg.audioMic) {
        try {
          const mic = await navigator.mediaDevices.getUserMedia({ audio: cfg.mic ? { deviceId: { exact: cfg.mic }, echoCancellation: true, noiseSuppression: true } : { echoCancellation: true, noiseSuppression: true } });
          streams.push(mic);
          const s = audioCtx.createMediaStreamSource(mic); micGain = audioCtx.createGain(); s.connect(micGain); micGain.connect(dest); micGain.connect(analyser); haveAudio = true;
        } catch (e) { console.warn('microphone unavailable', e); }
      }
      if (haveAudio) out.addTrack(dest.stream.getAudioTracks()[0]);
      void mix;

      const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mimeType = types.find(t => MediaRecorder.isTypeSupported(t));
      const pixels = canvas.width * canvas.height;
      const bps = Math.round((BITRATE[cfg.quality] || BITRATE.high) * Math.max(0.35, Math.min(2.2, pixels / (1920 * 1080))) * (cfg.fps / 30 > 1 ? 1.4 : 1));
      rec = new MediaRecorder(out, { mimeType, videoBitsPerSecond: bps, audioBitsPerSecond: 160000 });
      dbg('prepared', 'mime', mimeType, 'audioTracks', out.getAudioTracks().length, 'sysTracks', sysTracks.length, sysTracks.map(t => t.readyState + '/' + (t.muted ? 'muted' : 'live')).join(','), 'ctx', audioCtx.state, 'video', video.videoWidth + 'x' + video.videoHeight);
      const started = new Promise(res => { rec.onstart = () => { dbg('rec.onstart'); res(); }; });
      rec.ondataavailable = e => { dbg('dataavailable', e.data && e.data.size, 'state', rec.state); if (e.data && e.data.size) queue = queue.then(async () => { await call('record.chunk', { buf: await e.data.arrayBuffer() }); }); };
      rec.onstop = async () => {
        await queue;
        cleanupStreams();
        await call('record.stopped', { duration: (performance.now() - t0) / 1000 });
      };
      rec.onerror = e => { dbg('rec.onerror', e.error && e.error.message); call('record.error', { message: (e.error && e.error.message) || 'recorder error' }); };
      vTrack.addEventListener('ended', () => { if (rec && rec.state !== 'inactive') rec.stop(); });
      // A suspended AudioContext produces no samples and MediaRecorder then never emits data.
      await audioCtx.resume();
      // MediaRecorder's start event can take 1-3 s when audio is involved, and a recording stopped before it fires is empty.
      // So it is started now, during the countdown, and keeps running; "go" only records how many seconds of lead-in there are,
      // and the main process cuts that off with ffmpeg (-ss), so the video begins exactly when the click times begin.
      const tStart = performance.now();
      rec.start(1000);
      await Promise.race([started, new Promise(r => setTimeout(r, 10000))]);
      ready = () => {
        t0 = performance.now();
        const offset = (t0 - tStart) / 1000;
        if (haveAudio) levelTimer = setInterval(() => { const a = new Uint8Array(analyser.frequencyBinCount); analyser.getByteTimeDomainData(a); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v - 128)); call('record.level', { v: Math.min(1, m / 90) }); }, 120);
        return call('record.started', { offset });
      };
      // Capture is slow to warm up, so everything is prepared during the countdown; "go" only presses record.
      await call('record.ready');
    } catch (e) {
      cleanupStreams();
      await call('record.error', { message: String(e && e.message || e) });
    }
  }

  function cleanupStreams() {
    clearInterval(timer); clearInterval(levelTimer);
    for (const s of streams) for (const t of s.getTracks()) { try { t.stop(); } catch { /* gone */ } }
    streams = [];
    if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
    micGain = null;
  }

  window.aurum.on('rec.prepare', start);
  window.aurum.on('rec.go', () => { if (ready) { const r = ready; ready = null; r(); } });
  window.aurum.on('rec.stop', () => { if (rec && rec.state !== 'inactive') rec.stop(); else call('record.stopped', { duration: 0 }); });
  window.aurum.on('rec.pause', () => { if (rec && rec.state === 'recording') rec.pause(); });
  window.aurum.on('rec.resume', () => { if (rec && rec.state === 'paused') rec.resume(); });
  window.aurum.on('rec.mute', m => { if (micGain) micGain.gain.value = m ? 0 : 1; });
})();
