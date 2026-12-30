/*! TierStats match confirmation and evidence flow (c) 2026 Stats4Tanks. */
(function () {
  "use strict";
  if (window.__matchflowLoaded) return;
  window.__matchflowLoaded = true;
  var localHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:";
  var API = (localHost ? "http://127.0.0.1:8787" : "https://tierstats-publish.tierstats.workers.dev") + "/challenges";
  var KEY = "tt1v1_challenges_v1";
  var FORUM = "https://tanktrouble.com/forum?threadId=475409&id=1226240";
  var MAX_FILES = 6;
  var MAX_IMAGE = 8 * 1024 * 1024;
  var MAX_VIDEO = 20 * 1024 * 1024;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function lang() {
    var l = String(document.documentElement.lang || "en").toLowerCase();
    return /^(zh|ja|ru)$/.test(l) ? l : "en";
  }
  var COPY = {
    en: {
      onlyBoard: "Only players on the leaderboard can send challenges.",
      onlyBoardSub: "Your verified name is not on the TierStats leaderboard yet. Anyone on the board can invite you.",
      confirmTitle: "Confirmation",
      website: "Site",
      forum: "Forum",
      waiting: "Waiting",
      confirmed: "Confirmed",
      forumTitle: "Confirm in the {forum}",
      forumLink: "forum thread",
      forumHint: "Post this exact phrase in the Alternator / TierStats thread from your TankTrouble account. The match is accepted automatically when both sides confirm.",
      forumHintMismatch: "Scores disagree. Post this phrase from your TankTrouble account to accept the other player's score, or wait for admin review.",
      copy: "Copy phrase",
      copied: "Phrase copied",
      openForum: "Open forum thread",
      posted: "I posted it - check now",
      checking: "Checking the forum thread…",
      checkAgain: "No confirmation found yet. Post the exact phrase and try again.",
      recorded: "Added to the leaderboard",
      adding: "Adding to the leaderboard…",
      queued: "Leaderboard update queued - retrying",
      evidence: "Evidence",
      addEvidence: "Add evidence",
      evidenceTitle: "Match evidence",
      evidenceHint: "Up to 6 files. Images 8 MB, videos 20 MB. Opens after both players confirm.",
      evidenceFiles: "Screenshots and video",
      evidenceLink: "Video link (optional)",
      evidenceLinkPh: "https://youtube.com/...",
      evidenceNote: "Note (optional)",
      evidenceNotePh: "Optional note",
      evidenceSubmit: "Upload evidence",
      evidenceUploading: "Uploading…",
      evidenceAdded: "Evidence added ✓",
      evidenceEmpty: "No evidence attached yet.",
      evidencePending: "Pending review",
      evidenceApproved: "Approved",
      evidenceRejected: "Rejected",
      evidenceMax: "Maximum 6 evidence files per match.",
      evidenceImgMax: "Images must be 8 MB or less.",
      evidenceVidMax: "Videos must be 20 MB or less; use a video link for longer clips.",
      evidenceOnly: "Only images and video are accepted.",
      evidenceLinkBad: "Enter a valid https video link.",
      reportHint: "Both players confirm the same score. The result is added automatically.",
      reportSent: "Score submitted. Waiting for the other player to confirm.",
      reportDone: "Score confirmed - added to the leaderboard ✓",
      mismatch: "Scores disagree. Confirm the correct score in the forum or wait for admin review.",
      evidenceGated: "Evidence opens after both players confirm the score.",
      close: "Close",
      remove: "Remove",
      viewEvidence: "View evidence",
      postedBy: "From",
      matchAdded: "Match confirmed and recorded ✓",
      forumFound: "Forum confirmation recorded ✓",
      refresh: "Refresh",
      leaderboardLink: "View matches",
      recentTitle: "Recent results",
      recentSub: "",
      won: "Winner"
    },
    zh: {
      onlyBoard: "只有排行榜上的玩家才能发起挑战。",
      onlyBoardSub: "你已验证的名字还不在 TierStats 排行榜上。排行榜上的玩家可以邀请你。",
      confirmTitle: "确认",
      website: "网站",
      forum: "论坛",
      waiting: "等待中",
      confirmed: "已确认",
      forumTitle: "在{forum}中确认",
      forumLink: "论坛帖子",
      forumHint: "用你的 TankTrouble 账号在 Alternator / TierStats 帖子中发布这条完整短语。双方确认后自动接受比赛。",
      forumHintMismatch: "比分不一致。用你的 TankTrouble 账号发布这条短语以确认对方的比分，或等待管理员审核。",
      copy: "复制短语",
      copied: "已复制",
      openForum: "打开论坛帖子",
      posted: "我已发布 - 立即检查",
      checking: "正在检查论坛帖子…",
      checkAgain: "尚未找到确认。请发布完整短语后重试。",
      recorded: "已加入排行榜",
      adding: "正在加入排行榜…",
      queued: "排行榜更新排队中 - 正在重试",
      evidence: "证据",
      addEvidence: "添加证据",
      evidenceTitle: "比赛证据",
      evidenceHint: "最多上传 6 张截图或视频片段，或附上视频链接。图片不超过 8 MB，视频不超过 20 MB。双方确认比分后可上传证据。",
      evidenceFiles: "截图和视频",
      evidenceLink: "视频链接（可选）",
      evidenceLinkPh: "https://youtube.com/...",
      evidenceNote: "备注（可选）",
      evidenceNotePh: "这段证据展示了什么？",
      evidenceSubmit: "上传证据",
      evidenceUploading: "上传中…",
      evidenceAdded: "证据已添加 ✓",
      evidenceEmpty: "尚未添加证据。",
      evidencePending: "待审核",
      evidenceApproved: "已通过",
      evidenceRejected: "已拒绝",
      evidenceMax: "每场比赛最多 6 个证据文件。",
      evidenceImgMax: "图片不能超过 8 MB。",
      evidenceVidMax: "视频不能超过 20 MB；更长视频请使用链接。",
      evidenceOnly: "只接受图片和视频。",
      evidenceLinkBad: "请输入有效的 https 视频链接。",
      reportHint: "双方确认相同比分后，结果会自动加入排行榜和表格。",
      reportSent: "比分已提交，等待对方确认。",
      reportDone: "比分已确认 - 已加入排行榜 ✓",
      mismatch: "比分不一致。请在论坛确认正确比分或等待管理员审核。",
      evidenceGated: "双方确认比分后才能上传证据。",
      close: "关闭",
      remove: "移除",
      viewEvidence: "查看证据",
      postedBy: "来自",
      matchAdded: "比赛已确认并记录 ✓",
      forumFound: "论坛确认已记录 ✓",
      refresh: "刷新",
      leaderboardLink: "查看比赛",
      recentTitle: "最近结果",
      recentSub: "已确认的比赛与证据",
      won: "胜者"
    },
    ja: {
      onlyBoard: "リーダーボードのプレイヤーだけが挑戦を送れます。",
      onlyBoardSub: "確認済みの名前はまだ TierStats リーダーボードにありません。ボード上のプレイヤーはあなたを招待できます。",
      confirmTitle: "確認",
      website: "サイト",
      forum: "フォーラム",
      waiting: "待機中",
      confirmed: "確認済み",
      forumTitle: "{forum}で確認",
      forumLink: "フォーラムスレッド",
      forumHint: "TankTrouble アカウントから Alternator / TierStats スレッドにこのフレーズをそのまま投稿してください。両者の確認が揃うと自動で確定します。",
      forumHintMismatch: "スコアが一致しません。相手のスコアを認める場合は、TankTrouble アカウントからこのフレーズを投稿するか、管理者の確認をお待ちください。",
      copy: "フレーズをコピー",
      copied: "コピーしました",
      openForum: "スレッドを開く",
      posted: "投稿しました - 今すぐ確認",
      checking: "フォーラムを確認中…",
      checkAgain: "確認はまだ見つかりません。フレーズを正確に投稿して再試行してください。",
      recorded: "リーダーボードに追加済み",
      adding: "リーダーボードに追加中…",
      queued: "更新待ち - 再試行中",
      evidence: "証拠",
      addEvidence: "証拠を追加",
      evidenceTitle: "試合の証拠",
      evidenceHint: "画像やクリップを最大6件、または動画リンクを添付できます。画像は8 MB、動画は20 MBまで。証拠は両者のスコア確認後に追加できます。",
      evidenceFiles: "スクリーンショットと動画",
      evidenceLink: "動画リンク（任意）",
      evidenceLinkPh: "https://youtube.com/...",
      evidenceNote: "メモ（任意）",
      evidenceNotePh: "何が写っていますか？",
      evidenceSubmit: "証拠をアップロード",
      evidenceUploading: "アップロード中…",
      evidenceAdded: "証拠を追加しました ✓",
      evidenceEmpty: "証拠はまだありません。",
      evidencePending: "確認待ち",
      evidenceApproved: "承認済み",
      evidenceRejected: "却下",
      evidenceMax: "1試合につき最大6件まで。",
      evidenceImgMax: "画像は8 MB以下にしてください。",
      evidenceVidMax: "動画は20 MB以下。長い場合はリンクを使用してください。",
      evidenceOnly: "画像と動画のみ対応しています。",
      evidenceLinkBad: "有効な https 動画リンクを入力してください。",
      reportHint: "両者が同じスコアを確認すると、結果は自動的にリーダーボードとシートに追加されます。",
      reportSent: "スコアを送信しました。相手の確認待ちです。",
      reportDone: "スコア確認済み - リーダーボードに追加 ✓",
      mismatch: "スコアが一致しません。フォーラムで正しいスコアを確認するか、管理者確認をお待ちください。",
      evidenceGated: "両者のスコア確認後に証拠を追加できます。",
      close: "閉じる",
      remove: "削除",
      viewEvidence: "証拠を見る",
      postedBy: "投稿者",
      matchAdded: "試合を確認して記録しました ✓",
      forumFound: "フォーラム確認を記録しました ✓",
      refresh: "更新",
      leaderboardLink: "試合を見る",
      recentTitle: "最近の結果",
      recentSub: "確定した試合と証拠",
      won: "勝者"
    },
    ru: {
      onlyBoard: "Отправлять вызовы могут только игроки из таблицы лидеров.",
      onlyBoardSub: "Ваше подтверждённое имя ещё не в таблице TierStats. Игроки из таблицы могут пригласить вас.",
      confirmTitle: "Подтверждение",
      website: "Сайт",
      forum: "Форум",
      waiting: "Ожидание",
      confirmed: "Подтверждено",
      forumTitle: "Подтвердить в {forum}",
      forumLink: "теме форума",
      forumHint: "Опубликуйте эту точную фразу в теме Alternator / TierStats со своего аккаунта TankTrouble. Матч подтвердится автоматически, когда обе стороны подтвердят результат.",
      forumHintMismatch: "Счёт не совпадает. Опубликуйте эту фразу со своего аккаунта TankTrouble, чтобы принять счёт соперника, или дождитесь проверки администратором.",
      copy: "Копировать фразу",
      copied: "Фраза скопирована",
      openForum: "Открыть тему",
      posted: "Я опубликовал - проверить",
      checking: "Проверяем тему форума…",
      checkAgain: "Подтверждение пока не найдено. Опубликуйте точную фразу и попробуйте снова.",
      recorded: "Добавлено в таблицу",
      adding: "Добавляем в таблицу…",
      queued: "Обновление в очереди - повтор",
      evidence: "Доказательства",
      addEvidence: "Добавить доказательства",
      evidenceTitle: "Доказательства матча",
      evidenceHint: "Загрузите до шести изображений или клипов либо прикрепите ссылку на видео. Изображения до 8 МБ, видео до 20 МБ. Доказательства открываются после подтверждения счёта обоими игроками.",
      evidenceFiles: "Скриншоты и видео",
      evidenceLink: "Ссылка на видео (необязательно)",
      evidenceLinkPh: "https://youtube.com/...",
      evidenceNote: "Заметка (необязательно)",
      evidenceNotePh: "Что видно на записи?",
      evidenceSubmit: "Загрузить доказательства",
      evidenceUploading: "Загрузка…",
      evidenceAdded: "Доказательства добавлены ✓",
      evidenceEmpty: "Доказательств пока нет.",
      evidencePending: "На проверке",
      evidenceApproved: "Одобрено",
      evidenceRejected: "Отклонено",
      evidenceMax: "Не более 6 файлов на матч.",
      evidenceImgMax: "Изображения до 8 МБ.",
      evidenceVidMax: "Видео до 20 МБ; для длинных клипов используйте ссылку.",
      evidenceOnly: "Принимаются только изображения и видео.",
      evidenceLinkBad: "Введите корректную https-ссылку на видео.",
      reportHint: "Оба игрока подтверждают одинаковый счёт. После подтверждения результат автоматически попадает в таблицу и на сайт.",
      reportSent: "Счёт отправлен. Ждём подтверждения соперника.",
      reportDone: "Счёт подтверждён - добавлено в таблицу ✓",
      mismatch: "Счёт не совпадает. Подтвердите верный счёт на форуме или дождитесь проверки администратором.",
      evidenceGated: "Доказательства доступны после подтверждения счёта обоими игроками.",
      close: "Закрыть",
      remove: "Убрать",
      viewEvidence: "Смотреть доказательства",
      postedBy: "От",
      matchAdded: "Матч подтверждён и записан ✓",
      forumFound: "Подтверждение с форума записано ✓",
      refresh: "Обновить",
      leaderboardLink: "Смотреть матчи",
      recentTitle: "Последние результаты",
      recentSub: "Подтверждённые матчи и доказательства",
      won: "Победитель"
    }
  };
  function t(key) {
    var l = lang();
    return (COPY[l] && COPY[l][key]) || COPY.en[key] || key;
  }
  function toast(msg, kind) {
    var el = document.querySelector(".mf-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "mf-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = "mf-toast show" + (kind ? " " + kind : "");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("show"); }, 3600);
  }
  function cards() {
    try { return window.lbCards || {}; } catch (e) { return {}; }
  }
  function me() {
    try {
      var c = cards();
      return (c.avMeName && c.avMeName()) || (c.avMeVerified && c.avMeVerified()) || "";
    } catch (e) { return ""; }
  }
  function claimFor(name) {
    try { var c = cards(); return (c.avClaimFor && c.avClaimFor(name)) || ""; } catch (e) { return ""; }
  }
  function verified() {
    try { var c = cards(); return !!(c.avMeVerified && c.avMeVerified()); } catch (e) { return false; }
  }
  function onLeaderboard(name) {
    if (!name) return false;
    var low = String(name).toLowerCase();
    var d = window.LB_DATA || {};
    var list = Array.isArray(d.qualified) ? d.qualified : [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i] && list[i].name || "").toLowerCase() === low) return true;
    }
    return false;
  }
  function readState() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function writeState(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    try { window.dispatchEvent(new StorageEvent("storage", { key: KEY })); } catch (e) { window.dispatchEvent(new Event("storage")); }
  }
  function api(path, body) {
    return fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body || {}),
      cache: "no-store"
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j || !j.ok) {
          var err = new Error((j && j.error) || "Request failed");
          err.status = r.status;
          throw err;
        }
        return j;
      });
    });
  }
  function stateDuel(id) {
    var s = readState();
    var all = [].concat(Array.isArray(s.duels) ? s.duels : [], Array.isArray(s.active) ? s.active : [], Array.isArray(s.recent) ? s.recent : []);
    for (var i = 0; i < all.length; i++) if (all[i] && all[i].id === id) return all[i];
    return null;
  }
  function stateProofs(id) {
    var s = readState();
    return (Array.isArray(s.proofs) ? s.proofs : []).filter(function (p) { return p && String(p.duelId || p.challengeId) === String(id); });
  }
  function refreshState() {
    var name = me();
    if (!name) return Promise.resolve();
    return api("/list", { name: name, claim: claimFor(name) }).then(function (r) {
      var s = readState();
      s.invites = Array.isArray(r.pending) ? r.pending : [];
      s.duels = [].concat(Array.isArray(r.active) ? r.active : [], Array.isArray(r.recent) ? r.recent : []);
      s.proofs = Array.isArray(r.proofs) ? r.proofs : [];
      s.notices = Array.isArray(r.notices) ? r.notices : [];
      writeState(s);
      schedule();
      return r;
    });
  }
  function phrasesFor(d) {
    if (Array.isArray(d.forumPhrases) && d.forumPhrases.length) {
      return d.forumPhrases.map(function (p) {
        return { phrase: p.phrase, score: p.score };
      }).filter(function (p) { return p.phrase; });
    }
    var out = [];
    var seen = {};
    [d.a, d.b].forEach(function (who) {
      var rep = d.reports && d.reports[who];
      var leg = rep && Array.isArray(rep.legs) ? rep.legs[0] : null;
      if (!leg) return;
      var phrase = "TS1V1-" + d.id + " " + d.a + " " + Number(leg.a) + "-" + Number(leg.b) + " " + d.b;
      if (!seen[phrase]) { seen[phrase] = 1; out.push({ phrase: phrase, score: { a: Number(leg.a), b: Number(leg.b) } }); }
    });
    return out;
  }
  function statusChip(label, via) {
    return '<span class="mf-chip ' + (via ? "on " + via : "off") + '">' + esc(label) + (via ? " ✓" : "") + "</span>";
  }
  var recentSig = "";
  function renderRecent() {
    var page = document.getElementById("page-find");
    var wrap = document.getElementById("challenges-wrap");
    var existing = document.getElementById("mf-recent-wrap");
    if (!page || !page.classList.contains("active") || !wrap) return;
    var name = me();
    if (!name) { if (existing) existing.remove(); recentSig = ""; return; }
    var low = String(name).toLowerCase();
    var st = readState();
    var list = (Array.isArray(st.duels) ? st.duels : []).filter(function (d) {
      return d && d.winner && (String(d.a || "").toLowerCase() === low || String(d.b || "").toLowerCase() === low);
    }).sort(function (a, b) { return (Number(b.acceptedAt || b.at) || 0) - (Number(a.acceptedAt || a.at) || 0); }).slice(0, 8);
    if (!list.length) { if (existing) existing.remove(); recentSig = ""; return; }
    var sig = list.map(function (d) {
      var proofs = stateProofs(d.id);
      return d.id + ":" + ((d.sheet && d.sheet.status) || "") + ":" + proofs.length;
    }).join("|");
    if (existing && recentSig === sig) return;
    recentSig = sig;
    if (!existing) {
      existing = document.createElement("section");
      existing.id = "mf-recent-wrap";
      existing.className = "fd-sec mf-recent-sec reveal in";
      if (wrap.parentNode) wrap.parentNode.insertBefore(existing, wrap.nextSibling);
      else return;
    }
    var html = '<div class="fd-sec-head mf-recent-head"><h2>' + esc(t("recentTitle")) + '</h2><span class="fd-sec-n">' + list.length + '</span><i class="fd-sec-rule" aria-hidden="true"></i></div><div class="trn-ch-list mf-recent-list">';
    list.forEach(function (d) {
      var proofs = stateProofs(d.id);
      var sc = (d.review && d.review.score) || (d.reports && d.reports[d.a] && d.reports[d.a].legs && d.reports[d.a].legs[0]) || null;
      var sa = sc ? Number(sc.a) : "";
      var sb = sc ? Number(sc.b) : "";
      var winA = String(d.winner).toLowerCase() === String(d.a).toLowerCase();
      var sheet = d.sheet && d.sheet.status;
      var label = sheet === "written" ? t("recorded") : sheet === "error" ? t("queued") : t("adding");
      var cls = sheet === "written" ? "done" : sheet === "error" ? "bad" : "pending";
      html += '<article class="trn-duel is-done mf-recent-duel">' +
        '<div class="trn-duel-top"><div class="trn-duel-main"><span class="trn-duel-p' + (winA ? " win" : "") + '">' + esc(d.a) + '</span><span class="trn-duel-vs">vs</span><span class="trn-duel-p' + (winA ? "" : " win") + '">' + esc(d.b) + '</span></div><span class="trn-status server">' + esc((d.servers || []).join(" / ")) + '</span></div>' +
        '<div class="trn-duel-bot"><div class="trn-duel-scores"><span class="trn-duel-sn">' + esc(d.a) + '</span><span class="trn-duel-score"><b' + (sa > sb ? ' class="win"' : '') + '>' + esc(sa) + '</b><span>-</span><i' + (sb > sa ? ' class="win"' : '') + '>' + esc(sb) + '</i></span><span class="trn-duel-sn">' + esc(d.b) + '</span></div>' +
        '<div class="trn-duel-meta"><span class="trn-status done">' + esc(t("won") + ": " + d.winner) + '</span><span class="trn-status ' + cls + '">' + esc(label) + '</span>' + (sheet === "written" ? '<a class="mf-record-link" href="/matches/">' + esc(t("leaderboardLink")) + '</a>' : '') + '<button type="button" class="trn-mini gold" data-mf-evidence="' + esc(d.id) + '">' + esc(proofs.length ? t("viewEvidence") + " (" + proofs.length + ")" : t("addEvidence")) + '</button></div></div></article>';
    });
    html += '</div>';
    existing.innerHTML = html;
  }
  function gateUI() {
    var name = me();
    var blocked = verified() && name && !onLeaderboard(name);
    document.querySelectorAll(".trn-board-challenge, .trn-chal").forEach(function (el) {
      if (blocked) {
        el.hidden = true;
        el.setAttribute("aria-hidden", "true");
        el.dataset.mfBlocked = "1";
      } else if (el.dataset.mfBlocked === "1") {
        el.hidden = false;
        el.removeAttribute("aria-hidden");
        delete el.dataset.mfBlocked;
      }
    });
  }
  function enhance() {
    gateUI();
    var wrap = document.getElementById("challenges-wrap");
    if (!wrap) return;
    var name = me();
    var verifiedMe = verified();
    var board = onLeaderboard(name);
    // Leaderboard-only gate.
    var oldGate = wrap.querySelector(".mf-board-gate");
    if (verifiedMe && name && !board) {
      if (!oldGate) {
        oldGate = document.createElement("div");
        oldGate.className = "trn-gate warn mf-board-gate";
        oldGate.innerHTML = "<div><b>" + esc(t("onlyBoard")) + "</b><p>" + esc(t("onlyBoardSub")) + "</p></div>";
        var first = wrap.querySelector(".fd-sec-head");
        if (first && first.nextSibling) wrap.insertBefore(oldGate, first.nextSibling);
        else wrap.appendChild(oldGate);
      }
    } else if (oldGate) {
      oldGate.remove();
    }
    wrap.querySelectorAll(".trn-duel[data-tr-card^='duel:']").forEach(function (card) {
      if (card.dataset.mfDone === "1") return;
      var id = String(card.getAttribute("data-tr-card") || "").slice(5);
      var d = stateDuel(id);
      if (!d) return;
      card.dataset.mfDone = "1";
      var old = card.querySelector(".mf-confirm");
      if (old) old.remove();
      var isMine = name && (String(d.a).toLowerCase() === name.toLowerCase() || String(d.b).toLowerCase() === name.toLowerCase());
      var repA = d.reports && d.reports[d.a], repB = d.reports && d.reports[d.b];
      var forumA = d.forum && d.forum[d.a], forumB = d.forum && d.forum[d.b];
      var phrases = phrasesFor(d);
      var mismatch = !!(d.review && d.review.status === "pending");
      var box = document.createElement("div");
      box.className = "mf-confirm";
      var html = '<div class="mf-confirm-head"><span>' + esc(t("confirmTitle")) + '</span><div class="mf-chips">' +
        '<span class="mf-who">' + esc(d.a) + '</span>' +
        statusChip(t("website"), repA ? "site" : "") +
        statusChip(t("forum"), forumA ? "forum" : "") +
        '<span class="mf-who">' + esc(d.b) + '</span>' +
        statusChip(t("website"), repB ? "site" : "") +
        statusChip(t("forum"), forumB ? "forum" : "") +
        '</div></div>';
      if (d.winner) {
        var st = d.sheet && d.sheet.status;
        var label = st === "written" ? t("recorded") : st === "error" ? t("queued") : t("adding");
        var cls = st === "written" ? "ok" : st === "error" ? "warn" : "wait";
        html += '<div class="mf-record ' + cls + '"><span class="mf-record-dot"></span><b>' + esc(label) + '</b>' +
          (st === "written" ? '<a class="mf-record-link" href="/matches/">' + esc(t("leaderboardLink")) + '</a>' : "") + '</div>';
        var proofs = stateProofs(id);
        if (isMine) {
          html += '<div class="mf-actions"><button type="button" class="mf-btn gold" data-mf-evidence="' + esc(id) + '">' +
            esc(proofs.length ? t("viewEvidence") + " (" + proofs.length + ")" : t("addEvidence")) + '</button></div>';
        } else if (proofs.length) {
          html += '<div class="mf-actions"><button type="button" class="mf-btn" data-mf-evidence="' + esc(id) + '">' +
            esc(t("viewEvidence") + " (" + proofs.length + ")") + '</button></div>';
        }
      } else if (phrases.length && (!(name && ((String(d.a).toLowerCase() === name.toLowerCase() && repA) || (String(d.b).toLowerCase() === name.toLowerCase() && repB))) || mismatch)) {
        var phrase = phrases[0];
        if (name && String(d.a).toLowerCase() === name.toLowerCase() && !repA && repB) phrase = phrases.find(function (p) { return p.score.a === Number(repB.legs[0].b) && p.score.b === Number(repB.legs[0].a); }) || phrases[0];
        else if (name && String(d.b).toLowerCase() === name.toLowerCase() && !repB && repA) phrase = phrases.find(function (p) { return p.score.a === Number(repA.legs[0].a) && p.score.b === Number(repA.legs[0].b); }) || phrases[0];
        else if (phrases.length > 1) {
          var opp = name && String(d.a).toLowerCase() === name.toLowerCase() ? d.b : d.a;
          var oppPhrase = phrases.find(function (p) {
            var rep = d.reports && d.reports[opp];
            var leg = rep && rep.legs && rep.legs[0];
            return leg && p.score.a === Number(leg.a) && p.score.b === Number(leg.b);
          });
          if (oppPhrase) phrase = oppPhrase;
        }
        var mineConfirmed = name && ((String(d.a).toLowerCase() === name.toLowerCase() && forumA) || (String(d.b).toLowerCase() === name.toLowerCase() && forumB));
        var forumTitleHtml = esc(t("forumTitle")).replace("{forum}", '<a class="mf-link" href="' + FORUM + '" target="_blank" rel="noopener">' + esc(t("forumLink")) + '</a>');
        html += '<div class="mf-forum"><div class="mf-forum-title">' + forumTitleHtml + '</div>' +
          '<p class="mf-forum-hint">' + esc(t(mismatch ? "forumHintMismatch" : "forumHint")) + '</p>' +
          '<div class="mf-phrase"><code>' + esc(phrase.phrase) + '</code><button type="button" class="mf-btn sm" data-mf-copy="' + esc(phrase.phrase) + '">' + esc(t("copy")) + '</button></div>' +
          '<div class="mf-actions">' +
          '<a class="mf-link" href="' + FORUM + '" target="_blank" rel="noopener">' + esc(t("openForum")) + ' ↗</a>' +
          (mineConfirmed ? '<span class="mf-note ok">' + esc(t("confirmed")) + ' ✓</span>' : '<button type="button" class="mf-btn gold" data-mf-forumcheck="' + esc(id) + '">' + esc(t("posted")) + '</button>') +
          '</div></div>';
      } else if (name && ((String(d.a).toLowerCase() === name.toLowerCase() && repA) || (String(d.b).toLowerCase() === name.toLowerCase() && repB))) {
        html += '<p class="mf-hint">' + esc(t("reportSent")) + '</p>';
      } else if (repA || repB) {
        html += '<p class="mf-hint">' + esc(t("reportSent")) + '</p>';
      } else if (isMine) {
        html += '<p class="mf-hint">' + esc(t("reportHint")) + '</p>';
      }
      box.innerHTML = html;
      var bot = card.querySelector(".trn-duel-bot");
      if (bot && bot.parentNode) bot.parentNode.insertBefore(box, bot);
      else card.appendChild(box);
    });
    renderRecent();
  }
  function checkForum(id, silent) {
    if (!silent) toast(t("checking"));
    return api("/forum/check", { id: id }).then(function (r) {
      return refreshState().then(function () {
        var d = id ? stateDuel(id) : null;
        if (d && d.winner) toast(t("matchAdded"), "ok");
        else if (r && r.confirmed && r.confirmed.length) toast(t("forumFound"), "ok");
        else if (!silent) toast(t("checkAgain"));
      });
    }).catch(function (e) {
      if (!silent) toast(e && e.message ? e.message : t("checkAgain"), "bad");
    });
  }
  var modal = null;
  function closeModal() {
    if (modal) { modal.remove(); modal = null; document.documentElement.classList.remove("mf-modal-open"); }
  }
  function proofHTML(p) {
    var f = p.file || {};
    var isLink = f.type === "video/link" || (f.url && !/challenges\/proof-file/.test(String(f.url)) && /^https?:/i.test(String(f.url)));
    var media = "";
    if (isLink) {
      media = '<a class="mf-proof-link" href="' + esc(f.url || "#") + '" target="_blank" rel="noopener">' + esc(f.name || f.url || "Video link") + ' ↗</a>';
    } else if (f.url) {
      if (String(f.type || "").indexOf("video/") === 0) media = '<video class="mf-proof-media" controls preload="metadata" src="' + esc(f.url) + '"></video>';
      else media = '<a href="' + esc(f.url) + '" target="_blank" rel="noopener"><img class="mf-proof-media" src="' + esc(f.url) + '" alt="" loading="lazy"></a>';
    }
    var rv = p.review && p.review.status ? p.review.status : "";
    var rvLabel = rv === "approved" ? t("evidenceApproved") : rv === "rejected" ? t("evidenceRejected") : t("evidencePending");
    return '<div class="mf-proof"><div class="mf-proof-media-wrap">' + media + '</div>' +
      '<div class="mf-proof-meta"><b>' + esc(f.name || "Evidence") + '</b>' +
      '<span class="mf-proof-by">' + esc(p.from || "") + '</span>' +
      (p.note ? '<span class="mf-proof-note">' + esc(p.note) + '</span>' : '') +
      '<span class="mf-proof-state ' + esc(rv || "pending") + '">' + esc(rvLabel) + '</span></div></div>';
  }
  function openEvidence(id) {
    var d = stateDuel(id);
    if (!d) { toast(t("evidenceGated")); return; }
    var name = me();
    var isMine = name && (String(d.a).toLowerCase() === name.toLowerCase() || String(d.b).toLowerCase() === name.toLowerCase());
    if (!d.winner || !d.review || d.review.status !== "confirmed") { toast(t("evidenceGated")); return; }
    closeModal();
    var proofs = stateProofs(id);
    var remaining = Math.max(0, MAX_FILES - proofs.length);
    modal = document.createElement("div");
    modal.className = "mf-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = '<div class="mf-dialog">' +
      '<button type="button" class="mf-x" aria-label="' + esc(t("close")) + '">✕</button>' +
      '<h3 class="mf-title">' + esc(t("evidenceTitle")) + '</h3>' +
      '<p class="mf-sub"><span>' + esc(d.a) + ' vs ' + esc(d.b) + '</span><span class="mf-winner">' + esc(d.winner) + ' won</span></p>' +
      '<p class="mf-hint">' + esc(t("evidenceHint")) + '</p>' +
      '<div class="mf-proofs">' + (proofs.length ? proofs.map(proofHTML).join("") : '<p class="mf-empty">' + esc(t("evidenceEmpty")) + '</p>') + '</div>' +
      (isMine && remaining > 0 ? '<div class="mf-form">' +
        '<label class="mf-label">' + esc(t("evidenceFiles")) + '</label>' +
        '<input type="file" class="mf-file" multiple accept="image/*,video/*">' +
        '<div class="mf-previews"></div>' +
        '<label class="mf-label">' + esc(t("evidenceLink")) + '</label>' +
        '<input type="url" class="mf-input mf-link" placeholder="' + esc(t("evidenceLinkPh")) + '" autocomplete="off">' +
        '<label class="mf-label">' + esc(t("evidenceNote")) + '</label>' +
        '<input type="text" class="mf-input mf-note" maxlength="160" placeholder="' + esc(t("evidenceNotePh")) + '" autocomplete="off">' +
        '<div class="mf-form-foot"><span class="mf-msg" role="status"></span><button type="button" class="mf-btn gold mf-upload">' + esc(t("evidenceSubmit")) + '</button></div>' +
      '</div>' : (isMine ? '<p class="mf-hint">' + esc(t("evidenceMax")) + '</p>' : "")) +
      '</div>';
    document.body.appendChild(modal);
    document.documentElement.classList.add("mf-modal-open");
    modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
    modal.querySelector(".mf-x").addEventListener("click", closeModal);
    var fileInput = modal.querySelector(".mf-file");
    var previews = modal.querySelector(".mf-previews");
    var selected = [];
    function renderFiles() {
      if (!previews) return;
      previews.innerHTML = selected.map(function (f, i) {
        var url = URL.createObjectURL(f);
        return '<div class="mf-prev">' + (String(f.type || "").indexOf("video/") === 0 ? '<video src="' + url + '" muted></video>' : '<img src="' + url + '" alt="">') +
          '<button type="button" data-mf-rm="' + i + '" aria-label="' + esc(t("remove")) + '">✕</button><span>' + esc(f.name) + '</span></div>';
      }).join("");
      previews.querySelectorAll("[data-mf-rm]").forEach(function (b) {
        b.addEventListener("click", function () { selected.splice(Number(b.dataset.mfRm), 1); renderFiles(); });
      });
    }
    if (fileInput) {
      fileInput.addEventListener("change", function () {
        var msg = modal.querySelector(".mf-msg");
        for (var i = 0; i < fileInput.files.length; i++) {
          var f = fileInput.files[i];
          if (selected.length >= remaining) { if (msg) msg.textContent = t("evidenceMax"); break; }
          if (!/^(image|video)\//.test(f.type || "")) { if (msg) msg.textContent = t("evidenceOnly"); continue; }
          if (String(f.type).indexOf("video/") === 0 && f.size > MAX_VIDEO) { if (msg) msg.textContent = t("evidenceVidMax"); continue; }
          if (String(f.type).indexOf("image/") === 0 && f.size > MAX_IMAGE) { if (msg) msg.textContent = t("evidenceImgMax"); continue; }
          selected.push(f);
        }
        fileInput.value = "";
        renderFiles();
      });
    }
    var uploadBtn = modal.querySelector(".mf-upload");
    if (uploadBtn) uploadBtn.addEventListener("click", function () {
      var msg = modal.querySelector(".mf-msg");
      var link = modal.querySelector(".mf-link") ? modal.querySelector(".mf-link").value.trim() : "";
      var note = modal.querySelector(".mf-note") ? modal.querySelector(".mf-note").value.trim() : "";
      if (!selected.length && !link) { if (msg) msg.textContent = t("evidenceEmpty"); return; }
      if (link && !/^https:\/\/[^\s]+$/i.test(link)) { if (msg) msg.textContent = t("evidenceLinkBad"); return; }
      uploadBtn.disabled = true;
      uploadBtn.textContent = t("evidenceUploading");
      var chain = Promise.resolve();
      var uploadOne = function (file) {
        var fd = new FormData();
        fd.append("id", id); fd.append("name", name); fd.append("claim", claimFor(name));
        if (file) fd.append("file", file); else fd.append("url", link);
        if (note) fd.append("note", note);
        return fetch(API + "/proof", { method: "POST", body: fd, cache: "no-store" }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok || !j || !j.ok) throw new Error((j && j.error) || "Upload failed");
            return j;
          });
        });
      };
      selected.forEach(function (f) { chain = chain.then(function () { return uploadOne(f); }); });
      if (link) chain = chain.then(function () { return uploadOne(null); });
      chain.then(function () { return refreshState(); }).then(function () {
        toast(t("evidenceAdded"), "ok");
        openEvidence(id);
      }).catch(function (e) {
        if (msg) msg.textContent = e && e.message ? e.message : "Upload failed";
        uploadBtn.disabled = false;
        uploadBtn.textContent = t("evidenceSubmit");
      });
    });
  }
  function enhanceReportModal() {
    document.querySelectorAll(".trn-modal").forEach(function (m) {
      if (m.querySelector("#trn-du-a") && !m.classList.contains("mf-report")) {
        m.classList.add("mf-report");
        var picker = m.querySelector(".trn-picker");
        if (picker) picker.style.display = "none";
        var note = m.querySelector(".trn-note");
        if (note && /proof|screenshot|video/i.test(note.textContent || "")) note.style.display = "none";
        var scoreRow = m.querySelector(".trn-legrow");
        var oldHint = m.querySelector(".trn-scorehint");
        if (oldHint) {
          oldHint.textContent = t("reportHint");
        } else {
          var hint = document.createElement("p");
          hint.className = "mf-hint mf-report-hint";
          hint.textContent = t("reportHint");
          if (scoreRow && scoreRow.parentNode) scoreRow.parentNode.insertBefore(hint, scoreRow.nextSibling);
        }
      }
    });
  }
  function onDocClick(e) {
    var target = e.target && e.target.closest ? e.target : null;
    if (!target) return;
    var chalBtn = target.closest(".trn-board-challenge, .trn-chal, [data-trchallenge]");
    if (chalBtn && verified() && !onLeaderboard(me())) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      toast(t("onlyBoard"), "bad");
      return;
    }
    var copy = target.closest("[data-mf-copy]");
    if (copy) {
      e.preventDefault();
      var text = copy.getAttribute("data-mf-copy") || "";
      var done = function () { toast(t("copied"), "ok"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
      else done();
      return;
    }
    var fc = target.closest("[data-mf-forumcheck]");
    if (fc) { e.preventDefault(); checkForum(fc.getAttribute("data-mf-forumcheck")); return; }
    var ev = target.closest("[data-mf-evidence]");
    if (ev) { e.preventDefault(); openEvidence(ev.getAttribute("data-mf-evidence")); return; }
    if (modal && e.target === modal) closeModal();
  }
  document.addEventListener("click", onDocClick, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });
  var scheduled = 0;
  function schedule() {
    if (scheduled) return;
    scheduled = setTimeout(function () { scheduled = 0; gateUI(); enhanceReportModal(); enhance(); }, 40);
  }
  function wrapTourneys() {
    var T = window.Tourneys;
    if (!T || T.__mfWrapped) return;
    T.__mfWrapped = true;
    var origRender = T.render;
    if (typeof origRender === "function") {
      T.render = function () { var r = origRender.apply(this, arguments); schedule(); return r; };
    }
    var origInvite = T.openInvite;
    if (typeof origInvite === "function") {
      T.openInvite = function () {
        if (verified() && !onLeaderboard(me())) { toast(t("onlyBoard"), "bad"); return; }
        var r = origInvite.apply(this, arguments);
        schedule();
        return r;
      };
    }
    var origCan = T.canInvite;
    if (typeof origCan === "function") {
      T.canInvite = function (name) { return origCan.call(this, name) && onLeaderboard(me()); };
    }
    var origBoot = T.boot;
    if (typeof origBoot === "function") {
      T.boot = function () { var r = origBoot.apply(this, arguments); schedule(); return r; };
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { wrapTourneys(); schedule(); });
  else { wrapTourneys(); schedule(); }
  setTimeout(wrapTourneys, 100);
  setTimeout(wrapTourneys, 600);
  var mo = new MutationObserver(function () { schedule(); });
  if (document.body) mo.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("hashchange", schedule);
  window.addEventListener("popstate", schedule);
  setInterval(function () {
    if (document.hidden) return;
    var s = readState();
    var duels = Array.isArray(s.duels) ? s.duels : [];
    var hasPending = duels.some(function (d) { return d && !d.winner && d.reports && Object.keys(d.reports).length; });
    if (hasPending && document.getElementById("challenges-wrap")) checkForum("", true);
  }, 30000);
  window.lbMatchflow = { refresh: refreshState, enhance: enhance, checkForum: checkForum };
})();
