/*! TierStats (c) 2026 Stats4Tanks. All rights reserved. */
(() => {
  const SECTIONS = [
    ["Players", { players: "Directory", compare: "Compare" }],
    ["Matches", { matches: "Archive", analytics: "Analytics" }],
    ["About", { about: "Overview", method: "Rating system", rules: "Rules", faq: "FAQ", contact: "Contact" }],
    ["Player Cards", {}, "cards"],
  ];
  const ALIAS = { corrections: "contact", roster: "players", card: "cards", records: "seasons" };
  const NAV_ALIAS = { profile: "players", share: "", privacy: "about", terms: "about" };
  const main = document.querySelector("#main");
  let line = document.querySelector(".section-line");
  if (!line) {
    line = document.createElement("div");
    line.className = "section-line wrap";
    main.before(line);
  }
  for (const a of document.querySelectorAll('.nav a[href="/cards/"], .mnav a[href="/cards/"]')) {
    a.addEventListener("click", (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
      document.querySelector('[data-deck-view="cards"][aria-pressed="false"]')?.click();
    });
  }
  let lastKey;
  let deckAuto = false;
  window.syncNavigation = () => {
    const parts = (location.hash.startsWith("#/") ? location.hash.slice(1) : location.pathname).split("/").slice(1);
    const raw = parts[0];
    const key = raw === "player" ? (parts[1] ? "profile" : "players") : (ALIAS[raw] ?? raw);
    const section = SECTIONS.find(([, tabs, match]) => Object.hasOwn(tabs, key) || match === key);
    const navKey = section ? (Object.keys(section[1])[0] || section[2] || key) : (NAV_ALIAS[key] ?? key);
    for (const a of document.querySelectorAll(".nav a,.mnav a,.nav-cta")) {
      const on = a.pathname.split("/")[1] === navKey;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    if (key !== "cards") deckAuto = false;
    if (lastKey !== key) {
      lastKey = key;
      line.replaceChildren();
      line.hidden = !section;
      if (section) {
        const [title, tabs] = section;
        const h1 = document.createElement("h1");
        h1.textContent = title;
        line.append(h1);
        const names = Object.entries(tabs);
        if (names.length) {
          const nav = document.createElement("nav");
          nav.setAttribute("aria-label", title);
          for (const [slug, label] of names) {
            const a = document.createElement("a");
            a.href = "/" + slug + "/";
            a.textContent = label;
            if (slug === key) a.setAttribute("aria-current", "page");
            nav.append(a);
          }
          line.append(nav);
          const cur = nav.querySelector("[aria-current]");
          if (cur) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 40;
        }
      }
    }
  };
  const r = (sel, fn) => {
    const el = document.querySelector(sel);
    if (el && !el.dataset.arranged) {
      el.dataset.arranged = "1";
      fn(el);
    }
  };
  const o = (el, sel) => el.querySelectorAll(sel).forEach((x) => x.remove());
  function c() {
    window.syncNavigation();
    const st = document.querySelector("#st-season-state span");
    if (st) {
      const txt = st.textContent.trim();
      if (txt === "In season") st.textContent = "Ends 31 Dec";
      else if (txt === "Preseason") st.textContent = "Starts 1 Jan";
    }
    if (!deckAuto && location.pathname.replace(/\/+$/, "") === "/cards" && window.innerWidth <= 700) {
      const btn = document.querySelector('[data-deck-view="list"][aria-pressed="false"]');
      if (btn) {
        deckAuto = true;
        btn.click();
      }
    }
    r(".season-line", (el) => {
      const meta = document.querySelector("#full-rankings .lb-meta");
      if (meta) {
        const head = meta.closest(".section-head");
        el.append(meta);
        head.remove();
      }
    });
    r(".player-hero", (el) => {
      const details = el.querySelector(".pv-details");
      const lower = document.querySelector("#page-player .pv-lower");
      if (!lower) return;
      const box = document.createElement("details");
      box.className = "account-info";
      box.innerHTML = "<summary>Account and server details</summary>";
      const meta = el.querySelector(".pv-ident .pv-meta");
      if (meta) box.append(meta);
      if (details) box.append(details);
      if (box.children.length > 1) lower.after(box);
      const panel = lower.querySelector(".rh-panel");
      if (panel?.classList.contains("rh-empty")) {
        const note = document.createElement("p");
        note.className = "chart-note";
        note.textContent = "Rating history requires enough dated matches.";
        panel.replaceWith(note);
      } else if (panel) {
        o(panel, ".rh-kicker,.rh-stat:nth-child(-n+2)");
      }
      const name = el.querySelector(".player-name")?.textContent.trim();
      const actions = el.querySelector(".pv-actions");
      if (name && actions) {
        actions.querySelectorAll(".pv-compare").forEach((x) => x.remove());
        const a = document.createElement("a");
        a.href = "/compare/" + encodeURIComponent(name) + "/";
        a.textContent = "Compare";
        a.className = "profile-compare";
        actions.append(a);
      }
    });
    r(".cmp-page", (el) => {
      o(el, ".cmp-duel-mid,.cmp-head-main,.cmp-head-meta,.cmp-verdict-note,.cmp-panel-k");
      const copy = el.querySelector("#cmp-copy");
      if (copy) el.querySelector(".cmp-toolbar")?.append(copy);
      o(el, ".cmp-head");
    });
    r("#rx-impact", (el) => o(el, ".rx-impact-lede,.rx-impact-note,.rx-seal,.rx-odds"));
    r("#rx-field", (el) => o(el, ".rx-kicker,.rx-field-note"));
    r(".sx-wrap", (el) => {
      const hub = el.classList.contains("sx-hub");
      const year = location.pathname.split("/")[2];
      const cur = window.LB_DATA?.generated?.split("-")[0];
      if (hub) {
        const idx = document.createElement("div");
        idx.className = "season-index";
        idx.innerHTML = '<h1>Seasons</h1><a href="/records/">Record book</a>';
        if (/^\d{4}$/.test(cur)) {
          const a = document.createElement("a");
          a.href = "/seasons/" + cur + "/honours/";
          a.textContent = cur + " honours";
          idx.querySelector("a").before(a);
        }
        el.prepend(idx);
      }
      o(el, ".sx-back,.sx-kicker,.sx-deck,.sx-block-head .sx-sub,.sx-next-note");
      if (!el.querySelector(".sx-tabs") && !hub) {
        const a = document.createElement("a");
        a.href = "/seasons/";
        a.textContent = "← All seasons";
        a.className = "return-link";
        el.prepend(a);
      }
      if (year && el.querySelector(".sx-mast")) o(el, ".sx-mast");
      const row = el.querySelector(".sx-board-podium .sx-board-row");
      if (row && el.querySelector(".sx-champ-card")) row.remove();
      const h3 = el.querySelector(".sx-board-podium h3");
      if (h3 && row) h3.textContent = "Other podium finishes";
      o(el, ".sx-board-sub");
    });
    r(".sx-sh-head", (el) => {
      o(el, ".sx-sub");
      const list = el.parentElement.querySelector(".sx-sh-list");
      if (!list) return;
      const box = document.createElement("details");
      box.innerHTML = "<summary>Seasons and achievements</summary>";
      el.before(box);
      const link = el.querySelector("a");
      box.append(list);
      if (link) box.append(link);
      el.remove();
    });
    r(".trn-gate", (el) => {
      if (document.querySelector("#av-verify-strip:not([hidden])")) el.remove();
    });
  }
  let queued = false;
  function l() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      c();
    });
  }
  new MutationObserver(l).observe(main, { childList: true, subtree: true });
  for (const ev of ["popstate", "hashchange", "pageshow"]) window.addEventListener(ev, l);
  c();
  if (location.pathname === "/analytics/" && location.hash === "#method-lab") location.replace("/method/#method-lab");
  if (location.hash === "#method-lab") requestAnimationFrame(() => document.getElementById("method-lab")?.scrollIntoView());
})();
