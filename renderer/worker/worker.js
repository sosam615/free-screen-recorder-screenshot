// Hidden engine window: OCR with tesseract.js (English + Hebrew models are bundled, nothing is downloaded).
(() => {
  const abs = p => new URL(p, location.href).href;
  let current = null, currentLangs = '';

  async function getWorker(langs) {
    if (current && currentLangs === langs) return current;
    if (current) { try { await current.terminate(); } catch { /* ignore */ } }
    const list = langs.split('+');
    current = await Tesseract.createWorker(list, 1, {
      workerPath: abs('../vendor/ocr/worker.min.js'),
      corePath: abs('../vendor/ocr/core'),
      langPath: abs('../vendor/ocr/lang'),
      workerBlobURL: false, cacheMethod: 'none', gzip: true
    });
    currentLangs = langs;
    return current;
  }

  async function ocr({ shot, langs }) {
    const w = await getWorker(langs || 'heb+eng');
    const { data } = await w.recognize(`app://shot/${shot}.png`, {}, { blocks: true, text: true });
    const words = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const wd of l.words || []) {
      words.push({ text: wd.text, conf: wd.confidence, bbox: { x: wd.bbox.x0, y: wd.bbox.y0, width: wd.bbox.x1 - wd.bbox.x0, height: wd.bbox.y1 - wd.bbox.y0 } });
    }
    return { text: data.text || '', words, confidence: data.confidence };
  }

  window.aurum.on('worker.job', async ({ id, job, payload }) => {
    try {
      let value;
      if (job === 'ocr') value = await ocr(payload);
      else throw new Error('unknown job ' + job);
      await UI.call('worker.result', { id, ok: true, value });
    } catch (e) {
      await UI.call('worker.result', { id, ok: false, error: String(e && e.message || e) });
    }
  });
})();
