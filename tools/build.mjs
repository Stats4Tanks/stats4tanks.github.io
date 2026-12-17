#!/usr/bin/env node
/*
 * TierStats production build.
 *
 * Local source lives in src/ and stays out of the public repo.
 * This script writes minified JS and CSS to the published paths.
 *
 *   npm run build
 */
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import { join, relative, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { minify as minifyJs } from "terser";
import { minify as minifyCss } from "csso";
import { syncSeasonArchive } from "./season_archive.mjs";
import { generateSeasonPages } from "./season_pages.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");
const BANNER = "/*! TierStats (c) 2026 Stats4Tanks. All rights reserved. */\n";

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if ([".js", ".css"].includes(extname(entry.name))) out.push(full);
  }
  return out;
}

function kb(n) {
  return (n / 1024).toFixed(1) + " KB";
}

async function buildOne(file) {
  const rel = relative(SRC, file);
  const dest = join(ROOT, rel);
  const code = await readFile(file, "utf8");
  const before = Buffer.byteLength(code);
  let out;

  if (file.endsWith(".js")) {
    const result = await minifyJs(code, {
      ecma: 2020,
      compress: { passes: 2 },
      mangle: { toplevel: false },
      format: { comments: false, ascii_only: false },
    });
    if (!result.code) throw new Error("empty output for " + rel);
    out = BANNER + result.code + "\n";
  } else {
    const result = minifyCss(code, { restructure: true });
    out = BANNER + result.css + "\n";
  }

  await writeFile(dest, out);
  const after = Buffer.byteLength(out);
  const saved = before ? Math.round((1 - after / before) * 100) : 0;
  console.log(`${rel.padEnd(26)} ${kb(before).padStart(9)} -> ${kb(after).padStart(9)}  -${saved}%`);
}

const files = (await walk(SRC)).sort();
if (!files.length) {
  console.error("No source files in src/.");
  process.exit(1);
}
for (const file of files) await buildOne(file);
console.log(`\nBuilt ${files.length} files from src/ into the site root.`);

const season = await syncSeasonArchive({ root: ROOT, now: new Date() });
if (season.changed) {
  if (season.snapshot) {
    console.log(`Season archive ${season.year}: ${season.final ? "sealed" : "snapshot"} (${season.snapshot.qualifiedCount} qualified, ${season.snapshot.matchCount} matches).`);
  }
  if (season.sealed && season.sealed.length) {
    console.log(`Sealed archived season${season.sealed.length === 1 ? "" : "s"}: ${season.sealed.join(", ")}.`);
  }
}

const routes = await generateSeasonPages(ROOT, new Date());
console.log(`Generated ${routes.length} season route shells (canonical season URLs).`);
