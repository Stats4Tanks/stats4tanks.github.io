// Rebuilds the `cards.alts` block in data.js from the sheet's Cards tab.
//
// The tierstats-publish Worker preserves `cards` from the previous data.js
// (it never reads the Cards tab), so the alt list was frozen at whatever it
// was when the block was first written. This script reads the Cards tab
// directly and patches only that block — every other byte of data.js is left
// alone, and the Worker keeps preserving the patched value on later syncs.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SHEET_ID = "1G7JuZwgdGl27fulGdpdkUz3PTYMC1LqodymjSvtmXL4";
const TAB = "Cards";

async function fetchCards() {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=${encodeURIComponent(TAB)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const text = await res.text();
  if (!res.ok) throw new Error(`Cards tab unreachable (HTTP ${res.status})`);
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("Cards tab did not return data");
  const payload = JSON.parse(text.slice(start, end + 1));
  const rows = (payload.table && payload.table.rows) || [];
  return rows.map((r) => (r.c || []).map((c) => (c ? (c.f != null ? c.f : c.v) : null)));
}

function splitAlts(cell) {
  if (cell == null) return [];
  return String(cell)
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const rows = await fetchCards();
const alts = {};
for (const row of rows) {
  const name = row[0] == null ? "" : String(row[0]).trim();
  if (!name) continue;
  alts[name] = splitAlts(row[1]);
}

const file = join(ROOT, "data.js");
const code = await readFile(file, "utf8");
const open = code.indexOf("window.LB_DATA");
const start = open < 0 ? -1 : code.indexOf("{", open);
let end = -1;
let depth = 0;
let inStr = false;
let esc = false;
for (let i = start; i >= 0 && i < code.length; i++) {
  const ch = code[i];
  if (inStr) {
    if (esc) esc = false;
    else if (ch === "\\") esc = true;
    else if (ch === '"') inStr = false;
  } else if (ch === '"') inStr = true;
  else if (ch === "{") depth++;
  else if (ch === "}" && --depth === 0) {
    end = i;
    break;
  }
}
if (start < 0 || end < start) throw new Error("data.js has no JSON payload");

const payload = JSON.parse(code.slice(start, end + 1));
const before = JSON.stringify(payload.cards || null);
payload.cards = { alts };
const after = JSON.stringify(payload.cards);

if (before === after) {
  console.log(`cards.alts already in step with the Cards tab (${Object.keys(alts).length} names)`);
  process.exit(0);
}

const next = code.slice(0, start) + JSON.stringify(payload) + code.slice(end + 1);
await writeFile(file, next);
console.log(`cards.alts patched from the Cards tab (${Object.keys(alts).length} names)`);
