// Resolves every name TierStats knows to a TankTrouble player id and writes
// players.json.
//
// data.js is owned by the tierstats-publish Worker. This script never writes
// it — it reads the payload, asks TankTrouble for the player id behind each
// name (leaderboard names, alt accounts from the Cards tab, alias keys), and
// writes the lookup. New names added in the sheet get an id on the next run.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://tanktrouble.com/ajax/";
const CONCURRENCY = 8;

function payloadOf(code) {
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
  return JSON.parse(code.slice(start, end + 1));
}

async function lookup(name) {
  const body = JSON.stringify({
    jsonrpc: "2.0",
    method: "tanktrouble.getPlayerDetailsByUsername",
    id: 1,
    params: [name],
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(15000),
      });
      const json = await res.json();
      const data = json && json.result && json.result.data;
      return data && data.playerId ? String(data.playerId) : null;
    } catch (e) {
      if (attempt === 1) return null;
    }
  }
  return null;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const payload = payloadOf(await readFile(join(ROOT, "data.js"), "utf8"));
const aliases = payload.aliases || {};
const alts = (payload.cards && payload.cards.alts) || {};

const lowerAlias = {};
for (const [k, v] of Object.entries(aliases)) lowerAlias[String(k).toLowerCase()] = v;

function canon(name) {
  let t = String(name).trim();
  const seen = new Set();
  for (;;) {
    const next = lowerAlias[t.toLowerCase()];
    if (!next || next === t || seen.has(t)) return t;
    seen.add(t);
    t = next;
  }
}

const names = new Set();
for (const p of payload.players || []) if (p && p.name) names.add(p.name);
for (const k of Object.keys(aliases)) names.add(k);
for (const v of Object.values(aliases)) names.add(v);
for (const k of Object.keys(alts)) names.add(k);
for (const list of Object.values(alts)) for (const n of Array.isArray(list) ? list : []) names.add(n);

const list = [...names].filter(Boolean);
const ids = await mapLimit(list, CONCURRENCY, async (name) => [name, await lookup(name)]);
const idOf = new Map(ids);

const players = {};
const namesOut = {};

const tracked = new Set();
for (const p of payload.players || []) if (p && p.name) tracked.add(p.name);
for (const k of Object.keys(alts)) tracked.add(k);

for (const name of tracked) {
  const c = canon(name);
  const id = idOf.get(c) || idOf.get(name) || null;
  if (!id) continue;
  const altList = (alts[name] || alts[c] || []).filter(Boolean);
  players[id] = { name: c, alts: altList };
  namesOut[c] = id;
  namesOut[name] = id;
  for (const a of altList) namesOut[a] = id;
}

for (const key of Object.keys(aliases)) {
  const c = canon(key);
  const id = idOf.get(c) || null;
  if (id) namesOut[key] = id;
}

const sortedNames = Object.fromEntries(Object.entries(namesOut).sort(([a], [b]) => a.localeCompare(b)));
const sortedPlayers = Object.fromEntries(Object.entries(players).sort(([a], [b]) => a.localeCompare(b)));

const out = {
  generated: payload.generated || null,
  note: "Every name TierStats knows, resolved to the TankTrouble player id of the account the player is tracked under. Names not listed here are already the tracked name. Lookups are case-insensitive.",
  players: sortedPlayers,
  names: sortedNames,
};

await writeFile(join(ROOT, "players.json"), JSON.stringify(out, null, 2) + "\n");

console.log(
  `players.json written: ${Object.keys(sortedPlayers).length} players, ${Object.keys(sortedNames).length} names, ${list.length - idOf.size + [...idOf.values()].filter(Boolean).length} resolved`,
);
