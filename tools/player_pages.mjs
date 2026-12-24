#!/usr/bin/env node
/*
 * Generates one real page per player: /player/<name>/
 *
 * The app already renders the profile from LB_DATA; this script gives every
 * player an address, a title, a description and a share card so the profiles
 * can be linked, crawled and previewed. The body it writes is a plain summary
 * that the app replaces on load; a crawler that does not run JS still reads it.
 */
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { join } from "node:path";

const SITE = "https://stats4tanks.github.io";
const OG_DEFAULT = SITE + "/share/tierstats-og-v3.png";
const OG_DIR = join("/", "share", "players");

function esc(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readData(source) {
  const i = source.indexOf("window.LB_DATA = ");
  if (i < 0) throw new Error("data.js has no LB_DATA payload");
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
  if (end < start) throw new Error("data.js payload is not closed");
  return JSON.parse(source.slice(start, end + 1));
}

function rewriteMeta(shell, meta) {
  let s = shell;
  s = s.replace(/<title>[\s\S]*?<\/title>/, "<title>" + esc(meta.title) + "</title>");
  s = s.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(meta.desc) + '">');
  s = s.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(meta.title) + '">');
  s = s.replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(meta.desc) + '">');
  s = s.replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + esc(meta.url) + '">');
  s = s.replace(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + esc(meta.image) + '">');
  s = s.replace(/<meta property="og:image:alt" content="[^"]*">/, '<meta property="og:image:alt" content="' + esc(meta.imageAlt) + '">');
  s = s.replace(/<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + esc(meta.title) + '">');
  s = s.replace(/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + esc(meta.desc) + '">');
  s = s.replace(/<meta name="twitter:image" content="[^"]*">/, '<meta name="twitter:image" content="' + esc(meta.image) + '">');
  s = s.replace(/<meta name="twitter:image:alt" content="[^"]*">/, '<meta name="twitter:image:alt" content="' + esc(meta.imageAlt) + '">');
  s = s.replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + esc(meta.url) + '">');
  if (meta.jsonld) {
    s = s.replace("</head>", '<script type="application/ld+json">' + JSON.stringify(meta.jsonld) + "</script>\n</head>");
  }
  return s;
}

function profileBody(player, rank, qualified, label) {
  const rows = [
    ["Visible rating", Number(player.rating).toFixed(1)],
    ["Glicko rating", Number(player.glicko).toFixed(1)],
    ["RD", Number(player.rd).toFixed(1)],
    ["Record", player.w + "W " + player.l + "L " + player.d + "D"],
    ["Matches", String(player.matches)],
    ["Opponents", String(player.opponents)],
  ];
  const stats = rows
    .map(([k, v]) => '<div><dt>' + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>")
    .join("");
  const place = qualified ? "ranked #" + rank + " on the TierStats TankTrouble 1v1 leaderboard" : "provisional on the TierStats TankTrouble 1v1 board";
  return (
    '<div class="wrap rx-seo-profile">' +
    '<p class="rx-kicker">TankTrouble 1v1 profile</p>' +
    "<h1>" + esc(player.name) + "</h1>" +
    "<p>" + esc(player.name) + " is " + place + " with a visible rating of " + Number(player.rating).toFixed(1) +
    ", a Glicko rating of " + Number(player.glicko).toFixed(1) + " and a " + player.w + "W " + player.l + "L " + player.d + "D record across " + player.matches + " recorded matches" +
    (player.lastMatch ? " (last match " + esc(String(player.lastMatch).slice(0, 10)) + ")" : "") + ".</p>" +
    '<dl class="rx-seo-stats">' + stats + "</dl>" +
    '<p class="rx-seo-links"><a href="/">Full leaderboard</a> &nbsp;&nbsp; <a href="/matches/">Match archive</a> &nbsp;&nbsp; <a href="/compare/">Compare players</a></p>' +
    "</div>"
  );
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function generatePlayerPages(root, now = new Date()) {
  const shell = await readFile(join(root, "player/index.html"), "utf8");
  const data = readData(await readFile(join(root, "data.js"), "utf8"));
  const qualified = new Map();
  (data.qualified || []).forEach((row) => {
    if (row && row.name) qualified.set(row.name, row.rank);
  });
  const qualifiedCount = (data.qualified || []).length;
  const players = (data.players || []).filter((p) => p && p.name);
  const lastmod = now.toISOString().slice(0, 10);
  let written = 0;

  for (const player of players) {
    const name = player.name;
    const rank = qualified.get(name);
    const isQualified = Boolean(rank);
    const url = SITE + "/player/" + encodeURIComponent(name) + "/";
    const slug = encodeURIComponent(name);
    const imageFile = join(root, "share", "players", slug + ".png");
    const image = (await exists(imageFile)) ? SITE + "/share/players/" + slug + ".png" : OG_DEFAULT;
    const standing = isQualified
      ? "Rank #" + rank + " of " + qualifiedCount + " qualified players."
      : "Provisional player, still qualifying.";
    const record = player.w + "-" + player.l + (player.d ? "-" + player.d : "");
    const desc =
      name + " on TierStats: " + standing + " Visible rating " + Number(player.rating).toFixed(1) +
      ", Glicko " + Number(player.glicko).toFixed(1) + ", " + player.matches + " matches, " + record +
      ". Full match history, form and head-to-head.";

    const html = rewriteMeta(shell, {
      title: name + " - TierStats",
      desc,
      url,
      image,
      imageAlt: name + " - TankTrouble 1v1 player card on TierStats",
      jsonld: {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        url,
        name: name + " - TierStats",
        description: desc,
        isPartOf: { "@id": SITE + "/#website" },
        mainEntity: {
          "@type": "Person",
          name,
          url,
          description: desc,
        },
      },
    });

    const withBody = html.replace(
      /<main id="page-player"[^>]*>\s*<\/main>/,
      '<main id="page-player" class="page">' + profileBody(player, rank, isQualified, name) + "</main>"
    );

    const dir = join(root, "player", name);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "index.html"), withBody);
    written += 1;
  }

  // Sitemap: replace the player entries, keep every hand-written route.
  try {
    const file = join(root, "sitemap.xml");
    let sm = await readFile(file, "utf8");
    sm = sm.replace(/\s*<url><loc>https:\/\/stats4tanks\.github\.io\/player\/[^<]+<\/loc>(?:<lastmod>[^<]*<\/lastmod>)?<\/url>/g, "");
    const entries = players
      .map((p) => "  <url><loc>" + SITE + "/player/" + encodeURIComponent(p.name) + "/</loc><lastmod>" + lastmod + "</lastmod></url>")
      .join("\n");
    sm = sm.replace("</urlset>", entries + "\n</urlset>");
    await writeFile(file, sm);
  } catch {}

  return written;
}
