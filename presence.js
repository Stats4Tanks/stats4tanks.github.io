/*! TierStats live Online Now strip (c) 2026 Stats4Tanks. */
(function () {
  "use strict";
  if (window.__lbPresenceLoaded) return;
  window.__lbPresenceLoaded = true;
  var localHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:";
  var API = (localHost ? "http://127.0.0.1:8787" : "https://tierstats-publish.tierstats.workers.dev") + "/presence/online?window=900";
  var WINDOW_SECONDS = 900;
  var POLL_MS = 4000;
  var data = { at: 0, online: [], count: 0, now: 0 };
  var timer = 0;
  var findSig = "";
  var homeSig = "";
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function lang() {
    var l = String(document.documentElement.lang || "en").toLowerCase();
    return /^(zh|ja|ru)$/.test(l) ? l : "en";
  }
  var T = {
    en: { title: "Online Now", live: "Live on TankTrouble", none: "No TierStats players are online right now.", hint: "Seen in the last 15 minutes.", challenge: "Challenge", view: "View", updated: "Updated just now", refresh: "Refresh", online: "online", players: "players", open: "Open Find a 1v1", onlineNow: "Online now", alt: "alt", alts: "alts", main: "main", server: "Server" },
    zh: { title: "在线玩家", live: "TankTrouble 实时在线", none: "目前没有 TierStats 玩家在线。", hint: "最近 15 分钟内在游戏中出现。", challenge: "挑战", view: "查看", updated: "刚刚更新", refresh: "刷新", online: "在线", players: "位玩家", open: "打开 Find a 1v1", onlineNow: "在线", alt: "小号", alts: "小号", main: "主号", server: "服务器" },
    ja: { title: "オンライン", live: "TankTrouble でプレイ中", none: "現在オンラインの TierStats プレイヤーはいません。", hint: "過去15分以内にゲーム内で確認。", challenge: "挑戦", view: "見る", updated: "たった今更新", refresh: "更新", online: "オンライン", players: "人", open: "Find a 1v1 を開く", onlineNow: "オンライン", alt: "サブ", alts: "サブ", main: "メイン", server: "サーバー" },
    ru: { title: "Сейчас онлайн", live: "В игре TankTrouble", none: "Сейчас нет игроков TierStats в сети.", hint: "Замечены в игре за последние 15 минут.", challenge: "Вызвать", view: "Профиль", updated: "Только что обновлено", refresh: "Обновить", online: "онлайн", players: "игроков", open: "Открыть Find a 1v1", onlineNow: "В сети", alt: "альт", alts: "альты", main: "осн.", server: "Сервер" }
  };
  function tr(k) { var l = lang(); return (T[l] && T[l][k]) || T.en[k] || k; }
  function cards() { try { return window.lbCards || {}; } catch (e) { return {}; } }
  function me() { try { var c = cards(); return (c.avMeName && c.avMeName()) || (c.avMeVerified && c.avMeVerified()) || ""; } catch (e) { return ""; } }
  function verified() { try { var c = cards(); return !!(c.avMeVerified && c.avMeVerified()); } catch (e) { return false; } }
  function onLeaderboard(name) {
    if (!name) return false;
    var low = String(name).toLowerCase();
    var d = window.LB_DATA || {};
    return (Array.isArray(d.qualified) ? d.qualified : []).some(function (p) { return p && String(p.name || "").toLowerCase() === low; });
  }
  function boardMap() {
    var d = window.LB_DATA || {};
    var map = {};
    (Array.isArray(d.players) ? d.players : []).forEach(function (p) { if (p && p.name) map[String(p.name).toLowerCase()] = p; });
    (Array.isArray(d.qualified) ? d.qualified : []).forEach(function (p) { if (p && p.name) map[String(p.name).toLowerCase()] = Object.assign(map[String(p.name).toLowerCase()] || {}, p); });
    return map;
  }
  function playerHref(name) {
    return "#/player/" + encodeURIComponent(String(name || "")) + "/";
  }
  function rel(ts) {
    var s = Math.max(0, serverNowSec() - Number(ts || 0));
    if (s < 20) return "now";
    if (s < 90) return "1m";
    if (s < WINDOW_SECONDS) return Math.floor(s / 60) + "m";
    return "15m";
  }
  function altAccountsOf(o) {
    if (!o) return [];
    var mainLow = String(o.name || "").toLowerCase();
    var seen = {};
    var out = [];
    function add(v) {
      var n = String(v == null ? "" : v).trim();
      if (!n) return;
      var low = n.toLowerCase();
      if (low === mainLow || seen[low]) return;
      seen[low] = 1;
      out.push(n);
    }
    (Array.isArray(o.accounts) ? o.accounts : []).forEach(function (a) {
      if (!a) return;
      if (a.alt || String(a.name || "").toLowerCase() !== mainLow) add(a.name);
    });
    if (o.viaAlt && o.account) add(o.account);
    return out;
  }
  function altText(o) {
    var alts = altAccountsOf(o);
    if (!alts.length) return "";
    var shown = alts.slice(0, 2);
    var extra = alts.length - shown.length;
    return tr(alts.length > 1 ? "alts" : "alt") + ": " + shown.join(", ") + (extra > 0 ? " +" + extra : "");
  }
  function serverNowSec() {
    var local = Math.floor(Date.now() / 1000);
    if (data.now && Math.abs(local - data.now) < 86400) return data.now + Math.max(0, Math.floor((Date.now() - data.at) / 1000));
    return local;
  }
  function primaryAltOf(o) {
    var alts = altAccountsOf(o);
    return alts.length ? alts[0] : "";
  }
  function mainLabelOf(o) {
    return primaryAltOf(o) ? tr("main") + ": " + o.name : "";
  }
  function sortedOnline() {
    var now = serverNowSec();
    var map = boardMap();
    return (data.online || []).map(function (o) {
      var p = map[String(o.name || "").toLowerCase()] || {};
      var primaryAlt = primaryAltOf(o);
      return {
        name: o.name,
        displayName: primaryAlt || o.name,
        primaryAlt: primaryAlt,
        mainText: mainLabelOf(o),
        lastSeen: Math.min(Number(o.lastSeen || 0), now),
        account: String(o.account || ""),
        server: String(o.server || (Array.isArray(o.accounts) && o.accounts[0] && o.accounts[0].server) || ""),
        accounts: Array.isArray(o.accounts) ? o.accounts : [],
        viaAlt: !!o.viaAlt,
        rank: p.rank || 0,
        rating: p.rating || 0
      };
    }).filter(function (o) {
      return o.name && now - o.lastSeen <= WINDOW_SECONDS;
    }).sort(function (a, b) {
      if (b.rating !== a.rating) return b.rating - a.rating;
      if (a.rank && b.rank) return a.rank - b.rank;
      if (a.rank) return -1;
      if (b.rank) return 1;
      return String(a.name).localeCompare(String(b.name));
    });
  }
  function challenge(name) {
    if (typeof window.Tourneys === "object" && window.Tourneys && typeof window.Tourneys.openInvite === "function") {
      window.Tourneys.openInvite(name);
    } else {
      location.hash = playerHref(name);
    }
  }
  function mountTanks(root) {
    if (!root || !window.TankRender) return;
    root.querySelectorAll("canvas[data-tank-name]").forEach(function (c) {
      var name = c.dataset.tankName;
      if (!name) return;
      function draw(t) {
        if (!t || !c.isConnected) return;
        try { Promise.resolve(window.TankRender.render(c, t, "small")).catch(function () {}); } catch (e) { /* ignore */ }
      }
      function currentTank() {
        return typeof window.lbTankFor === "function" ? window.lbTankFor(name) : (window.LB_TANKS || {})[name];
      }
      if (typeof window.lbTankFreshFetch === "function") {
        window.lbTankFreshFetch(name).then(function (t) { draw(t || currentTank()); });
        if (typeof window.lbTankWant === "function") window.lbTankWant(name);
      } else {
        if (typeof window.lbTankWant === "function") window.lbTankWant(name);
        if (typeof window.lbTankWhenFresh === "function") {
          window.lbTankWhenFresh(name, function () { var fresh = currentTank(); if (fresh) draw(fresh); }, 2200);
        } else {
          var tank = currentTank();
          if (tank) draw(tank);
        }
      }
    });
  }
  function renderFind() {
    var page = document.getElementById("page-find");
    if (!page || !page.classList.contains("active")) return;
    var wrap = page.querySelector(".wrap");
    if (!wrap) return;
    var sec = document.getElementById("mf-online-sec");
    if (!sec || !sec.isConnected) {
      sec = document.createElement("section");
      sec.id = "mf-online-sec";
      sec.className = "fd-sec anim mf-online-sec";
      var bar = wrap.querySelector(".fd-bar");
      if (bar && bar.parentNode) bar.parentNode.insertBefore(sec, bar.nextSibling);
      else wrap.appendChild(sec);
      findSig = "";
    }
    var list = sortedOnline();
    var name = me();
    var canChal = verified() && onLeaderboard(name);
    var html = '<div class="fd-sec-head mf-online-head"><h2><span class="mf-live-dot" aria-hidden="true"></span>' + esc(tr("title")) + '</h2>' +
      '<span class="fd-sec-n" id="mf-online-count">' + list.length + '</span><i class="fd-sec-rule" aria-hidden="true"></i>' +
      '<span class="fd-sec-hint">' + esc(tr("hint")) + '</span></div>';
    if (!list.length) {
      html += '<div class="mf-online-empty"><p>' + esc(tr("none")) + '</p></div>';
    } else {
      html += '<div class="mf-online-list">' + list.slice(0, 18).map(function (o) {
        var low = String(o.name).toLowerCase();
        var isMe = name && low === String(name).toLowerCase();
        var view = '<a class="mf-online-btn ghost" href="' + playerHref(o.name) + '">' + esc(tr("view")) + '</a>';
        var action = !isMe && canChal ? '<button type="button" class="mf-online-btn" data-mf-challenge="' + esc(o.name) + '">' + esc(tr("challenge")) + '</button>' : view;
        var meta = [];
        if (o.rank) meta.push('<span>#' + o.rank + '</span>');
        if (o.rating) meta.push('<span>' + Number(o.rating).toFixed(1) + '</span>');
        meta.push('<span class="mf-online-seen">' + esc(rel(o.lastSeen)) + '</span>');
        var sub = o.mainText ? '<span class="mf-online-main">' + esc(o.mainText) + '</span>' : '';
        var srv = o.server ? '<span class="mf-online-srv">' + esc(tr("server")) + ': ' + esc(o.server) + '</span>' : '';
        return '<div class="mf-online-card">' +
          '<span class="mf-online-av"><canvas data-tank-name="' + esc(o.displayName) + '" data-tank-size="small" width="80" height="48" aria-hidden="true"></canvas><i class="mf-live-dot"></i></span>' +
          '<div class="mf-online-copy"><a href="' + playerHref(o.name) + '">' + esc(o.displayName) + '</a>' + sub +
          '<span class="mf-online-meta">' + meta.join("") + '</span>' + srv + '</div>' +
          action + '</div>';
      }).join("") + '</div>';
    }
    if (html !== findSig) {
      findSig = html;
      sec.innerHTML = html;
      mountTanks(sec);
    }
  }
  function renderHome() {
    var page = document.getElementById("page-home");
    if (!page || !page.classList.contains("active")) return;
    var promo = document.getElementById("home-1v1");
    if (!promo) return;
    var combo = document.getElementById("home-1v1-combo");
    if (!combo || !combo.isConnected) {
      combo = document.createElement("div");
      combo.id = "home-1v1-combo";
      combo.className = "home-1v1-combo";
      if (promo.parentNode) promo.parentNode.insertBefore(combo, promo);
      combo.appendChild(promo);
      homeSig = "";
    } else if (promo.parentNode !== combo) {
      combo.appendChild(promo);
    }
    var bar = document.getElementById("mf-home-online");
    if (!bar || bar.parentNode !== combo) {
      bar = document.createElement("div");
      bar.id = "mf-home-online";
      bar.className = "mf-home-online";
      combo.appendChild(bar);
      homeSig = "";
    }
    var list = sortedOnline();
    var html;
    if (!list.length) {
      html = '<span class="mf-home-k"><i class="mf-live-dot"></i>' + esc(tr("title")) + '</span><span class="mf-home-none">' + esc(tr("none")) + '</span>';
    } else {
      html = '<span class="mf-home-k"><i class="mf-live-dot"></i>' + esc(tr("title")) + ' <b>' + list.length + '</b></span>' +
        '<div class="mf-home-names">' + list.slice(0, 6).map(function (o) {
          return '<a href="' + playerHref(o.name) + '">' + esc(o.displayName) + '</a>';
        }).join(", ") + (list.length > 6 ? ', <span class="mf-home-more">+' + (list.length - 6) + '</span>' : '') + '</div>';
    }
    if (html !== homeSig) {
      homeSig = html;
      bar.innerHTML = html;
    }
  }
  function markAltChips(page, hit) {
    var active = {};
    altAccountsOf(hit).forEach(function (n) { active[String(n).toLowerCase()] = 1; });
    page.querySelectorAll(".alt-chip").forEach(function (chip) {
      var altName = chip.getAttribute("data-alt-tank") || (chip.querySelector(".alt-chip-name") ? chip.querySelector(".alt-chip-name").textContent : chip.textContent);
      var on = !!active[String(altName || "").trim().toLowerCase()];
      chip.classList.toggle("is-online", on);
      if (on) chip.setAttribute("title", tr("onlineNow")); else chip.removeAttribute("title");
    });
  }
  function renderProfile() {
    var page = document.getElementById("page-player");
    if (!page || !page.classList.contains("active")) return;
    var nameEl = page.querySelector(".player-name");
    if (!nameEl) return;
    var row = nameEl.closest(".pv-name-row") || nameEl.parentNode;
    if (!row) return;
    var oldInside = nameEl.querySelector(".mf-profile-online");
    if (oldInside) oldInside.remove();
    var name = nameEl.textContent.replace(/\s+/g, " ").trim();
    var hit = sortedOnline().filter(function (o) { return String(o.name).toLowerCase() === name.toLowerCase(); })[0];
    var badge = row.querySelector(".mf-profile-online");
    if (hit && !badge) {
      badge = document.createElement("span");
      badge.className = "mf-profile-online";
      var wrap = document.createElement("span");
      wrap.className = "mf-profile-online-wrap";
      wrap.appendChild(badge);
      row.appendChild(wrap);
    } else if (!hit && badge) {
      var oldWrap = badge.closest(".mf-profile-online-wrap");
      if (oldWrap) oldWrap.remove(); else badge.remove();
    } else if (hit && badge && !badge.closest(".mf-profile-online-wrap")) {
      var newWrap = document.createElement("span");
      newWrap.className = "mf-profile-online-wrap";
      badge.parentNode.insertBefore(newWrap, badge);
      newWrap.appendChild(badge);
    }
    if (hit && badge) {
      var alt = altText(hit);
      var want = '<i class="mf-live-dot"></i>' + esc(tr("onlineNow")) + (alt ? '<span class="mf-profile-alt" title="' + esc(alt) + '">' + esc(alt) + '</span>' : '');
      if (badge.getAttribute("data-sig") !== want) {
        badge.innerHTML = want;
        badge.setAttribute("data-sig", want);
      }
      badge.title = "Online now";
    }
    markAltChips(page, hit || null);
  }
  function render() {
    renderFind();
    renderHome();
    renderProfile();
  }
  function load(force) {
    if (!force && Date.now() - data.at < 1500) { render(); return Promise.resolve(); }
    return fetch(API, { cache: "no-store", headers: { Accept: "application/json" } }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok && Array.isArray(j.online)) {
        data = { at: Date.now(), online: j.online, count: Number(j.count) || j.online.length, now: Number(j.now) || 0 };
        render();
      }
    }).catch(function () { /* keep last */ });
  }
  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-mf-challenge]") : null;
    if (btn) { e.preventDefault(); challenge(btn.getAttribute("data-mf-challenge")); }
    if (e.target && e.target.closest && e.target.closest("#mf-online-refresh")) load(true);
  });
  window.addEventListener("hashchange", function () { render(); });
  window.addEventListener("popstate", function () { render(); });
  document.addEventListener("lb-lang", render);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(true); });
  var mo = new MutationObserver(function () { if (timer) return; timer = setTimeout(function () { timer = 0; render(); }, 60); });
  function start() {
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
    load(true);
    setInterval(function () { if (!document.hidden) load(true); }, POLL_MS);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.lbPresence = { load: load, render: render };
})();
