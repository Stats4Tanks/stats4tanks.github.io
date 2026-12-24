#!/usr/bin/env node
/*
 * Renders the share card for every player: share/players/<name>.png
 *
 * Social previews need a raster image, so each profile gets its own 1200x630
 * card. Run this once after a data change, then `npm run build` so the player
 * pages point at the cards. Skips players whose card is already present unless
 * --all is passed.
 *
 *   node tools/player_og.mjs --all
 */
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const OUT = join(ROOT, "share", "players");

const TIERS = ["bronze", "silver", "gold", "platinum", "diamond", "master", "grandmaster"];
const TIER_MIN = { bronze: -Infinity, silver: 1300, gold: 1550, platinum: 1700, diamond: 1850, master: 1950, grandmaster: 2000 };
const TIER_LABEL = { bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum", diamond: "Diamond", master: "Master", grandmaster: "Grandmaster" };

function tierOf(rating) {
  let t = "bronze";
  for (const k of TIERS) if (rating >= TIER_MIN[k]) t = k;
  return t;
}

function esc(v) {
  return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function readData(source) {
  const i = source.indexOf("window.LB_DATA = ");
  const start = source.indexOf("{", i);
  let depth = 0;
  let end = -1;
  let inStr = false;
  let esc2 = false;
  for (let k = start; k < source.length; k += 1) {
    const ch = source[k];
    if (inStr) {
      if (esc2) esc2 = false;
      else if (ch === "\\") esc2 = true;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') inStr = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}" && --depth === 0) {
      end = k;
      break;
    }
  }
  return JSON.parse(source.slice(start, end + 1));
}

function formHtml(data, name) {
  const rows = (data.matches || []).filter((m) => m && m.date && (m.a === name || m.b === name)).slice(-10);
  return rows.map((m) => {
    const mine = m.a === name ? m.sa : m.sb;
    const theirs = m.a === name ? m.sb : m.sa;
    const res = mine > theirs ? "W" : mine < theirs ? "L" : "D";
    return '<i class="chip ' + (res === "W" ? "" : res.toLowerCase()) + '">' + res + "</i>";
  }).join("");
}

async function loadAssets() {
  const font = (await readFile(join(ROOT, "fonts", "TankTrouble.woff2"))).toString("base64");
  const index = await readFile(join(ROOT, "index.html"), "utf8");
  const wi = index.indexOf('<svg class="brand-word"');
  const wj = index.indexOf("</svg>", wi);
  const wordmark = index.slice(wi, wj + 6);
  const comp = await readFile(join(ROOT, "competition.css"), "utf8");
  const si = comp.indexOf("--star:url(");
  const sj = comp.indexOf(");", si);
  const star = comp.slice(si + "--star:".length, sj + 1);
  const crests = {};
  for (const t of TIERS) {
    crests[t] = (await readFile(join(ROOT, "art", "crest-" + t + ".png"))).toString("base64");
  }
  return { font, wordmark, star, crests };
}

function badgeSvg() {
  return '<svg viewBox="0 0 34 36" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rb-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9db4d6"/><stop offset=".36" stop-color="#4f6a92"/><stop offset=".62" stop-color="#22314a"/><stop offset="1" stop-color="#5f7a9e"/></linearGradient><linearGradient id="rb-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4568"/><stop offset=".55" stop-color="#1b2a40"/><stop offset="1" stop-color="#0f1929"/></linearGradient><linearGradient id="rb-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><polygon points="7.48,0 26.52,0 34,7.92 34,28.08 26.52,36 7.48,36 0,28.08 0,7.92" fill="#050b18"/><polygon points="8.32,1.5 25.68,1.5 32.5,8.76 32.5,27.24 25.68,34.5 8.32,34.5 1.5,27.24 1.5,8.76" fill="url(#rb-r)"/><polygon points="9.38,3.6 24.62,3.6 30.6,9.94 30.6,26.06 24.62,32.4 9.38,32.4 3.4,26.06 3.4,9.94" fill="url(#rb-f)"/><polygon points="9.38,3.6 24.62,3.6 30.6,9.94 30.6,17.6 3.4,17.6 3.4,9.94" fill="url(#rb-g)"/><polygon points="9.38,3.6 24.62,3.6 30.6,9.94 30.6,26.06 24.62,32.4 9.38,32.4 3.4,26.06 3.4,9.94" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".7"/></svg>';
}

function cardHtml(player, rank, qualifiedCount, form, assets) {
  const qualified = Boolean(rank);
  const rating = Number(player.rating).toFixed(1);
  const glicko = Number(player.glicko).toFixed(1);
  const rd = Number(player.rd).toFixed(1);
  const tier = tierOf(Number(player.rating));
  const place = qualified ? "Ranked <b>#" + rank + "</b> of " + qualifiedCount + " qualified" : "Provisional &middot; on the board";
  const badgeNum = qualified ? String(rank) : "P";
  const badgeColor = rank === 1 ? "#ffd873" : rank === 2 ? "#dbe5f0" : rank === 3 ? "#e9b48a" : "#dbe5f0";
  const formRow = form ? '<div class="form"><span class="fl">Recent form</span>' + form + "</div>" : "";
  const winPct = Number(player.winPct).toFixed(0) + "%";
  const avgOpp = Number(player.avgOpp).toFixed(1);
  const tierIdx = TIERS.indexOf(tier);
  const nextTier = TIERS[tierIdx + 1] || "";
  const nextPct = nextTier ? Math.max(0, Math.min(100, ((Number(player.rating) - TIER_MIN[tier]) / (TIER_MIN[nextTier] - TIER_MIN[tier])) * 100)) : 100;
  const nextPts = nextTier ? Math.max(0, Math.ceil(TIER_MIN[nextTier] - Number(player.rating))) : 0;
  const ratingSize = rating.length > 6 ? 78 : 88;
  const nameLen = String(player.name).length;
  const nameSize = nameLen > 14 ? 60 : 92;
  const nameWrap = nameLen > 14 ? "white-space:normal;overflow-wrap:anywhere;line-height:.92" : "white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
  const nextBlock = nextTier
    ? '<div class="next"><div class="next-h"><span>Next tier &middot; ' + TIER_LABEL[nextTier] + "</span><b>" + nextPts + " pts to go</b></div><span class=\"next-track\"><i style=\"width:" + nextPct.toFixed(1) + '%"></i></span></div>'
    : "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700;800&display=swap" rel="stylesheet">
<style>
@font-face{font-family:"TankTrouble";src:url(data:font/woff2;base64,${assets.font}) format("woff2");font-weight:400;font-display:block}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1200px;height:630px;overflow:hidden;background:#0b1a36;color:#f4f8ff;font-family:Inter,Arial,sans-serif}
.card{position:relative;width:1200px;height:630px;padding:38px 56px 30px;display:flex;flex-direction:column;background:linear-gradient(180deg,#12294f 0,#0e2042 340px,#0b1a36 820px),radial-gradient(1200px 640px at 50% -14%,rgba(58,116,206,.55),transparent 72%),radial-gradient(900px 520px at 88% -8%,rgba(255,185,46,.17),transparent 66%),radial-gradient(820px 480px at 4% 2%,rgba(90,160,255,.16),transparent 66%);background-repeat:no-repeat}
.card::before{content:"";position:absolute;inset:0;background-image:${assets.star};background-size:280px 280px;opacity:.85;pointer-events:none}
.top{position:relative;display:flex;align-items:center;justify-content:space-between}
.brand{display:flex;align-items:center;gap:11px}
.brand-mark{width:42px;height:42px;color:#ffb92e;display:block}
.brand-mark svg{width:42px;height:42px;display:block}
.brand-word{height:24px;width:auto;display:block}
.top-r{font:700 11px/1 "JetBrains Mono",monospace;letter-spacing:.24em;text-transform:uppercase;color:#9db3d8}
.main{position:relative;flex:1;display:flex;align-items:center;padding:20px 0 16px}
.panel{width:100%;display:flex;flex-direction:column;padding:30px 36px 0;border:2px solid #050b18;border-radius:4px;background-color:#1b3d74;background-image:linear-gradient(135deg,rgba(255,255,255,.06),rgba(255,255,255,0) 58%);box-shadow:4px 4px 0 #050b18,inset 0 1px 0 rgba(255,255,255,.16)}
.prow{display:flex;align-items:center;gap:34px}
.left{flex:1;min-width:0}
.idrow{display:flex;align-items:center;gap:20px;min-width:0}
.idrow>div{min-width:0;flex:1}
.badge{position:relative;width:112px;height:119px;flex:none}
.badge svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.badge b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 50px/1 "JetBrains Mono",monospace;color:${badgeColor};letter-spacing:-.02em}
.eyebrow{font:700 13px/1 Inter,Arial,sans-serif;color:#c3d3ee;letter-spacing:.02em}
.eyebrow b{color:#ffb92e}
h1{font-family:"TankTrouble","Lilita One",Archivo,sans-serif;font-weight:400;font-size:${nameSize}px;line-height:.98;letter-spacing:.01em;color:#fff;-webkit-text-stroke:6px #050b18;paint-order:stroke fill;text-shadow:0 5px 0 #050b18;margin-top:8px;max-width:100%;${nameWrap}}
.mid{display:flex;align-items:center;gap:26px;margin-top:26px}
.tierrow{display:flex;align-items:center;gap:10px;flex:none}
.tierrow img{width:28px;height:30px;display:block;object-fit:contain}
.tierrow .tname{font:700 14px/1 "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#e8f0ff}
.next{flex:1;min-width:0;max-width:330px}
.next-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font:700 10px/1 "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:#9db3d8}
.next-h b{color:#ffb92e;font-weight:700;letter-spacing:.06em}
.next-track{display:block;height:6px;margin-top:7px;border-radius:99px;background:rgba(5,11,24,.55);overflow:hidden}
.next-track i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#ffb92e,#ffd873)}
.form{display:flex;align-items:center;gap:8px;flex:none;margin-left:auto}
.form .fl{font:700 10px/1 "JetBrains Mono",monospace;letter-spacing:.18em;text-transform:uppercase;color:#9db3d8;margin-right:4px}
.chip{width:24px;height:28px;border-radius:3px;display:flex;align-items:center;justify-content:center;font:800 12px/1 "JetBrains Mono",monospace;background:rgba(52,209,123,.16);color:#34d17b;border:1px solid rgba(52,209,123,.35)}
.chip.l{background:rgba(255,93,108,.15);color:#ff5d6c;border-color:rgba(255,93,108,.35)}
.chip.d{background:rgba(255,255,255,.06);color:#9db3d8;border-color:rgba(255,255,255,.14)}
.right{flex:none;width:340px;padding-left:32px;border-left:1px solid rgba(255,255,255,.14);display:flex;flex-direction:column;align-items:flex-start}
.rlbl{font:800 11px/1 Inter,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#c3d3ee}
.rating{font-family:"TankTrouble","Lilita One",Archivo,sans-serif;font-weight:400;font-size:${ratingSize}px;line-height:1;color:#ffb92e;-webkit-text-stroke:4px #050b18;paint-order:stroke fill;text-shadow:0 3px 0 #050b18;margin-top:8px}
.rsub{margin-top:12px;font:500 12px/1.5 "JetBrains Mono",monospace;letter-spacing:.08em;color:#9db3d8}
.rsub b{color:#f4f8ff}
.stats{display:grid;grid-template-columns:1.3fr 1fr 1fr 1fr 1fr;border-top:1px solid rgba(255,255,255,.14);margin:28px -36px 0;padding:0 36px}
.st{padding:16px 16px 18px;border-left:1px solid rgba(255,255,255,.1)}
.st:first-child{border-left:0;padding-left:0}
.st .k{font:600 12px/1 Inter,Arial,sans-serif;color:#c3d3ee;letter-spacing:.1px}
.st .v{font-family:"TankTrouble","Lilita One",Archivo,sans-serif;font-weight:400;font-size:26px;line-height:1.1;color:#fff;margin-top:6px;white-space:nowrap}
.st .v .w{color:#34d17b}
.st .v .l{color:#ff5d6c}
.st .v .d{color:#c3d3ee}
.foot{position:relative;display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,.14);padding-top:14px;font:500 11px/1 "JetBrains Mono",monospace;letter-spacing:.1em;color:#9db3d8}
.foot b{color:#f4f8ff;letter-spacing:.14em}
</style></head><body><div class="card">
  <div class="top"><div class="brand"><span class="brand-mark"><svg viewBox="0 0 120 120" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M60 6L108 33V87L60 114L12 87V33Z M30 32H84L92 40V50H30Z M52 50H70V92H52Z"></path></svg></span>${assets.wordmark}</div><span class="top-r">TankTrouble 1v1</span></div>
  <div class="main"><div class="panel">
    <div class="prow">
      <div class="left">
        <div class="idrow">
          <span class="badge">${badgeSvg()}<b>${badgeNum}</b></span>
          <div>
            <div class="eyebrow">${place}</div>
            <h1>${esc(player.name)}</h1>
          </div>
        </div>
      </div>
      <div class="right">
        <div class="rlbl">Visible rating</div>
        <div class="rating">${rating}</div>
        <div class="rsub">GLICKO <b>${glicko}</b> &middot; RD <b>${rd}</b></div>
      </div>
    </div>
    <div class="mid">
      <div class="tierrow"><img src="data:image/png;base64,${assets.crests[tier]}" alt=""><span class="tname">${TIER_LABEL[tier]}</span></div>
      ${nextBlock}
      ${formRow}
    </div>
    <div class="stats">
      <div class="st"><div class="k">Record</div><div class="v"><span class="w">${player.w}W</span> <span class="l">${player.l}L</span> <span class="d">${player.d}D</span></div></div>
      <div class="st"><div class="k">Win rate</div><div class="v">${winPct}</div></div>
      <div class="st"><div class="k">Matches</div><div class="v">${player.matches}</div></div>
      <div class="st"><div class="k">Opponents</div><div class="v">${player.opponents}</div></div>
      <div class="st"><div class="k">Avg opp rating</div><div class="v">${avgOpp}</div></div>
    </div>
  </div></div>
  <div class="foot"><span>stats4tanks.github.io/player/${encodeURIComponent(player.name)}/</span><b>EVERY DUEL. EVERY RANK. ONE LEADERBOARD.</b></div>
</div></body></html>`;
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

(async () => {
  const all = process.argv.includes("--all");
  const data = readData(await readFile(join(ROOT, "data.js"), "utf8"));
  const ranked = new Map();
  (data.qualified || []).forEach((row) => ranked.set(row.name, row.rank));
  const only = process.env.TS_ONLY || "";
  const asName = process.env.TS_AS || "";
  const players = (data.players || []).filter((p) => p && p.name && (!only || p.name === only));
  await mkdir(OUT, { recursive: true });
  const assets = await loadAssets();

  const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  let made = 0;
  let skipped = 0;
  for (const player of players) {
    const displayName = asName || player.name;
    const file = join(OUT, encodeURIComponent(displayName) + ".png");
    if (!all && (await exists(file))) {
      skipped += 1;
      continue;
    }
    await page.setContent(cardHtml({ ...player, name: displayName }, ranked.get(player.name), ranked.size, formHtml(data, player.name), assets), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(120);
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: 1200, height: 630 } });
    made += 1;
  }
  await browser.close();
  const size = (await Promise.all(players.map(async (p) => {
    try { return (await readFile(join(OUT, encodeURIComponent(p.name) + ".png"))).length; } catch { return 0; }
  }))).reduce((a, b) => a + b, 0);
  console.log("cards written", made, "skipped", skipped, "total MB", (size / 1048576).toFixed(1));
})();
