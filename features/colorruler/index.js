// Colour picker (with history) and an on-screen pixel ruler.
const { clipboard } = require('electron');
const overlay = require('../../main/overlay');
const store = require('../../main/store');
const S = require('../../main/services');

const t = (he, en) => ({ he, en });

async function pickColors() {
  await overlay.select({
    mode: 'color', keep: true,
    onEvent(ev) {
      if (ev.type !== 'color') return;
      clipboard.writeText(ev.format === 'rgb' ? ev.rgb : ev.hex);
      const colors = [ev.hex, ...(store.settings().colors || []).filter(c => c !== ev.hex)].slice(0, 24);
      store.setSettings({ colors });
    }
  });
  return true;
}
async function ruler() { await overlay.select({ mode: 'ruler', keep: true }); return true; }

module.exports = {
  id: 'colorruler',
  group: 'tools',
  title: t('צבע וסרגל', 'Colour and ruler'),
  commands: [
    { id: 'tools.color', title: t('דוגם צבעים', 'Colour picker'), icon: 'drop', hotkey: 'Control+Shift+C', run: pickColors },
    { id: 'tools.ruler', title: t('סרגל מסך', 'Screen ruler'), icon: 'ruler', hotkey: 'Control+Shift+M', run: ruler }
  ],
  rpc: {
    colors() { return store.settings().colors || []; },
    clearColors() { store.setRaw('colors', []); return []; }
  }
};
void S;
