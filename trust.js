/* Trust pages: the same menu behaviour as the app, without the app bundle. */
(function () {
  "use strict";
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function closeMore() {
    qa(".nav-more").forEach(function (root) {
      root.classList.remove("open");
      var btn = q(".nav-more-btn", root);
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
  }

  qa(".nav-more").forEach(function (root) {
    var btn = q(".nav-more-btn", root);
    if (!btn) return;
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = !root.classList.contains("open");
      closeMore();
      root.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", String(open));
    });
    root.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMore();
    });
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".nav-more")) closeMore();
  });

  var mnav = q("#mnav");
  var mnavBtn = q("#mnav-btn");
  function closeMnav() {
    if (!mnav || !mnavBtn) return;
    mnav.classList.remove("show");
    mnavBtn.setAttribute("aria-expanded", "false");
  }
  if (mnav && mnavBtn) {
    mnavBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = !mnav.classList.contains("show");
      mnav.classList.toggle("show", open);
      mnavBtn.setAttribute("aria-expanded", String(open));
    });
    mnav.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMnav();
    });
    document.addEventListener("click", function (e) {
      if (mnav.classList.contains("show") && !e.target.closest("#mnav") && !e.target.closest("#mnav-btn")) closeMnav();
    });
    window.addEventListener("lb-lang", closeMnav);
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeMore();
      closeMnav();
    }
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    var a = document.activeElement;
    if (a && (a.isContentEditable || /^(input|textarea|select)$/i.test(a.tagName))) return;
    var input = q("#search");
    if (input) {
      e.preventDefault();
      input.focus();
      input.select();
    }
  });

  var search = q("#search");
  if (search) {
    search.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var name = String(search.value || "").trim();
      if (!name) return;
      e.preventDefault();
      location.href = "/#/player/" + encodeURIComponent(name);
    });
  }

  /* i18n sets a translated document title on boot. Trust pages keep their own. */
  var pageTitle = document.body.getAttribute("data-page-title") || document.title;
  function keepTitle() {
    if (document.title !== pageTitle) document.title = pageTitle;
  }
  window.addEventListener("lb-lang", function () { setTimeout(keepTitle, 0); });
  setTimeout(keepTitle, 0);
  setTimeout(keepTitle, 500);
})();
