// Finds sensitive text (emails, phones, cards, Israeli ID, IBAN, IPs, API keys) in OCR output.
// Works on OCR words so the caller gets pixel boxes to cover. Pure functions, unit-tested.

const luhn = digits => {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    sum += d; alt = !alt;
  }
  return sum % 10 === 0;
};

/** Israeli ID (Teudat Zehut): 9 digits, weights 1,2,1,2..., digits of products summed, total divisible by 10. */
const israeliId = s => {
  if (!/^\d{5,9}$/.test(s)) return false;
  const p = s.padStart(9, '0');
  let sum = 0;
  for (let i = 0; i < 9; i++) { let v = (p.charCodeAt(i) - 48) * ((i % 2) + 1); if (v > 9) v -= 9; sum += v; }
  return sum % 10 === 0;
};

const ibanOk = s => {
  const t = s.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(t)) return false;
  const r = (t.slice(4) + t.slice(0, 4)).replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (let i = 0; i < r.length; i += 7) rem = Number(String(rem) + r.slice(i, i + 7)) % 97;
  return rem === 1;
};

const ipOk = s => { const p = s.split('.'); return p.length === 4 && p.every(x => /^\d{1,3}$/.test(x) && Number(x) <= 255); };

const RULES = [
  { id: 'email', re: /[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/gi },
  { id: 'card', re: /\b(?:\d[ -]?){13,19}\b/g, ok: m => { const d = m.replace(/\D/g, ''); return d.length >= 13 && d.length <= 19 && luhn(d); } },
  { id: 'iban', re: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{2,4}){3,8}\b/g, ok: ibanOk },
  { id: 'ip', re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, ok: ipOk },
  { id: 'key', re: /\b(?:sk|pk|rk)[-_][A-Za-z0-9_\-]{16,}\b|\bgh[pousr]_[A-Za-z0-9]{20,}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}\b|\bAIza[0-9A-Za-z_\-]{30,}\b|\bAKIA[0-9A-Z]{16}\b|\bey[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\b/g },
  { id: 'secret', re: /\b[A-Za-z0-9_\-]{32,}\b/g, ok: m => /[A-Za-z]/.test(m) && /\d/.test(m) },
  // whole digit groups only: not the middle of a longer number (that is a card or an ID, not a phone)
  { id: 'phone', re: /(?<!\d[ \-]?)(?:\+|00)?\d[\d \-()]{7,16}\d(?![ \-]?\d)/g, ok: m => { const d = m.replace(/\D/g, ''); return d.length >= 9 && d.length <= 15 && !luhn(d) || /^(?:\+?972|0)[ -]?5\d/.test(m.replace(/[ ()]/g, '')); } },
  { id: 'nid', re: /\b\d{9}\b/g, ok: israeliId }
];

const CATEGORIES = RULES.map(r => r.id);

/** Group OCR words into lines (same text row), left to right. */
function toLines(words) {
  const ws = words.filter(w => w && w.text && w.text.trim() && w.bbox).map(w => ({ ...w }));
  ws.sort((a, b) => a.bbox.y - b.bbox.y);
  const lines = [];
  for (const w of ws) {
    const cy = w.bbox.y + w.bbox.height / 2;
    const line = lines.find(l => cy > l.top && cy < l.bottom);
    if (line) { line.words.push(w); line.top = Math.min(line.top, w.bbox.y); line.bottom = Math.max(line.bottom, w.bbox.y + w.bbox.height); }
    else lines.push({ words: [w], top: w.bbox.y, bottom: w.bbox.y + w.bbox.height });
  }
  for (const l of lines) l.words.sort((a, b) => a.bbox.x - b.bbox.x);
  return lines;
}

/**
 * words: [{ text, bbox:{x,y,width,height} }]. Returns [{ type, text, bbox }] with a box covering every match.
 * types: restrict to a list of rule ids.
 */
function findSensitive(words, { types = CATEGORIES, pad = 3 } = {}) {
  const hits = [];
  const want = new Set(types);
  for (const line of toLines(words)) {
    let text = '';
    const spans = [];
    for (const w of line.words) { if (text) text += ' '; spans.push({ from: text.length, to: text.length + w.text.length, w }); text += w.text; }
    const taken = [];
    for (const rule of RULES) {
      if (!want.has(rule.id)) continue;
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(text))) {
        const s = m.index, e = s + m[0].length;
        if (m[0].length === 0) { rule.re.lastIndex++; continue; }
        if (rule.ok && !rule.ok(m[0])) continue;
        if (taken.some(([a, b]) => s < b && e > a)) continue;     // an earlier (more specific) rule already covers it
        const cover = spans.filter(sp => sp.to > s && sp.from < e).map(sp => sp.w.bbox);
        if (!cover.length) continue;
        taken.push([s, e]);
        const x = Math.min(...cover.map(b => b.x)) - pad, y = Math.min(...cover.map(b => b.y)) - pad;
        const r = Math.max(...cover.map(b => b.x + b.width)) + pad, b2 = Math.max(...cover.map(b => b.y + b.height)) + pad;
        hits.push({ type: rule.id, text: m[0], bbox: { x: Math.max(0, x), y: Math.max(0, y), width: r - x, height: b2 - y } });
      }
    }
  }
  return hits;
}

const api = { findSensitive, luhn, israeliId, ibanOk, CATEGORIES, RULES };
if (typeof module !== 'undefined' && module.exports) module.exports = api;   // Node (main process, tests)
if (typeof window !== 'undefined') window.RedactRules = api;                 // browser (editor)
