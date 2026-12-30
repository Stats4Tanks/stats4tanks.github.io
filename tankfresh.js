/*! TierStats tank freshness guard (c) 2026 Stats4Tanks. Always render the live TankTrouble skin. */
(function () {
  "use strict";
  if (window.__lbTankFreshGuard) return;
  window.__lbTankFreshGuard = true;
  var localHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:";
  var API = (localHost ? "http://127.0.0.1:8787" : "https://tierstats-publish.tierstats.workers.dev") + "/availability/tank";
  var TTL = 15000;
  var cache = new Map();
  var queue = [];
  var active = 0;
  var MAX = 6;

  function norm(name) { return String(name || "").trim().toLowerCase(); }
  function realName(name) {
    var want = norm(name);
    var tanks = window.LB_TANKS || {};
    var keys = Object.keys(tanks);
    for (var i = 0; i < keys.length; i++) if (keys[i].toLowerCase() === want) return keys[i];
    var snap = window.LB_TANKS_SNAPSHOT || {};
    keys = Object.keys(snap);
    for (var j = 0; j < keys.length; j++) if (keys[j].toLowerCase() === want) return keys[j];
    return String(name || "");
  }
  function apply(name, tank) {
    if (!tank) return;
    var key = realName(name);
    var now = Date.now();
    window.LB_TANKS = window.LB_TANKS || {};
    window.LB_TANKS[key] = Object.assign({}, window.LB_TANKS[key] || {}, tank, { __liveAt: now });
    try { if (typeof window.lbTankRemember === "function") window.lbTankRemember(key, tank); } catch (e) {}
    try { if (typeof window.lbTankFreshMark === "function") window.lbTankFreshMark([key]); } catch (e) {}
    try {
      document.querySelectorAll("canvas[data-tank-name]").forEach(function (c) {
        if (norm(c.dataset.tankName) !== norm(key)) return;
        if (!c.isConnected || !window.TankRender) return;
        var t = window.LB_TANKS[c.dataset.tankName] || window.LB_TANKS[key] || tank;
        if (c.dataset.tankClean === "1") t = Object.assign({}, t, { barrelAccessory: "0" });
        try {
          Promise.resolve(window.TankRender.render(c, t, c.dataset.tankSize || c.dataset.sxSize || "small")).then(function (ok) {
            if (ok !== false && c.parentElement) {
              c.parentElement.classList.remove("tank-wait");
              c.parentElement.classList.add("art-live");
            }
          }).catch(function () {});
        } catch (e) {}
      });
    } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("lb:tankfresh", { detail: { name: key, tank: tank } })); } catch (e) {}
  }
  function pump() {
    while (active < MAX && queue.length) {
      var job = queue.shift();
      active++;
      (function (job) {
        var ctrl = null, timer = 0;
        try { ctrl = new AbortController(); timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 4000); } catch (e) {}
        fetch(API + "?name=" + encodeURIComponent(job.name) + "&fresh=1", { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) {
            var tank = j && j.ok && j.tank ? j.tank : null;
            job.rec.tank = tank;
            if (tank) apply(job.name, tank);
            else if (cache.get(job.rec.key) === job.rec) cache.delete(job.rec.key);
            job.resolve(tank);
          })
          .catch(function () { job.resolve(null); })
          .then(function () {
            if (timer) clearTimeout(timer);
            active--;
            pump();
          });
      })(job);
    }
  }
  function fetchFresh(name) {
    var key = norm(name);
    if (!key) return Promise.resolve(null);
    var rec = cache.get(key);
    if (rec && Date.now() - rec.ts < TTL) return rec.p;
    var resolveFn;
    var p = new Promise(function (res) { resolveFn = res; });
    rec = { ts: Date.now(), p: p, tank: null, key: key };
    cache.set(key, rec);
    queue.push({ name: realName(name), rec: rec, resolve: resolveFn });
    pump();
    return p;
  }
  window.lbTankFreshFetch = fetchFresh;

  // Patch lbTankFor: every lookup requests a fresh tank and returns the freshest available now.
  var origFor = window.lbTankFor;
  window.lbTankFor = function (name) {
    var key = norm(name);
    if (key) fetchFresh(name);
    var v = null;
    try { v = origFor ? origFor(name) : null; } catch (e) {}
    var live = null;
    var tanks = window.LB_TANKS || {};
    var keys = Object.keys(tanks);
    for (var i = 0; i < keys.length; i++) if (keys[i].toLowerCase() === key) { live = tanks[keys[i]]; break; }
    if (live && live.__liveAt) return Object.assign({}, v || {}, live);
    return v || live || null;
  };

  // Patch lbTankWant: kick off the fresh request immediately, then let the app queue stats too.
  var origWant = window.lbTankWant;
  window.lbTankWant = function (name) {
    if (name) fetchFresh(name);
    try { if (origWant) origWant(name); } catch (e) {}
  };

  // Patch lbTankWhenFresh: resolve only when the live lookup finishes (or after a short fallback timeout).
  var origWhenFresh = window.lbTankWhenFresh;
  window.lbTankWhenFresh = function (name, cb, timeout) {
    var done = false;
    var timer = setTimeout(finish, Math.max(900, Math.min(Number(timeout) || 2200, 2600)));
    function finish() { if (done) return; done = true; clearTimeout(timer); try { cb(); } catch (e) {} }
    fetchFresh(name).then(function (tank) {
      if (tank) { apply(name, tank); finish(); }
      else finish();
    });
  };

  // Catch canvases inserted after load (profile, cards, availability, presence, verify, alt popup).
  try {
    var mo = new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (!m.addedNodes) return;
        m.addedNodes.forEach(function (n) {
          if (!n || n.nodeType !== 1) return;
          if (n.matches && n.matches("canvas[data-tank-name]")) fetchFresh(n.dataset.tankName);
          if (n.querySelectorAll) n.querySelectorAll("canvas[data-tank-name]").forEach(function (c) { fetchFresh(c.dataset.tankName); });
        });
      });
    });
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
  } catch (e) {}

  // Fetch fresh tanks for anything already on the page.
  function scan() {
    try { document.querySelectorAll("canvas[data-tank-name]").forEach(function (c) { fetchFresh(c.dataset.tankName); }); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan, { once: true });
  else scan();
  setTimeout(scan, 600);
})();
