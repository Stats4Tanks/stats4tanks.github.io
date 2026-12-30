/*! TierStats custom TankTrouble season badges (c) 2026 Stats4Tanks. */
(function () {
  function cleanPlayerName(el) {
    if (!el) return "";
    var clone = el.cloneNode(true);
    var badge = clone.querySelector(".mf-profile-online");
    if (badge) badge.remove();
    return clone.textContent.replace(/\s+/g, " ").trim();
  }
  "use strict";
  if (window.__tierBadgesLoaded) return;
  window.__tierBadgesLoaded = true;

  function lang() {
    var l = String(document.documentElement && document.documentElement.lang || "en").toLowerCase();
    return /^(zh|ja|ru)$/.test(l) ? l : "en";
  }
  var TXT = {
    en: {
      kicker: "Permanent honours", title: "Season cabinet", all: "All seasons", qualified: "Qualified", founding: "Founding season", final: "Final", view: "View season", season: "Season", rating: "rating", word: "SEASON",
      a: { champion: "Champion", podium: "Podium", top10: "Top 10", highestRating: "Highest rating", bestWinRate: "Best win rate", mostMatches: "Most matches", mostWins: "Most wins", mostOpponents: "Most opponents", longestStreak: "Longest streak", strongestSchedule: "Strongest schedule", sharpshooter: "Sharpshooter", ironTank: "Iron tank", ironSchedule: "Iron schedule", unstoppable: "Unstoppable", climber: "Climber", newcomer: "Newcomer" }
    },
    zh: {
      kicker: "永久荣誉", title: "赛季荣誉柜", all: "全部赛季", qualified: "已达标", founding: "创始赛季", final: "最终", view: "查看赛季", season: "赛季", rating: "评分", word: "赛季",
      a: { champion: "冠军", podium: "领奖台", top10: "前十", highestRating: "最高评分", bestWinRate: "最高胜率", mostMatches: "最多比赛", mostWins: "最多胜场", mostOpponents: "最多对手", longestStreak: "最长连胜", strongestSchedule: "最强赛程", sharpshooter: "神射手", ironTank: "钢铁坦克", ironSchedule: "铁人赛程", unstoppable: "势不可挡", climber: "攀登者", newcomer: "新星" }
    },
    ja: {
      kicker: "永久の栄誉", title: "シーズン Cabinet", all: "すべてのシーズン", qualified: "認定", founding: "創設シーズン", final: "最終", view: "シーズンを見る", season: "シーズン", rating: "レーティング", word: "シーズン",
      a: { champion: "チャンピオン", podium: "表彰台", top10: "トップ10", highestRating: "最高レーティング", bestWinRate: "最高勝率", mostMatches: "最多試合", mostWins: "最多勝利", mostOpponents: "最多対戦相手", longestStreak: "最長連勝", strongestSchedule: "最強スケジュール", sharpshooter: "シャープシューター", ironTank: "アイアンタンク", ironSchedule: "アイアンスケジュール", unstoppable: "アンストッパブル", climber: "クライマー", newcomer: "新人" }
    },
    ru: {
      kicker: "Вечные награды", title: "Витрина сезонов", all: "Все сезоны", qualified: "Квалифицирован", founding: "Первый сезон", final: "Итог", view: "Открыть сезон", season: "Сезон", rating: "рейтинг", word: "СЕЗОН",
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
  var seq = 0;
  var ACCENTS = {
    champion: ["#ffcf66", "#9a5f12"],
    podium: ["#d7e2ee", "#5b6d82"],
    top10: ["#aab7c7", "#455365"],
    sharpshooter: ["#57c6d6", "#1a5a67"],
    ironTank: ["#b8c6d6", "#465a6f"],
    ironSchedule: ["#6cc7d8", "#225a68"],
    unstoppable: ["#f07a64", "#7d2a23"],
    climber: ["#70c79a", "#285a44"],
    newcomer: ["#b7a3cb", "#4c3d61"],
    highestRating: ["#ffcf66", "#9a5f12"],
    bestWinRate: ["#57c6d6", "#1a5a67"],
    mostMatches: ["#7f9ed4", "#2c4470"],
    mostWins: ["#f07a64", "#7d2a23"],
    mostOpponents: ["#ab95d6", "#423460"],
    longestStreak: ["#f0a353", "#6f3c18"],
    strongestSchedule: ["#70c79a", "#285a44"]
  };
  var ICONS = {
    champion: '<path d="M7 5h10v4.2a5 5 0 0 1-10 0V5Z"/><path d="M7 6H4v2a3.2 3.2 0 0 0 3.2 3.2M17 6h3v2a3.2 3.2 0 0 1-3.2 3.2"/><path d="M12 14v4M8.5 20h7M10 20v-2.6h4V20"/><path d="M12 7.2l.8 1.7 1.9.3-1.4 1.3.3 1.9-1.6-.9-1.6.9.3-1.9-1.4-1.3 1.9-.3.8-1.7Z" fill="currentColor" stroke="none"/>',
    podium: '<path d="M4 20h16M5.5 20v-5.5h4V20M10 20V8h4v12M14.5 20v-8h4v8"/><path d="M3 22h18" stroke-width="2"/>',
    top10: '<path d="M8 3h8l-1.5 5h-5L8 3Z"/><circle cx="12" cy="14" r="6"/><path d="M12 11.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3.9-1.8Z" fill="currentColor" stroke="none"/>',
    sharpshooter: '<circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/><path d="M4.5 4.5 7 7M17 17l2.5 2.5"/>',
    ironTank: '<rect x="3" y="14" width="18" height="5.5" rx="2.75"/><circle cx="7" cy="16.75" r="1.1"/><circle cx="12" cy="16.75" r="1.1"/><circle cx="17" cy="16.75" r="1.1"/><path d="M5.5 14 7.2 10.5h9.6L18.5 14"/><path d="M9.5 10.5V8h5v2.5"/><path d="M14.5 8h5.5"/><path d="M19 6.6v2.8"/>',
    ironSchedule: '<circle cx="12" cy="12" r="7.2"/><circle cx="12" cy="12" r="2.4"/><path d="M12 4.8v2M12 17.2v2M4.8 12h2M17.2 12h2M7 7l1.4 1.4M15.6 15.6 17 17M17 7l-1.4 1.4M8.4 15.6 7 17"/><path d="M9.2 12.2l2 2 3.6-3.8" stroke-width="2.2"/>',
    unstoppable: '<path d="M2 10h5M1 14h5M2.5 18h5"/><path d="M9 13.5h7.5l3.5-4h3"/><rect x="8" y="14.5" width="13.5" height="4.5" rx="2.25"/><circle cx="11" cy="16.75" r="1"/><circle cx="16" cy="16.75" r="1"/><path d="M17.5 9.5V7h4v2.5"/>',
    climber: '<path d="M3 20h5.5v-5H14V9.5h6.5"/><path d="M16 5.5 20.5 9.5 16 13.5"/><path d="M4 22h16" stroke-width="2"/>',
    newcomer: '<path d="M12 3v5M9.5 5.5h5" stroke-width="2"/><rect x="4" y="14" width="16" height="5" rx="2.5"/><circle cx="8" cy="16.5" r="1"/><circle cx="12" cy="16.5" r="1"/><circle cx="16" cy="16.5" r="1"/><path d="M6.5 14 8 10.5h8l1.5 3.5"/><path d="M10 10.5V8h4v2.5"/>',
    highestRating: '<path d="M3 20h18"/><path d="M5 17l4-5 3 3 6-8"/><path d="M15 7h4v4"/><rect x="4" y="20" width="16" height="2" rx="1" fill="currentColor" stroke="none"/>',
    bestWinRate: '<circle cx="12" cy="12" r="7.5"/><path d="M8.2 12.2l2.4 2.4 5-5.2" stroke-width="2.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>',
    mostMatches: '<rect x="3.5" y="5" width="13" height="15" rx="2"/><path d="M7 9h6M7 12.5h6M7 16h4"/><path d="M16.5 8H20v12.5h-3"/><path d="M18 4v3"/>',
    mostWins: '<path d="M7 4h10v4.5a5 5 0 0 1-10 0V4Z"/><path d="M7 5.5H4v2a3.5 3.5 0 0 0 3.5 3.5M17 5.5h3v2a3.5 3.5 0 0 1-3.5 3.5"/><path d="M12 13.5V17M8.5 20.5h7M10 20.5v-3h4v3"/>',
    mostOpponents: '<circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="6" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M8.4 10.8 15.6 7.2M8.4 13.2l7.2 3.6"/>',
    longestStreak: '<path d="M13.5 2.5 6 13.5h5l-1 8 8-12h-5l.5-7Z"/><path d="M3 20.5h4M17 3.5h4"/>',
    strongestSchedule: '<path d="M12 2.8 19 5.6v6c0 4.4-3 7.8-7 9.6-4-1.8-7-5.2-7-9.6v-6L12 2.8Z"/><path d="M8.5 12.2l2.3 2.3 4.8-5"/>'
  };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function accent(key) { return ACCENTS[key] || ACCENTS.top10; }
  function icon(key) { return ICONS[key] || ICONS.top10; }
  function yearSVG(year, cls) {
    var id = "tsy" + (++seq);
    var y = esc(year);
    return '<svg class="tsb-mark ' + (cls || "") + '" data-tsb="1" viewBox="0 0 124 124" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="' + id + 'a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#203a5c"/><stop offset="1" stop-color="#091321"/></linearGradient>' +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a3"/><stop offset=".48" stop-color="#ffb020"/><stop offset="1" stop-color="#9b5d0d"/></linearGradient>' +
      '<linearGradient id="' + id + 'c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4fb3c2"/><stop offset="1" stop-color="#25657a"/></linearGradient>' +
      '</defs>' +
      '<path d="M22 7h80l15 16v16l-5 5 5 5v24c0 21-19 36-55 47C26 109 7 94 7 73V49l5-5-5-5V23Z" fill="url(#' + id + 'b)" stroke="#5c3607" stroke-width="2"/>' +
      '<path d="M26 13h72l13 14v15l-5 5 5 5v22c0 18-16 31-49 41-33-10-49-23-49-41V52l5-5-5-5V27Z" fill="url(#' + id + 'a)" stroke="#0a1320" stroke-width="2"/>' +
      '<path d="M31 18h62l10 11v12l-4 4 4 4v19c0 15-14 26-41 35-27-9-41-20-41-35V49l4-4-4-4V29Z" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1.1"/>' +
      '<g fill="#0a1320" opacity=".55"><rect x="9" y="57" width="6" height="4" rx="1"/><rect x="9" y="68" width="6" height="4" rx="1"/><rect x="109" y="57" width="6" height="4" rx="1"/><rect x="109" y="68" width="6" height="4" rx="1"/></g>' +
      '<g transform="translate(39 28) scale(1.92)">' +
      '<g fill="none" stroke="#08111d" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" opacity=".55" transform="translate(0 .55)">' + icon("ironTank") + '</g>' +
      '<g fill="none" stroke="#ffcf66" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + icon("ironTank") + '</g>' +
      '</g>' +
      '<path d="M25 80h74l6 6v12l-6 6H25l-6-6V86Z" fill="#0b1524" stroke="url(#' + id + 'b)" stroke-width="1.5"/>' +
      '<text x="62" y="94.5" text-anchor="middle" dominant-baseline="middle" class="tsb-year" style="font-family:Archivo,Inter,sans-serif;font-size:27px;font-weight:900;letter-spacing:.02em;fill:#fff4da">' + y + '</text>' +
      '<path d="M34 55h56" stroke="url(#' + id + 'c)" stroke-width="1.6" opacity=".8"/>' +
      '<path d="M40 108h44l-4 7H44Z" fill="url(#' + id + 'b)" opacity=".9"/>' +
      '<text x="62" y="112.5" text-anchor="middle" class="tsb-season" data-skey="seasonWord" style="font-family:JetBrains Mono,monospace;font-size:7.5px;font-weight:700;letter-spacing:.16em;fill:#1a1204">' + esc(tx("word")) + '</text>' +
      '</svg>';
  }
  function medalSVG(key, mini) {
    var id = "tsm" + (++seq);
    var a = accent(key);
    var k = ICONS[key] ? key : "top10";
    if (mini) {
      return '<svg class="sx-medal ts-mini" data-tsb="1" viewBox="0 0 64 64" aria-hidden="true">' +
        '<defs><linearGradient id="' + id + 'r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a[0] + '"/><stop offset="1" stop-color="' + a[1] + '"/></linearGradient></defs>' +
        '<path d="M32 3 55 11 61 32 55 53 32 61 9 53 3 32 9 11Z" fill="url(#' + id + 'r)" stroke="#08111d" stroke-width="2"/>' +
        '<path d="M32 9 50 15 55 32 50 49 32 55 14 49 9 32 14 15Z" fill="#0b1626"/>' +
        '<g transform="translate(14 14) scale(1.5)"><g fill="none" stroke="#08111d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" opacity=".55" transform="translate(0 .5)">' + icon(k) + '</g><g fill="none" stroke="#ffe1a1" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + icon(k) + '</g></g>' +
        '</svg>';
    }
    return '<svg class="sx-medal ts-medal" data-tsb="1" viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="' + id + 'r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a[0] + '"/><stop offset="1" stop-color="' + a[1] + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a3"/><stop offset=".5" stop-color="#ffb020"/><stop offset="1" stop-color="#9a5b0c"/></linearGradient>' +
      '<linearGradient id="' + id + 'f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2c47"/><stop offset="1" stop-color="#08111e"/></linearGradient>' +
      '</defs>' +
      '<path d="M32 2 55 10 62 32 55 54 32 62 9 54 2 32 9 10Z" fill="url(#' + id + 'g)" stroke="#5b3608" stroke-width="1.2"/>' +
      '<path d="M32 6.5 51 13.2 57 32 51 50.8 32 57.5 13 50.8 7 32 13 13.2Z" fill="url(#' + id + 'r)" stroke="#08111d" stroke-width="1.2"/>' +
      '<path d="M32 11 47.5 16.5 52.5 32 47.5 47.5 32 53 16.5 47.5 11.5 32 16.5 16.5Z" fill="url(#' + id + 'f)" stroke="rgba(255,255,255,.18)" stroke-width=".9"/>' +
      '<g fill="#08111d" opacity=".62"><rect x="4.5" y="26" width="4.5" height="3" rx="1"/><rect x="4.5" y="32.5" width="4.5" height="3" rx="1"/><rect x="55" y="26" width="4.5" height="3" rx="1"/><rect x="55" y="32.5" width="4.5" height="3" rx="1"/></g>' +
      '<g transform="translate(15 13) scale(1.42)"><g fill="none" stroke="#050b13" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" opacity=".65" transform="translate(0 .55)">' + icon(k) + '</g><g fill="none" stroke="#ffe3a8" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">' + icon(k) + '</g></g>' +
      '<path d="M18 51h28l-4 5H22Z" fill="' + a[0] + '" opacity=".9"/>' +
      '</svg>';
  }
  function awardKey(el) {
    var node = el.closest ? el.closest("[class]") : null;
    var p = el.parentElement;
    while (p && p !== document.body) {
      var cls = typeof p.className === "string" ? p.className : (p.className && p.className.baseVal) || "";
      var m = /(?:^|\s)sx-honour-([a-zA-Z]+)(?:\s|$)/.exec(cls);
      if (m) return m[1];
      m = /(?:^|\s)sx-award-([a-zA-Z]+)(?:\s|$)/.exec(cls);
      if (m && ["card", "top", "title", "badge", "rule", "result", "grid", "copy"].indexOf(m[1]) < 0) return m[1];
      if (p.classList && (p.classList.contains("sx-award-card") || p.classList.contains("sx-hub-award"))) {
        var list = Array.prototype.slice.call(p.classList);
        for (var i = 0; i < list.length; i++) if (list[i].indexOf("sx-award-") === 0 && ["card", "top", "title", "badge", "rule", "result", "grid", "copy"].indexOf(list[i].slice(9)) < 0) return list[i].slice(9);
      }
      p = p.parentElement;
    }
    return "top10";
  }
  function replaceBadges() {
    document.querySelectorAll("svg.tsb-mark:not([data-tsb])").forEach(function (svg) {
      var yearEl = svg.querySelector(".tsb-year");
      var year = yearEl ? yearEl.textContent.trim() : "";
      if (!year) {
        var holder = svg.closest(".st-season-badge, .sx-sh-badge, .sx-ar-badge, .sx-mast-badge, .sx-next-badge");
        if (holder) year = (holder.textContent.match(/\b(20\d{2})\b/) || [])[1] || "";
      }
      if (!year) year = String(new Date().getFullYear());
      var cls = svg.classList.contains("is-next") ? "is-next" : "";
      svg.outerHTML = yearSVG(year, cls);
    });
    document.querySelectorAll("svg.sx-medal:not([data-tsb])").forEach(function (svg) {
      var key = awardKey(svg);
      var mini = !!(svg.closest && svg.closest(".sx-honour-ico"));
      svg.outerHTML = medalSVG(key, mini);
    });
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
  function renderCabinet() {
    var page = document.getElementById("page-player");
    if (!page || !page.classList.contains("active")) return;
    var nameEl = page.querySelector(".player-name");
    if (!nameEl) return;
    var name = cleanPlayerName(nameEl);
    var key = name + "|" + String((window.LB_DATA || {}).generated || "") + "|" + lang();
    if (key === cabinetKey) return;
    cabinetKey = key;
    currentSeasonData().then(function (data) {
      if (!data || !data.seasons) return;
      var active = document.getElementById("page-player");
      if (!active || !active.classList.contains("active")) return;
      var n2 = active.querySelector(".player-name");
      if (!n2 || cleanPlayerName(n2) !== name) return;
      var old = active.querySelector(".ts-cabinet");
      if (old) old.remove();
      var cards = [];
      Object.keys(data.seasons).map(function (k) { return data.seasons[k]; }).filter(Boolean).sort(function (a, b) { return Number(b.year) - Number(a.year); }).forEach(function (s) {
        var info = computeAwards(s, name);
        if (!info) return;
        var year = String(s.year || "");
        var final = !!s.final;
        var badges = info.awards.map(function (k) {
          return '<span class="ts-cab-badge ts-cab-' + k + '" title="' + esc(awardLabel(k)) + '">' + medalSVG(k, false) + '<em>' + esc(awardLabel(k)) + '</em></span>';
        }).join("");
        var marks = '<span class="ts-cab-mark">' + yearSVG(year, "") + '</span>';
        var qualified = '<span class="ts-cab-tag">' + esc(tx("qualified")) + '</span>';
        if (year === "2026") qualified += '<span class="ts-cab-tag gold">' + esc(tx("founding")) + '</span>';
        if (final) qualified += '<span class="ts-cab-tag muted">' + esc(tx("final")) + '</span>';
        cards.push('<a class="ts-cab-card" href="/seasons/' + encodeURIComponent(year) + '/">' +
          marks +
          '<div class="ts-cab-main"><div class="ts-cab-top"><b>' + esc(tx("season")) + ' ' + esc(year) + '</b>' + qualified + '</div>' +
          '<span class="ts-cab-rank">#' + esc(info.row.rank || "-") + ' · ' + esc(Number(info.row.rating || 0).toFixed(1)) + ' ' + esc(tx("rating")) + '</span>' +
          (badges ? '<div class="ts-cab-badges">' + badges + '</div>' : '') +
          '</div><span class="ts-cab-go">' + esc(tx("view")) + ' →</span></a>');
      });
      if (!cards.length) return;
      var sec = document.createElement("section");
      sec.className = "panel ts-cabinet";
      sec.innerHTML = '<div class="ts-cab-head"><div><span class="ts-cab-kicker">' + esc(tx("kicker")) + '</span><h2 class="pv-h">' + esc(tx("title")) + '</h2></div><a class="sx-inline-link" href="/seasons/">' + esc(tx("all")) + '</a></div><div class="ts-cab-list">' + cards.join("") + '</div>';
      var lower = active.querySelector(".pv-lower");
      if (lower && lower.parentNode) lower.parentNode.insertBefore(sec, lower);
      else active.querySelector(".wrap") ? active.querySelector(".wrap").appendChild(sec) : active.appendChild(sec);
      replaceBadges();
    });
  }
  var timer = 0;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = 0;
      replaceBadges();
      renderCabinet();
    }, 70);
  }
  var mo = new MutationObserver(function () { schedule(); });
  function start() {
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
    schedule();
    window.addEventListener("hashchange", schedule);
    window.addEventListener("popstate", schedule);
    document.addEventListener("lb-lang", schedule);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.lbTierBadges = { yearSVG: yearSVG, medalSVG: medalSVG, replace: replaceBadges };
})();
