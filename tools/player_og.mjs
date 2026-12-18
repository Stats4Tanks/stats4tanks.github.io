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

function cardHtml(player, rank, qualifiedCount, form) {
  const qualified = Boolean(rank);
  const rating = Number(player.rating).toFixed(1);
  const glicko = Number(player.glicko).toFixed(1);
  const rd = Number(player.rd).toFixed(1);
  const record = player.w + "-" + player.l + "-" + player.d;
  const place = qualified ? "RANK <b>#" + rank + "</b>" : "PROVISIONAL";
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1200px;height:630px;overflow:hidden;background:#0b0e14;color:#eef2f8;font-family:"Archivo","Segoe UI",sans-serif}
.card{position:relative;width:1200px;height:630px;padding:46px 56px;display:flex;flex-direction:column;justify-content:space-between;background:
  radial-gradient(760px 340px at 8% -12%,rgba(255,176,32,.14),transparent 62%),
  radial-gradient(560px 300px at 96% 108%,rgba(74,168,255,.10),transparent 60%),
  linear-gradient(180deg,#0c1017,#090b11)}
.card::before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:64px 64px;mask-image:linear-gradient(180deg,transparent,#000 30%,#000 70%,transparent)}
.brand{display:flex;align-items:center;gap:12px;font:700 12px/1 "JetBrains Mono",monospace;letter-spacing:.26em;text-transform:uppercase;color:#98a4b8}
.brand svg{width:26px;height:26px;fill:#ffb020}
.brand i{width:5px;height:5px;border-radius:99px;background:#ffb020;margin:0 2px}
.main{display:flex;align-items:center;justify-content:space-between;gap:40px;flex:1;padding:18px 0 14px}
.left{min-width:0}
.place{font:600 12px/1 "JetBrains Mono",monospace;letter-spacing:.2em;text-transform:uppercase;color:#737f97;margin-bottom:14px}
.place b{color:#ffb020;font-weight:700}
h1{font:900 92px/0.94 "Archivo",sans-serif;letter-spacing:-.04em;margin:0 0 16px;max-width:760px;overflow-wrap:anywhere;line-height:.9;text-wrap:balance}
.rating{display:flex;align-items:baseline;gap:16px;padding:12px 0 4px}
.rating span{font:600 10px/1 "JetBrains Mono",monospace;letter-spacing:.18em;text-transform:uppercase;color:#737f97}
.rating b{font:700 48px/1 "JetBrains Mono",monospace;letter-spacing:-.02em;color:#ffb020}
.record{font:500 13px/1 "JetBrains Mono",monospace;color:#98a4b8;letter-spacing:.07em;padding-top:9px}
.form{display:flex;align-items:center;gap:10px;margin-top:18px}
.form span{font:600 9.5px/1 "JetBrains Mono",monospace;letter-spacing:.2em;text-transform:uppercase;color:#737f97;margin-right:4px}
.chip{width:22px;height:26px;border-radius:5px;display:flex;align-items:center;justify-content:center;font:700 11px/1 "JetBrains Mono",monospace;background:rgba(52,209,123,.14);color:#34d17b;border:1px solid rgba(52,209,123,.3)}
.chip.l{background:rgba(255,93,108,.13);color:#ff5d6c;border-color:rgba(255,93,108,.3)}
.chip.d{background:rgba(255,255,255,.06);color:#98a4b8;border-color:rgba(255,255,255,.12)}
.marks{display:flex;flex-direction:column;align-items:flex-end;gap:14px}
.ring{width:210px;height:210px;border-radius:999px;border:2px solid rgba(255,176,32,.5);display:flex;align-items:center;justify-content:center;position:relative;box-shadow:0 0 70px -8px rgba(255,176,32,.35),inset 0 0 40px rgba(255,176,32,.08)}
.ring::after{content:"";position:absolute;inset:9px;border-radius:999px;border:1px dashed rgba(255,176,32,.28)}
.ring b{font:800 92px/1 "Archivo",sans-serif;color:#ffb020;letter-spacing:-.04em}
.rds{font:500 10px/1.4 "JetBrains Mono",monospace;letter-spacing:.16em;text-transform:uppercase;color:#737f97;text-align:right}
.foot{display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,.12);padding-top:16px;font:500 12px/1 "JetBrains Mono",monospace;letter-spacing:.09em;color:#98a4b8}
.foot b{color:#eef2f8}
</style></head><body><div class="card">
  <div class="brand"><svg viewBox="0 0 120 120"><path fill-rule="evenodd" d="M60 6L108 33V87L60 114L12 87V33Z M30 32H84L92 40V50H30Z M52 50H70V92H52Z"/></svg><span>TIERSTATS</span><i></i><span>TANKTROUBLE 1V1</span></div>
  <div class="main"><div class="left">
    <div class="place">${place}${qualified ? " &nbsp;OF " + qualifiedCount + " QUALIFIED" : " &nbsp;ON THE BOARD"}</div>
    <h1>${esc(player.name)}</h1>
    <div class="rating"><span>VISIBLE RATING</span><b>${rating}</b></div>
    <div class="record">RECORD ${record} &nbsp;&nbsp; ${player.matches} MATCHES &nbsp;&nbsp; ${player.opponents} OPPONENTS</div>
    <div class="form"><span>RECENT FORM</span>${form}</div>
  </div><div class="marks">
    <div class="ring"><b>${qualified ? "#" + rank : "P"}</b></div>
    <div class="rds">GLICKO ${glicko}<br>RD ${rd}</div>
  </div></div>
  <div class="foot"><span>stats4tanks.github.io/player/${encodeURIComponent(player.name)}/</span><b>EVERY DUEL. ONE LADDER.</b></div>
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
  const players = (data.players || []).filter((p) => p && p.name && (!only || p.name === only));
  await mkdir(OUT, { recursive: true });

  const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  let made = 0;
  let skipped = 0;
  for (const player of players) {
    const file = join(OUT, encodeURIComponent(player.name) + ".png");
    if (!all && (await exists(file))) {
      skipped += 1;
      continue;
    }
    await page.setContent(cardHtml(player, ranked.get(player.name), ranked.size, formHtml(data, player.name)), { waitUntil: "load" });
    await page.waitForTimeout(140);
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: 1200, height: 630 } });
    made += 1;
  }
  await browser.close();
  const size = (await Promise.all(players.map(async (p) => {
    try { return (await readFile(join(OUT, encodeURIComponent(p.name) + ".png"))).length; } catch { return 0; }
  }))).reduce((a, b) => a + b, 0);
  console.log("cards written", made, "skipped", skipped, "total MB", (size / 1048576).toFixed(1));
})();
