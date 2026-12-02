// Run the pinned library's real worker with the exact language-name expression
// extracted from the browser bundle. No browser automation or mocked OCR engine.
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const library = process.env.TESSERACT_TEST_MODULE && fs.realpathSync(process.env.TESSERACT_TEST_MODULE);
const bundle = fs.readFileSync(path.join(__dirname, '../vendor/tesseract/worker.min.js'), 'utf8');
const expression = bundle.match(/f=("string"==typeof a\?a:a\.map\(\(function\(t\)\{return"string"==typeof t\?t:t\.[a-z]+\}\)\)\.join\("\+"\)),c="initializing api"/);
if (!expression) throw new Error('Pinned browser initialization expression not found');
const filename = path.join(library, 'src/worker-script/index.js');
const original = fs.readFileSync(filename, 'utf8');
const old = /const langs = \(typeof _langs === 'string'\)[\s\S]*?\.join\('\+'\);/;
if (!old.test(original)) throw new Error('Pinned worker initialization source not found');
const source = original.replace(old, `const langs = ((a) => ${expression[1]})(_langs);`);
const compiled = new Module(filename, module);
compiled.filename = filename;
compiled.paths = Module._nodeModulePaths(path.dirname(filename));
require.cache[filename] = compiled;
compiled._compile(source, filename);
compiled.loaded = true;
require(path.join(library, 'src/worker-script/node/index.js'));
