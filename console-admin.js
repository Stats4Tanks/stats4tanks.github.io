/* TierStats staff gate.
   A local lock for the admin console, and nothing more: no password is stored
   here, only a salted PBKDF2 verifier, and the console it opens holds no sheet
   key or publish right. Real authority stays with the Sheet and the Worker. */
(function () {
  "use strict";

  /* The local preview backend checks this same public verifier so the console
     and the inbox can share one password. Keep these three values in sync
     with server/community-server.mjs. */
  var SALT = "Rxc/tTQ/Rh35xS/X6aZe/A==";
  var HASH = "fw8/fluySpjkaSNnFyq8a92a14HyyqEaLACAkEQ5d7Q=";
  var ROUNDS = 600000;
  var SESSION_KEY = "tt1v1_admin_session";
  var FAIL_KEY = "tt1v1_admin_fails";
  var TTL = 8 * 60 * 60 * 1000;
  var COOLDOWN = [0, 0, 0, 0, 0, 30000, 60000, 120000, 300000, 600000, 1800000];

  function b64(s) {
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function same(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    var d = 0;
    for (var i = 0; i < a.length; i++) d |= a[i] ^ b[i];
    return d === 0;
  }

  async function derive(pw) {
    var key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    var bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: b64(SALT), iterations: ROUNDS, hash: "SHA-256" },
      key,
      256
    );
    return new Uint8Array(bits);
  }

  function authed() {
    try {
      var s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      return !!(s && s.exp > Date.now());
    } catch (e) {
      return false;
    }
  }

  function grant() {
    var t = new Uint8Array(16);
    crypto.getRandomValues(t);
    var tok = Array.prototype.map.call(t, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ exp: Date.now() + TTL, tok: tok }));
    } catch (e) { /* private mode: the gate still works for this page */ }
  }

  function revoke() {
    lastPassword = "";
    lastPasswordAt = 0;
    pendingLogin = null;
    pendingPassword = "";
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    try { if (window.lbCommunity && window.lbCommunity.adminLogout) window.lbCommunity.adminLogout(); } catch (e) {}
  }

  /* The console password is also the feedback password. Keep it in memory for
     this page only, long enough to retry a slow inbox connection; it is never
     written to storage. */
  var lastPassword = "";
  var lastPasswordAt = 0;
  var pendingLogin = null;
  var pendingPassword = "";

  function login(pw, timeout) {
    if (!pw || !window.lbCommunity || typeof window.lbCommunity.adminLogin !== "function") {
      return Promise.resolve(null);
    }
    if (pendingLogin) {
      if (pw === pendingPassword) return pendingLogin;
      /* A second unlock always gets its own attempt, in order, rather than
         reusing a slow request made with the previous password. */
      return pendingLogin.then(function () { return login(pw, timeout); }, function () { return login(pw, timeout); });
    }
    pendingPassword = pw;
    lastPasswordAt = Date.now();
    var p = window.lbCommunity.adminLogin(pw, timeout || 12000).then(function (ok) {
      if (ok) lastPassword = "";
      return ok;
    }, function () {
      return null;
    });
    pendingLogin = p;
    p.then(function () {
      if (pendingLogin === p) {
        pendingLogin = null;
        pendingPassword = "";
      }
    });
    return p;
  }

  window.lbAdminReconnect = function () {
    if (pendingLogin) return pendingLogin;
    if (!lastPassword) return Promise.resolve(null);
    if (Date.now() - lastPasswordAt > 2 * 60 * 1000) {
      lastPassword = "";
      lastPasswordAt = 0;
      return Promise.resolve(null);
    }
    return login(lastPassword, 12000);
  };

  function onAdminPage() {
    return /^\/admin(\/|$)/.test(location.pathname) && typeof window.lbAdminBoot === "function";
  }

  function fails() {
    try {
      var a = JSON.parse(localStorage.getItem(FAIL_KEY) || "[]");
      var cut = Date.now() - 3600000;
      return (Array.isArray(a) ? a : []).filter(function (t) { return t > cut; });
    } catch (e) {
      return [];
    }
  }

  function waitLeft() {
    var f = fails();
    if (f.length < 5) return 0;
    var wait = COOLDOWN[Math.min(f.length, COOLDOWN.length - 1)];
    return Math.max(0, Math.max.apply(null, f) + wait - Date.now());
  }

  function noteFail() {
    var f = fails();
    f.push(Date.now());
    try { localStorage.setItem(FAIL_KEY, JSON.stringify(f.slice(-20))); } catch (e) {}
  }

  function clearFails() {
    try { localStorage.removeItem(FAIL_KEY); } catch (e) {}
  }

  var wrap = null;

  function injectCss() {
    if (document.getElementById("tadm-css")) return;
    var st = document.createElement("style");
    st.id = "tadm-css";
    st.textContent = [
      "html.tadm-lock,html.tadm-lock body{overflow:hidden}",
      ".tadm-wrap{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;background:rgba(4,7,11,.74);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);font-family:Inter,system-ui,sans-serif}",
      ".tadm-wrap[hidden]{display:none}",
      ".tadm-box{width:min(384px,100%);background:linear-gradient(180deg,#141b26,#0f151e);border:1px solid rgba(255,255,255,.12);border-radius:14px;box-shadow:0 30px 70px -20px #000;padding:22px 22px 15px;color:#eef2f8;animation:tadm-in .22s cubic-bezier(.22,.8,.24,1)}",
      "@keyframes tadm-in{from{opacity:0;transform:translateY(8px) scale(.99)}to{opacity:1;transform:none}}",
      "@media(prefers-reduced-motion:reduce){.tadm-box{animation:none}}",
      ".tadm-kick{font-family:'JetBrains Mono',monospace;font-size:9.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#ffb020}",
      ".tadm-box h2{margin:7px 0 6px;font-family:Archivo,sans-serif;font-size:21px;font-weight:800;letter-spacing:-.015em}",
      ".tadm-box p{margin:0;color:#98a4b8;font-size:12.5px;line-height:1.5}",
      ".tadm-form{margin-top:16px}",
      ".tadm-form label{display:block;font-family:'JetBrains Mono',monospace;font-size:9.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#98a4b8;margin-bottom:6px}",
      ".tadm-row{display:flex;gap:8px}",
      ".tadm-row input{flex:1;min-width:0;background:#0b0e14;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:10px 11px;color:#eef2f8;font-family:'JetBrains Mono',monospace;font-size:13px;letter-spacing:.09em}",
      ".tadm-row input:focus{outline:none;border-color:#ffb020;box-shadow:0 0 0 3px rgba(255,176,32,.14)}",
      ".tadm-row button{flex:none;border:0;border-radius:8px;padding:0 15px;background:#ffb020;color:#161000;font-family:Archivo,sans-serif;font-size:12px;font-weight:800;cursor:var(--cur-pointer);transition:background .2s}",
      ".tadm-row button:hover{background:#ffc14d}",
      ".tadm-row button:disabled{opacity:.55;cursor:var(--cur-arrow)}",
      ".tadm-msg{min-height:17px;margin-top:8px!important;font-size:11.5px!important;color:#98a4b8}",
      ".tadm-msg.bad{color:#ff5d6c}.tadm-msg.ok{color:#34d17b}",
      ".tadm-foot{display:flex;justify-content:space-between;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08);font-family:'JetBrains Mono',monospace;font-size:9.5px;letter-spacing:.06em;color:#737f97}",
      ".tadm-foot a{color:#98a4b8;text-decoration:none}.tadm-foot a:hover{color:#eef2f8}"
    ].join("");
    document.head.appendChild(st);
  }

  function build() {
    var el = document.createElement("div");
    el.className = "tadm-wrap";
    el.hidden = true;
    el.innerHTML =
      '<div class="tadm-box" role="dialog" aria-modal="true" aria-labelledby="tadm-title">' +
        '<div class="tadm-kick">Restricted</div>' +
        '<h2 id="tadm-title">Admin access</h2>' +
        '<p>TierStats staff console. Enter the admin password to continue.</p>' +
        '<form class="tadm-form" autocomplete="off">' +
          '<label for="tadm-pw">Password</label>' +
          '<div class="tadm-row">' +
            '<input id="tadm-pw" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="tadm-msg">' +
            '<button type="submit">Unlock</button>' +
          '</div>' +
          '<p class="tadm-msg" id="tadm-msg" role="status" aria-live="polite"></p>' +
        '</form>' +
        '<div class="tadm-foot"><span>Esc to close</span><a href="/">Back to site</a></div>' +
      '</div>';
    return el;
  }

  function msg(text, kind) {
    var m = wrap.querySelector("#tadm-msg");
    m.textContent = text || "";
    m.className = "tadm-msg" + (kind ? " " + kind : "");
  }

  function go() {
    close();
    if (onAdminPage()) {
      window.lbAdminBoot();
      try { document.dispatchEvent(new CustomEvent("lb-admin-unlocked")); } catch (e) { /* older browsers */ }
      return;
    }
    location.assign("/admin/");
  }

  function close() {
    if (!wrap) return;
    wrap.hidden = true;
    document.documentElement.classList.remove("tadm-lock");
    document.removeEventListener("keydown", onKey, true);
  }

  function onKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab" || !wrap) return;
    var f = wrap.querySelectorAll("button, input, a[href]");
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  async function submit(e) {
    e.preventDefault();
    var left = waitLeft();
    if (left > 0) {
      msg("Too many attempts. Try again in " + Math.ceil(left / 1000) + "s.", "bad");
      return;
    }
    var input = wrap.querySelector("#tadm-pw");
    var btn = wrap.querySelector(".tadm-row button");
    var pw = input.value;
    input.value = "";
    if (!pw) {
      msg("Enter the admin password.", "bad");
      input.focus();
      return;
    }
    btn.disabled = true;
    msg("Checking\u2026");
    var got = null;
    try {
      got = await derive(pw);
      if (same(got, b64(HASH))) {
        clearFails();
        /* One password, two sessions: the gate mints the local console session
           and the same password requests the feedback token. On the admin page
           the inbox waits for that request; elsewhere we give it a moment so
           the token survives the navigation. An unavailable backend delays
           nothing else. */
        lastPassword = pw;
        var loginPromise = login(pw, onAdminPage() ? 12000 : 6000);
        if (!onAdminPage()) {
          try { await loginPromise; } catch (e) { /* the console still opens */ }
        }
        grant();
        msg("Unlocked.", "ok");
        setTimeout(go, 160);
        return;
      }
      noteFail();
      left = waitLeft();
      msg(left > 0 ? "Wrong password. Locked for " + Math.ceil(left / 1000) + "s." : "Wrong password.", "bad");
    } catch (err) {
      msg("This browser cannot verify the password (Web Crypto unavailable).", "bad");
    }
    if (got) got.fill(0);
    btn.disabled = false;
    input.focus();
  }

  function open() {
    if (authed()) {
      go();
      return;
    }
    injectCss();
    if (!wrap) {
      wrap = build();
      wrap.querySelector("form").addEventListener("submit", submit);
      wrap.addEventListener("mousedown", function (e) { if (e.target === wrap) close(); });
      document.body.appendChild(wrap);
    }
    wrap.hidden = false;
    document.documentElement.classList.add("tadm-lock");
    var left = waitLeft();
    msg(left > 0 ? "Too many attempts. Try again in " + Math.ceil(left / 1000) + "s." : "");
    var input = wrap.querySelector("#tadm-pw");
    input.value = "";
    setTimeout(function () { input.focus(); }, 30);
    document.addEventListener("keydown", onKey, true);
  }

  function command() {
    open();
    return "Admin gate opened";
  }

  try {
    Object.defineProperty(window, "admin", {
      configurable: true,
      get: function () {
        open();
        return command;
      }
    });
  } catch (e) {
    window.admin = command;
  }

  window.lbAdmin = { open: open, close: close, isAuthed: authed, revoke: revoke };
})();
