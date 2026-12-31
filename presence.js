/*! TierStats live Online Now strip (c) 2026 Stats4Tanks. */
(function () {
  "use strict";
  if (window.__lbPresenceLoaded) return;
  window.__lbPresenceLoaded = true;
  var localHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:";
  var API = (localHost ? "http://127.0.0.1:8787" : "https://tierstats-publish.tierstats.workers.dev") + "/presence/online?window=900";
  var WINDOW_SECONDS = 900;
  var POLL_MS = 15000;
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
    en: { title: "Online Now", live: "Live on TankTrouble", none: "No TierStats players are online right now.", hint: "Seen in the last 15 minutes in game or on the forum.", challenge: "Challenge", view: "View", updated: "Updated just now", refresh: "Refresh", online: "online", players: "players", open: "Open Find a 1v1", onlineNow: "Online now", alt: "alt", alts: "alts", main: "main", server: "Server", forumActivity: "Forum activity" },
    zh: { title: "在线玩家", live: "TankTrouble 实时在线", none: "目前没有 TierStats 玩家在线。", hint: "最近 15 分钟内在游戏或论坛中出现。", challenge: "挑战", view: "查看", updated: "刚刚更新", refresh: "刷新", online: "在线", players: "位玩家", open: "打开 Find a 1v1", onlineNow: "在线", alt: "小号", alts: "小号", main: "主号", server: "服务器", forumActivity: "论坛活动" },
    ja: { title: "オンライン", live: "TankTrouble でプレイ中", none: "現在オンラインの TierStats プレイヤーはいません。", hint: "過去15分以内にゲームまたはフォーラムで確認。", challenge: "挑戦", view: "見る", updated: "たった今更新", refresh: "更新", online: "オンライン", players: "人", open: "Find a 1v1 を開く", onlineNow: "オンライン", alt: "サブ", alts: "サブ", main: "メイン", server: "サーバー", forumActivity: "フォーラム活動" },
    ru: { title: "Сейчас онлайн", live: "В игре TankTrouble", none: "Сейчас нет игроков TierStats в сети.", hint: "Замечены в игре или на форуме за последние 15 минут.", challenge: "Вызвать", view: "Профиль", updated: "Только что обновлено", refresh: "Обновить", online: "онлайн", players: "игроков", open: "Открыть Find a 1v1", onlineNow: "В сети", alt: "альт", alts: "альты", main: "осн.", server: "Сервер", forumActivity: "Активность на форуме" }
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
    if (root.classList && root.classList.contains("mf-online-card")) fitCardText(root);
    root.querySelectorAll("canvas[data-tank-name]").forEach(function (c) {
      var name = c.dataset.tankName;
      if (!name) return;
      var card = c.closest ? c.closest(".mf-online-card") : null;
      var mainName = card ? card.getAttribute("data-online-name") : "";
      function draw(t) {
        if (!t || !c.isConnected) return;
        try {
          Promise.resolve(window.TankRender.render(c, t, "small")).then(function (ok) {
            if (ok === false || !c.isConnected || !c.parentElement) return;
            c.parentElement.classList.remove("tank-wait");
            c.parentElement.classList.add("art-live");
          }).catch(function () {});
        } catch (e) { /* ignore */ }
      }
      function lookup(n) {
        if (!n) return null;
        if (typeof window.lbTankFor === "function") {
          try { var live = window.lbTankFor(n); if (live) return live; } catch (e) { /* fall through to snapshot */ }
        }
        return (window.LB_TANKS || {})[n] || (window.LB_TANKS_SNAPSHOT || {})[n] || null;
      }
      function currentTank() {
        var t = lookup(name);
        if (!t && mainName && mainName.toLowerCase() !== String(name).toLowerCase()) t = lookup(mainName);
        return t;
      }
      var tries = 0;
      function retry(ms) {
        if (!c.isConnected || tries >= 4) return;
        tries++;
        setTimeout(function () {
          if (!c.isConnected) return;
          var fresh = currentTank();
          if (fresh) { draw(fresh); return; }
          if (typeof window.lbTankFreshFetch === "function") {
            window.lbTankFreshFetch(name).then(function (t) {
              var got = t || currentTank();
              if (got) draw(got); else retry(1500);
            });
          } else retry(1500);
        }, ms);
      }
      var initial = currentTank();
      if (initial) draw(initial);
      else if (c.parentElement) c.parentElement.classList.add("tank-wait");
      if (typeof window.lbTankFreshFetch === "function") {
        window.lbTankFreshFetch(name).then(function (t) {
          var fresh = t || currentTank();
          if (fresh) draw(fresh); else retry(1200);
        });
        if (typeof window.lbTankWant === "function") window.lbTankWant(name);
      } else {
        if (typeof window.lbTankWant === "function") window.lbTankWant(name);
        if (typeof window.lbTankWhenFresh === "function") {
          window.lbTankWhenFresh(name, function () { var fresh = currentTank(); if (fresh) draw(fresh); else retry(1200); }, 2200);
        }
      }
    });
  }
  function setText(el, text) {
    if (!el) return;
    var v = String(text == null ? "" : text);
    if (el.textContent !== v) el.textContent = v;
  }
  function setAttr(el, name, value) {
    if (!el) return;
    var v = String(value == null ? "" : value);
    if (el.getAttribute(name) !== v) el.setAttribute(name, v);
  }
  function fitCardText(card) {
    if (!card) return;
    function fit(el, minPx) {
      if (!el || el.hidden || !el.clientWidth) return;
      el.style.removeProperty("font-size");
      el.style.whiteSpace = "nowrap";
      el.style.overflowWrap = "normal";
      var size = parseFloat(getComputedStyle(el).fontSize) || minPx;
      var guard = 0;
      while (el.scrollWidth > el.clientWidth + 1 && size > minPx && guard < 24) {
        size = Math.max(minPx, size - 0.5);
        el.style.setProperty("font-size", size + "px", "important");
        guard++;
      }
      if (el.scrollWidth > el.clientWidth + 1) {
        el.style.whiteSpace = "normal";
        el.style.overflowWrap = "anywhere";
      }
    }
    fit(card.querySelector(".mf-online-copy a"), 8.5);
    fit(card.querySelector(".mf-online-main"), 7);
    fit(card.querySelector(".mf-online-srv"), 7.5);
  }
  function ensureFindShell(sec) {
    if (sec.querySelector(".mf-online-head") && sec.querySelector(".mf-online-body")) return;
    sec.innerHTML = '<div class="fd-sec-head mf-online-head"><h2><span class="mf-live-dot" aria-hidden="true"></span><span class="mf-online-title"></span></h2>' +
      '<span class="fd-sec-n" id="mf-online-count"></span><i class="fd-sec-rule" aria-hidden="true"></i>' +
      '<span class="fd-sec-hint"></span></div>' +
      '<div class="mf-online-body"><div class="mf-online-empty" hidden><p></p></div><div class="mf-online-list" hidden></div></div>';
  }
  function findActionHtml(o, name, canChal) {
    var low = String(o.name).toLowerCase();
    var isMe = name && low === String(name).toLowerCase();
    if (!isMe && canChal) return '<button type="button" class="mf-online-btn" data-mf-challenge="' + esc(o.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4.5 13.4h6.2L11 22l8.5-11.4h-6.2L13 2Z"></path></svg><span>' + esc(tr("challenge")) + '</span></button>';
    return '<a class="mf-online-btn ghost" href="' + playerHref(o.name) + '">' + esc(tr("view")) + '</a>';
  }
  function createFindCard(o) {
    var card = document.createElement("div");
    card.className = "mf-online-card";
    card.setAttribute("data-online-name", String(o.name).toLowerCase());
    card.innerHTML = '<span class="mf-online-av"><canvas data-tank-name="' + esc(o.displayName) + '" data-tank-size="small" width="80" height="48" aria-hidden="true"></canvas><i class="mf-live-dot"></i></span>' +
      '<div class="mf-online-copy"><a href="' + playerHref(o.name) + '"></a>' +
      '<span class="mf-online-main" hidden></span>' +
      '<span class="mf-online-meta"><span class="mf-online-rank" hidden></span><span class="mf-online-rating" hidden></span><span class="mf-online-seen"></span></span>' +
      '<span class="mf-online-srv" hidden></span></div>';
    return card;
  }
  function updateFindCard(card, o, name, canChal) {
    var link = card.querySelector(".mf-online-copy a");
    setAttr(link, "href", playerHref(o.name));
    setText(link, o.displayName);
    var canvas = card.querySelector("canvas[data-tank-name]");
    if (canvas && canvas.getAttribute("data-tank-name") !== String(o.displayName)) {
      canvas.setAttribute("data-tank-name", String(o.displayName));
      card.__tankDirty = true;
    }
    var main = card.querySelector(".mf-online-main");
    if (o.mainText) { setText(main, o.mainText); if (main.hidden) main.hidden = false; }
    else if (!main.hidden) main.hidden = true;
    var rank = card.querySelector(".mf-online-rank");
    if (o.rank) { setText(rank, "#" + o.rank); if (rank.hidden) rank.hidden = false; }
    else if (!rank.hidden) rank.hidden = true;
    var rating = card.querySelector(".mf-online-rating");
    if (o.rating) { setText(rating, Number(o.rating).toFixed(1)); if (rating.hidden) rating.hidden = false; }
    else if (!rating.hidden) rating.hidden = true;
    setText(card.querySelector(".mf-online-seen"), rel(o.lastSeen));
    var srv = card.querySelector(".mf-online-srv");
    if (o.server) { setText(srv, String(o.server).toLowerCase() === "forum" ? tr("forumActivity") : tr("server") + ": " + o.server); if (srv.hidden) srv.hidden = false; }
    else if (!srv.hidden) srv.hidden = true;
    var wantChal = !!(name && String(o.name).toLowerCase() !== String(name).toLowerCase() && canChal);
    var action = card.querySelector(".mf-online-btn");
    if (!action) {
      card.insertAdjacentHTML("beforeend", findActionHtml(o, name, canChal));
    } else {
      var hasChal = action.hasAttribute("data-mf-challenge");
      if (hasChal !== wantChal || (wantChal && action.getAttribute("data-mf-challenge") !== String(o.name))) {
        action.outerHTML = findActionHtml(o, name, canChal);
      } else {
        var label = action.querySelector("span");
        var wantLabel = tr(wantChal ? "challenge" : "view");
        if (label) { if (label.textContent !== wantLabel) label.textContent = wantLabel; }
        else if (action.textContent !== wantLabel) action.textContent = wantLabel;
        if (!wantChal) { var href = playerHref(o.name); if (action.getAttribute("href") !== href) action.setAttribute("href", href); }
      }
    }
    fitCardText(card);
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
    }
    ensureFindShell(sec);
    var list = sortedOnline();
    var name = me();
    var canChal = verified() && onLeaderboard(name);
    setText(sec.querySelector(".mf-online-title"), tr("title"));
    setText(sec.querySelector(".mf-online-head .fd-sec-hint"), tr("hint"));
    setText(sec.querySelector("#mf-online-count"), String(list.length));
    var empty = sec.querySelector(".mf-online-empty");
    var listEl = sec.querySelector(".mf-online-list");
    if (!list.length) {
      setText(empty.querySelector("p"), tr("none"));
      if (empty.hidden) empty.hidden = false;
      if (!listEl.hidden) listEl.hidden = true;
      while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
      return;
    }
    if (!empty.hidden) empty.hidden = true;
    if (listEl.hidden) listEl.hidden = false;
    var desired = list.slice(0, 18);
    var byKey = {};
    Array.prototype.forEach.call(listEl.children, function (c) {
      if (c.classList && c.classList.contains("mf-online-card")) byKey[c.getAttribute("data-online-name") || ""] = c;
    });
    var desiredKeys = {};
    var newCards = [];
    desired.forEach(function (o, idx) {
      var key = String(o.name).toLowerCase();
      desiredKeys[key] = 1;
      var card = byKey[key];
      if (!card) {
        card = createFindCard(o);
        byKey[key] = card;
        newCards.push(card);
      }
      updateFindCard(card, o, name, canChal);
      var current = listEl.children[idx] || null;
      if (current !== card) listEl.insertBefore(card, current);
    });
    Array.prototype.slice.call(listEl.children).forEach(function (c) {
      if (!c.classList || !c.classList.contains("mf-online-card")) return;
      var key = c.getAttribute("data-online-name") || "";
      if (!desiredKeys[key]) c.remove();
      else if (c.__tankDirty) { delete c.__tankDirty; newCards.push(c); }
    });
    newCards.forEach(function (c) { if (c.isConnected) mountTanks(c); });
  }
  function ensureHomeShell(bar) {
    if (bar.querySelector(".mf-home-k") && bar.querySelector(".mf-home-names")) return;
    bar.innerHTML = '<span class="mf-home-k"><i class="mf-live-dot"></i><span class="mf-home-title"></span><b class="mf-home-count" hidden></b></span><span class="mf-home-none" hidden></span><span class="mf-home-names"></span>';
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
    } else if (promo.parentNode !== combo) {
      combo.appendChild(promo);
    }
    var bar = document.getElementById("mf-home-online");
    if (!bar || bar.parentNode !== combo) {
      bar = document.createElement("div");
      bar.id = "mf-home-online";
      bar.className = "mf-home-online";
      combo.appendChild(bar);
    }
    ensureHomeShell(bar);
    var list = sortedOnline();
    var titleEl = bar.querySelector(".mf-home-title");
    var countEl = bar.querySelector(".mf-home-count");
    var noneEl = bar.querySelector(".mf-home-none");
    var namesEl = bar.querySelector(".mf-home-names");
    setText(titleEl, tr("title"));
    if (!list.length) {
      setText(noneEl, tr("none"));
      if (noneEl.hidden) noneEl.hidden = false;
      if (countEl.hidden !== true) countEl.hidden = true;
      if (namesEl.hidden !== true) namesEl.hidden = true;
      namesEl.removeAttribute("data-sig");
      return;
    }
    if (noneEl.hidden !== true) noneEl.hidden = true;
    if (countEl.hidden !== false) countEl.hidden = false;
    setText(countEl, String(list.length));
    if (namesEl.hidden !== false) namesEl.hidden = false;
    var sig = list.slice(0, 6).map(function (o) { return o.name + "|" + o.displayName; }).join(",") + "|" + list.length;
    if (namesEl.getAttribute("data-sig") === sig) return;
    namesEl.setAttribute("data-sig", sig);
    namesEl.innerHTML = list.slice(0, 6).map(function (o) {
      return '<a href="' + playerHref(o.name) + '">' + esc(o.displayName) + '</a>';
    }).join(", ") + (list.length > 6 ? ', <span class="mf-home-more">+' + (list.length - 6) + '</span>' : '');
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
  var resizeTimer = 0;
  window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(render, 120); });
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
