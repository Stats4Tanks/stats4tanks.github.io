#!/usr/bin/env node
/*
 * Seal or refresh a season snapshot.
 *
 *   node tools/season_rollover.mjs                 # refresh the data.js year
 *   node tools/season_rollover.mjs --year 2026     # seal a closed year
 *   node tools/season_rollover.mjs --year 2026 --final
 *   node tools/season_rollover.mjs --force         # overwrite a sealed year
 *
 * A year older than the current UTC year is sealed automatically. The normal
 * `npm run build` refreshes the current snapshot as part of its run.
 */
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { syncSeasonArchive } from "./season_archive.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
function arg(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
}
const year = arg("--year") ? Number(arg("--year")) : null;
const final = args.includes("--final") ? true : null;
const force = args.includes("--force");
const res = await syncSeasonArchive({ root, year, final, force, now: new Date() });
if (!res.changed) {
  console.log("Season archive unchanged: " + res.reason + (res.year ? " (" + res.year + ")" : ""));
} else {
  const s = res.snapshot;
  if (s) {
    console.log(
      "Season " + s.year + " " + (s.final ? "sealed" : "snapshot") +
        ": " + s.qualifiedCount + " qualified / " + s.playerCount + " players / " +
        s.matchCount + " matches (" + s.datedMatchCount + " dated) -> seasons-data.json"
    );
  }
  if (res.sealed && res.sealed.length) {
    console.log("Sealed archived season" + (res.sealed.length === 1 ? "" : "s") + ": " + res.sealed.join(", "));
  }
}
