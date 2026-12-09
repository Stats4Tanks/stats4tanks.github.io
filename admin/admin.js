/* Staff console. Reads the published build only - it has no sheet key and no
   publish right, by design. */
(function () {
  "use strict";

  var main = document.querySelector(".tadm-main");
  var admin = window.lbAdmin;

  if (!admin) return;

  var pristineNodes = main ? Array.prototype.slice.call(main.childNodes) : [];
  var booted = false;

  /* The gate can open on this page without a reload: keep the markup, then
     paint it back the moment the console is unlocked. */
  window.lbAdminBoot = function () {
    if (booted) return;
    if (main && pristineNodes.length) {
      main.textContent = "";
      main.append.apply(main, pristineNodes);
    }
    boot();
  };

  if (!admin.isAuthed()) {
    if (main) {
      main.innerHTML =
        '<p class="tadm-kick">Restricted</p>' +
        '<h1>Locked</h1>' +
        '<p class="tadm-lede">This console needs the staff password. Type <code>admin</code> in the browser console, or use the button below.</p>' +
        '<p style="margin-top:18px"><button type="button" class="tadm-btn" id="tadm-unlock">Enter password</button></p>';
      document.getElementById("tadm-unlock").addEventListener("click", function () { admin.open(); });
    }
    admin.open();
    return;
  }

  boot();

  function boot() {
    if (booted) return;
    booted = true;

  var D = window.LB_DATA || {};
  var players = Array.isArray(D.players) ? D.players : [];
  var qualified = Array.isArray(D.qualified) ? D.qualified : [];
  var matches = Array.isArray(D.matches) ? D.matches : [];
  var aliases = D.aliases && typeof D.aliases === "object" ? D.aliases : null;

  function num(n) {
    return Number.isFinite(n) ? n.toLocaleString("en-GB") : "\u2014";
  }

  function day(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return Number.isFinite(d.getTime()) ? d : null;
  }

  function fmtDate(d) {
    try {
      return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(d);
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function ageText(ms) {
    var h = ms / 3600000;
    if (h < 1) return "under an hour ago";
    if (h < 36) return Math.round(h) + "h ago";
    return Math.round(h / 24) + "d ago";
  }

  var generated = day(D.generated);
  var stale = false;
  var lastSyncText = "\u2014";
  var lastSyncNote = "no generated date";
  if (generated) {
    var age = Date.now() - generated.getTime();
    stale = age > 36 * 3600000;
    lastSyncText = ageText(age);
    lastSyncNote = fmtDate(generated);
  }

  var provisional = players.filter(function (p) { return p && p.provisional; }).length;

  var tiles = [
    { label: "Last sync", value: lastSyncText, note: lastSyncNote, stale: stale },
    { label: "Matches", value: num(matches.length), note: "archive rows" },
    { label: "Players", value: num(players.length), note: "in the data build" },
    { label: "Qualified", value: num(qualified.length), note: "on the ranked board" },
    { label: "Provisional", value: num(provisional), note: "under the 5 / 3 rule" }
  ];

  var kpis = document.getElementById("tadm-kpis");
  tiles.forEach(function (t) {
    var el = document.createElement("div");
    el.className = "tadm-kpi" + (t.stale ? " stale" : "");
    var s = document.createElement("span");
    s.textContent = t.label;
    var b = document.createElement("b");
    b.textContent = t.value;
    var em = document.createElement("em");
    em.textContent = t.note;
    el.append(s, b, em);
    kpis.appendChild(el);
  });

  function lower(s) {
    return String(s == null ? "" : s).trim().toLowerCase();
  }

  function duplicates(list) {
    var seen = Object.create(null);
    var out = [];
    list.forEach(function (p) {
      var k = lower(p && p.name);
      if (!k) return;
      if (seen[k]) out.push(k);
      else seen[k] = 1;
    });
    return Array.from(new Set(out));
  }

  var names = new Set(players.map(function (p) { return lower(p.name); }));
  var checks = [];

  (function namesCheck() {
    var dup = duplicates(players).concat(duplicates(qualified));
    dup = Array.from(new Set(dup));
    checks.push({
      label: "Player names",
      level: dup.length ? "bad" : "ok",
      detail: dup.length ? dup.length + " repeated name" + (dup.length === 1 ? "" : "s") + ": " + dup.slice(0, 4).join(", ") : "No duplicate names in the players or qualified lists.",
      count: dup.length ? String(dup.length) : "OK"
    });
  })();

  (function ratingsCheck() {
    var bad = [];
    players.forEach(function (p) {
      if (!p) return;
      var r = Number(p.rating), g = Number(p.glicko), rd = Number(p.rd);
      if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(rd) || rd <= 0 || rd > 260) bad.push(p.name);
    });
    checks.push({
      label: "Ratings",
      level: bad.length ? "bad" : "ok",
      detail: bad.length ? "Missing or out-of-range rating/RD on " + bad.length + " player" + (bad.length === 1 ? "" : "s") + ": " + bad.slice(0, 4).join(", ") : "Every player carries a finite rating, Glicko value and a sane RD.",
      count: bad.length ? String(bad.length) : "OK"
    });
  })();

  (function matchesCheck() {
    var bad = 0, future = 0, known = names;
    var tomorrow = Date.now() + 86400000;
    var limited = matches.slice(0, 20000);
    limited.forEach(function (m) {
      if (!m) { bad++; return; }
      var a = String(m.a || ""), b = String(m.b || "");
      var sa = Number(m.sa), sb = Number(m.sb);
      if (!a || !b || a === b) { bad++; return; }
      if (!Number.isFinite(sa) || !Number.isFinite(sb) || sa < 0 || sb < 0) { bad++; return; }
      if (!known.has(lower(a)) || !known.has(lower(b))) bad++;
      if (m.date) {
        var d = day(m.date);
        if (!d || d.getTime() > tomorrow) future++;
      }
    });
    var level = bad ? "bad" : future ? "warn" : "ok";
    checks.push({
      label: "Match log",
      level: level,
      detail: bad || future
        ? [bad ? bad + " row" + (bad === 1 ? "" : "s") + " with a missing side, unknown player or invalid score" : "", future ? future + " row" + (future === 1 ? "" : "s") + " dated in the future" : ""].filter(Boolean).join("; ") + "."
        : "All " + num(matches.length) + " rows have both players, recorded scores and known names.",
      count: bad || future ? String(bad + future) : "OK"
    });
  })();

  (function qualifiedCheck() {
    var missing = qualified.filter(function (p) { return p && !names.has(lower(p.name)); }).map(function (p) { return p.name; });
    checks.push({
      label: "Qualified list",
      level: missing.length ? "bad" : "ok",
      detail: missing.length ? missing.length + " ranked name" + (missing.length === 1 ? "" : "s") + " missing from the player table: " + missing.slice(0, 4).join(", ") : "Every ranked name exists in the player table.",
      count: missing.length ? String(missing.length) : "OK"
    });
  })();

  (function activityCheck() {
    var missing = players.filter(function (p) { return p && Number(p.matches) > 0 && !p.lastMatch; }).map(function (p) { return p.name; });
    checks.push({
      label: "Last match dates",
      level: missing.length ? "warn" : "ok",
      detail: missing.length ? missing.length + " active player" + (missing.length === 1 ? "" : "s") + " without a lastMatch date: " + missing.slice(0, 4).join(", ") : "Every active player has a last match date.",
      count: missing.length ? String(missing.length) : "OK"
    });
  })();

  if (aliases) {
    (function aliasCheck() {
      var unknown = [];
      var aliasKeys = new Set(Object.keys(aliases).map(lower));
      Object.keys(aliases).forEach(function (k) {
        var target = aliases[k];
        var list = Array.isArray(target) ? target : [target];
        list.forEach(function (t) {
          if (t && !names.has(lower(t)) && !aliasKeys.has(lower(t))) unknown.push(k + " \u2192 " + t);
        });
      });
      checks.push({
        label: "Aliases",
        level: unknown.length ? "warn" : "ok",
        detail: unknown.length ? unknown.length + " alias target" + (unknown.length === 1 ? "" : "s") + " not in the player table: " + unknown.slice(0, 3).join(", ") : "Every alias points at a known player.",
        count: unknown.length ? String(unknown.length) : "OK"
      });
    })();
  }

  var badCount = checks.filter(function (c) { return c.level === "bad"; }).length;
  var warnCount = checks.filter(function (c) { return c.level === "warn"; }).length;

  var sum = document.getElementById("tadm-check-sum");
  sum.textContent = badCount ? badCount + " failing" : warnCount ? warnCount + " warning" + (warnCount === 1 ? "" : "s") : "All clear";
  sum.className = "tadm-pill " + (badCount ? "bad" : warnCount ? "warn" : "ok");

  var list = document.getElementById("tadm-checks");
  checks.forEach(function (c) {
    var row = document.createElement("div");
    row.className = "tadm-check " + c.level;
    var dot = document.createElement("span");
    dot.className = "tadm-dot";
    var body = document.createElement("div");
    var b = document.createElement("b");
    b.textContent = c.label;
    var p = document.createElement("p");
    p.textContent = c.detail;
    body.append(b, p);
    var count = document.createElement("span");
    count.className = "tadm-count";
    count.textContent = c.count;
    row.append(dot, body, count);
    list.appendChild(row);
  });

  var msg = document.getElementById("tadm-toolmsg");
  function say(text, kind) {
    msg.textContent = text;
    msg.className = "tadm-hint" + (kind ? " " + kind : "");
  }

  function report() {
    return {
      generated: D.generated || null,
      matches: matches.length,
      players: players.length,
      qualified: qualified.length,
      provisional: provisional,
      checks: checks.map(function (c) { return { check: c.label, level: c.level, detail: c.detail }; }),
      url: location.href,
      at: new Date().toISOString()
    };
  }

  document.getElementById("tadm-copy").addEventListener("click", function () {
    var text = JSON.stringify(report(), null, 2);
    function done() { say("Diagnostics copied to the clipboard.", "ok"); }
    function fail() { say("Clipboard blocked — copy from the console instead.", "bad"); console.log(text); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fail);
    } else {
      fail();
    }
  });

  document.getElementById("tadm-refresh").addEventListener("click", function () {
    location.reload();
  });

  document.getElementById("tadm-clear").addEventListener("click", function () {
    var btn = this;
    btn.disabled = true;
    say("Clearing this browser's cache\u2026");
    var jobs = [];
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) {
        return Promise.all(rs.map(function (r) { return r.unregister(); }));
      }));
    }
    if (window.caches) {
      jobs.push(caches.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) { return caches.delete(k); }));
      }));
    }
    Promise.all(jobs).then(function () {
      say("Cache cleared. Reloading\u2026", "ok");
      setTimeout(function () { location.reload(); }, 350);
    }).catch(function () {
      btn.disabled = false;
      say("Could not clear the cache in this browser.", "bad");
    });
  });

  document.getElementById("tadm-out").addEventListener("click", function () {
    admin.revoke();
    location.assign("/");
  });

  /* ------------------------------------------------------------------ *
   * Tabs
   * ------------------------------------------------------------------ */

  var tabButtons = Array.prototype.slice.call(document.querySelectorAll("[data-tadm-tab]"));
  var tabPanes = Array.prototype.slice.call(document.querySelectorAll("[data-tadm-pane]"));
  var currentTab = "overview";

  function showTab(name) {
    currentTab = name === "feedback" ? "feedback" : "overview";
    tabButtons.forEach(function (b) {
      var on = b.getAttribute("data-tadm-tab") === currentTab;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
    });
    tabPanes.forEach(function (p) {
      p.hidden = p.getAttribute("data-tadm-pane") !== currentTab;
    });
    if (currentTab === "feedback") {
      loadFeedback();
      startFbTimer();
    } else {
      stopFbTimer();
    }
    try {
      /* <base href="/"> makes a bare "#feedback" resolve to the site root, not
         this page, so always build the address from the console path. */
      var here = location.pathname + location.search;
      if (currentTab === "feedback" && location.hash !== "#feedback") history.replaceState(null, "", here + "#feedback");
      if (currentTab === "overview" && location.hash === "#feedback") history.replaceState(null, "", here);
    } catch (e) { /* ignore */ }
  }

  tabButtons.forEach(function (b) {
    b.addEventListener("click", function () { showTab(b.getAttribute("data-tadm-tab")); });
  });

  /* ------------------------------------------------------------------ *
   * Feedback inbox
   * ------------------------------------------------------------------ */

  var C = window.lbCommunity;
  var fb = {
    tickets: [],
    counts: { open: 0, answered: 0, resolved: 0, total: 0 },
    filter: "all",
    selected: null,
    search: "",
    loading: false,
    loadGen: 0,
    timer: 0
  };

  var fbList = document.getElementById("tadm-fb-list");
  var fbDetail = document.getElementById("tadm-fb-detail");
  var fbGate = document.getElementById("tadm-fb-notice");
  var fbShell = document.getElementById("tadm-fb-shell");
  var fbStatus = document.getElementById("tadm-fb-status");
  var fbBadge = document.getElementById("tadm-fb-badge");
  var fbCount = document.getElementById("tadm-fb-count");
  var fbNoticeTitle = document.getElementById("tadm-fb-noticetitle");
  var fbNoticeMsg = document.getElementById("tadm-fb-noticemsg");
  var fbRetry = document.getElementById("tadm-fb-retry");
  var fbRelock = document.getElementById("tadm-fb-relock");
  var fbKeyRow = document.getElementById("tadm-fb-keyrow");
  var fbKeyInput = document.getElementById("tadm-fb-key");
  var fbKeyConnect = document.getElementById("tadm-fb-keyconnect");
  var fbKeyMsg = document.getElementById("tadm-fb-keymsg");

  function fbSay(text, kind) {
    fbStatus.textContent = text || "";
    fbStatus.className = "tadm-hint" + (kind ? " " + kind : "");
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function fmtTs(ts) {
    var d = new Date(Number(ts));
    if (!Number.isFinite(d.getTime())) return "\u2014";
    try {
      return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
    } catch (e) {
      return d.toISOString().slice(0, 16).replace("T", " ");
    }
  }

  function ago(ts) {
    var d = Date.now() - Number(ts);
    if (!Number.isFinite(d) || d < 0) return "now";
    if (d < 60000) return "just now";
    if (d < 3600000) return Math.floor(d / 60000) + "m ago";
    if (d < 86400000) return Math.floor(d / 3600000) + "h ago";
    return Math.floor(d / 86400000) + "d ago";
  }

  function statusOf(t) {
    if (t.resolved) return "resolved";
    return t.replies && t.replies.length ? "answered" : "open";
  }

  function statusLabel(t) {
    var s = statusOf(t);
    return s === "resolved" ? "Resolved" : s === "answered" ? "Answered" : "Needs reply";
  }

  function showNotice(title, reason, canRetry, canRelock, canKey) {
    if (!fbGate) return;
    fbGate.hidden = false;
    if (fbShell) fbShell.hidden = true;
    if (fbNoticeTitle) fbNoticeTitle.textContent = title || "Inbox not connected";
    if (fbNoticeMsg) fbNoticeMsg.textContent = reason || "";
    if (fbRetry) fbRetry.hidden = !canRetry;
    if (fbRelock) fbRelock.hidden = typeof canRelock === "boolean" ? !canRelock : !canRetry;
    showKeyRow(!!canKey);
  }

  function hideNotice() {
    if (fbGate) fbGate.hidden = true;
    if (fbShell) fbShell.hidden = false;
    showKeyRow(false);
  }

  function showKeyRow(show) {
    if (!fbKeyRow) return;
    fbKeyRow.hidden = !show;
    if (!show) {
      if (fbKeyInput) fbKeyInput.value = "";
      if (fbKeyMsg) fbKeyMsg.textContent = "";
    }
  }

  function connectWithKey() {
    if (!C || !fbKeyInput) return;
    var key = fbKeyInput.value.trim();
    if (!key) {
      if (fbKeyMsg) fbKeyMsg.textContent = "Enter the feedback key first.";
      fbKeyInput.focus();
      return;
    }
    if (fbKeyConnect) fbKeyConnect.disabled = true;
    if (fbKeyMsg) fbKeyMsg.textContent = "Checking\u2026";
    C.adminLogin(key, 14000).then(function (ok) {
      if (ok) {
        fbKeyInput.value = "";
        hideNotice();
        loadFeedback();
        return;
      }
      if (fbKeyMsg) fbKeyMsg.textContent = "That key was rejected. Use the Cloudflare WORKER_SECRET or COMMUNITY_ADMIN_KEY.";
    }).catch(function (e) {
      if (fbKeyMsg) {
        fbKeyMsg.textContent = e && e.status === 503
          ? "The Worker has no feedback key. Add COMMUNITY_ADMIN_KEY or WORKER_SECRET in Cloudflare and deploy."
          : "Could not reach the feedback service. Check the connection and try again.";
      }
    }).finally(function () {
      if (fbKeyConnect) fbKeyConnect.disabled = false;
    });
  }

  function setCounts(c) {
    fb.counts = c || fb.counts;
    var map = { open: "tadm-fb-n-open", answered: "tadm-fb-n-answered", resolved: "tadm-fb-n-resolved", all: "tadm-fb-n-all" };
    Object.keys(map).forEach(function (k) {
      var n = k === "all" ? fb.counts.total || 0 : fb.counts[k] || 0;
      var elx = document.getElementById(map[k]);
      if (elx) elx.textContent = String(n);
    });
    if (fbBadge) {
      fbBadge.hidden = !fb.counts.open;
      fbBadge.textContent = String(fb.counts.open || 0);
    }
    if (fbCount) fbCount.textContent = (fb.counts.open || 0) + " need reply";
  }

  function connectInbox() {
    if (!admin.isAuthed()) return Promise.resolve(false);
    showNotice("Connecting the inbox", "Using the password you just entered. This takes a moment\u2026", false);
    var p = typeof window.lbAdminReconnect === "function" ? window.lbAdminReconnect() : null;
    return Promise.resolve(p).then(function (ok) {
      return !!(ok || (C && C.adminToken()));
    }, function () {
      return !!(C && C.adminToken());
    });
  }

  /* A 401 from a request made with an older token is not an expiry: another
     token may already have replaced it. Only ask for a new sign-in when no
     usable token is left. */
  function handle401(e, action) {
    if (!e || e.status !== 401) return false;
    if (C && C.adminToken()) {
      if (action !== "list") fbSay("The inbox session refreshed. Try that again.", "bad");
      setTimeout(loadFeedback, 0);
    } else {
              showNotice("Session expired", "The feedback session has ended. Sign in again with the staff password, or enter the Cloudflare feedback key below.", false, true, true);
    }
    return true;
  }

  function loadFeedback() {
    if (!C) {
      showNotice("Feedback unavailable", "The feedback client did not load. Reload the page and try again.", false);
      return;
    }
    if (fb.loading) return;
    fb.loading = true;
    var gen = ++fb.loadGen;
    var ready = C.adminToken() ? Promise.resolve(true) : connectInbox();
    ready.then(function (ok) {
      if (gen !== fb.loadGen) return;
      if (!ok) {
        showNotice("Inbox not connected", "The console is unlocked, but the feedback service did not issue a token. Sign in again with the staff password, or enter the Cloudflare feedback key below.", true, true, true);
        return;
      }
      hideNotice();
      fbSay("Loading feedback\u2026");
      return C.adminApi("/feedback/admin/list", {}).then(function (d) {
        if (gen !== fb.loadGen) return;
        hideNotice();
        fb.tickets = Array.isArray(d.tickets) ? d.tickets : [];
        setCounts(d.counts || {});
        if (fb.selected) {
          var still = fb.tickets.filter(function (t) { return t.id === fb.selected.id; })[0];
          fb.selected = still || null;
        }
        if (!fb.selected && fb.tickets.length) {
          var first = filtered()[0];
          if (first) fb.selected = first;
        }
        renderFbList();
        renderFbDetail();
        fbSay(fb.tickets.length ? "" : "No feedback has been sent yet.");
      }).catch(function (e) {
        if (gen !== fb.loadGen) return;
        if (handle401(e, "list")) return;
        if (e && e.status === 503) {
          showNotice("Inbox unavailable", "The feedback Worker has no key configured. Add COMMUNITY_ADMIN_KEY or WORKER_SECRET in Cloudflare, then enter that key below.", false, false, true);
        } else if (!e || !e.status) {
          showNotice("Inbox offline", "Could not reach the feedback service. Check the connection, then try again.", true);
        } else {
          showNotice("Inbox error", "Could not load feedback (" + (e.message || "error") + "). Try again.", true, false, true);
        }
      });
    }).catch(function (e) {
      if (gen !== fb.loadGen) return;
      showNotice("Inbox error", "Could not open the inbox (" + (e && e.message ? e.message : "error") + "). Try again.", true);
    }).finally(function () {
      if (gen === fb.loadGen) fb.loading = false;
    });
  }

  function filtered() {
    var q = fb.search.toLowerCase();
    return fb.tickets.filter(function (t) {
      if (fb.filter !== "all" && statusOf(t) !== fb.filter) return false;
      if (!q) return true;
      return (t.id + " " + (t.name || "") + " " + (t.contact || "") + " " + (t.message || "")).toLowerCase().indexOf(q) >= 0;
    });
  }

  function renderFbList() {
    if (!fbList) return;
    fbList.textContent = "";
    var items = filtered();
    if (!items.length) {
      var empty = el("div", "tadm-fb-empty");
      empty.appendChild(el("b", null, fb.search ? "No matching tickets" : fb.filter === "open" ? "Nothing waiting" : "Nothing here"));
      empty.appendChild(el("p", null, fb.search ? "Try a different ticket, name or word." : "New feedback will appear here."));
      fbList.appendChild(empty);
      return;
    }
    items.forEach(function (t) {
      var s = statusOf(t);
      var item = document.createElement("button");
      item.type = "button";
      item.className = "tadm-fb-item status-" + s + (fb.selected && fb.selected.id === t.id ? " on" : "");
      item.setAttribute("data-id", t.id);

      var top = el("div", "tadm-fb-item-top");
      var dot = el("i", "tadm-fb-dot");
      var who = el("b", null, t.name || "Anonymous");
      var time = el("time", null, ago(t.ts));
      top.append(dot, who, time);

      var meta = el("div", "tadm-fb-item-meta");
      meta.appendChild(el("span", null, t.id));
      meta.appendChild(el("span", "tadm-fb-state " + s, statusLabel(t)));

      var preview = el("p", null, String(t.message || "").replace(/\s+/g, " ").slice(0, 106));
      item.append(top, meta, preview);
      item.addEventListener("click", function () {
        fb.selected = t;
        renderFbList();
        renderFbDetail();
      });
      fbList.appendChild(item);
    });
  }

  function replyThread(t) {
    var wrap = el("div", "tadm-fb-thread");
    var list = Array.isArray(t.replies) ? t.replies.slice() : [];
    if (!list.length) {
      wrap.appendChild(el("p", "tadm-fb-noreply", "No reply sent yet."));
      return wrap;
    }
    list.sort(function (a, b) { return Number(a.ts) - Number(b.ts); });
    list.forEach(function (r) {
      var box = el("div", "tadm-fb-reply");
      var head = el("div", "tadm-fb-reply-head");
      head.appendChild(el("b", null, "Team"));
      head.appendChild(el("time", null, fmtTs(r.ts)));
      var p = el("p", null, String(r.text || ""));
      box.append(head, p);
      wrap.appendChild(box);
    });
    return wrap;
  }

  function renderFbDetail() {
    if (!fbDetail) return;
    fbDetail.textContent = "";
    var t = fb.selected;
    if (!t) {
      var empty = el("div", "tadm-fb-detail-empty");
      empty.appendChild(el("b", null, "Select a ticket"));
      empty.appendChild(el("p", null, "The full message and the reply box appear here."));
      fbDetail.appendChild(empty);
      return;
    }
    var s = statusOf(t);

    var head = el("div", "tadm-fb-dhead");
    var title = el("div", "tadm-fb-dtitle");
    title.appendChild(el("b", null, t.name || "Anonymous"));
    title.appendChild(el("span", "tadm-fb-state " + s, statusLabel(t)));
    var idLine = el("div", "tadm-fb-did");
    idLine.appendChild(el("span", null, t.id));
    var copy = el("button", "tadm-fb-copy", "Copy code");
    copy.type = "button";
    copy.addEventListener("click", function () {
      function done() { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy code"; }, 1400); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.id).then(done).catch(done);
      else done();
    });
    idLine.appendChild(copy);
    head.append(title, idLine);

    var meta = el("div", "tadm-fb-meta");
    [
      ["Received", fmtTs(t.ts)],
      ["Contact", t.contact || "not given"],
      ["Page", t.page || "unknown"],
      ["Replies", String((t.replies || []).length)]
    ].forEach(function (row) {
      var cell = el("div", "tadm-fb-metacell");
      cell.appendChild(el("span", null, row[0]));
      cell.appendChild(el("b", null, row[1]));
      meta.appendChild(cell);
    });

    var message = el("div", "tadm-fb-message");
    message.appendChild(el("span", "tadm-fb-k", "Message"));
    message.appendChild(el("p", null, String(t.message || "")));

    var thread = replyThread(t);

    var form = el("div", "tadm-fb-replybox");
    var ta = document.createElement("textarea");
    ta.rows = 4;
    ta.maxLength = 1500;
    ta.placeholder = "Write a reply to " + (t.name || "this player") + "\u2026";
    ta.setAttribute("aria-label", "Reply to " + t.id);
    var actions = el("div", "tadm-fb-actions");
    var send = el("button", "tadm-btn", "Send reply");
    send.type = "button";
    var sendResolve = el("button", "tadm-btn ghost", "Reply & resolve");
    sendResolve.type = "button";
    var stateBtn = el("button", "tadm-btn ghost", t.resolved ? "Reopen" : "Resolve");
    stateBtn.type = "button";
    actions.append(send, sendResolve, stateBtn);
    form.append(ta, actions);

    function refreshLocal(updated) {
      fb.tickets = fb.tickets.map(function (x) { return x.id === updated.id ? updated : x; });
      fb.selected = updated;
      var c = { open: 0, answered: 0, resolved: 0, total: fb.tickets.length };
      fb.tickets.forEach(function (x) { c[statusOf(x)]++; });
      setCounts(c);
      renderFbList();
      renderFbDetail();
    }

    function sendReply(resolve) {
      var text = ta.value.trim();
      if (text.length < 2) { ta.focus(); fbSay("Write a reply first.", "bad"); return; }
      send.disabled = true;
      sendResolve.disabled = true;
      fbSay("Sending reply\u2026");
      C.adminApi("/feedback/admin/reply", { id: t.id, text: text, resolve: !!resolve }).then(function (d) {
        if (d && d.ticket) {
          refreshLocal(d.ticket);
          fbSay("Reply sent to " + t.id + ".", "ok");
        }
      }).catch(function (e) {
        if (handle401(e, "reply")) return;
        fbSay("Could not send the reply.", "bad");
      }).finally(function () {
        send.disabled = false;
        sendResolve.disabled = false;
      });
    }

    send.addEventListener("click", function () { sendReply(false); });
    sendResolve.addEventListener("click", function () { sendReply(true); });
    stateBtn.addEventListener("click", function () {
      stateBtn.disabled = true;
      C.adminApi("/feedback/admin/state", { id: t.id, resolved: !t.resolved }).then(function (d) {
        if (d && d.ticket) {
          refreshLocal(d.ticket);
          fbSay(d.ticket.resolved ? "Ticket resolved." : "Ticket reopened.", "ok");
        }
      }).catch(function (e) {
        if (!handle401(e, "state")) fbSay("Could not update the ticket.", "bad");
        stateBtn.disabled = false;
      });
    });

    fbDetail.append(head, meta, message, thread, form);
  }

  function startFbTimer() {
    stopFbTimer();
    fb.timer = setInterval(function () {
      if (currentTab === "feedback" && !document.hidden && C && C.adminToken() && !fb.loading) loadFeedback();
    }, 30000);
  }

  function stopFbTimer() {
    clearInterval(fb.timer);
    fb.timer = 0;
  }

  if (fbRetry) {
    fbRetry.addEventListener("click", function () {
      fb.loadGen++;
      fb.loading = false;
      loadFeedback();
    });
  }
  if (fbRelock) {
    fbRelock.addEventListener("click", function () {
      fb.loadGen++;
      fb.loading = false;
      admin.revoke();
      admin.open();
    });
  }
  if (fbKeyConnect) {
    fbKeyConnect.addEventListener("click", connectWithKey);
  }
  if (fbKeyInput) {
    fbKeyInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        connectWithKey();
      }
    });
  }

  document.addEventListener("lb-admin-unlocked", function () {
    if (currentTab !== "feedback") return;
    fb.loadGen++;
    fb.loading = false;
    loadFeedback();
  });

  if (document.getElementById("tadm-fb-refresh")) {
    document.getElementById("tadm-fb-refresh").addEventListener("click", function () { loadFeedback(); });
  }
  if (document.getElementById("tadm-fb-search")) {
    document.getElementById("tadm-fb-search").addEventListener("input", function () {
      fb.search = this.value.trim();
      renderFbList();
    });
  }
  function syncFilters() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-fb-filter]"), function (x) {
      var on = x.getAttribute("data-fb-filter") === fb.filter;
      x.classList.toggle("on", on);
      x.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-fb-filter]"), function (b) {
    b.addEventListener("click", function () {
      fb.filter = b.getAttribute("data-fb-filter");
      syncFilters();
      var first = filtered()[0];
      fb.selected = first || null;
      renderFbList();
      renderFbDetail();
    });
  });
  syncFilters();

  if (/^#feedback$/.test(location.hash)) showTab("feedback");
  window.addEventListener("hashchange", function () {
    if (/^#feedback$/.test(location.hash)) showTab("feedback");
    else if (currentTab === "feedback") showTab("overview");
  });
  }
})();
