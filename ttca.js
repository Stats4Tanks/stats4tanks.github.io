/*! TierStats x TTCA circuit integration (c) 2026 Stats4Tanks. */
(function () {
  "use strict";
  if (window.__ttcaLoaded) return;
  window.__ttcaLoaded = true;
  var API = "https://tierstats-publish.tierstats.workers.dev/ttca/overview";
  var data = null;
  var pending = null;
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lang() { var l = String(document.documentElement.lang || "en").toLowerCase(); return /^(zh|ja|ru)$/.test(l) ? l : "en"; }
  var COPY = {
    en: { kicker: "Official partner circuit", title: "TTCA Circuit", sub: "The TankTrouble Competitive Association runs the open circuit. TierStats tracks every ranked 1v1 result and carries the TTCA podiums and honours.", visit: "Visit TTCA", season: "Season", running: "Running", finished: "Finished", upcoming: "Upcoming", starts: "Starts", weeks: "weeks", entrants: "entrants", podium: "Podium", prizes: "Prizes", profileTitle: "TTCA circuit honours", profileEmpty: "", foot: "TTCA circuit", homeTitle: "TTCA Open League", homeLive: "Running now", homeLink: "View circuit", champion: "Champion", runner: "Runner-up", third: "Third place" },
    zh: { kicker: "官方合作赛事", title: "TTCA 巡回赛", sub: "TankTrouble Competitive Association 举办公开巡回赛。TierStats 记录每场排位 1v1 结果，并展示 TTCA 领奖台与荣誉。", visit: "访问 TTCA", season: "赛季", running: "进行中", finished: "已结束", upcoming: "即将开始", starts: "开始", weeks: "周", entrants: "名参赛者", podium: "领奖台", prizes: "奖金", profileTitle: "TTCA 巡回赛荣誉", foot: "TTCA 巡回赛", homeTitle: "TTCA 公开联赛", homeLive: "正在进行", homeLink: "查看巡回赛", champion: "冠军", runner: "亚军", third: "季军" },
    ja: { kicker: "公式パートナーサーキット", title: "TTCA サーキット", sub: "TankTrouble Competitive Association がオープンサーキットを運営しています。TierStats はすべてのランク戦 1v1 結果を記録し、TTCA の表彰台と栄誉を掲載します。", visit: "TTCA を見る", season: "シーズン", running: "開催中", finished: "終了", upcoming: "予定", starts: "開始", weeks: "週", entrants: "参加者", podium: "表彰台", prizes: "賞金", profileTitle: "TTCA サーキットの栄誉", foot: "TTCA サーキット", homeTitle: "TTCA オープンリーグ", homeLive: "開催中", homeLink: "サーキットを見る", champion: "優勝", runner: "準優勝", third: "3位" },
    ru: { kicker: "Официальный партнёрский турнир", title: "TTCA Circuit", sub: "TankTrouble Competitive Association проводит открытую серию. TierStats фиксирует все рейтинговые матчи 1v1 и публикует пьедесталы и награды TTCA.", visit: "Открыть TTCA", season: "Сезон", running: "Идёт", finished: "Завершён", upcoming: "Скоро", starts: "Старт", weeks: "недель", entrants: "участников", podium: "Пьедестал", prizes: "Призы", profileTitle: "Награды TTCA Circuit", foot: "TTCA Circuit", homeTitle: "TTCA Open League", homeLive: "Идёт сейчас", homeLink: "Смотреть серию", champion: "Чемпион", runner: "Вице-чемпион", third: "Третье место" }
  };
  function tr(k) { var l = lang(); return (COPY[l] && COPY[l][k]) || COPY.en[k] || k; }
  function load() {
    if (data) return Promise.resolve(data);
    if (pending) return pending;
    pending = fetch(API, { cache: "no-store", headers: { Accept: "application/json" } }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok) data = j;
      pending = null;
      return data;
    }).catch(function () { pending = null; return null; });
    return pending;
  }
  function fmtDate(s) {
    if (!s) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
    if (!m) return String(s);
    try { return new Intl.DateTimeFormat(lang(), { day: "numeric", month: "short", year: "numeric" }).format(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))); } catch (e) { return m[0]; }
  }
  function statusLabel(t) {
    if (t.status === "running") return tr("running");
    if (t.status === "finished") return tr("finished");
    return tr("upcoming");
  }
  function podiumText(t) {
    if (!t.podium || !t.podium.length) return "";
    return t.podium.map(function (p, i) {
      var place = i === 0 ? tr("champion") : i === 1 ? tr("runner") : tr("third");
      return '<span class="ttca-pod"><b>' + esc(place) + '</b> ' + esc(p.name || p.playerId) + (p.prize ? ' <i>' + esc(p.prize) + '</i>' : '') + '</span>';
    }).join("");
  }
  function tourCard(t) {
    var meta = [];
    if (t.gamemode) meta.push(t.gamemode);
    if (t.startsOn) meta.push(tr("starts") + " " + fmtDate(t.startsOn));
    if (t.weeks) meta.push(t.weeks + " " + tr("weeks"));
    meta.push(t.entrantCount + " " + tr("entrants"));
    var prizes = (t.prizes || []).filter(Boolean).join(" / ");
    var pod = podiumText(t);
    return '<article class="ttca-tour ' + esc(t.status) + '">' +
      '<div class="ttca-tour-top"><b>' + esc(t.name) + '</b><span class="ttca-state ' + esc(t.status) + '">' + esc(statusLabel(t)) + '</span></div>' +
      '<div class="ttca-meta">' + esc(meta.join(" · ")) + '</div>' +
      (prizes ? '<div class="ttca-prizes"><span>' + esc(tr("prizes")) + '</span> ' + esc(prizes) + '</div>' : '') +
      (pod ? '<div class="ttca-podium">' + pod + '</div>' : '') +
      '</article>';
  }
  function circuitBlock(compact) {
    if (!data) return "";
    var cur = data.current || (data.seasons && data.seasons[0]);
    if (!cur) return "";
    var tours = (cur.tournaments || []).map(tourCard).join("");
    return '<div class="ttca-brandline"><span class="ttca-logos"><img src="/art/ttca-logo.svg" alt="TTCA"><i>×</i><img src="/art/ttca-tierstats.svg" alt="TierStats"></span>' +
      '<span class="ttca-kicker">' + esc(tr("kicker")) + '</span></div>' +
      '<div class="ttca-head"><div><h2>' + esc(tr("title")) + '</h2><p>' + esc(tr("sub")) + '</p></div><a class="ttca-visit" href="https://ttca.cc/" target="_blank" rel="noopener">' + esc(tr("visit")) + ' ↗</a></div>' +
      '<div class="ttca-season"><span>' + esc(tr("season")) + ' ' + esc(cur.name) + '</span><i></i></div>' +
      '<div class="ttca-tours">' + tours + '</div>';
  }
  function renderHub() {
    var path = location.pathname.replace(/\/+$/, "") || "/";
    var hash = (location.hash || "").replace(/\/+$/, "");
    var isHub = path === "/seasons" || hash === "#/seasons";
    if (!isHub) return;
    var wrap = document.querySelector("#page-seasons .sx-wrap") || document.querySelector("#season-app .sx-wrap");
    if (!wrap) return;
    var box = document.getElementById("ttca-circuit");
    if (!box) {
      box = document.createElement("section");
      box.id = "ttca-circuit";
      box.className = "sx-block ttca-circuit";
      var anchor = wrap.querySelector(".sx-hero") || wrap.firstElementChild;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling);
      else wrap.appendChild(box);
    }
    box.innerHTML = circuitBlock(false);
  }
  function renderHome() {
    var page = document.getElementById("page-home");
    if (!page || !page.classList.contains("active") || !data) return;
    var cur = data.current;
    if (!cur) return;
    var running = (cur.tournaments || []).filter(function (t) { return t.status === "running"; })[0];
    if (!running) return;
    var host = document.getElementById("home-1v1");
    if (!host || !host.parentNode) return;
    var bar = document.getElementById("ttca-home-strip");
    if (!bar) {
      bar = document.createElement("a");
      bar.id = "ttca-home-strip";
      bar.className = "ttca-home anim";
      bar.href = "/seasons/";
      host.parentNode.insertBefore(bar, host.nextSibling);
    }
    bar.innerHTML = '<span class="ttca-home-logo"><img src="/art/ttca-logo.svg" alt="TTCA"></span>' +
      '<span class="ttca-home-copy"><b>' + esc(tr("homeTitle")) + ' · ' + esc(running.name) + '</b><span>' + esc(tr("homeLive")) + (running.startsOn ? ' · ' + esc(fmtDate(running.startsOn)) : '') + ' · ' + esc((running.prizes || []).filter(Boolean).join(" / ")) + '</span></span>' +
      '<span class="ttca-home-cta">' + esc(tr("homeLink")) + ' →</span>';
  }
  function renderProfile() {
    var page = document.getElementById("page-player");
    if (!page || !page.classList.contains("active") || !data) return;
    var nameEl = page.querySelector(".player-name");
    if (!nameEl) return;
    var nameClone = nameEl.cloneNode(true);
    var onlineBadge = nameClone.querySelector(".mf-profile-online");
    if (onlineBadge) onlineBadge.remove();
    var name = nameClone.textContent.replace(/\s+/g, " ").trim();
    var row = data.players && data.players[name.toLowerCase()];
    var old = page.querySelector(".ttca-profile");
    if (!row || !row.honours || !row.honours.length) { if (old) old.remove(); return; }
    if (old && old.dataset.name === name) return;
    if (old) old.remove();
    var sec = document.createElement("section");
    sec.className = "panel ttca-profile";
    sec.dataset.name = name;
    sec.innerHTML = '<div class="ttca-profile-head"><span class="ttca-profile-logo"><img src="/art/ttca-logo.svg" alt="TTCA"></span><div><span class="ttca-kicker">' + esc(tr("kicker")) + '</span><h2 class="pv-h">' + esc(tr("profileTitle")) + '</h2></div><a class="ttca-visit" href="https://ttca.cc/" target="_blank" rel="noopener">' + esc(tr("visit")) + ' ↗</a></div>' +
      '<ul class="ttca-honours">' + row.honours.map(function (h) {
        return '<li><b>' + esc(h.tournament) + '</b><span class="ttca-hon-place">' + esc(h.placement) + '</span>' + (h.prize ? '<span class="ttca-hon-prize">' + esc(h.prize) + '</span>' : '') + '<span class="ttca-hon-season">' + esc(h.season) + '</span></li>';
      }).join("") + '</ul>';
    var lower = page.querySelector(".pv-lower");
    var cab = page.querySelector(".ts-cabinet");
    if (cab && cab.parentNode) cab.parentNode.insertBefore(sec, cab.nextSibling);
    else if (lower && lower.parentNode) lower.parentNode.insertBefore(sec, lower);
    else page.appendChild(sec);
  }
  function footerLink() {
    var f = document.querySelector("footer .endline");
    if (!f || f.querySelector(".ttca-foot")) return;
    var a = document.createElement("a");
    a.className = "ttca-foot";
    a.href = "https://ttca.cc/";
    a.target = "_blank";
    a.rel = "noopener";
    a.innerHTML = '<img src="/art/ttca-tierstats.svg" alt=""> ' + esc(tr("foot")) + ' ↗';
    f.appendChild(a);
  }
  function render() {
    footerLink();
    renderHub();
    renderHome();
    renderProfile();
  }
  var timer = 0;
  function schedule() { if (timer) return; timer = setTimeout(function () { timer = 0; render(); }, 80); }
  function start() {
    render();
    load().then(function () { render(); });
    var mo = new MutationObserver(schedule);
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("hashchange", schedule);
    window.addEventListener("popstate", schedule);
    document.addEventListener("lb-lang", schedule);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.lbTtca = { load: load, render: render };
})();
