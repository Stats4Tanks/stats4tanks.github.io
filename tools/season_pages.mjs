#!/usr/bin/env node
/*
 * Generates the static shells for the canonical season routes:
 *   /seasons/                         archive + champions wall
 *   /seasons/<year>/                  season chapter
 *   /seasons/<year>/honours/          season honours
 *   /records/                         record book
 *
 * The content is rendered at runtime by season.js from LB_DATA and
 * seasons-data.json, so a new year needs no page editing: `npm run build`
 * writes the year directories for the current year, the next one, and a few
 * ahead so a canonical URL keeps resolving even if the site is not rebuilt
 * the moment the calendar rolls over. Only current, next and archived years
 * go into the sitemap.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";

const SITE = "https://stats4tanks.github.io";

function escAttr(v) {
  return String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function labelFor(year) {
  if (String(year) === "2026") return "Inaugural Season";
  if (String(year) === "2027") return "First Full Season";
  return "Season";
}

function rewriteMeta(shell, meta) {
  let s = shell;
  s = s.replace(/<title>[\s\S]*?<\/title>/, "<title>" + escAttr(meta.title) + "</title>");
  s = s.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + escAttr(meta.desc) + '">');
  s = s.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + escAttr(meta.title) + '">');
  s = s.replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + escAttr(meta.desc) + '">');
  s = s.replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + escAttr(SITE + meta.path) + '">');
  s = s.replace(/<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + escAttr(meta.title) + '">');
  s = s.replace(/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + escAttr(meta.desc) + '">');
  s = s.replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + escAttr(SITE + meta.path) + '">');
  const main = '<main id="page-seasons" class="page active"><div class="season-app" id="season-app"></div></main>\n\n';
  s = s.replace(/<main id="page-seasons"[\s\S]*?<\/main>\s*/, "");
  s = s.replace('<footer class="footer">', main + '<footer class="footer">');
  return s;
}

export async function generateSeasonPages(root, now = new Date()) {
  const shell = await readFile(join(root, "index.html"), "utf8");
  const cy = now.getUTCFullYear();
  const horizon = cy + 4;
  const years = new Set();
  for (let y = 2026; y <= Math.max(cy + 1, horizon); y += 1) years.add(y);
  const archived = new Set();
  try {
    const archive = JSON.parse(await readFile(join(root, "seasons-data.json"), "utf8"));
    Object.keys(archive.seasons || {}).forEach((y) => {
      if (/^\d{4}$/.test(y)) {
        years.add(Number(y));
        archived.add(Number(y));
      }
    });
  } catch {}

  const routes = [];
  routes.push({
    file: "seasons/index.html",
    path: "/seasons/",
    title: "Seasons - TierStats",
    desc: "Every TierStats season: final standings, champions, honours and records."
  });
  routes.push({
    file: "records/index.html",
    path: "/records/",
    title: "Record Book - TierStats",
    desc: "The best marks across every TierStats season: ratings, win rate, matches, streaks and rivalries."
  });
  for (const year of Array.from(years).sort((a, b) => a - b)) {
    const inSitemap = year <= cy + 1 || archived.has(year);
    routes.push({
      file: "seasons/" + year + "/index.html",
      path: "/seasons/" + year + "/",
      title: year + " " + labelFor(year) + " - TierStats",
      desc: "The " + year + " TierStats season: standings, season numbers, records, rivalries and honours.",
      sitemap: inSitemap
    });
    routes.push({
      file: "seasons/" + year + "/honours/index.html",
      path: "/seasons/" + year + "/honours/",
      title: year + " Honours - TierStats",
      desc: "The " + year + " TierStats season honours: champion, podium, top 10 and category awards.",
      sitemap: inSitemap
    });
  }

  for (const route of routes) {
    const out = join(root, route.file);
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, rewriteMeta(shell, route));
  }

  // Keep the sitemap in step without touching the hand-written route list.
  try {
    const sitemapPath = join(root, "sitemap.xml");
    let sm = await readFile(sitemapPath, "utf8");
    sm = sm.replace(/\s*<url><loc>https:\/\/stats4tanks\.github\.io\/(?:seasons(?:\/\d{4}(?:\/honours)?)?|records)\/<\/loc>(?:<lastmod>[^<]*<\/lastmod>)?<\/url>/g, "");
    const lastmod = now.toISOString().slice(0, 10);
    const extra = routes.filter((r) => r.sitemap !== false).map((r) => '  <url><loc>' + SITE + r.path + "</loc><lastmod>" + lastmod + "</lastmod></url>").join("\n");
    sm = sm.replace("</urlset>", extra + "\n</urlset>");
    await writeFile(sitemapPath, sm);
  } catch {}
  return routes;
}
