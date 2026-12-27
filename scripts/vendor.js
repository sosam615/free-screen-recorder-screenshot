// Copies the browser-side libraries (OCR engine, QR decoder) into renderer/vendor.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const v = path.join(root, 'renderer', 'vendor');
const nm = p => path.join(root, 'node_modules', p);
fs.mkdirSync(v, { recursive: true });

const ocr = path.join(v, 'ocr');
fs.mkdirSync(path.join(ocr, 'core'), { recursive: true });
fs.mkdirSync(path.join(ocr, 'lang'), { recursive: true });
fs.copyFileSync(nm('tesseract.js/dist/tesseract.min.js'), path.join(ocr, 'tesseract.min.js'));
fs.copyFileSync(nm('tesseract.js/dist/worker.min.js'), path.join(ocr, 'worker.min.js'));
for (const f of fs.readdirSync(nm('tesseract.js-core'))) {
  if (/^tesseract-core.*\.wasm\.js$/.test(f)) fs.copyFileSync(nm('tesseract.js-core/' + f), path.join(ocr, 'core', f));
  if (/^tesseract-core.*\.wasm$/.test(f)) fs.copyFileSync(nm('tesseract.js-core/' + f), path.join(ocr, 'core', f));
}
for (const l of ['eng', 'heb']) {
  fs.copyFileSync(nm(`@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`), path.join(ocr, 'lang', `${l}.traineddata.gz`));
}
fs.copyFileSync(nm('jsqr/dist/jsQR.js'), path.join(v, 'jsQR.js'));
fs.copyFileSync(path.join(root, 'lib', 'api.js'), path.join(v, 'api.js'));
console.log('vendor ready');
