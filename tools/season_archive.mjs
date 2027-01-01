#!/usr/bin/env node
/*
 * TierStats season archive builder.
 *
 * Turns the published data.js snapshot into a frozen season snapshot inside
 * seasons-data.json. The browser reads the live season from data.js and uses
 * this file for seasons that have already closed. The build calls this on
 * every run so the current snapshot stays fresh; tools/season_rollover.mjs
 * exposes the same code as a command for a deliberate year-end seal.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import vm from "node:vm";

export function loadDataJs(code) {
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx, { timeout: 20000 });
  const data = ctx.window.LB_DATA;
  if (!data || typeof data !== "object") throw new Error("data.js did not define window.LB_DATA");
  return data;
}

export function dataYear(data) {
  let y = 0;
  for (const m of data.matches || []) {
    const my = String(m.date || "").slice(0, 4);
    if (/^\d{4}$/.test(my)) y = Math.max(y, Number(my));
  }
  if (!y) {
    const gen = String(data.generated || "").slice(0, 4);
    if (/^\d{4}$/.test(gen)) y = Number(gen);
  }
  return y;
}

export function matchesForYear(matches, year) {
  const y = String(year);
  return (matches || []).filter((m) => {
    if (m.date) return String(m.date).slice(0, 4) === y;
    return y === "2026";
  });
}

export function computeRivalries(matches) {
  const map = new Map();
  for (const m of matches || []) {
    const a = String(m.a);
    const b = String(m.b);
    const x = a < b ? a : b;
    const y = a < b ? b : a;
    const key = x + "\u0001" + y;
    let r = map.get(key);
    if (!r) {
      r = { a: x, b: y, games: 0, aW: 0, bW: 0, draws: 0, lastDate: "" };
      map.set(key, r);
    }
    r.games += 1;
    const sa = Number(m.sa);
    const sb = Number(m.sb);
    if (a === x) {
      if (sa > sb) r.aW += 1;
      else if (sb > sa) r.bW += 1;
      else r.draws += 1;
    } else {
      if (sb > sa) r.aW += 1;
      else if (sa > sb) r.bW += 1;
      else r.draws += 1;
    }
    if (m.date && String(m.date) > r.lastDate) r.lastDate = String(m.date);
  }
  return Array.from(map.values()).sort((p, q) => q.games - p.games || p.a.localeCompare(q.a) || p.b.localeCompare(q.b));
}

export function computeStreaks(histories, year, names) {
  const out = {};
  const y = String(year);
  for (const name of names || []) {
    const list = (histories && histories[name]) || [];
    let best = 0;
    let cur = 0;
    for (const h of list) {
      if (h.date) {
        if (String(h.date).slice(0, 4) !== y) continue;
      } else if (y !== "2026") {
        continue;
      }
      if (h.res === "W") {
        cur += 1;
        if (cur > best) best = cur;
      } else {
        cur = 0;
      }
    }
    out[name] = best;
  }
  return out;
}

export function computeSeasonStats(matches) {
  const stats = new Map();
  for (const m of matches || []) {
    const sides = [
      [m.a, m.b, Number(m.sa), Number(m.sb)],
      [m.b, m.a, Number(m.sb), Number(m.sa)],
    ];
    for (const [name, opp, score, against] of sides) {
      const key = String(name);
      let r = stats.get(key);
      if (!r) {
        r = { name: key, w: 0, l: 0, d: 0, matches: 0, opponents: new Set() };
        stats.set(key, r);
      }
      r.matches += 1;
      r.opponents.add(String(opp));
      if (score > against) r.w += 1;
      else if (against > score) r.l += 1;
      else r.d += 1;
    }
  }
  return stats;
}

function avgOpponentRating(names, playersByName) {
  if (!names.length) return 0;
  let sum = 0;
  for (const name of names) {
    const opp = playersByName.get(name) || {};
    sum += Number(opp.rating != null ? opp.rating : 1500);
  }
  return Math.round((sum / names.length) * 10) / 10;
}

export function buildSeasonPlayers(data, matches) {
  const stats = computeSeasonStats(matches);
  const playersByName = new Map((data.players || []).map((p) => [p.name, p]));
  const players = [];
  const seen = new Set();
  for (const p of data.players || []) {
    const r = stats.get(p.name);
    if (!r) continue;
    seen.add(p.name);
    const winPct = r.matches ? Math.round((r.w / r.matches) * 1000) / 10 : 0;
    if (
      Number(p.matches) === r.matches &&
      Number(p.w) === r.w &&
      Number(p.l) === r.l &&
      Number(p.d || 0) === r.d &&
      Number(p.opponents) === r.opponents.size
    ) {
      players.push({ ...p });
    } else {
      players.push({
        ...p,
        matches: r.matches,
        w: r.w,
        l: r.l,
        d: r.d,
        winPct,
        opponents: r.opponents.size,
        avgOpp: avgOpponentRating([...r.opponents], playersByName),
      });
    }
  }
  for (const r of stats.values()) {
    if (seen.has(r.name)) continue;
    const p = playersByName.get(r.name) || { name: r.name };
    players.push({
      ...p,
      matches: r.matches,
      w: r.w,
      l: r.l,
      d: r.d,
      winPct: r.matches ? Math.round((r.w / r.matches) * 1000) / 10 : 0,
      opponents: r.opponents.size,
      avgOpp: avgOpponentRating([...r.opponents], playersByName),
    });
  }
  return players;
}

export function buildSeasonStandings(data, matches) {
  const stats = computeSeasonStats(matches);
  const playersByName = new Map((data.players || []).map((p) => [p.name, p]));
  const qualByName = new Map((data.qualified || []).map((p) => [p.name, p]));
  const standings = [];
  for (const r of stats.values()) {
    if (r.matches < 5 || r.opponents.size < 3) continue;
    const q = qualByName.get(r.name) || {};
    const p = playersByName.get(r.name) || {};
    let avgOpp = avgOpponentRating([...r.opponents], playersByName);
    if (q.avgOpp != null && Number(q.matches) === r.matches) avgOpp = q.avgOpp;
    standings.push({
      rank: 0,
      name: r.name,
      rating: q.rating != null ? q.rating : (p.rating != null ? p.rating : 1500),
      glicko: q.glicko != null ? q.glicko : p.glicko,
      rd: q.rd != null ? q.rd : p.rd,
      matches: r.matches,
      w: r.w,
      l: r.l,
      d: r.d,
      winPct: Math.round((r.w / r.matches) * 1000) / 10,
      opponents: r.opponents.size,
      avgOpp,
    });
  }
  standings.sort((a, b) => Number(b.rating) - Number(a.rating) || a.name.localeCompare(b.name));
  const allQualified =
    standings.length === (data.qualified || []).length &&
    standings.every((p, i) => qualByName.get(p.name) && Number(qualByName.get(p.name).rank) === i + 1);
  standings.forEach((p, i) => {
    p.rank = allQualified ? Number(qualByName.get(p.name).rank) : i + 1;
  });
  return standings;
}

export function buildSeasonSnapshot(data, year, opts = {}) {
  const y = Number(year);
  const yStr = String(y);
  const matches = matchesForYear(data.matches, yStr);
  const standings = buildSeasonStandings(data, matches);
  const players = buildSeasonPlayers(data, matches);
  const dates = matches.map((m) => String(m.date || "").slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const names = standings.map((p) => p.name);
  const final = opts.final === true;
  return {
    year: y,
    final,
    snapshot: !final,
    generatedAt: data.generated || "",
    archivedAt: new Date().toISOString(),
    dateFrom: dates[0] || "",
    dateTo: dates[dates.length - 1] || "",
    playerCount: players.length,
    qualifiedCount: standings.length,
    matchCount: matches.length,
    datedMatchCount: dates.length,
    standings,
    players,
    streaks: computeStreaks(data.histories, yStr, names),
    rivalries: computeRivalries(matches).slice(0, 12),
    roster: players.map((p) => p.name),
  };
}

export async function readArchive(file) {
  try {
    const raw = await readFile(file, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.seasons && typeof parsed.seasons === "object") return parsed;
  } catch {}
  return { version: 1, updatedAt: "", seasons: {} };
}

export async function syncSeasonArchive({
  root,
  dataFile = root + "/data.js",
  archiveFile = root + "/seasons-data.json",
  now = new Date(),
  year = null,
  final = null,
  force = false,
}) {
  const data = loadDataJs(await readFile(dataFile, "utf8"));
  const detected = dataYear(data);
  const requested = year != null && year !== "" ? Number(year) : null;
  const archive = await readArchive(archiveFile);
  const currentYear = now.getUTCFullYear();
  const stamp = now.toISOString();
  const sealed = [];

  const sealExisting = (key) => {
    const snap = archive.seasons[key];
    if (!snap || snap.final === true) return;
    snap.final = true;
    snap.snapshot = false;
    snap.sealedAt = stamp;
    sealed.push(Number(key));
  };

  let y = requested != null ? requested : detected;
  // On rollover, rebuild the most recent archived past season from the final
  // data.js before sealing it. A snapshot left over from December must not be
  // sealed as final when the calendar has moved on.
  if (requested == null) {
    const rollover = Object.keys(archive.seasons)
      .filter((key) => /^\d{4}$/.test(key) && Number(key) < currentYear && archive.seasons[key] && archive.seasons[key].final !== true)
      .map(Number)
      .sort((a, b) => b - a)[0];
    if (rollover != null) y = rollover;
  }
  if (!y && !sealed.length) return { changed: false, year: 0, reason: "no data year", sealed };

  let snapshot = null;
  let reason = "";
  const existing = y ? archive.seasons[String(y)] : null;
  const canBuild = !!y && (requested == null || requested === detected || force);
  if (canBuild) {
    const isFinal = final != null ? !!final : y < currentYear;
    if (existing && existing.final === true && !force) {
      reason = "already final";
    } else {
      const candidate = buildSeasonSnapshot(data, y, { final: isFinal });
      if (!existing && !force && candidate.matchCount === 0) {
        reason = "no matches yet";
      } else {
        if (isFinal) candidate.sealedAt = stamp;
        snapshot = candidate;
        archive.seasons[String(y)] = snapshot;
      }
    }
  } else if (y) {
    reason = requested !== detected ? `data.js is ${detected || "unknown"}` : "no data year";
  }

  // Any remaining archived season older than the current UTC year is closed,
  // even if data.js has already moved on to the new season.
  for (const key of Object.keys(archive.seasons)) {
    if (!/^\d{4}$/.test(key) || Number(key) >= currentYear) continue;
    if (snapshot && Number(key) === y) continue;
    sealExisting(key);
  }
  if (requested != null && requested !== detected && final === true && archive.seasons[String(requested)] && !(snapshot && requested === y)) {
    sealExisting(String(requested));
  }

  if (!snapshot && !sealed.length) {
    return { changed: false, year: y || 0, reason: reason || "unchanged", sealed };
  }

  archive.version = 1;
  archive.updatedAt = stamp;
  await mkdir(dirname(archiveFile), { recursive: true });
  await writeFile(archiveFile, JSON.stringify(archive) + "\n");
  return {
    changed: true,
    year: snapshot ? snapshot.year : sealed[0] || y || 0,
    final: snapshot ? snapshot.final : true,
    snapshot,
    sealed,
    ...(reason ? { reason } : {}),
  };
}
