// AI features on top of api.js: describe, ask, translate, smart names. Images go as base64 PNG.
const { nativeImage } = require('electron');
const path = require('path');
const ai = require('../../main/ai');
const S = require('../../main/services');
const store = require('../../main/store');
const { PROMPTS } = require('../../lib/ai-tasks');

const t = (he, en) => ({ he, en });

function imageOf({ shot, dataBase64 }) {
  if (dataBase64) return Buffer.from(dataBase64, 'base64');
  const s = shot && S.getShot(shot);
  if (!s) throw new Error('picture not found');
  return S.shotPng(shot);
}
const lang = () => store.settings().lang;
const clean = r => ({ text: r.text, provider: r.provider, model: r.model, sources: r.sources || [] });

async function describe(args) {
  const r = await ai.run('aurum_describe', { messages: [{ role: 'user', content: PROMPTS.describe(args.lang || lang()) }], images: [ai.imagePart(imageOf(args))] });
  const alt = (r.text.match(/ALT:\s*(.+)$/m) || [])[1] || '';
  return { ...clean(r), alt: alt.trim() };
}
async function ask(args) {
  const r = await ai.run('aurum_ask', { messages: [{ role: 'user', content: `${args.question}\n\nAnswer in ${(args.lang || lang()) === 'he' ? 'Hebrew' : 'English'}, based only on what is visible in the screenshot.` }], images: [ai.imagePart(imageOf(args))] });
  return clean(r);
}
async function translate(args) {
  const r = await ai.run('aurum_translate', { messages: [{ role: 'user', content: PROMPTS.translate(args.to || 'Hebrew') }], images: [ai.imagePart(imageOf(args))] });
  return clean(r);
}
async function smartName(args) {
  const r = await ai.run('aurum_name', { messages: [{ role: 'user', content: PROMPTS.name(args.lang || lang()) }], images: [ai.imagePart(imageOf(args))], json: true });
  const j = r.json || {};
  return { title: String(j.title || '').slice(0, 80), tags: (Array.isArray(j.tags) ? j.tags : []).map(x => String(x).toLowerCase().replace(/[^\p{L}\p{N}_-]/gu, '')).filter(Boolean).slice(0, 5), provider: r.provider, model: r.model };
}

module.exports = {
  id: 'ai',
  group: 'smart',
  title: t('בינה מלאכותית', 'AI'),
  commands: [],
  describe, ask, translate, smartName,
  rpc: {
    describe, ask, translate, smartName,
    async applyName({ lib, title, tags }) { return lib ? store.libUpdate(lib, { title, tags }) : null; }
  },
  mcp: [{
    name: 'aurum_ai_describe',
    description: 'Describe an image file with AI (needs an API key set in Aurum > Settings). Optionally ask a question about it. Returns the description plus alt text.',
    schema: { file: { type: 'string' }, question: { type: 'string' }, lang: { type: 'string', enum: ['he', 'en'] } },
    async run({ file, question, lang: l }) {
      const png = nativeImage.createFromPath(path.resolve(file));
      if (png.isEmpty()) throw new Error('cannot read image');
      const dataBase64 = png.toPNG().toString('base64');
      return question ? ask({ dataBase64, question, lang: l }) : describe({ dataBase64, lang: l });
    }
  }]
};
