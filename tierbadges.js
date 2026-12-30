/*! TierStats season cabinet (c) 2026 Stats4Tanks. */
(function () {
  "use strict";
  if (window.__tierBadgesLoaded) return;
  window.__tierBadgesLoaded = true;

  function cleanPlayerName(el) {
    if (!el) return "";
    var clone = el.cloneNode(true);
    var badge = clone.querySelector(".mf-profile-online");
    if (badge) badge.remove();
    return clone.textContent.replace(/\s+/g, " ").trim();
  }
  function lang() {
    var l = String(document.documentElement && document.documentElement.lang || "en").toLowerCase();
    return /^(zh|ja|ru)$/.test(l) ? l : "en";
  }
  var TXT = {
    en: { title: "Season history", all: "All seasons", view: "View season", season: "Season", word: "SEASON",
      a: { champion: "Champion", podium: "Podium", top10: "Top 10", highestRating: "Highest rating", bestWinRate: "Best win rate", mostMatches: "Most matches", mostWins: "Most wins", mostOpponents: "Most opponents", longestStreak: "Longest streak", strongestSchedule: "Strongest schedule", sharpshooter: "Sharpshooter", ironTank: "Iron tank", ironSchedule: "Iron schedule", unstoppable: "Unstoppable", climber: "Climber", newcomer: "Newcomer" }
    },
    zh: { title: "赛季历史", all: "全部赛季", view: "查看赛季", season: "赛季", word: "赛季",
      a: { champion: "冠军", podium: "领奖台", top10: "前十", highestRating: "最高评分", bestWinRate: "最高胜率", mostMatches: "最多比赛", mostWins: "最多胜场", mostOpponents: "最多对手", longestStreak: "最长连胜", strongestSchedule: "最强赛程", sharpshooter: "神射手", ironTank: "钢铁坦克", ironSchedule: "铁人赛程", unstoppable: "势不可挡", climber: "攀登者", newcomer: "新星" }
    },
    ja: { title: "シーズンの記録", all: "すべてのシーズン", view: "シーズンを見る", season: "シーズン", word: "シーズン",
      a: { champion: "チャンピオン", podium: "表彰台", top10: "トップ10", highestRating: "最高レーティング", bestWinRate: "最高勝率", mostMatches: "最多試合", mostWins: "最多勝利", mostOpponents: "最多対戦相手", longestStreak: "最長連勝", strongestSchedule: "最強スケジュール", sharpshooter: "シャープシューター", ironTank: "アイアンタンク", ironSchedule: "アイアンスケジュール", unstoppable: "アンストッパブル", climber: "クライマー", newcomer: "新人" }
    },
    ru: { title: "История сезонов", all: "Все сезоны", view: "Открыть сезон", season: "Сезон", word: "СЕЗОН",
      a: { champion: "Чемпион", podium: "Пьедестал", top10: "Топ-10", highestRating: "Высший рейтинг", bestWinRate: "Лучший винрейт", mostMatches: "Больше всех матчей", mostWins: "Больше всех побед", mostOpponents: "Больше всех соперников", longestStreak: "Длиннейшая серия", strongestSchedule: "Сильнейший график", sharpshooter: "Снайпер", ironTank: "Железный танк", ironSchedule: "Железный график", unstoppable: "Неудержимый", climber: "Восходящий", newcomer: "Новичок" }
    }
  };
  function tx(k) {
    var l = lang();
    var d = TXT[l] || TXT.en;
    return (k === "a" ? d.a : d[k]) || TXT.en[k] || k;
  }
  function awardLabel(k) {
    var l = lang();
    var d = TXT[l] || TXT.en;
    return (d.a && d.a[k]) || TXT.en.a[k] || String(k).replace(/([A-Z])/g, " $1").replace(/^./, function (c) { return c.toUpperCase(); });
  }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function seasonBadgeSVG(year) {
    var y = String(year || "");
    var next = y === String(new Date().getUTCFullYear() + 1);
    var c = next ? {
      field: "#171b20", rim: "#67e8f9", inner: "#67e8f9", metal: "#67e8f9", edge: "#0e7490", year: "#0b0f14", label: "#67e8f9"
    } : {
      field: "#142857", rim: "#edc25a", inner: "#edc25a", metal: "#edc25a", edge: "#6d4a0c", year: "#0c1a30", label: "#f3ce6e"
    };
    return '<svg class="tsb-mark' + (next ? ' is-next' : '') + '" viewBox="0 0 124 124" aria-hidden="true">' +
      '<path class="tsb-shield" d="M26 7H98L113 26V78C113 99 92 112 62 120C32 112 11 99 11 78V26Z" fill="' + c.field + '" stroke="' + c.rim + '" stroke-width="2.8" stroke-linejoin="round"></path>' +
      '<path class="tsb-shield-inner" d="M31 14H93L106 30V77C106 95 88 106 62 113C36 106 18 95 18 77V30Z" fill="none" stroke="' + c.inner + '" stroke-width="1.1" opacity=".75"></path>' +
      '<path class="tsb-ribbon" d="M3 54L18 50V83L3 79L10 66Z" fill="' + c.metal + '" stroke="' + c.edge + '" stroke-width=".7"></path>' +
      '<path class="tsb-ribbon" d="M121 54L106 50V83L121 79L114 66Z" fill="' + c.metal + '" stroke="' + c.edge + '" stroke-width=".7"></path>' +
      '<path class="tsb-banner" d="M14 51H110L117 58V74L110 81H14L7 74V58Z" fill="' + c.metal + '" stroke="' + c.edge + '" stroke-width="1"></path>' +
      '<path d="M62 18l4.4 9 9.9.9-7.5 6.7 2.2 9.7-9-5.4-9 5.4 2.2-9.7-7.5-6.7 9.9-.9z" fill="' + c.metal + '" stroke="' + c.edge + '" stroke-width=".7"></path>' +
      '<path d="M40 32l3.2 3-3.2 3-3.2-3zM84 32l3.2 3-3.2 3-3.2-3z" fill="' + c.metal + '" opacity=".9"></path>' +
      '<text x="62" y="67.7" text-anchor="middle" dominant-baseline="central" class="tsb-year" style="fill:' + c.year + '">' + y + '</text>' +
      '<text x="62" y="101" text-anchor="middle" class="tsb-season" data-skey="seasonWord" style="fill:' + c.label + '">' + esc(tx("word")) + '</text>' +
    '</svg>';
  }

  function sxAwardBadge(key) {
    return '<svg class="sx-medal" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M7 2.4h10l-2.4 7.2h-5.2L7 2.4Z" fill="#b87924" stroke="#050b18" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<circle cx="12" cy="15.2" r="6.2" fill="#ffc94a" stroke="#050b18" stroke-width="1.8"/>' +
      '<circle cx="12" cy="15.2" r="2.2" fill="#2a2415"/>' +
      '</svg>';
  }

  function currentSeasonData() {
    if (window.__tsSeasonArchive && window.__tsSeasonArchive.seasons) return Promise.resolve(window.__tsSeasonArchive);
    return fetch("/seasons-data.json", { cache: "force-cache" }).then(function (r) { return r.json(); }).catch(function () { return null; });
  }
  function computeAwards(season, name) {
    var standings = Array.isArray(season.standings) ? season.standings.slice().sort(function (a, b) { return Number(a.rank) - Number(b.rank); }) : [];
    var row = standings.filter(function (x) { return x && x.name === name; })[0];
    if (!row) return null;
    var out = [];
    var rank = Number(row.rank) || 0;
    if (rank === 1) out.push("champion");
    else if (rank === 2 || rank === 3) out.push("podium");
    else if (rank >= 4 && rank <= 10) out.push("top10");
    var maxBy = function (key, minMatches) {
      var best = null, val = -Infinity;
      standings.forEach(function (r) {
        if (!r) return;
        if (minMatches && Number(r.matches || 0) < minMatches) return;
        var v = Number(r[key]);
        if (Number.isFinite(v) && (v > val || (v === val && best && Number(r.rank) < Number(best.rank)))) { best = r; val = v; }
      });
      return best && best.name === name ? true : false;
    };
    if (maxBy("rating", 0)) out.push("highestRating");
    if (maxBy("winPct", 20)) out.push("bestWinRate");
    if (maxBy("matches", 0)) out.push("mostMatches");
    if (maxBy("w", 0)) out.push("mostWins");
    if (maxBy("opponents", 0)) out.push("mostOpponents");
    if (maxBy("avgOpp", 0)) out.push("strongestSchedule");
    var streak = season.streaks && typeof season.streaks === "object" ? Number(season.streaks[name]) : NaN;
    if (Number.isFinite(streak)) {
      var maxStreak = Math.max.apply(null, Object.keys(season.streaks).map(function (k) { return Number(season.streaks[k]) || 0; }));
      if (streak > 0 && streak === maxStreak) out.push("longestStreak");
    }
    return { row: row, awards: out };
  }
  var cabinetKey = "";
  function parseHistoryRows(sec) {
    var rows = [];
    sec.querySelectorAll(".sx-sh-row").forEach(function (row) {
      var yearEl = row.querySelector(".sx-sh-year");
      var year = yearEl ? yearEl.textContent.replace(/\s+/g, " ").trim() : "";
      if (!year) return;
      var labelEl = row.querySelector(".sx-sh-label");
      var linkEl = row.querySelector(".sx-sh-link");
      var cells = [];
      row.querySelectorAll(".sx-sh-cell").forEach(function (cell) {
        if (cell.classList.contains("sx-sh-honours")) return;
        var sm = cell.querySelector("small");
        var val = cell.querySelector(".sx-sh-rank") || cell.querySelector("b");
        if (!val) return;
        cells.push({
          label: sm ? sm.textContent.replace(/\s+/g, " ").trim() : "",
          value: val.textContent.replace(/\s+/g, " ").trim(),
          rank: val.classList.contains("sx-sh-rank")
        });
      });
      var chips = [];
      row.querySelectorAll(".sx-sh-chip").forEach(function (chip) {
        var t = chip.textContent.replace(/\s+/g, " ").trim();
        if (t) chips.push(t);
      });
      if (!chips.length) {
        var mark = row.querySelector(".sx-sh-mark");
        var raw = mark ? mark.textContent.replace(/\s+/g, " ").trim() : "";
        if (raw) raw.split(/\s*,\s*/).forEach(function (t) { if (t) chips.push(t); });
      }
      rows.push({
        year: year,
        label: labelEl ? labelEl.textContent.replace(/\s+/g, " ").trim() : "",
        href: linkEl ? linkEl.getAttribute("href") || "" : "",
        cells: cells,
        chips: chips
      });
    });
    return rows;
  }
  function seasonForYear(data, year) {
    if (!data || !data.seasons) return null;
    if (data.seasons[year]) return data.seasons[year];
    var keys = Object.keys(data.seasons);
    for (var i = 0; i < keys.length; i++) {
      var s = data.seasons[keys[i]];
      if (s && String(s.year) === String(year)) return s;
    }
    return null;
  }
  function renderCabinet() {
    var page = document.getElementById("page-player");
    if (!page || !page.classList.contains("active")) return;
    var nameEl = page.querySelector(".player-name");
    if (!nameEl) return;
    var name = cleanPlayerName(nameEl);
    if (!name) return;
    var oldCab = page.querySelector(".ts-cabinet");
    if (oldCab) oldCab.remove();
    var src = page.querySelector(".sx-season-history:not(.ts-history-merged)");
    if (!src) return;
    var rows = parseHistoryRows(src);
    if (!rows.length) return;
    src.classList.add("ts-history-src");
    var key = name + "|" + String((window.LB_DATA || {}).generated || "") + "|" + lang();
    var sig = key + "|" + JSON.stringify(rows);
    var merged = page.querySelector(".ts-history-merged");
    if (merged && merged.dataset.tsSig === sig && merged.querySelector(".ts-sh-head")) return;
    if (!merged || merged.previousElementSibling !== src) {
      if (merged) merged.remove();
      merged = document.createElement("section");
      merged.className = "panel ts-history-merged";
      if (src.parentNode) src.parentNode.insertBefore(merged, src.nextSibling);
    }
    currentSeasonData().then(function (data) {
      var active = document.getElementById("page-player");
      if (!active || !active.classList.contains("active")) return;
      var n2 = active.querySelector(".player-name");
      if (!n2 || cleanPlayerName(n2) !== name) return;
      var target = active.querySelector(".ts-history-merged");
      if (!target) return;
      var htmlRows = rows.map(function (r) {
        var year = String(r.year || "");
        var season = seasonForYear(data, year);
        var info = season ? computeAwards(season, name) : null;
        var chipTexts = (r.chips || []).map(function (c) { return String(c).toLowerCase(); });
        var chipsHtml = (r.chips || []).map(function (c) { return '<span class="sx-sh-chip">' + esc(c) + '</span>'; }).join("");
        var awards = info && info.awards ? info.awards.filter(function (k) {
          var label = awardLabel(k).toLowerCase();
          return !chipTexts.some(function (c) { return c === label || c.indexOf(label + " ") === 0; });
        }) : [];
        var awardsHtml = awards.map(function (k) {
          return '<span class="sx-sh-award" title="' + esc(awardLabel(k)) + '">' + sxAwardBadge(k) + '<em>' + esc(awardLabel(k)) + '</em></span>';
        }).join("");
        var badges = chipsHtml + awardsHtml || '<span class="sx-sh-none">-</span>';
        var href = r.href || ("#/seasons/" + encodeURIComponent(year) + "/");
        var cells = (r.cells || []).map(function (c) {
          return '<div class="sx-sh-cell"><small>' + esc(c.label) + '</small>' + (c.rank ? '<span class="sx-sh-rank">' + esc(c.value) + '</span>' : '<b>' + esc(c.value) + '</b>') + '</div>';
        }).join("");
        return '<div class="sx-sh-row">' +
          '<div class="sx-sh-season"><span class="sx-sh-badge">' + seasonBadgeSVG(year) + '</span>' +
          '<div class="sx-sh-id"><span class="sx-sh-year">' + esc(year) + '</span>' +
          (r.label ? '<span class="sx-sh-label">' + esc(r.label) + '</span>' : '') +
          '<a class="sx-sh-link" href="' + esc(href) + '">' + esc(tx("view")) + ' →</a></div></div>' +
          '<div class="sx-sh-stats">' + cells + '</div>' +
          '<div class="sx-sh-cell sx-sh-honours"><small>' + esc(lang() === "zh" ? "荣誉" : lang() === "ja" ? "栄誉" : lang() === "ru" ? "Награды" : "Honours") + '</small><div class="sx-sh-honours-list">' + badges + '</div></div>' +
          '</div>';
      }).join("");
            target.innerHTML = '<div class="ts-sh-head"><h2 class="pv-h">' + esc(tx("title")) + '</h2><a class="sx-inline-link" href="#/seasons/">' + esc(tx("all")) + '</a></div><div class="sx-sh-list">' + htmlRows + '</div>';
      target.dataset.tsMerged = "1";
      target.dataset.tsKey = key;
      target.dataset.tsSig = sig;
          });
  }
  var timer = 0;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = 0; renderCabinet(); }, 70);
  }
  var mo = new MutationObserver(schedule);
  function start() {
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
    schedule();
    window.addEventListener("hashchange", schedule);
    window.addEventListener("popstate", schedule);
    document.addEventListener("lb-lang", schedule);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.lbTierBadges = { yearSVG: seasonBadgeSVG, medalSVG: sxAwardBadge };
})();
