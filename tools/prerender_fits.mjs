// Compute the tank fit (tx/ty) for every pre-rendered tank image and write tankart/players/fits.json.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'tankart', 'players');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.webp'));
const mime = { '.js': 'application/javascript', '.html': 'text/html', '.webp': 'image/webp', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/__fits.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><meta charset="utf-8">'); return; }
  const fp = path.join(root, p);
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': mime[path.extname(fp)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(fs.readFileSync(fp));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
await page.goto('http://127.0.0.1:' + port + '/__fits.html', { waitUntil: 'load' });
const fits = {};
const BATCH = 40;
for (let i = 0; i < files.length; i += BATCH) {
  const batch = files.slice(i, i + BATCH);
  const out = await page.evaluate(async (batch) => {
    const res = {};
    for (const f of batch) {
      const img = new Image();
      await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = '/tankart/players/' + f; });
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0);
      const t = c.width, r = c.height;
      const a = x.getImageData(0, 0, t, r).data;
      let n = t, ii = r, l = -1, o = -1;
      for (let cc = 0; cc < r; cc += 2) for (let s = 0; s < t; s += 2) if (a[4 * (cc * t + s) + 3] > 200) { if (s < n) n = s; if (s > l) l = s; if (cc < ii) ii = cc; if (cc > o) o = cc; }
      if (l <= n || o <= ii) { res[f] = null; continue; }
      const h = o - ii + 1, d = Math.round(o - .3 * h), f2 = Math.round(o - .12 * h);
      let g = 0, m = 1e9, w = -1;
      for (let y = d; y <= f2; y++) { const p = y * t * 4; let v = -1; for (let M = 0; M <= t; M++) { if (M < t && a[p + 4 * M + 3] > 200) { if (v < 0) v = M; } else if (v >= 0) { const b = M - v; if (b > g) { g = b; m = v; w = M - 1; } v = -1; } } }
      const k = t / 960;
      res[f] = { s: 1, tx: 480 - 1 * (g > 0 ? (m + w + 1) / 2 / k : (n / k + (l + 1) / k) / 2), ty: 512 - 1 * ((o + 1) / k) };
    }
    return res;
  }, batch);
  for (const [f, v] of Object.entries(out)) if (v) fits[f.replace(/\.webp$/, '')] = v;
  process.stdout.write('.');
}
console.log('\nfits', Object.keys(fits).length, 'of', files.length);
fs.writeFileSync(path.join(dir, 'fits.json'), JSON.stringify(fits));
console.log('wrote fits.json', fs.statSync(path.join(dir, 'fits.json')).size, 'bytes');
await browser.close();
server.close();
