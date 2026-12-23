#!/usr/bin/env node
/*
 * TierStats production build.
 *
 * Local source lives in src/ and stays out of the public repo.
 * This script writes minified JS and CSS to the published paths, strips the
 * structural comments out of the published HTML shells, and regenerates the
 * season routes.
 *
 *   npm run build
 *   TS_OBFUSCATE=1 npm run build   (heavier JS obfuscation, see below)
 */
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import { join, relative, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { minify as minifyJs } from "terser";
import { minify as minifyCss } from "csso";
import { syncSeasonArchive } from "./season_archive.mjs";
import { generateSeasonPages } from "./season_pages.mjs";
import { generatePlayerPages } from "./player_pages.mjs";
import { linkShells } from "./shell_links.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");
const BANNER = "/*! TierStats (c) 2026 Stats4Tanks. All rights reserved. */\n";

// Heavier JS obfuscation is opt-in: it triples the shipped JS weight and the
// design surface (CSS) and the data stay readable either way, so it is off by
// default. Turn it on with TS_OBFUSCATE=1.
const OBFUSCATE = process.env.TS_OBFUSCATE === "1";
const OBFUSCATE_SKIP = new Set(["data.js", "labels.js", "sw.js"]);
const OBFUSCATE_OPTIONS = {
  compact: true,
  target: "browser",
  controlFlowFlattening: false,
  deadCodeInjection: false,
  selfDefending: false,
  debugProtection: false,
  identifierNamesGenerator: "hexadecimal",
  renameGlobals: false,
  simplify: true,
  stringArray: true,
  stringArrayEncoding: ["base64"],
  stringArrayThreshold: 0.8,
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayWrappersCount: 2,
  stringArrayWrappersType: "function",
  splitStrings: true,
  splitStringsChunkLength: 16,
  transformObjectKeys: false,
  unicodeEscapeSequence: false,
};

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

  if (rel === "data.js") {
    // The publish Worker parses this file with JSON.parse, so it must stay
    // strict JSON: minify the payload without letting terser touch the syntax.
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
    const suffix = code.slice(end + 1);
    const tail = suffix.trim() ? (await minifyJs(suffix, { ecma: 2020, compress: { passes: 2 }, mangle: false, format: { comments: false } })).code : "";
    out = BANNER + "window.LB_DATA = " + JSON.stringify(payload) + ";" + tail + "\n";
    // Same payload as plain JSON so other sites can fetch it without parsing
    // a script tag. Keep it in step with data.js on every build.
    await writeFile(join(ROOT, "data.json"), JSON.stringify(payload) + "\n");
    // The rename map on its own, for anyone tracking players by name.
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
  } else if (file.endsWith(".js")) {
    const result = await minifyJs(code, {
      ecma: 2020,
      compress: { passes: 3, drop_console: true, drop_debugger: true },
      mangle: { toplevel: false },
      format: { comments: false, ascii_only: false },
    });
    if (!result.code) throw new Error("empty output for " + rel);
    let built = result.code;
    if (OBFUSCATE && !OBFUSCATE_SKIP.has(rel)) {
      const mod = await import("javascript-obfuscator");
      const obf = mod.default ?? mod;
      built = obf.obfuscate(built, OBFUSCATE_OPTIONS).getObfuscatedCode();
    }
    out = BANNER + built + "\n";
  } else {
    // Preserve the original layered card backgrounds. CSSO reaches its
    // matching limit on this stylesheet.
    const result = rel === "cards.css" ? { css: code.trimEnd() } : minifyCss(code, { restructure: true });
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

// A local design build must not refresh or seal any season data.
if (process.argv.includes("--frontend-only")) process.exit(0);

const season = await syncSeasonArchive({ root: ROOT, now: new Date() });
if (season.changed) {
  if (season.snapshot) {
    console.log(`Season archive ${season.year}: ${season.final ? "sealed" : "snapshot"} (${season.snapshot.qualifiedCount} qualified, ${season.snapshot.matchCount} matches).`);
  }
  if (season.sealed && season.sealed.length) {
    console.log(`Sealed archived season${season.sealed.length === 1 ? "" : "s"}: ${season.sealed.join(", ")}.`);
  }
}

const shells = await linkShells(ROOT);
console.log(`Crawlable shell links: ${shells.files} shells, ${shells.scripts} added route_extras.js.`);

const routes = await generateSeasonPages(ROOT, new Date());
console.log(`Generated ${routes.length} season route shells (canonical season URLs).`);

const playerRoutes = await generatePlayerPages(ROOT, new Date());
console.log(`Generated ${playerRoutes} player route shells (one real page per player).`);


// Published HTML keeps the copyright and the AI notice and nothing else: the
// section banners are a free map of the page for anyone cloning it.
const KEEP_COMMENT = /copyright|all rights reserved|ai-notice|no ai scraping/i;
const PROTECTED_BLOCK = /<(script|style|pre|textarea)\b[\s\S]*?<\/\1>/gi;

function stripPlainChunk(chunk) {
  return chunk.replace(/<!--[\s\S]*?-->/g, (full) => (KEEP_COMMENT.test(full) ? full : ""));
}

function stripHtmlComments(html) {
  let out = "";
  let last = 0;
  for (const match of html.matchAll(PROTECTED_BLOCK)) {
    out += stripPlainChunk(html.slice(last, match.index)) + match[0];
    last = match.index + match[0].length;
  }
  return out + stripPlainChunk(html.slice(last));
}

async function walkHtml(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "work" || entry.name === "src" || entry.name === ".git") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walkHtml(full)));
    else if (extname(entry.name) === ".html") out.push(full);
  }
  return out;
}

let stripped = 0;
for (const file of (await walkHtml(ROOT)).sort()) {
  const html = await readFile(file, "utf8");
  const next = stripHtmlComments(html);
  if (next !== html) {
    await writeFile(file, next);
    stripped++;
  }
}
console.log(`Stripped structural comments from ${stripped} HTML shell${stripped === 1 ? "" : "s"}.`);
