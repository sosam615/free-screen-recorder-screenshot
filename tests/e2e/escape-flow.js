// Double PrintScreen and Esc: a selection must never be left stuck on the screen. Uses the real Esc key.
const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { launch, targets, control, sleep, ROOT } = require('./cdp');
const koffi = require(path.join(ROOT, 'node_modules', 'koffi'));
const keybd = koffi.load('user32.dll').func('void __stdcall keybd_event(uint8 vk, uint8 scan, uint32 flags, uintptr_t extra)');

const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) process.exitCode = 1; };

(async () => {
  const app = await launch({ args: ['--hidden'] });
  const overlays = async () => (await targets(app.port)).filter(t => t.url.includes('/overlay/')).length;
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await sleep(200); } return false; };
  try {
    const ctl = await control(app.userData);
    const count = async () => (await ctl.tool('aurum_history', { limit: 50 })).length;
    const screens = (await ctl.tool('aurum_list_displays', {})).length;
    const press = () => ctl.run('capture.region').catch(() => {});
    // Esc is only sent while overlays are up, so it cannot reach another program
    const esc = async () => { if (!(await overlays())) return false; keybd(0x1b, 0, 0, 0); keybd(0x1b, 0, 2, 0); return true; };

    for (const gap of [0, 100, 1200]) {
      const before = await count();
      press(); await sleep(gap); if (gap > 500) await until(async () => (await overlays()) === screens);
      press();
      const saved = await until(async () => (await count()) === before + 1);
      await sleep(1200);
      ok(`double press ${gap} ms apart saves one screenshot`, saved && (await count()) === before + 1);
      ok(`double press ${gap} ms apart leaves no selection open`, (await overlays()) === 0);
    }

    const before = await count();
    press();
    ok('selection opens', await until(async () => (await overlays()) === screens));
    await sleep(900);
    ok('real Esc sent', await esc());
    ok('Esc closes the selection', await until(async () => (await overlays()) === 0, 4000));
    ok('Esc saves nothing', (await count()) === before);

    ctl.run('capture.window').catch(() => {}); await sleep(50); press(); await sleep(50); ctl.run('capture.lasso').catch(() => {});
    ok('switching modes quickly still opens one selection', await until(async () => (await overlays()) === screens));
    await sleep(900);
    ok('and only one', (await overlays()) === screens, String(await overlays()));
    await esc();
    ok('Esc closes it', await until(async () => (await overlays()) === 0, 4000));
    press(); ok('selection still works afterwards', await until(async () => (await overlays()) === screens));
    await sleep(900); await esc(); await until(async () => (await overlays()) === 0, 4000);
  } catch (e) { console.error('FAIL', e); process.exitCode = 1; }
  finally { app.kill(); }
})();
