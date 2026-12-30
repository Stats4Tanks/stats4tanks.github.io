/*! TierStats live Online Now strip (c) 2026 Stats4Tanks. */
(function () {
  "use strict";
  if (window.__lbPresenceLoaded) return;
  window.__lbPresenceLoaded = true;
  var API = "https://tierstats-publish.tierstats.workers.dev/presence/online?window=180";
  var data = { at: 0, online: [], count: 0 };
  var timer = 0;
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
    en: { title: "Online Now", live: "Live on TankTrouble", none: "No TierStats players are online right now.", hint: "Seen in the game in the last 3 minutes.", challenge: "Challenge", view: "View", updated: "Updated just now", refresh: "Refresh", online: "online", players: "players", open: "Open Find a 1v1" },
    zh: { title: "在线玩家", live: "TankTrouble 实时在线", none: "目前没有 TierStats 玩家在线。", hint: "最近 3 分钟内在游戏中出现。", challenge: "挑战", view: "查看", updated: "刚刚更新", refresh: "刷新", online: "在线", players: "位玩家", open: "打开 Find a 1v1" },
    ja: { title: "オンライン", live: "TankTrouble でプレイ中", none: "現在オンラインの TierStats プレイヤーはいません。", hint: "過去3分以内にゲーム内で確認。", challenge: "挑戦", view: "見る", updated: "たった今更新", refresh: "更新", online: "オンライン", players: "人", open: "Find a 1v1 を開く" },
    ru: { title: "Сейчас онлайн", live: "В игре TankTrouble", none: "Сейчас нет игроков TierStats в сети.", hint: "Замечены в игре за последние 3 минуты.", challenge: "Вызвать", view: "Профиль", updated: "Только что обновлено", refresh: "Обновить", online: "онлайн", players: "игроков", open: "Открыть Find a 1v1" }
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
  function rel(ts) {
    var s = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts || 0));
    if (s < 20) return "now";
    if (s < 90) return "1m";
    if (s < 3600) return Math.floor(s / 60) + "m";
    return Math.floor(s / 3600) + "h";
  }
  function sortedOnline() {
    var map = boardMap();
    return (data.online || []).map(function (o) {
      var p = map[String(o.name || "").toLowerCase()] || {};
      return { name: o.name, lastSeen: o.lastSeen, rank: p.rank || 0, rating: p.rating || 0 };
    }).sort(function (a, b) {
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
      location.href = "/player/" + encodeURIComponent(name) + "/";
    }
  }
  function renderFind() {
    var page = document.getElementById("page-find");
    if (!page || !page.classList.contains("active")) return;
    var wrap = page.querySelector(".wrap");
    if (!wrap) return;
    var sec = document.getElementById("mf-online-sec");
    if (!sec) {
      sec = document.createElement("section");
      sec.id = "mf-online-sec";
      sec.className = "fd-sec anim mf-online-sec";
      var bar = wrap.querySelector(".fd-bar");
      if (bar && bar.parentNode) bar.parentNode.insertBefore(sec, bar.nextSibling);
      else wrap.appendChild(sec);
    }
    var list = sortedOnline();
    var name = me();
    var canChal = verified() && onLeaderboard(name);
    var html = '<div class="fd-sec-head mf-online-head"><h2><span class="mf-live-dot" aria-hidden="true"></span>' + esc(tr("title")) + '</h2>' +
      '<span class="fd-sec-n" id="mf-online-count">' + list.length + '</span><i class="fd-sec-rule" aria-hidden="true"></i>' +
      '<span class="fd-sec-hint">' + esc(tr("live")) + ' · ' + esc(tr("hint")) + '</span></div>';
    if (!list.length) {
      html += '<div class="mf-online-empty"><p>' + esc(tr("none")) + '</p><a class="mf-btn" href="/find/">' + esc(tr("open")) + ' →</a></div>';
    } else {
      html += '<div class="mf-online-list">' + list.slice(0, 18).map(function (o) {
        var low = String(o.name).toLowerCase();
        var isMe = name && low === String(name).toLowerCase();
        var action = isMe ? '' : (canChal ? '<button type="button" class="mf-online-btn" data-mf-challenge="' + esc(o.name) + '">' + esc(tr("challenge")) + '</button>' : '<a class="mf-online-btn ghost" href="/player/' + encodeURIComponent(o.name) + '/">' + esc(tr("view")) + '</a>');
        return '<div class="mf-online-card">' +
          '<span class="mf-online-av" aria-hidden="true">' + esc(String(o.name).slice(0, 1).toUpperCase()) + '<i class="mf-live-dot"></i></span>' +
          '<div class="mf-online-copy"><a href="/player/' + encodeURIComponent(o.name) + '/">' + esc(o.name) + '</a>' +
          '<span>' + (o.rank ? '#' + o.rank + ' · ' : '') + esc(o.rating ? Number(o.rating).toFixed(1) : 'Online') + ' · ' + esc(rel(o.lastSeen)) + '</span></div>' +
          action + '</div>';
      }).join("") + '</div>';
    }
    sec.innerHTML = html;
  }
  function renderHome() {
    var page = document.getElementById("page-home");
    if (!page || !page.classList.contains("active")) return;
    var promo = document.getElementById("home-1v1");
    if (!promo) return;
    var bar = document.getElementById("mf-home-online");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "mf-home-online";
      bar.className = "mf-home-online anim";
      promo.parentNode.insertBefore(bar, promo.nextSibling);
    }
    var list = sortedOnline();
    if (!list.length) {
      bar.innerHTML = '<span class="mf-home-k"><i class="mf-live-dot"></i>' + esc(tr("title")) + '</span><span class="mf-home-none">' + esc(tr("none")) + '</span><a class="mf-home-link" href="/find/">' + esc(tr("open")) + ' →</a>';
      return;
    }
    bar.innerHTML = '<span class="mf-home-k"><i class="mf-live-dot"></i>' + esc(tr("title")) + ' <b>' + list.length + '</b></span>' +
      '<div class="mf-home-names">' + list.slice(0, 6).map(function (o) {
        return '<a href="/player/' + encodeURIComponent(o.name) + '/">' + esc(o.name) + '</a>';
      }).join("") + (list.length > 6 ? '<span class="mf-home-more">+' + (list.length - 6) + '</span>' : '') + '</div>' +
      '<a class="mf-home-link" href="/find/">' + esc(tr("open")) + ' →</a>';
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
    var on = sortedOnline().some(function (o) { return String(o.name).toLowerCase() === name.toLowerCase(); });
    var badge = row.querySelector(".mf-profile-online");
    if (on && !badge) {
      badge = document.createElement("span");
      badge.className = "mf-profile-online";
      badge.innerHTML = '<i class="mf-live-dot"></i>Online now';
      if (nameEl.nextSibling) row.insertBefore(badge, nameEl.nextSibling);
      else row.appendChild(badge);
    } else if (!on && badge) badge.remove();
  }
  function render() {
    renderFind();
    renderHome();
    renderProfile();
  }
  function load(force) {
    if (!force && Date.now() - data.at < 12000) { render(); return Promise.resolve(); }
    return fetch(API, { cache: "no-store", headers: { Accept: "application/json" } }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok && Array.isArray(j.online)) {
        data = { at: Date.now(), online: j.online, count: Number(j.count) || j.online.length };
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
  var mo = new MutationObserver(function () { if (timer) return; timer = setTimeout(function () { timer = 0; render(); }, 60); });
  function start() {
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
    load(true);
    setInterval(function () { if (!document.hidden) load(true); }, 30000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.lbPresence = { load: load, render: render };
})();
