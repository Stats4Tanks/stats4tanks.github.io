#!/usr/bin/env node
/*
 * Keeps the published shells crawlable.
 *
 * 1. The nav and footer point at real paths (/cards/) instead of hash routes
 *    (#/cards), so a crawler without JS can follow them.
 * 2. Every shell loads route_extras.js after app.js, so the rating field chart,
 *    the compare impact panel and the instant path navigation work everywhere.
 *
 * The rewrite is idempotent: running the build twice changes nothing the
 * second time.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, extname, relative, sep } from "node:path";

const SKIP = new Set(["node_modules", "work", "src", ".git", "art", "tankart"]);

const LINKS = [
  ['href="#/"', 'href="/"'],
  ['href="#/cards"', 'href="/cards/"'],
  ['href="#/matches"', 'href="/matches/"'],
  ['href="#/seasons/"', 'href="/seasons/"'],
  ['href="#/roster"', 'href="/roster/"'],
  ['href="#/compare"', 'href="/compare/"'],
  ['href="#/analytics"', 'href="/analytics/"'],
  ['href="#/find"', 'href="/find/"'],
  ['href="#/method"', 'href="/method/"'],
  ['href="#/rules"', 'href="/rules/"'],
  ['href="#/faq"', 'href="/faq/"'],
  ['href="#/about"', 'href="/about/"'],
  ['href="#/records"', 'href="/records/"'],
];

const MAIN_BY_DIR = {
  player: "page-player",
  players: "page-roster",
  cards: "page-cards",
  matches: "page-matches",
  roster: "page-roster",
  compare: "page-compare",
  analytics: "page-analytics",
  method: "page-method",
  rules: "page-rules",
  faq: "page-faq",
  about: "page-about",
  find: "page-find",
  seasons: "page-seasons",
  records: "page-seasons",
};

function mainFor(rel) {
  if (rel === "index.html") return "page-home";
  const top = rel.split("/")[0];
  return MAIN_BY_DIR[top] || "";
}

// Every route ships the whole app, so every shell carries every page heading.
// Keep one <h1> per document: the route's own. Demoted headings keep a marker
// so the next build can promote them again before re-demoting, which keeps the
// pass idempotent.
function oneHeading(html, mainId) {
  let s = html.replace(/<h2([^>]*)\sdata-rx-h1="1"([^>]*)>([\s\S]*?)<\/h2>/g, "<h1$1$2>$3</h1>");
  s = s.replace(/<main id="(page-[a-z]+)"([\s\S]*?)<\/main>/g, (block, id) => {
    if (id === mainId) return block;
    const open = block.search(/<h1(\s|>)/);
    if (open < 0) return block;
    const close = block.indexOf("</h1>", open);
    if (close < 0) return block;
    const head = block.slice(open, close + 5);
    const next = head.replace(/^<h1/, '<h2 data-rx-h1="1"').replace(/<\/h1>$/, "</h2>");
    return block.slice(0, open) + next + block.slice(close + 5);
  });
  return s;
}

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (extname(entry.name) === ".html") out.push(full);
  }
  return out;
}

export async function linkShells(root) {
  const files = (await walk(root)).sort();
  let links = 0;
  let scripts = 0;

  for (const file of files) {
    let html = await readFile(file, "utf8");
    const before = html;

    for (const [from, to] of LINKS) html = html.split(from).join(to);

    const rel = relative(root, file).split(sep).join("/");
    const main = mainFor(rel);
    if (main) html = oneHeading(html, main);

    if (!html.includes("route_extras.js")) {
      const match = html.match(/<script src="app\.js\?v=([^"]+)" defer><\/script>/);
      if (match) {
        html = html.replace(match[0], match[0] + '\n<script src="route_extras.js?v=' + match[1] + '" defer></script>');
        scripts += 1;
      }
    }

    if (html !== before) {
      await writeFile(file, html);
      if (html.includes('href="/cards/"') && !before.includes('href="/cards/"')) links += 1;
    }
  }

  return { files: files.length, links, scripts };
}
