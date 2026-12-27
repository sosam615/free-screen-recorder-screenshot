// Aurum's AI jobs, registered into api.js's TASKS so API.runTask() routes each one to a model with fallbacks.
// api.js itself stays untouched (it is the shared file); this only adds entries to its exported TASKS object.
module.exports = function addAurumTasks(API) {
  const add = {
    aurum_describe:  { label: { he: 'תיאור צילום', en: 'Describe screenshot' },      needs: ['vision'],         desc: 'Describes what is on the screen and writes alt text.' },
    aurum_ask:       { label: { he: 'שאלות על הצילום', en: 'Ask about screenshot' },  needs: ['vision'],         desc: 'Answers questions about a screenshot.' },
    aurum_name:      { label: { he: 'שמות קבצים חכמים', en: 'Smart file names' },    needs: ['vision', 'json'], desc: 'Suggests a short file name and tags.' },
    aurum_translate: { label: { he: 'תרגום הצילום', en: 'Translate screenshot' },     needs: ['vision'],         desc: 'Translates the text found in the picture.' },
    aurum_subtitles: { label: { he: 'כתוביות', en: 'Subtitles' },                     needs: ['audio', 'json'],  desc: 'Transcribes a recording into timed subtitles.' }
  };
  for (const [k, v] of Object.entries(add)) if (!API.TASKS[k]) API.TASKS[k] = v;
  return API;
};

module.exports.PROMPTS = {
  describe: lang => `Describe this screenshot for someone who cannot see it. First give a one-sentence summary, then list the important things on screen (app, window title, key text, buttons, errors, data). Finally write one line of alt text, prefixed with "ALT:". Answer in ${lang === 'he' ? 'Hebrew' : 'English'}.`,
  name: lang => `Look at this screenshot and answer with JSON only: {"title": "<3-6 word descriptive file name, no extension, no punctuation>", "tags": ["<up to 5 short lowercase tags>"]}. Write the title in ${lang === 'he' ? 'Hebrew' : 'English'}.`,
  translate: (to) => `Translate all the text visible in this screenshot into ${to}. Keep the reading order and put each block of text on its own line. Output only the translation.`,
  subtitles: lang => `Transcribe the speech in this audio into subtitles. Answer with JSON only: {"segments":[{"start":<seconds>,"end":<seconds>,"text":"<what was said>"}]}. Segments should be 1-7 seconds long, in order, with times measured from the start of the audio. If there is no speech return {"segments":[]}. Language of speech: ${lang || 'auto-detect'}.`
};
