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

/* Let the More menu finish closing before the separate About page opens. */
document.addEventListener("click", function (e) {
  var a = e.target instanceof Element ? e.target.closest('.nav-more-menu a[href="/about/"]') : null;
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  var root = a.closest('.nav-more');
  if (root) {
    root.classList.remove('open');
    var btn = root.querySelector('.nav-more-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  setTimeout(function () { location.href = a.href; }, 180);
}, true);

/* Put the topbar underline under More on the trust pages. */
function placeMoreGlide() {
  var glide = document.querySelector('#nav-glide');
  var nav = glide ? (glide.closest('.nav') || glide.parentElement) : null;
  var btn = document.querySelector('.nav-more-btn');
  if (!nav || !glide || !btn) return;
  var nr = nav.getBoundingClientRect();
  var br = btn.getBoundingClientRect();
  if (!br.width) return;
  glide.style.width = br.width + 'px';
  glide.style.transform = 'translate(' + Math.round(br.left - nr.left) + 'px,' + (br.bottom - nr.top - 1) + 'px)';
  glide.style.opacity = '1';
}
function tryPlaceMoreGlide() {
  placeMoreGlide();
  var g = document.querySelector('#nav-glide');
  if (g && (!g.style.width || g.style.width === '0px') && (tryPlaceMoreGlide.n = (tryPlaceMoreGlide.n || 0) + 1) < 40) requestAnimationFrame(tryPlaceMoreGlide);
}
window.addEventListener('resize', placeMoreGlide);
window.addEventListener('load', tryPlaceMoreGlide);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(tryPlaceMoreGlide);
requestAnimationFrame(tryPlaceMoreGlide);
setTimeout(tryPlaceMoreGlide, 60);
