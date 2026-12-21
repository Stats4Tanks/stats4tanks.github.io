// Regenerates data.json and aliases.json from the data.js payload.
//
// data.js is owned by the tierstats-publish Worker (5-minute Cloudflare cron +
// the sheet's Apps Script trigger). This script never writes it — it only
// re-derives the two files that are pure functions of it, so the published
// JSON endpoints cannot drift behind the site.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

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

const payload = payloadOf(await readFile(join(ROOT, "data.js"), "utf8"));

await writeFile(join(ROOT, "data.json"), JSON.stringify(payload) + "\n");
await writeFile(
  join(ROOT, "aliases.json"),
  JSON.stringify(
    {
      generated: payload.generated,
      note: "Maps a name a player has used to the name TierStats tracks them under. Names not listed here are already current.",
      count: Object.keys(payload.aliases || {}).length,
      aliases: payload.aliases || {},
    },
    null,
    2,
  ) + "\n",
);

console.log(
  `data.json and aliases.json regenerated from data.js (${payload.generated}, ${Object.keys(payload.aliases || {}).length} aliases)`,
);
