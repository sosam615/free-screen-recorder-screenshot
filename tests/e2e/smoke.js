// Launch Aurum with a throwaway profile, check the hub renders, and save a screenshot.
const path = require('path');
const fs = require('fs');
const { launch, page, sleep } = require('./cdp');

(async () => {
  const out = process.argv[2] || path.join(require('os').tmpdir(), 'aurum-shots');
  fs.mkdirSync(out, { recursive: true });
  const app = await launch();
  try {
    const hub = await page(app.port, '/hub/');
    await sleep(1500);
    const info = await hub.eval(`({ title: document.title, tiles: document.querySelectorAll('.tile').length, lang: document.documentElement.lang, dir: document.documentElement.dir, aurum: typeof window.aurum, nav: document.querySelectorAll('.nav').length })`);
    console.log('hub', JSON.stringify(info));
    await hub.shot(path.join(out, 'hub-home.png'));
    for (const s of ['library', 'shortcuts', 'settings', 'about']) {
      await hub.eval(`document.querySelector('[data-go="${s}"]').click()`);
      await sleep(700);
      await hub.shot(path.join(out, `hub-${s}.png`));
    }
    await hub.eval(`document.getElementById('lang-btn').click()`);
    await sleep(900);
    await hub.eval(`document.querySelector('[data-go="home"]').click()`);
    await sleep(500);
    await hub.shot(path.join(out, 'hub-home-en.png'));
    const errs = hub.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    console.log('console errors:', errs.length);
    for (const e of errs.slice(0, 6)) console.log(JSON.stringify(e.params).slice(0, 400));
    hub.close();
  } catch (e) { console.error('SMOKE FAILED', e.message); process.exitCode = 1; }
  finally { console.log('--- app log ---\n' + app.log.split('\n').filter(l => /aurum|error|Error|failed/i.test(l)).slice(0, 20).join('\n')); app.kill(); }
})();
