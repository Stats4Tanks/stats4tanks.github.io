// Pre-render snapshot tanks to static WebP images (tankart/players/<hash>-<size>.webp).
// Usage: node tools/prerender_tanks.mjs [--limit N] [--sizes small,medium,large,deck,xl]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'tankart', 'players');
const args = process.argv.slice(2);
const limitArg = args.indexOf('--limit');
const limit = limitArg >= 0 ? Number(args[limitArg + 1]) : 0;
const sizesArg = args.indexOf('--sizes');
const sizes = sizesArg >= 0 ? args[sizesArg + 1].split(',') : ['small', 'medium', 'large', 'deck', 'xl'];

const mime = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.avif': 'image/avif', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/__prerender.html') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<!doctype html><meta charset="utf-8"><script src="/tankrender.js"></script><script src="/tanks.js"></script>');
    return;
  }
  if (p.endsWith('/')) p += 'index.html';
  const fp = path.join(root, p);
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': mime[path.extname(fp)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(fs.readFileSync(fp));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
await page.goto('http://127.0.0.1:' + port + '/__prerender.html', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.TankRender && window.LB_TANKS_SNAPSHOT, null, { timeout: 30000 });

const tanks = await page.evaluate(() => {
  const snap = window.LB_TANKS_SNAPSHOT || {};
  const seen = new Set();
  const out = [];
  for (const name of Object.keys(snap)) {
    const t = snap[name];
    const key = JSON.stringify([t.turretColour, t.treadColour, t.baseColour, t.turretAccessory, t.barrelAccessory, t.frontAccessory, t.backAccessory]);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
});
console.log('distinct tanks', tanks.length, 'sizes', sizes.join(','));
const list = limit ? tanks.slice(0, limit) : tanks;
let written = 0, skipped = 0, failed = 0;
const t0 = Date.now();
for (let i = 0; i < list.length; i++) {
  const tank = list[i];
  for (const size of sizes) {
    const r = await page.evaluate(async ({ tank, size }) => {
      const c = document.createElement('canvas');
      try { await window.TankRender.render(c, tank, size); } catch (e) { return { err: String(e) }; }
      const sig = c.dataset.tankSig;
      if (!sig || !c.width) return { err: 'no sig' };
      let h = 2166136261;
      for (let i = 0; i < sig.length; i++) { h ^= sig.charCodeAt(i); h = Math.imul(h, 16777619); }
      const hash = (h >>> 0).toString(36);
      const blob = await new Promise((res) => c.toBlob(res, 'image/webp', 0.82));
      if (!blob) return { err: 'no blob' };
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return { hash, size, b64: btoa(bin), w: c.width, h: c.height };
    }, { tank, size });
    if (r.err) { failed++; console.log('FAIL', size, r.err); continue; }
    const file = path.join(outDir, r.hash + '-' + r.size + '.webp');
    if (fs.existsSync(file)) { skipped++; continue; }
    fs.writeFileSync(file, Buffer.from(r.b64, 'base64'));
    written++;
  }
  if ((i + 1) % 10 === 0) console.log('progress', i + 1, '/', list.length, 'written', written, 'skipped', skipped, 'failed', failed, Math.round((Date.now() - t0) / 1000) + 's');
}
console.log('done written', written, 'skipped', skipped, 'failed', failed, 'in', Math.round((Date.now() - t0) / 1000) + 's');
await browser.close();
server.close();
