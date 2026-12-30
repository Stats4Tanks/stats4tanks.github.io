/*! TierStats UI polish (c) 2026 Stats4Tanks. */
(function () {
  "use strict";
  if (window.__lbPolishLoaded) return;
  window.__lbPolishLoaded = true;

  function lang() {
    var l = String(document.documentElement && document.documentElement.lang || "en").toLowerCase();
    return /^(zh|ja|ru)$/.test(l) ? l : "en";
  }
  var T = {
    en: { day: "day left", days: "days left", today: "Closes today", closes: "Season closes 31 Dec", opens: "Season opens 1 Jan", startsIn: "Starts in", startsDay: "day", startsDays: "days", done: "Season complete", archived: "Final standings archived" },
    zh: { day: "天后结束", days: "天后结束", today: "今天结束", closes: "赛季 12 月 31 日结束", opens: "赛季 1 月 1 日开始", startsIn: "还有", startsDay: "天开始", startsDays: "天开始", done: "赛季结束", archived: "最终排名已归档" },
    ja: { day: "日後終了", days: "日後終了", today: "本日終了", closes: "シーズンは12月31日終了", opens: "シーズンは1月1日開始", startsIn: "あと", startsDay: "日で開始", startsDays: "日で開始", done: "シーズン終了", archived: "最終順位をアーカイブしました" },
    ru: { day: "день до конца", days: "дней до конца", today: "Закрывается сегодня", closes: "Сезон закрывается 31 декабря", opens: "Сезон открывается 1 января", startsIn: "Старт через", startsDay: "день", startsDays: "дней", done: "Сезон завершён", archived: "Итоговые места сохранены" }
  };
  function tx(k) { var l = lang(); return (T[l] && T[l][k]) || T.en[k] || k; }
  function seasonUrgency() {
    var panel = document.getElementById("st-season-panel");
    if (!panel) return;
    var year = Number(panel.getAttribute("data-season")) || new Date().getUTCFullYear();
    var now = new Date();
    var end = Date.UTC(year, 11, 31, 23, 59, 59);
    var start = Date.UTC(year, 0, 1, 0, 0, 0);
    var ms = now.getTime();
    var live = ms >= start && ms <= end;
    var days = Math.max(0, Math.round((Date.UTC(year, 11, 31) - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 86400000));
    var state = panel.getAttribute("data-season-state") || "";
    panel.classList.toggle("is-urgent", live && days <= 21);
    var copy = panel.querySelector(".st-season-panel-copy");
    if (!copy) return;
    var pill = copy.querySelector(".st-urgency");
    if (!pill) {
      pill = document.createElement("div");
      pill.className = "st-urgency";
      copy.appendChild(pill);
    }
    var key = "", cls = "st-urgency", html = "";
    if (live) {
      cls = "st-urgency" + (days <= 7 ? " hot" : days <= 21 ? " warm" : "");
      key = "live-" + days;
      var left = days === 0 ? tx("today") : days === 1 ? ("1 " + tx("day")) : (days + " " + tx("days"));
      html = '<b>' + left + '</b><span>' + tx("closes") + '</span>';
    } else if (ms < start) {
      var toStart = Math.max(0, Math.ceil((start - ms) / 86400000));
      key = "pre-" + toStart;
      html = '<b>' + tx("startsIn") + ' ' + toStart + ' ' + (toStart === 1 ? tx("startsDay") : tx("startsDays")) + '</b><span>' + tx("opens") + '</span>';
    } else {
      cls = "st-urgency done";
      key = "done";
      html = '<b>' + tx("done") + '</b><span>' + tx("archived") + '</span>';
    }
    if (pill.dataset.k !== key) {
      pill.dataset.k = key;
      pill.className = cls;
      pill.innerHTML = html;
    }
    var deadline = panel.querySelector(".st-deadline");
    if (!deadline) {
      var spans = panel.querySelectorAll(".st-season-panel-top span");
      for (var i = 0; i < spans.length; i++) {
        if (/ends|starts|closes/i.test(spans[i].textContent || "")) { deadline = spans[i]; deadline.classList.add("st-deadline"); break; }
      }
    }
  }
  var timer = 0;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = 0; seasonUrgency(); }, 60);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule);
  else schedule();
  var mo = new MutationObserver(schedule);
  mo.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("load", schedule);
  window.addEventListener("hashchange", schedule);
  window.addEventListener("popstate", schedule);
  document.addEventListener("lb-lang", schedule);
  window.lbPolish = { urgency: seasonUrgency };
})();
