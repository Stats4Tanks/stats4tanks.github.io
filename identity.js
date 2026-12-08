/* Verified identity, latency and country flags.
   Public verification data comes from the Worker's KV registry:
     GET /profiles/pings   - measured ranges + country + hidden flag
     GET /profiles/owners  - names that claimed their profile
   Both are optional decoration: if the registry is quiet, the page still
   works. Verification was reset on 2026-12-08 (RESET_AT): records and owner
   entries older than that are ignored, and every browser drops its local
   claim once, so everyone starts unverified with no country flags. A new
   in-game verification and RTT test are what bring the tick, flag, ranges
   and show/hide control back. Decoration only - a failed fetch never breaks
   a page. */
(function () {
  "use strict";

  if (document.body && document.body.classList.contains("tadm-page")) return;

  var API = "https://tierstats-publish.tierstats.workers.dev";
  var CACHE_KEY = "tt1v1_ping_cache_v2";
  var LEGACY_CACHE_KEY = "tt1v1_ping_cache_v1";
  var RETRY_KEY = "tt1v1_profile_retry_until";
  var NET_KEY = "tt1v1_net_v1";
  var CACHE_TTL = 5 * 60 * 1000;
  var CLAIMS_KEY = "tt1v1_av_claims";
  var ME_KEY = "tt1v1_av_me";

  /* 2026-12-08T11:35:00Z. Keep in sync with PROFILE_RESET_AT in the Worker. */
  var RESET_AT = 1796729700000;
  var RESET_KEY = "tt1v1_verify_reset_20261208";

  var L = {
    en: { ping: "Ping", main: "Main server", verified: "Verified in-game" },
    zh: { ping: "\u5ef6\u8fdf", main: "\u4e3b\u670d\u52a1\u5668", verified: "\u6e38\u620f\u5185\u5df2\u9a8c\u8bc1" },
    ja: { ping: "Ping", main: "\u30e1\u30a4\u30f3\u30b5\u30fc\u30d0\u30fc", verified: "\u30b2\u30fc\u30e0\u5185\u3067\u78ba\u8a8d\u6e08\u307f" },
    ru: { ping: "\u041f\u0438\u043d\u0433", main: "\u041e\u0441\u043d\u043e\u0432\u043d\u043e\u0439 \u0441\u0435\u0440\u0432\u0435\u0440", verified: "\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u043e \u0432 \u0438\u0433\u0440\u0435" }
  };

  var pings = {};
  var ownerList = [];
  var owners = Object.create(null);
  var verified = Object.create(null);
  var lang = "en";
  var observer = null;
  var timer = 0;
  var fetchedAt = 0;
  var inflight = false;
  var tried = false;
  var claimsSig = "";
  var baseVerified = null;

  function pickLang() {
    var l = String((document.documentElement && document.documentElement.lang) || "en").toLowerCase();
    return L[l] ? l : "en";
  }

  function txt(key) {
    return (L[lang] && L[lang][key]) || L.en[key];
  }

  function needsProfiles() {
    var page = document.querySelector(".page.active");
    var id = page && page.id;
    return id === "page-find" || id === "page-player" || id === "page-cards";
  }

  function lower(s) {
    return String(s == null ? "" : s).trim().toLowerCase();
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* One-time local reset: old claims and old measured records must not keep a
     tick or flag alive after the public reset. Browsers that already hold
     them reload once so every module starts from the clean slate. */
  function resetOnce() {
    var changed = false;
    try {
      if (localStorage.getItem(RESET_KEY)) return;
      try {
        changed = !!(localStorage.getItem(CLAIMS_KEY) || localStorage.getItem(ME_KEY) || localStorage.getItem(NET_KEY));
      } catch (e) { /* ignore */ }
      localStorage.removeItem(CLAIMS_KEY);
      localStorage.removeItem(ME_KEY);
      localStorage.removeItem(NET_KEY);
      try {
        sessionStorage.removeItem(CACHE_KEY);
        sessionStorage.removeItem(LEGACY_CACHE_KEY);
      } catch (e) { /* ignore */ }
      localStorage.setItem(RESET_KEY, String(RESET_AT));
    } catch (e) { return; }
    if (changed) setTimeout(function () { try { location.reload(); } catch (e) { /* ignore */ } }, 40);
  }

  function fresh(map) {
    var out = {};
    if (!map || typeof map !== "object") return out;
    Object.keys(map).forEach(function (key) {
      var rec = map[key];
      if (rec && Number(rec.at) >= RESET_AT) out[key] = rec;
    });
    return out;
  }

  function freshOwners(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    list.forEach(function (item) {
      if (!item || typeof item !== "object") return;
      var at = Number(item.at);
      var name = item.name || item.player || "";
      if (name && Number.isFinite(at) && at >= RESET_AT) out.push({ name: name, at: at });
    });
    return out;
  }

  function readCache() {
    try {
      var c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
      if (c && c.pings && typeof c.pings === "object" && Number(c.at) >= RESET_AT) return c;
    } catch (e) { /* ignore */ }
    return null;
  }

  function writeCache(map, list) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), pings: fresh(map), owners: freshOwners(list) }));
    } catch (e) { /* private mode */ }
  }

  function localClaims() {
    try {
      var c = JSON.parse(localStorage.getItem(CLAIMS_KEY) || "{}");
      if (c && typeof c === "object") {
        Object.keys(c).forEach(function (k) {
          if (!k) return;
          verified[lower(k)] = true;
          if (!owners[lower(k)]) owners[lower(k)] = k;
        });
      }
    } catch (e) { /* ignore */ }
  }

  function index(map, list) {
    verified = Object.create(null);
    owners = Object.create(null);
    if (map && typeof map === "object") {
      Object.keys(map).forEach(function (name) {
        var rec = map[name];
        if (rec && rec.main) {
          verified[lower(name)] = true;
          owners[lower(name)] = rec.name || name;
        }
      });
    }
    (Array.isArray(list) ? list : []).forEach(function (item) {
      var name = typeof item === "string" ? item : item && (item.name || item.player);
      if (!name) return;
      verified[lower(name)] = true;
      owners[lower(name)] = name;
    });
    localClaims();
  }

  function isVerified(name) {
    if (verified[lower(name)]) return true;
    /* app.js owns the live availability owner list. Keep using it when the
       KV registry is unavailable, otherwise one fetched 503 would remove a
       tick the leaderboard is still showing. */
    try {
      return !!(baseVerified && baseVerified(name));
    } catch (e) {
      return false;
    }
  }

  function recordFor(name) {
    var key = lower(name);
    for (var k in pings) {
      if (Object.prototype.hasOwnProperty.call(pings, k) && lower(k) === key) return pings[k];
    }
    return null;
  }

  function checkSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7"/></svg>';
  }

  function badge() {
    return '<span class="vcheck" data-vcheck="1" role="img" title="' +
      esc(txt("verified")) + '" aria-label="' + esc(txt("verified")) + '">' + checkSvg() + "</span>";
  }

  function decorateSlots(root) {
    var list = (root || document).querySelectorAll("[data-vname]");
    var added = 0;
    for (var i = 0; i < list.length; i++) {
      var slot = list[i];
      if (slot.firstChild) continue;
      if (!isVerified(slot.getAttribute("data-vname"))) continue;
      slot.innerHTML = badge();
      added++;
    }
    if (added && typeof window.fitCardNames === "function") {
      try { window.fitCardNames(document); } catch (e) { /* ignore */ }
    }
  }

  function pingNumber(v) {
    var m = /^(\d+)/.exec(String(v == null ? "" : v));
    return m ? Number(m[1]) : NaN;
  }

  function pingText(v) {
    var s = String(v == null ? "" : v).trim();
    if (!s) return "\u2014";
    return s.replace(/\s*-\s*/, "\u2013") + " ms";
  }

  function quality(v) {
    var n = pingNumber(v);
    if (!Number.isFinite(n)) return "off";
    return n <= 60 ? "good" : n <= 130 ? "mid" : "bad";
  }

  function sampleRange(rec, server) {
    var arr = rec && rec.samples && Array.isArray(rec.samples[server])
      ? rec.samples[server].map(Number).filter(function (n) { return Number.isFinite(n); }).sort(function (a, b) { return a - b; })
      : [];
    if (arr.length < 2) return "";
    if (arr.length >= 5) arr.pop();
    return Math.round(arr[0]) + "\u2013" + Math.round(arr[arr.length - 1]) + " ms";
  }

  function pingBlock(rec) {
    var wrap = document.createElement("div");
    wrap.className = "pv-meta-i trn-pings-meta";
    wrap.setAttribute("data-lb-pings", "1");

    var k = document.createElement("span");
    k.className = "k";
    k.textContent = txt("ping");

    var v = document.createElement("span");
    v.className = "v";
    var list = document.createElement("span");
    list.className = "trn-pings";

    var servers = Object.keys(rec.pings || {}).filter(function (s) {
      return String(rec.pings[s] || "").trim() !== "";
    });
    servers.sort(function (a, b) {
      var na = pingNumber(rec.pings[a]), nb = pingNumber(rec.pings[b]);
      if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
      if (Number.isFinite(na) !== Number.isFinite(nb)) return Number.isFinite(na) ? -1 : 1;
      return a.localeCompare(b);
    });

    if (!servers.length) {
      var off = document.createElement("span");
      off.className = "trn-ping";
      off.innerHTML = "<span>" + esc(txt("ping")) + "</span><b>\u2014</b>";
      list.appendChild(off);
    } else {
      servers.forEach(function (server) {
        var row = document.createElement("span");
        row.className = "trn-ping";
        var s = document.createElement("span");
        s.textContent = server;
        var b = document.createElement("b");
        b.className = quality(rec.pings[server]);
        var rng = sampleRange(rec, server);
        b.textContent = rng || pingText(rec.pings[server]);
        row.title = rng
          ? server + ": " + pingText(rec.pings[server]) + " (" + rng + ")"
          : server + ": " + pingText(rec.pings[server]);
        row.appendChild(s);
        row.appendChild(b);
        list.appendChild(row);
      });
    }

    v.appendChild(list);
    if (rec.main) {
      var main = document.createElement("span");
      main.className = "trn-ping-main";
      main.textContent = txt("main") + ": " + rec.main;
      v.appendChild(main);
    }
    wrap.appendChild(k);
    wrap.appendChild(v);
    return wrap;
  }

  function decorateProfile() {
    var page = document.getElementById("page-player");
    if (!page || !page.classList.contains("active")) return;

    var nameEl = page.querySelector(".player-name");
    var name = nameEl ? String(nameEl.textContent || "").trim() : "";
    if (!name) return;

    /* The profile keeps one marker: the green check on the "Claimed by the
       owner" line, exactly like the reference profile. Leaderboard and card
       name slots still get their own badge below. */
    var claimed = page.querySelector(".pv-claimed");
    var slot = claimed && claimed.querySelector("[data-vname]");
    if (slot && !slot.firstChild && isVerified(name)) slot.innerHTML = badge();
    if (!isVerified(name) && claimed) {
      var stale = claimed.querySelector(".vcheck");
      if (stale) stale.remove();
    }
    var oldNameBadge = page.querySelector(".pv-name-row .vcheck[data-vcheck]");
    if (oldNameBadge) oldNameBadge.remove();

    var rec = recordFor(name);
    if (!rec) return;
    var meta = page.querySelector(".pv-meta");
    if (!meta) {
      if (!claimed) return;
      meta = document.createElement("div");
      meta.className = "pv-meta";
      claimed.insertAdjacentElement("afterend", meta);
    }
    /* tourneys.js already renders the full per-server range block. Only add
       our compact fallback when it is genuinely absent. */
    if (meta.querySelector(".trn-pings-meta")) return;

    var old = meta.querySelector("[data-lb-pings]");
    if (old) old.parentNode.removeChild(old);
    meta.appendChild(pingBlock(rec));
  }

  /* tourneys.js renders flags, main servers and profile ranges from the
     tt1v1_net_v1 mirror. Seed that mirror with the live registry records so
     a fresh browser shows the same ranges the profile lists; newer local
     measurements always win, and a missing country never overwrites one we
     already have. */
  function hydrateLocal(map) {
    if (!map || typeof map !== "object") return;
    var cur;
    try { cur = JSON.parse(localStorage.getItem(NET_KEY) || "{}") || {}; } catch (e) { cur = {}; }
    var changed = false;
    Object.keys(map).forEach(function (key) {
      var rec = map[key];
      if (!rec || !rec.name || !rec.main || !rec.pings) return;
      var name = rec.name;
      var prev = cur[name] || null;
      if (prev && Number(prev.at) > Number(rec.at)) {
        if (!prev.country && rec.country) {
          prev.country = rec.country;
          changed = true;
        }
        return;
      }
      /* The toggle only writes locally; do not let an equally fresh registry
         record undo it on the next page load. A newer server record wins. */
      var localWins = !!prev && Number(prev.at) >= Number(rec.at);
      var next = {
        main: rec.main,
        pings: rec.pings,
        samples: rec.samples || (prev && prev.samples) || {},
        country: rec.country || (prev && prev.country) || "",
        net: (prev && prev.net) || null,
        at: rec.at || (prev && prev.at) || Date.now(),
        flagHidden: localWins
          ? !!(prev && prev.flagHidden)
          : (rec.flagHidden !== undefined ? !!rec.flagHidden : !!(prev && prev.flagHidden))
      };
      if (prev && JSON.stringify(prev) === JSON.stringify(next)) return;
      cur[name] = next;
      changed = true;
    });
    if (!changed) return;
    try { localStorage.setItem(NET_KEY, JSON.stringify(cur)); } catch (e) { /* ignore */ }
  }

  function refreshTourneys() {
    try {
      if (window.Tourneys && typeof window.Tourneys.render === "function") window.Tourneys.render();
    } catch (e) { /* decoration must never break a page */ }
  }

  function syncAppFlag() {
    if (typeof window.lbIsVerified !== "function" || window.lbIsVerified.__lbRegistry) return;
    baseVerified = window.lbIsVerified;
    var fn = function (name) { return isVerified(name); };
    fn.__lbRegistry = true;
    window.lbIsVerified = fn;
  }

  function decorate() {
    try {
      syncAppFlag();
      var sig = "";
      try { sig = localStorage.getItem(CLAIMS_KEY) || ""; } catch (e) { /* ignore */ }
      if (sig && sig !== claimsSig) {
        claimsSig = sig;
        index(pings, ownerList);
      }
      decorateSlots(document);
      decorateProfile();
      maybeSync();
    } catch (e) { /* decoration must never break a page */ }
  }

  function soon() {
    clearTimeout(timer);
    timer = setTimeout(decorate, 60);
  }

  function apply(map, list) {
    pings = fresh(map);
    ownerList = freshOwners(list);
    fetchedAt = Date.now();
    index(pings, ownerList);
    try { claimsSig = localStorage.getItem(CLAIMS_KEY) || ""; } catch (e) { /* ignore */ }
    hydrateLocal(pings);
    decorate();
    refreshTourneys();
  }

  function maybeSync() {
    if (!needsProfiles() || inflight) return;
    if (!tried) { sync(false); return; }
    try {
      if (Number(localStorage.getItem(RETRY_KEY) || 0) > Date.now()) return;
    } catch (e) { /* storage can be blocked */ }
    if (fetchedAt && Date.now() - fetchedAt < CACHE_TTL) return;
    sync(false);
  }

  function sync(force) {
    if (inflight) return;
    tried = true;
    try {
      if (Number(localStorage.getItem(RETRY_KEY) || 0) > Date.now()) return;
    } catch (e) { /* storage can be blocked */ }
    var cached = readCache();
    if (!force && cached && Date.now() - cached.at < CACHE_TTL) {
      apply(cached.pings, cached.owners);
      return;
    }
    inflight = true;
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    var opts = { cache: "no-store", signal: ctrl ? ctrl.signal : undefined };
    var get = function (path) {
      return fetch(API + path + (path.indexOf("?") >= 0 ? "&" : "?") + "cb=" + Date.now(), opts).then(function (r) {
        if (r.status === 503) {
          try { localStorage.setItem(RETRY_KEY, String(Date.now() + 5 * 60 * 1000)); } catch (e) { /* ignore */ }
          return null;
        }
        return r.ok ? r.json() : null;
      }).catch(function () {
        try { localStorage.setItem(RETRY_KEY, String(Date.now() + 5 * 60 * 1000)); } catch (e) { /* ignore */ }
        return null;
      });
    };
    Promise.all([get("/profiles/pings"), get("/profiles/owners")]).then(function (res) {
      var pj = res[0], oj = res[1];
      var livePings = pj && pj.ok && pj.pings && typeof pj.pings === "object" ? pj.pings : null;
      var liveOwners = oj && oj.ok && Array.isArray(oj.owners) ? oj.owners : null;
      if (!livePings && !liveOwners) {
        if (!pings) apply({}, []);
        return;
      }
      if (livePings && liveOwners) {
        try { localStorage.removeItem(RETRY_KEY); } catch (e) { /* ignore */ }
      }
      var map = livePings || pings || {};
      var list = liveOwners || ownerList || [];
      writeCache(map, list);
      apply(map, list);
    }).then(function () {
      clearTimeout(to);
      inflight = false;
    });
  }

  function startObserver() {
    var root = document.getElementById("main") || document.body;
    if (!root || typeof MutationObserver !== "function") return;
    observer = new MutationObserver(soon);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }

  function init() {
    resetOnce();
    lang = pickLang();
    var cached = readCache();
    apply(cached ? cached.pings : {}, cached ? cached.owners : []);
    startObserver();
    if (needsProfiles()) sync(false);
    window.addEventListener("lb-lang", function () {
      lang = pickLang();
      document.querySelectorAll('[data-vcheck="1"]').forEach(function (b) {
        b.title = txt("verified");
        b.setAttribute("aria-label", txt("verified"));
      });
      document.querySelectorAll("[data-lb-pings]").forEach(function (b) { b.remove(); });
      decorate();
      refreshTourneys();
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "visible") return;
      decorate();
      if (needsProfiles() && Date.now() - fetchedAt > CACHE_TTL) sync(false);
    });
  }

  window.lbIdentity = {
    isVerified: isVerified,
    recordFor: recordFor,
    owners: function () { return Object.keys(owners); },
    resetAt: function () { return RESET_AT; },
    refresh: function () { sync(true); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
