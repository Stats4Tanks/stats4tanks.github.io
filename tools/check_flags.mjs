// Fail if any country code supported by the site is missing its local flag SVG.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'tourneys.js'), 'utf8');
const m = src.match(/oe=new Set\("([a-z ]+)"\.split\(" "\)\)/);
if (!m) { console.error('country list not found in tourneys.js'); process.exit(1); }
const codes = m[1].split(' ');
const missing = [];
for (const cc of codes) {
  const f = path.join(root, 'art', 'flags', cc + '.svg');
  if (!fs.existsSync(f) || fs.statSync(f).size < 50 || !fs.readFileSync(f, 'utf8').includes('<svg')) missing.push(cc);
}
if (missing.length) { console.error('missing flag SVGs:', missing.join(', ')); process.exit(1); }
console.log('all', codes.length, 'country flags present');
