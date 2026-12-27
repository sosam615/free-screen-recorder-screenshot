/* Hebrew (default, right to left) and English. Pages add their own words with I18N.add({ key: { he, en } }). */
(function () {
  const dict = {
    ok: { he: 'אישור', en: 'OK' }, cancel: { he: 'ביטול', en: 'Cancel' }, close: { he: 'סגור', en: 'Close' }, save: { he: 'שמור', en: 'Save' },
    copy: { he: 'העתק', en: 'Copy' }, edit: { he: 'ערוך', en: 'Edit' }, delete: { he: 'מחק', en: 'Delete' }, pin: { he: 'הצמד', en: 'Pin' },
    open: { he: 'פתח', en: 'Open' }, folder: { he: 'תיקייה', en: 'Folder' }, copied: { he: 'הועתק', en: 'Copied' }, saved: { he: 'נשמר', en: 'Saved' },
    error: { he: 'שגיאה', en: 'Error' }, loading: { he: 'טוען…', en: 'Loading…' }, search: { he: 'חיפוש', en: 'Search' }, reset: { he: 'איפוס', en: 'Reset' },
    on: { he: 'פעיל', en: 'On' }, off: { he: 'כבוי', en: 'Off' }, apply: { he: 'החל', en: 'Apply' }, none: { he: 'ללא', en: 'None' }, test: { he: 'בדיקה', en: 'Test' }
  };
  let lang = 'he';
  const listeners = [];

  function T(key, vars) {
    const e = dict[key];
    let s = e ? (e[lang] || e.en || key) : key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), v);
    return s;
  }
  function add(more) { Object.assign(dict, more); }
  function apply(root) {
    root = root || document;
    root.querySelectorAll('[data-t]').forEach(n => { n.textContent = T(n.dataset.t); });
    root.querySelectorAll('[data-tp]').forEach(n => { n.placeholder = T(n.dataset.tp); });
    root.querySelectorAll('[data-tt]').forEach(n => { n.title = T(n.dataset.tt); });
    root.querySelectorAll('[data-th]').forEach(n => { n.innerHTML = T(n.dataset.th); });
  }
  function set(l) {
    lang = l === 'en' ? 'en' : 'he';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    document.body.classList.toggle('rtl', lang === 'he');
    document.body.classList.toggle('ltr', lang === 'en');
    apply();
    listeners.forEach(f => f(lang));
  }
  const onChange = f => listeners.push(f);
  const pick = obj => (obj && (obj[lang] || obj.en)) || '';

  window.I18N = { T, add, apply, set, onChange, pick, get lang() { return lang; } };
  window.T = T;
})();
