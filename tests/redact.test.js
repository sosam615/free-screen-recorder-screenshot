const test = require('node:test');
const assert = require('node:assert');
const { findSensitive, luhn, israeliId, ibanOk } = require('../lib/redact-rules');

// Helper: build OCR-like words for a text line placed on one row.
function line(text, y = 10, h = 14) {
  let x = 10;
  return text.split(' ').map(t => { const w = { text: t, bbox: { x, y, width: t.length * 8, height: h } }; x += t.length * 8 + 6; return w; });
}
const types = (words, o) => findSensitive(words, o).map(h => h.type);

test('checksums', () => {
  assert.ok(luhn('4111111111111111'));
  assert.ok(!luhn('4111111111111112'));
  assert.ok(israeliId('123456782'));      // valid test ID
  assert.ok(!israeliId('123456789'));
  assert.ok(ibanOk('GB82 WEST 1234 5698 7654 32'));
  assert.ok(!ibanOk('GB82 WEST 1234 5698 7654 33'));
});

test('finds an email and covers the right word', () => {
  const w = line('Contact sosam615@gmail.com today');
  const hits = findSensitive(w);
  assert.strictEqual(hits.length, 1);
  assert.strictEqual(hits[0].type, 'email');
  assert.ok(hits[0].bbox.x < w[1].bbox.x + 2 && hits[0].bbox.x + hits[0].bbox.width > w[1].bbox.x + w[1].bbox.width - 2);
});

test('credit card across several OCR words, only when the number is valid', () => {
  assert.deepStrictEqual(types(line('Card 4111 1111 1111 1111 exp')), ['card']);
  assert.deepStrictEqual(types(line('Card 4111 1111 1111 1112 exp')), []);
});

test('Israeli phone numbers and ID', () => {
  assert.ok(types(line('Call 050-123-4567 now')).includes('phone'));
  assert.ok(types(line('Call 050 123 4567 now')).includes('phone'));
  assert.ok(types(line('ת.ז 123456782')).includes('nid'));
  assert.ok(!types(line('order 123456789')).includes('nid'));
});

test('IP, IBAN and API keys', () => {
  assert.deepStrictEqual(types(line('server 192.168.1.20 up')), ['ip']);
  assert.deepStrictEqual(types(line('server 999.168.1.20 up')), []);
  assert.ok(types(line('GB82 WEST 1234 5698 7654 32')).includes('iban'));
  assert.ok(types(line('key sk-proj-abcdefghijklmnopqrstuvwx1234')).includes('key'));
  assert.ok(types(line('token ghp_abcdefghijklmnopqrstuvwxyz0123456789')).includes('key'));
});

test('ordinary text is left alone', () => {
  assert.deepStrictEqual(types(line('The quick brown fox jumps over the lazy dog 2026')), []);
});

test('only the requested categories are searched', () => {
  const w = line('mail a@b.co ip 10.0.0.1');
  assert.deepStrictEqual(types(w, { types: ['ip'] }), ['ip']);
});

test('words on different rows are not glued together', () => {
  const w = [...line('4111 1111', 10), ...line('1111 1111', 60)];
  assert.deepStrictEqual(types(w), []);
});
