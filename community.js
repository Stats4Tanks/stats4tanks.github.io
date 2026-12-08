/* TierStats community layer.
   Restores the two things the rebuild dropped: the feedback loop (send, ticket,
   reply check, admin inbox) and the header notification bell (team replies,
   identity reminder, live 1v1 activity). Self-contained: it never depends on
   app.js internals, and a backend outage only disables these panels. */
(function () {
  "use strict";

  if (window.lbCommunity && window.lbCommunity.version) return;

  var ADMIN_PAGE = !!(document.body && document.body.classList.contains("tadm-page"));
  var API = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
    ? "http://127.0.0.1:8799"
    : "https://tierstats-publish.tierstats.workers.dev";
  var LIVE_API = "https://tierstats-publish.tierstats.workers.dev";

  var K = {
    tickets: "tt1v1_fb_tickets",
    seen: "tt1v1_fb_seen",
    cache: "tt1v1_fb_cache",
    draft: "tt1v1_fb_draft",
    notifSeen: "tt1v1_notif_seen",
    dismissed: "tt1v1_notif_dismissed",
    verifySince: "tt1v1_verify_since",
    verifySnooze: "tt1v1_verify_snooze",
    token: "tt1v1_admin_api"
  };

  var STR = {
    en: {
      close: "Close", notif: "Notifications", notifMark: "Mark all read", notifNew: "{n} new", notifEmpty: "You're all caught up.",
      notifEmptySub: "Team replies and updates about your account appear here.",
      notifFoot: "Send feedback",
      replyTitle: "The team replied to your feedback", replyBody: "Ticket {id} \u00b7 {text}", readReply: "Read the reply",
      verifyTitle: "Verify your identity", verifyBody: "A one-time in-game check unlocks posting and joining 1v1s under your name.",
      verifyCta: "Verify now", liveOne: "{n} player is looking for a 1v1 now", liveMany: "{n} players are looking for a 1v1 now",
      liveNone: "No one is looking right now", dismiss: "Dismiss",
      timeNow: "just now", timeMin: "{n}m ago", timeHour: "{n}h ago", timeDay: "{n}d ago",
      fbKicker: "Talk to the team", fbTitle: "Send us", fbTitleGold: "feedback", fbSub: "Bug report, idea, question or a shout-out. Every message is read by a human.",
      fbTabSend: "Send a message", fbTabCheck: "Check a reply", fbName: "Name", fbOptional: "optional", fbContact: "Email or Discord",
      fbMessage: "Your message", fbNamePh: "What should we call you?", fbContactPh: "you@example.com", fbMsgPh: "Type your message\u2026",
      fbSend: "Send message", fbFoot: "Read by a human. Keep your ticket code to check for a reply.",
      fbCheckSub: "Enter the ticket code you got when you sent your message.", fbCheck: "Check", fbChecking: "Checking\u2026",
      fbRecent: "Recent tickets", fbNoTicket: "No message found with that ticket code.", fbNet: "Network error. Try again in a moment.",
      fbSendErr: "Could not send your message. Try again in a moment.", fbWriteFirst: "Write a message first. A few words is plenty.",
      fbThanks: "This helps a lot, thank you.", fbThanksSub: "Your message is being reviewed. Keep your ticket code to check back for a reply.",
      fbTicket: "Ticket", fbTicketCopy: "Click to copy", fbCopied: "Copied", fbDone: "Done", fbCheckLink: "Check a reply",
      fbTeamReplies: "Team replies", fbStatusOpen: "Your message is being reviewed.", fbStatusAnswered: "The team has replied.",
      fbStatusResolved: "Resolved. Your message has been handled.", fbEmptyReply: "No reply yet. Check back after the team has reviewed it.",
      fbRate: "Too many messages right now. Try again a little later.", fbOffline: "The feedback service is unavailable right now.",
      fbReplyTitle: "The team replied", fbViewReply: "View reply", fbGotIt: "Got it", fbTicketTip: "Click to copy the ticket code",
      fbTicketWord: "ticket"
    },
    zh: {
      close: "\u5173\u95ed", notif: "\u901a\u77e5", notifMark: "\u5168\u90e8\u6807\u4e3a\u5df2\u8bfb", notifNew: "{n} \u6761\u65b0\u901a\u77e5",
      notifEmpty: "\u6682\u65e0\u65b0\u6d88\u606f\u3002", notifEmptySub: "\u56e2\u961f\u7684\u56de\u590d\u548c\u8d26\u53f7\u76f8\u5173\u66f4\u65b0\u4f1a\u51fa\u73b0\u5728\u8fd9\u91cc\u3002",
      notifFoot: "\u53d1\u9001\u53cd\u9988",
      replyTitle: "\u56e2\u961f\u56de\u590d\u4e86\u4f60\u7684\u53cd\u9988", replyBody: "\u5de5\u5355 {id} \u00b7 {text}", readReply: "\u67e5\u770b\u56de\u590d",
      verifyTitle: "\u9a8c\u8bc1\u4f60\u7684\u8eab\u4efd", verifyBody: "\u4e00\u6b21\u6e38\u620f\u5185\u68c0\u67e5\uff0c\u5373\u53ef\u7528\u4f60\u7684\u540d\u5b57\u53d1\u5e03\u548c\u53c2\u4e0e 1v1\u3002",
      verifyCta: "\u7acb\u5373\u9a8c\u8bc1", liveOne: "{n} \u4f4d\u73a9\u5bb6\u6b63\u5728\u5bfb\u627e 1v1",
      liveMany: "{n} \u4f4d\u73a9\u5bb6\u6b63\u5728\u5bfb\u627e 1v1", liveNone: "\u73b0\u5728\u8fd8\u6ca1\u6709\u4eba\u5728\u627e 1v1", dismiss: "\u5ffd\u7565",
      timeNow: "\u521a\u521a", timeMin: "{n} \u5206\u949f\u524d", timeHour: "{n} \u5c0f\u65f6\u524d", timeDay: "{n} \u5929\u524d",
      fbKicker: "\u548c\u56e2\u961f\u804a\u804a", fbTitle: "\u53d1\u9001", fbTitleGold: "\u53cd\u9988",
      fbSub: "Bug \u62a5\u544a\u3001\u5efa\u8bae\u3001\u95ee\u9898\u6216\u4e00\u53e5\u52a0\u6cb9\u3002\u6bcf\u6761\u6d88\u606f\u90fd\u4f1a\u6709\u4eba\u9605\u8bfb\u3002",
      fbTabSend: "\u53d1\u9001\u6d88\u606f", fbTabCheck: "\u67e5\u770b\u56de\u590d", fbName: "\u540d\u5b57", fbOptional: "\u53ef\u9009",
      fbContact: "\u90ae\u7bb1\u6216 Discord", fbMessage: "\u4f60\u7684\u6d88\u606f", fbNamePh: "\u600e\u4e48\u79f0\u547c\u4f60\uff1f",
      fbContactPh: "you@example.com", fbMsgPh: "\u8f93\u5165\u6d88\u606f\u2026", fbSend: "\u53d1\u9001\u6d88\u606f",
      fbFoot: "\u4eba\u5de5\u9605\u8bfb\u3002\u4fdd\u7559\u5de5\u5355\u53f7\u7801\uff0c\u4ee5\u4fbf\u56de\u6765\u67e5\u770b\u56de\u590d\u3002",
      fbCheckSub: "\u8f93\u5165\u53d1\u9001\u6d88\u606f\u65f6\u5f97\u5230\u7684\u5de5\u5355\u53f7\u7801\u3002", fbCheck: "\u67e5\u8be2", fbChecking: "\u67e5\u8be2\u4e2d\u2026",
      fbRecent: "\u6700\u8fd1\u7684\u5de5\u5355", fbNoTicket: "\u6ca1\u6709\u627e\u5230\u8fd9\u4e2a\u5de5\u5355\u53f7\u7801\u3002", fbNet: "\u7f51\u7edc\u9519\u8bef\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
      fbSendErr: "\u6d88\u606f\u672a\u80fd\u53d1\u9001\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002", fbWriteFirst: "\u5148\u5199\u70b9\u4ec0\u4e48\u5427\uff0c\u51e0\u4e2a\u5b57\u5c31\u884c\u3002",
      fbThanks: "\u8fd9\u5bf9\u6211\u4eec\u5f88\u6709\u5e2e\u52a9\uff0c\u8c22\u8c22\u3002", fbThanksSub: "\u4f60\u7684\u6d88\u606f\u6b63\u5728\u5ba1\u9605\u3002\u4fdd\u7559\u5de5\u5355\u53f7\u7801\uff0c\u968f\u65f6\u56de\u6765\u67e5\u770b\u56de\u590d\u3002",
      fbTicket: "\u5de5\u5355", fbTicketCopy: "\u70b9\u51fb\u590d\u5236", fbCopied: "\u5df2\u590d\u5236", fbDone: "\u5b8c\u6210", fbCheckLink: "\u67e5\u770b\u56de\u590d",
      fbTeamReplies: "\u56e2\u961f\u56de\u590d", fbStatusOpen: "\u4f60\u7684\u6d88\u606f\u6b63\u5728\u5ba1\u9605\u3002", fbStatusAnswered: "\u56e2\u961f\u5df2\u56de\u590d\u3002",
      fbStatusResolved: "\u5df2\u5904\u7406\u3002\u4f60\u7684\u6d88\u606f\u5df2\u5b8c\u6210\u5904\u7406\u3002", fbEmptyReply: "\u6682\u65e0\u56de\u590d\u3002\u56e2\u961f\u5ba1\u9605\u540e\u8bf7\u56de\u6765\u67e5\u770b\u3002",
      fbRate: "\u5f53\u524d\u6d88\u606f\u8fc7\u591a\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002", fbOffline: "\u53cd\u9988\u670d\u52a1\u6682\u65f6\u4e0d\u53ef\u7528\u3002",
      fbReplyTitle: "\u56e2\u961f\u5df2\u56de\u590d", fbViewReply: "\u67e5\u770b\u56de\u590d", fbGotIt: "\u77e5\u9053\u4e86", fbTicketTip: "\u70b9\u51fb\u590d\u5236\u5de5\u5355\u53f7\u7801",
      fbTicketWord: "\u5de5\u5355"
    },
    ja: {
      close: "\u9589\u3058\u308b", notif: "\u901a\u77e5", notifMark: "\u3059\u3079\u3066\u65e2\u8aad\u306b\u3059\u308b", notifNew: "{n} \u4ef6\u306e\u65b0\u7740",
      notifEmpty: "\u65b0\u3057\u3044\u901a\u77e5\u306f\u3042\u308a\u307e\u305b\u3093\u3002", notifEmptySub: "\u30c1\u30fc\u30e0\u304b\u3089\u306e\u8fd4\u4fe1\u3084\u30a2\u30ab\u30a6\u30f3\u30c8\u306e\u66f4\u65b0\u304c\u3053\u3053\u306b\u8868\u793a\u3055\u308c\u307e\u3059\u3002",
      notifFoot: "\u30d5\u30a3\u30fc\u30c9\u30d0\u30c3\u30af\u3092\u9001\u308b",
      replyTitle: "\u30c1\u30fc\u30e0\u304c\u30d5\u30a3\u30fc\u30c9\u30d0\u30c3\u30af\u306b\u8fd4\u4fe1\u3057\u307e\u3057\u305f", replyBody: "\u30c1\u30b1\u30c3\u30c8 {id} \u00b7 {text}", readReply: "\u8fd4\u4fe1\u3092\u8aad\u3080",
      verifyTitle: "\u8eab\u5206\u3092\u78ba\u8a8d\u3059\u308b", verifyBody: "\u30b2\u30fc\u30e0\u5185\u3067\u4e00\u5ea6\u78ba\u8a8d\u3059\u308b\u3068\u3001\u305d\u306e\u540d\u524d\u3067 1v1 \u306e\u6295\u7a3f\u3068\u53c2\u52a0\u304c\u3067\u304d\u307e\u3059\u3002",
      verifyCta: "\u4eca\u3059\u3050\u78ba\u8a8d", liveOne: "{n} \u4eba\u304c\u4eca 1v1 \u76f8\u624b\u3092\u63a2\u3057\u3066\u3044\u307e\u3059",
      liveMany: "{n} \u4eba\u304c\u4eca 1v1 \u76f8\u624b\u3092\u63a2\u3057\u3066\u3044\u307e\u3059", liveNone: "\u4eca\u306f\u8ab0\u3082 1v1 \u3092\u63a2\u3057\u3066\u3044\u307e\u305b\u3093", dismiss: "\u9589\u3058\u308b",
      timeNow: "\u305f\u3063\u305f\u4eca", timeMin: "{n} \u5206\u524d", timeHour: "{n} \u6642\u9593\u524d", timeDay: "{n} \u65e5\u524d",
      fbKicker: "\u30c1\u30fc\u30e0\u306b\u76f4\u63a5\u9001\u308b", fbTitle: "\u30d5\u30a3\u30fc\u30c9\u30d0\u30c3\u30af\u3092", fbTitleGold: "\u9001\u308b",
      fbSub: "\u30d0\u30b0\u5831\u544a\u3001\u63d0\u6848\u3001\u8cea\u554f\u3001\u5fdc\u63f4\u306e\u4e00\u8a00\u306a\u3069\u3002\u3059\u3079\u3066\u76ee\u3092\u901a\u3057\u307e\u3059\u3002",
      fbTabSend: "\u30e1\u30c3\u30bb\u30fc\u30b8\u3092\u9001\u308b", fbTabCheck: "\u8fd4\u4fe1\u3092\u78ba\u8a8d", fbName: "\u540d\u524d", fbOptional: "\u4efb\u610f",
      fbContact: "\u30e1\u30fc\u30eb\u307e\u305f\u306f Discord", fbMessage: "\u30e1\u30c3\u30bb\u30fc\u30b8", fbNamePh: "\u306a\u3093\u3068\u547c\u3079\u3070\u3044\u3044\uff1f",
      fbContactPh: "you@example.com", fbMsgPh: "\u30e1\u30c3\u30bb\u30fc\u30b8\u3092\u5165\u529b\u2026", fbSend: "\u30e1\u30c3\u30bb\u30fc\u30b8\u3092\u9001\u4fe1",
      fbFoot: "\u4eba\u304c\u8aad\u307f\u307e\u3059\u3002\u30c1\u30b1\u30c3\u30c8\u756a\u53f7\u3092\u4fdd\u5b58\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
      fbCheckSub: "\u30e1\u30c3\u30bb\u30fc\u30b8\u3092\u9001\u3063\u305f\u3068\u304d\u306e\u30c1\u30b1\u30c3\u30c8\u756a\u53f7\u3092\u5165\u529b\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
      fbCheck: "\u78ba\u8a8d", fbChecking: "\u78ba\u8a8d\u4e2d\u2026", fbRecent: "\u6700\u8fd1\u306e\u30c1\u30b1\u30c3\u30c8",
      fbNoTicket: "\u305d\u306e\u30c1\u30b1\u30c3\u30c8\u756a\u53f7\u306f\u898b\u3064\u304b\u308a\u307e\u305b\u3093\u3002", fbNet: "\u30cd\u30c3\u30c8\u30ef\u30fc\u30af\u30a8\u30e9\u30fc\u3067\u3059\u3002\u5c11\u3057\u5f85\u3063\u3066\u518d\u8a66\u884c\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
      fbSendErr: "\u9001\u4fe1\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u5c11\u3057\u5f85\u3063\u3066\u518d\u8a66\u884c\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
      fbWriteFirst: "\u307e\u305a\u30e1\u30c3\u30bb\u30fc\u30b8\u3092\u66f8\u3044\u3066\u304f\u3060\u3055\u3044\u3002\u6570\u8a00\u3067\u5341\u5206\u3067\u3059\u3002",
      fbThanks: "\u52a9\u304b\u308a\u307e\u3059\u3002\u3042\u308a\u304c\u3068\u3046\u3054\u3056\u3044\u307e\u3059\u3002", fbThanksSub: "\u30e1\u30c3\u30bb\u30fc\u30b8\u306f\u78ba\u8a8d\u4e2d\u3067\u3059\u3002\u30c1\u30b1\u30c3\u30c8\u756a\u53f7\u3092\u4fdd\u5b58\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
      fbTicket: "\u30c1\u30b1\u30c3\u30c8", fbTicketCopy: "\u30af\u30ea\u30c3\u30af\u3067\u30b3\u30d4\u30fc", fbCopied: "\u30b3\u30d4\u30fc\u3057\u307e\u3057\u305f", fbDone: "\u9589\u3058\u308b", fbCheckLink: "\u8fd4\u4fe1\u3092\u78ba\u8a8d",
      fbTeamReplies: "\u30c1\u30fc\u30e0\u304b\u3089\u306e\u8fd4\u4fe1", fbStatusOpen: "\u30e1\u30c3\u30bb\u30fc\u30b8\u306f\u78ba\u8a8d\u4e2d\u3067\u3059\u3002", fbStatusAnswered: "\u30c1\u30fc\u30e0\u304c\u8fd4\u4fe1\u3057\u307e\u3057\u305f\u3002",
      fbStatusResolved: "\u5bfe\u5fdc\u6e08\u307f\u3002\u30e1\u30c3\u30bb\u30fc\u30b8\u306f\u51e6\u7406\u3055\u308c\u307e\u3057\u305f\u3002", fbEmptyReply: "\u307e\u3060\u8fd4\u4fe1\u306f\u3042\u308a\u307e\u305b\u3093\u3002\u78ba\u8a8d\u5f8c\u306b\u307e\u305f\u898b\u3066\u304f\u3060\u3055\u3044\u3002",
      fbRate: "\u9001\u4fe1\u304c\u591a\u3059\u304e\u307e\u3059\u3002\u5c11\u3057\u5f85\u3063\u3066\u304b\u3089\u518d\u8a66\u884c\u3057\u3066\u304f\u3060\u3055\u3044\u3002", fbOffline: "\u30d5\u30a3\u30fc\u30c9\u30d0\u30c3\u30af\u6a5f\u80fd\u306f\u73fe\u5728\u5229\u7528\u3067\u304d\u307e\u305b\u3093\u3002",
      fbReplyTitle: "\u30c1\u30fc\u30e0\u304b\u3089\u306e\u8fd4\u4fe1", fbViewReply: "\u8fd4\u4fe1\u3092\u898b\u308b", fbGotIt: "\u4e86\u89e3", fbTicketTip: "\u30af\u30ea\u30c3\u30af\u3067\u30c1\u30b1\u30c3\u30c8\u756a\u53f7\u3092\u30b3\u30d4\u30fc",
      fbTicketWord: "\u30c1\u30b1\u30c3\u30c8"
    },
    ru: {
      close: "\u0417\u0430\u043a\u0440\u044b\u0442\u044c", notif: "\u0423\u0432\u0435\u0434\u043e\u043c\u043b\u0435\u043d\u0438\u044f", notifMark: "\u041f\u0440\u043e\u0447\u0438\u0442\u0430\u0442\u044c \u0432\u0441\u0451", notifNew: "\u041d\u043e\u0432\u044b\u0445: {n}",
      notifEmpty: "\u041d\u043e\u0432\u044b\u0445 \u0443\u0432\u0435\u0434\u043e\u043c\u043b\u0435\u043d\u0438\u0439 \u043d\u0435\u0442.", notifEmptySub: "\u0417\u0434\u0435\u0441\u044c \u043f\u043e\u044f\u0432\u044f\u0442\u0441\u044f \u043e\u0442\u0432\u0435\u0442\u044b \u043a\u043e\u043c\u0430\u043d\u0434\u044b \u0438 \u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f \u0430\u043a\u043a\u0430\u0443\u043d\u0442\u0430.",
      notifFoot: "\u041e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u043e\u0442\u0437\u044b\u0432",
      replyTitle: "\u041a\u043e\u043c\u0430\u043d\u0434\u0430 \u043e\u0442\u0432\u0435\u0442\u0438\u043b\u0430 \u043d\u0430 \u0432\u0430\u0448 \u043e\u0442\u0437\u044b\u0432",
      replyBody: "\u0422\u0438\u043a\u0435\u0442 {id} \u00b7 {text}", readReply: "\u0427\u0438\u0442\u0430\u0442\u044c \u043e\u0442\u0432\u0435\u0442",
      verifyTitle: "\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u043b\u0438\u0447\u043d\u043e\u0441\u0442\u044c",
      verifyBody: "\u041e\u0434\u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0432 \u0438\u0433\u0440\u0435 \u043e\u0442\u043a\u0440\u043e\u0435\u0442 \u043f\u0443\u0431\u043b\u0438\u043a\u0430\u0446\u0438\u044e \u0438 \u0443\u0447\u0430\u0441\u0442\u0438\u0435 \u0432 1v1 \u043f\u043e\u0434 \u0432\u0430\u0448\u0438\u043c \u0438\u043c\u0435\u043d\u0435\u043c.",
      verifyCta: "\u041f\u0440\u043e\u0432\u0435\u0440\u0438\u0442\u044c", liveOne: "{n} \u0432 \u043f\u043e\u0438\u0441\u043a\u0435 1v1",
      liveMany: "{n} \u0432 \u043f\u043e\u0438\u0441\u043a\u0435 1v1", liveNone: "\u0421\u0435\u0439\u0447\u0430\u0441 \u043d\u0438\u043a\u0442\u043e \u043d\u0435 \u0438\u0449\u0435\u0442 1v1", dismiss: "\u0421\u043a\u0440\u044b\u0442\u044c",
      timeNow: "\u0442\u043e\u043b\u044c\u043a\u043e \u0447\u0442\u043e", timeMin: "{n} \u043c\u0438\u043d \u043d\u0430\u0437\u0430\u0434", timeHour: "{n} \u0447 \u043d\u0430\u0437\u0430\u0434", timeDay: "{n} \u0434\u043d \u043d\u0430\u0437\u0430\u0434",
      fbKicker: "\u0421\u0432\u044f\u0437\u0430\u0442\u044c\u0441\u044f \u0441 \u043a\u043e\u043c\u0430\u043d\u0434\u043e\u0439", fbTitle: "\u041e\u0442\u043f\u0440\u0430\u0432\u044c\u0442\u0435 \u043d\u0430\u043c", fbTitleGold: "\u043e\u0442\u0437\u044b\u0432",
      fbSub: "\u041e\u0448\u0438\u0431\u043a\u0430, \u0438\u0434\u0435\u044f, \u0432\u043e\u043f\u0440\u043e\u0441 \u0438\u043b\u0438 \u043f\u0440\u043e\u0441\u0442\u043e \u0441\u043f\u0430\u0441\u0438\u0431\u043e. \u041a\u0430\u0436\u0434\u043e\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u0447\u0438\u0442\u0430\u0435\u0442 \u0447\u0435\u043b\u043e\u0432\u0435\u043a.",
      fbTabSend: "\u041e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435", fbTabCheck: "\u041f\u0440\u043e\u0432\u0435\u0440\u0438\u0442\u044c \u043e\u0442\u0432\u0435\u0442",
      fbName: "\u0418\u043c\u044f", fbOptional: "\u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e", fbContact: "\u041f\u043e\u0447\u0442\u0430 \u0438\u043b\u0438 Discord",
      fbMessage: "\u0412\u0430\u0448\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435", fbNamePh: "\u041a\u0430\u043a \u043a \u0432\u0430\u043c \u043e\u0431\u0440\u0430\u0449\u0430\u0442\u044c\u0441\u044f?",
      fbContactPh: "you@example.com", fbMsgPh: "\u041d\u0430\u043f\u0438\u0448\u0438\u0442\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435\u2026", fbSend: "\u041e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c",
      fbFoot: "\u0427\u0438\u0442\u0430\u0435\u0442 \u0447\u0435\u043b\u043e\u0432\u0435\u043a. \u0421\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u0435 \u043d\u043e\u043c\u0435\u0440 \u0442\u0438\u043a\u0435\u0442\u0430, \u0447\u0442\u043e\u0431\u044b \u043f\u0440\u043e\u0432\u0435\u0440\u0438\u0442\u044c \u043e\u0442\u0432\u0435\u0442.",
      fbCheckSub: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043d\u043e\u043c\u0435\u0440 \u0442\u0438\u043a\u0435\u0442\u0430, \u043a\u043e\u0442\u043e\u0440\u044b\u0439 \u0432\u044b \u043f\u043e\u043b\u0443\u0447\u0438\u043b\u0438 \u043f\u0440\u0438 \u043e\u0442\u043f\u0440\u0430\u0432\u043a\u0435.",
      fbCheck: "\u041f\u0440\u043e\u0432\u0435\u0440\u0438\u0442\u044c", fbChecking: "\u041f\u0440\u043e\u0432\u0435\u0440\u044f\u0435\u043c\u2026", fbRecent: "\u041d\u0435\u0434\u0430\u0432\u043d\u0438\u0435 \u0442\u0438\u043a\u0435\u0442\u044b",
      fbNoTicket: "\u0422\u0438\u043a\u0435\u0442 \u0441 \u0442\u0430\u043a\u0438\u043c \u043d\u043e\u043c\u0435\u0440\u043e\u043c \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d.", fbNet: "\u041e\u0448\u0438\u0431\u043a\u0430 \u0441\u0435\u0442\u0438. \u041f\u043e\u043f\u0440\u043e\u0431\u0443\u0439\u0442\u0435 \u0447\u0443\u0442\u044c \u043f\u043e\u0437\u0436\u0435.",
      fbSendErr: "\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435. \u041f\u043e\u043f\u0440\u043e\u0431\u0443\u0439\u0442\u0435 \u0447\u0443\u0442\u044c \u043f\u043e\u0437\u0436\u0435.",
      fbWriteFirst: "\u0421\u043d\u0430\u0447\u0430\u043b\u0430 \u043d\u0430\u043f\u0438\u0448\u0438\u0442\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435. \u0414\u043e\u0441\u0442\u0430\u0442\u043e\u0447\u043d\u043e \u043d\u0435\u0441\u043a\u043e\u043b\u044c\u043a\u0438\u0445 \u0441\u043b\u043e\u0432.",
      fbThanks: "\u042d\u0442\u043e \u043e\u0447\u0435\u043d\u044c \u043f\u043e\u043c\u043e\u0433\u0430\u0435\u0442. \u0421\u043f\u0430\u0441\u0438\u0431\u043e.",
      fbThanksSub: "\u0421\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u043d\u0430 \u0440\u0430\u0441\u0441\u043c\u043e\u0442\u0440\u0435\u043d\u0438\u0438. \u0421\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u0435 \u043d\u043e\u043c\u0435\u0440 \u0442\u0438\u043a\u0435\u0442\u0430, \u0447\u0442\u043e\u0431\u044b \u0432\u0435\u0440\u043d\u0443\u0442\u044c\u0441\u044f \u0437\u0430 \u043e\u0442\u0432\u0435\u0442\u043e\u043c.",
      fbTicket: "\u0422\u0438\u043a\u0435\u0442", fbTicketCopy: "\u041d\u0430\u0436\u043c\u0438\u0442\u0435, \u0447\u0442\u043e\u0431\u044b \u0441\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c", fbCopied: "\u0421\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u043e",
      fbDone: "\u0413\u043e\u0442\u043e\u0432\u043e", fbCheckLink: "\u041f\u0440\u043e\u0432\u0435\u0440\u0438\u0442\u044c \u043e\u0442\u0432\u0435\u0442",
      fbTeamReplies: "\u041e\u0442\u0432\u0435\u0442\u044b \u043a\u043e\u043c\u0430\u043d\u0434\u044b", fbStatusOpen: "\u0412\u0430\u0448\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u043d\u0430 \u0440\u0430\u0441\u0441\u043c\u043e\u0442\u0440\u0435\u043d\u0438\u0438.",
      fbStatusAnswered: "\u041a\u043e\u043c\u0430\u043d\u0434\u0430 \u043e\u0442\u0432\u0435\u0442\u0438\u043b\u0430.", fbStatusResolved: "\u0420\u0435\u0448\u0435\u043d\u043e. \u0412\u0430\u0448\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u043e\u0431\u0440\u0430\u0431\u043e\u0442\u0430\u043d\u043e.",
      fbEmptyReply: "\u041e\u0442\u0432\u0435\u0442\u0430 \u043f\u043e\u043a\u0430 \u043d\u0435\u0442. \u0417\u0430\u0433\u043b\u044f\u043d\u0438\u0442\u0435 \u043f\u043e\u0437\u0436\u0435.",
      fbRate: "\u0421\u043b\u0438\u0448\u043a\u043e\u043c \u043c\u043d\u043e\u0433\u043e \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0439. \u041f\u043e\u043f\u0440\u043e\u0431\u0443\u0439\u0442\u0435 \u0447\u0443\u0442\u044c \u043f\u043e\u0437\u0436\u0435.",
      fbOffline: "\u0421\u0435\u0440\u0432\u0438\u0441 \u043e\u0442\u0437\u044b\u0432\u043e\u0432 \u0441\u0435\u0439\u0447\u0430\u0441 \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d.",
      fbReplyTitle: "\u041a\u043e\u043c\u0430\u043d\u0434\u0430 \u043e\u0442\u0432\u0435\u0442\u0438\u043b\u0430", fbViewReply: "\u0421\u043c\u043e\u0442\u0440\u0435\u0442\u044c \u043e\u0442\u0432\u0435\u0442", fbGotIt: "\u041f\u043e\u043d\u044f\u0442\u043d\u043e",
      fbTicketTip: "\u041d\u0430\u0436\u043c\u0438\u0442\u0435, \u0447\u0442\u043e\u0431\u044b \u0441\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u043d\u043e\u043c\u0435\u0440 \u0442\u0438\u043a\u0435\u0442\u0430",
      fbTicketWord: "\u0442\u0438\u043a\u0435\u0442"
    }
  };

  /* Form copy and field states added with the feedback refresh. Kept in one
     block so every locale gets the same keys and none falls back mid-form. */
  Object.assign(STR.en, {
    fbSub: "Bug report, idea, question or shout-out. A human reads every message.",
    fbContactPh: "you@example.com or @discord",
    fbRequired: "Required",
    fbMinHint: "5 characters minimum",
    fbFootStrong: "Read by a human.",
    fbFootBody: "Keep your ticket code to check for a reply.",
    fbTicketRequired: "Enter your ticket code.",
    fbWriteFirst: "Please add a few more words so we can help."
  });
  Object.assign(STR.zh, {
    fbContactPh: "you@example.com \u6216 @discord",
    fbRequired: "\u5fc5\u586b",
    fbMinHint: "\u81f3\u5c11 5 \u4e2a\u5b57\u7b26",
    fbFootStrong: "\u4eba\u5de5\u9605\u8bfb\u3002",
    fbFootBody: "\u4fdd\u7559\u5de5\u5355\u53f7\u7801\uff0c\u4ee5\u4fbf\u56de\u6765\u67e5\u770b\u56de\u590d\u3002",
    fbTicketRequired: "\u8bf7\u8f93\u5165\u5de5\u5355\u53f7\u7801\u3002",
    fbWriteFirst: "\u8bf7\u518d\u5199\u51e0\u4e2a\u5b57\uff0c\u65b9\u4fbf\u6211\u4eec\u4e86\u89e3\u60c5\u51b5\u3002"
  });
  Object.assign(STR.ja, {
    fbContactPh: "you@example.com \u307e\u305f\u306f @discord",
    fbRequired: "\u5fc5\u9808",
    fbMinHint: "5\u6587\u5b57\u4ee5\u4e0a",
    fbFootStrong: "\u4eba\u304c\u8aad\u307f\u307e\u3059\u3002",
    fbFootBody: "\u30c1\u30b1\u30c3\u30c8\u756a\u53f7\u3092\u4fdd\u5b58\u3057\u3066\u3001\u8fd4\u4fe1\u3092\u78ba\u8a8d\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
    fbTicketRequired: "\u30c1\u30b1\u30c3\u30c8\u756a\u53f7\u3092\u5165\u529b\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
    fbWriteFirst: "\u72b6\u6cc1\u304c\u308f\u304b\u308b\u3088\u3046\u3001\u3082\u3046\u5c11\u3057\u8a73\u3057\u304f\u66f8\u3044\u3066\u304f\u3060\u3055\u3044\u3002"
  });
  Object.assign(STR.ru, {
    fbContactPh: "you@example.com \u0438\u043b\u0438 @discord",
    fbRequired: "\u041e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e",
    fbMinHint: "\u043d\u0435 \u043c\u0435\u043d\u0435\u0435 5 \u0441\u0438\u043c\u0432\u043e\u043b\u043e\u0432",
    fbFootStrong: "\u0427\u0438\u0442\u0430\u0435\u0442 \u0447\u0435\u043b\u043e\u0432\u0435\u043a.",
    fbFootBody: "\u0421\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u0435 \u043d\u043e\u043c\u0435\u0440 \u0442\u0438\u043a\u0435\u0442\u0430, \u0447\u0442\u043e\u0431\u044b \u043f\u0440\u043e\u0432\u0435\u0440\u0438\u0442\u044c \u043e\u0442\u0432\u0435\u0442.",
    fbTicketRequired: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043d\u043e\u043c\u0435\u0440 \u0442\u0438\u043a\u0435\u0442\u0430.",
    fbWriteFirst: "\u0414\u043e\u0431\u0430\u0432\u044c\u0442\u0435 \u043f\u0430\u0440\u0443 \u0441\u043b\u043e\u0432, \u0447\u0442\u043e\u0431\u044b \u043c\u044b \u043c\u043e\u0433\u043b\u0438 \u043f\u043e\u043c\u043e\u0447\u044c."
  });

  var lang = "en";
  var notifSeen = 0;
  var verifySince = 0;
  var overlay = null;
  var modal = null;
  var bell = null;
  var bellPanel = null;
  var polling = false;
  var pollCursor = 0;
  var lastFocus = null;
  var live = { at: 0, count: 0, loaded: false };
  var formOpened = 0;

  function pickLang() {
    var l = String((document.documentElement && document.documentElement.lang) || "en").toLowerCase();
    return STR[l] ? l : "en";
  }

  function t(key, vars) {
    var s = (STR[lang] && STR[lang][key]) || STR.en[key] || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.replace(new RegExp("\\{" + k + "\\}", "g"), String(vars[k]));
      });
    }
    return s;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function q(sel, root) { return (root || document).querySelector(sel); }

  function read(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || "null");
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ }
  }

  function h(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function ago(ts) {
    var d = Math.max(0, Date.now() - Number(ts || 0));
    if (d < 60000) return t("timeNow");
    if (d < 3600000) return t("timeMin", { n: Math.floor(d / 60000) });
    if (d < 86400000) return t("timeHour", { n: Math.floor(d / 3600000) });
    return t("timeDay", { n: Math.floor(d / 86400000) });
  }

  function fmtTime(ts) {
    try {
      return new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(new Date(Number(ts)));
    } catch (e) {
      return new Date(Number(ts)).toISOString().slice(0, 16).replace("T", " ");
    }
  }

  /* ---------------------------------------------------------------- */
  /* API                                                              */
  /* ---------------------------------------------------------------- */

  function api(path, opts) {
    opts = opts || {};
    var headers = { Accept: "application/json" };
    if (opts.body) headers["Content-Type"] = "application/json";
    if (opts.auth) headers.Authorization = "Bearer " + opts.auth;
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, opts.timeout || 14000);
    return fetch(API + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var e = new Error(j.error || ("HTTP " + r.status));
          e.status = r.status;
          e.data = j;
          throw e;
        }
        return j;
      });
    }).finally(function () { clearTimeout(timer); });
  }

  /* A login request that resolves after Sign out must not put a fresh token
     back into the tab. Logout bumps the generation; stale responses are
     discarded instead of stored. */
  var adminGen = 0;

  function adminToken() {
    try {
      var s = JSON.parse(sessionStorage.getItem(K.token) || "null");
      if (s && s.token && Number(s.exp) > Date.now()) return s.token;
    } catch (e) { /* ignore */ }
    return "";
  }

  function adminLogin(password, timeout) {
    var gen = adminGen;
    return api("/feedback/admin/login", { method: "POST", body: { password: password }, timeout: Number(timeout) > 0 ? Number(timeout) : 14000 })
      .then(function (d) {
        if (!d || !d.token || gen !== adminGen) return false;
        try {
          sessionStorage.setItem(K.token, JSON.stringify({ token: d.token, exp: Number(d.exp) || Date.now() + 8 * 3600000 }));
        } catch (e) { /* private mode */ }
        return true;
      })
      .catch(function (e) {
        if (e && e.status === 401) return false;
        throw e;
      });
  }

  function adminLogout() {
    adminGen++;
    try { sessionStorage.removeItem(K.token); } catch (e) { /* ignore */ }
  }

  function adminApi(path, body) {
    var tok = adminToken();
    if (!tok) {
      var e = new Error("Sign in again");
      e.status = 401;
      return Promise.reject(e);
    }
    return api(path, { method: "POST", body: body || {}, auth: tok }).catch(function (err) {
      /* Only the token that was actually rejected may be cleared. A slow 401
         from an old request must not wipe a token issued in the meantime. */
      if (err && err.status === 401 && adminToken() === tok) adminLogout();
      throw err;
    });
  }

  /* ---------------------------------------------------------------- */
  /* Feedback state                                                   */
  /* ---------------------------------------------------------------- */

  function tickets() {
    var a = read(K.tickets, []);
    if (!Array.isArray(a)) return [];
    return a.filter(function (x) { return x && /^TS-[A-Z0-9]{4,10}$/.test(String(x.id || "")); }).slice(-20);
  }

  function remember(id) {
    var a = tickets().filter(function (x) { return x.id !== id; });
    a.push({ id: id, ts: Date.now() });
    if (a.length > 20) {
      a.slice(0, a.length - 20).forEach(function (x) { dropTicketMeta(x.id); });
    }
    write(K.tickets, a.slice(-20));
  }

  function seen() {
    var m = read(K.seen, {});
    return m && typeof m === "object" ? m : {};
  }

  function markSeen(id, ts) {
    var m = seen();
    var when = Number(ts) || Date.now();
    if (!m[id] || Number(m[id]) < when) {
      m[id] = when;
      write(K.seen, m);
    }
  }

  function cache() {
    var m = read(K.cache, {});
    return m && typeof m === "object" ? m : {};
  }

  function cacheTicket(d) {
    if (!d || !d.id) return;
    var m = cache();
    m[d.id] = d;
    write(K.cache, m);
  }

  function dropTicketMeta(id) {
    var m = cache();
    delete m[id];
    write(K.cache, m);
    var s = seen();
    delete s[id];
    write(K.seen, s);
    write(K.dismissed, dismissed().filter(function (x) {
      return String(x).indexOf("fb:" + id + ":") !== 0;
    }));
  }

  function forgetTicket(id) {
    write(K.tickets, tickets().filter(function (x) { return x.id !== id; }));
    dropTicketMeta(id);
  }

  function latestReply(d) {
    if (!d || !Array.isArray(d.replies)) return null;
    var best = null;
    d.replies.forEach(function (r) {
      if (!r || !String(r.text || "").trim()) return;
      if (!best || Number(r.ts) > Number(best.ts)) best = r;
    });
    return best;
  }

  function ticketMissing(e) {
    return !!(e && e.status === 404 && e.data && /no such ticket|ticket not found/i.test(String(e.data.error || "")));
  }

  function hasUnread(x) {
    var c = cache()[x.id];
    var last = latestReply(c);
    return !!(last && Number(last.ts) > Number(seen()[x.id] || 0));
  }

  function hasClaim() {
    try {
      var c = JSON.parse(localStorage.getItem("tt1v1_av_claims") || "{}");
      return !!(c && typeof c === "object" && Object.keys(c).length);
    } catch (e) { return false; }
  }

  /* ---------------------------------------------------------------- */
  /* Feedback UI                                                      */
  /* ---------------------------------------------------------------- */

  function buildFeedback() {
    if (q("#fb-overlay")) return;

    overlay = document.createElement("div");
    overlay.className = "fb-overlay";
    overlay.id = "fb-overlay";
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="fb-modal" role="dialog" aria-modal="true" aria-labelledby="fb-title">' +
        '<button type="button" class="fb-close" id="fb-close" aria-label="' + esc(t("close")) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
        '<div class="fb-view" id="fb-view-form">' +
          '<div class="fb-head">' +
            '<span class="fb-head-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/><path d="M8.5 11h7M8.5 14.5h4"/></svg></span>' +
            '<div class="fb-head-copy"><p class="fb-kicker" data-cm="fbKicker">' + esc(t("fbKicker")) + '</p>' +
            '<h2 class="fb-title" id="fb-title"><span data-cm="fbTitle">' + esc(t("fbTitle")) + '</span> <span class="gold" data-cm="fbTitleGold">' + esc(t("fbTitleGold")) + "</span></h2>" +
            '<p class="fb-sub" data-cm="fbSub">' + esc(t("fbSub")) + "</p></div>" +
          "</div>" +
          '<div class="fb-tabs" role="tablist">' +
            '<button type="button" class="fb-tab on" id="fb-tab-send" data-fb-tab="send" role="tab" aria-selected="true" aria-controls="fb-pane-send" data-cm="fbTabSend">' + esc(t("fbTabSend")) + "</button>" +
            '<button type="button" class="fb-tab" id="fb-tab-check" data-fb-tab="check" role="tab" aria-selected="false" aria-controls="fb-pane-check" data-cm="fbTabCheck">' + esc(t("fbTabCheck")) + "</button>" +
          "</div>" +
          '<div class="fb-pane" id="fb-pane-send" data-fb-pane="send" role="tabpanel" aria-labelledby="fb-tab-send">' +
            '<div id="fb-banner"></div>' +
            '<div class="fb-grid">' +
              '<div class="fb-field"><label for="fb-name"><span data-cm="fbName">' + esc(t("fbName")) + '</span> <span class="opt" data-cm="fbOptional">' + esc(t("fbOptional")) + '</span></label><input id="fb-name" maxlength="60" autocomplete="off" placeholder="' + esc(t("fbNamePh")) + '" data-cm-ph="fbNamePh"></div>' +
              '<div class="fb-field"><label for="fb-contact"><span data-cm="fbContact">' + esc(t("fbContact")) + '</span> <span class="opt" data-cm="fbOptional">' + esc(t("fbOptional")) + '</span></label><input id="fb-contact" maxlength="120" autocomplete="off" placeholder="' + esc(t("fbContactPh")) + '" data-cm-ph="fbContactPh"></div>' +
            "</div>" +
            '<div class="fb-field fb-field-msg"><label for="fb-msg"><span data-cm="fbMessage">' + esc(t("fbMessage")) + '</span><span class="req" data-cm="fbRequired">' + esc(t("fbRequired")) + '</span></label><textarea id="fb-msg" maxlength="2000" rows="5" required aria-required="true" aria-describedby="fb-count-n fb-send-msg" placeholder="' + esc(t("fbMsgPh")) + '" data-cm-ph="fbMsgPh"></textarea><div class="fb-count-row"><span class="fb-count-hint" data-cm="fbMinHint">' + esc(t("fbMinHint")) + '</span><span class="fb-count" id="fb-count-n"><b>0</b><span> / 2000</span></span></div><p class="fb-msg" id="fb-send-msg" role="status" aria-live="polite"></p></div>' +
            '<input id="fb-company" name="company" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">' +
            '<button type="button" class="fb-btn fb-btn-primary fb-send" id="fb-send"><span class="lbl" data-cm="fbSend">' + esc(t("fbSend")) + '</span><span class="fb-spin" aria-hidden="true"></span></button>' +
            '<p class="fb-foot"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4.5" y="10" width="15" height="10" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke-linecap="round"/></svg><span><b data-cm="fbFootStrong">' + esc(t("fbFootStrong")) + '</b> <span data-cm="fbFootBody">' + esc(t("fbFootBody")) + "</span></span></p>" +
          "</div>" +
          '<div class="fb-pane" id="fb-pane-check" data-fb-pane="check" role="tabpanel" aria-labelledby="fb-tab-check" hidden>' +
            '<p class="fb-pane-sub" data-cm="fbCheckSub">' + esc(t("fbCheckSub")) + "</p>" +
            '<div class="fb-check-form"><input id="fb-ticket-in" maxlength="32" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="TS-XXXXXX" aria-label="' + esc(t("fbTicketWord")) + '" aria-describedby="fb-check-msg"><button type="button" class="fb-btn" id="fb-check"><span class="lbl" data-cm="fbCheck">' + esc(t("fbCheck")) + '</span><span class="fb-spin" aria-hidden="true"></span></button></div>' +
            '<p class="fb-msg" id="fb-check-msg" role="status" aria-live="polite"></p>' +
            '<div class="fb-recent" id="fb-recent" hidden><span class="fb-recent-k" data-cm="fbRecent">' + esc(t("fbRecent")) + '</span><div class="fb-recent-list" id="fb-recent-list"></div></div>' +
            '<div class="fb-reply-wrap" id="fb-reply-wrap" hidden><div class="fb-reply-head"><span data-cm="fbTeamReplies">' + esc(t("fbTeamReplies")) + '</span><span class="fb-reply-n" id="fb-reply-n" hidden></span></div><div class="fb-reply-out" id="fb-reply-out"></div></div>' +
            '<p class="fb-foot"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.4h.01" stroke-linecap="round"/></svg><span><b data-cm="fbFootStrong">' + esc(t("fbFootStrong")) + '</b> <span data-cm="fbFootBody">' + esc(t("fbFootBody")) + "</span></span></p>" +
          "</div>" +
        "</div>" +
        '<div class="fb-view fb-view-done" id="fb-view-done" hidden>' +
          '<div class="fb-checkmark" aria-hidden="true"><svg viewBox="0 0 72 72"><circle class="fb-cm-circle" cx="36" cy="36" r="32"/><path class="fb-cm-tick" d="M22 37.5 31.5 47 50 27"/></svg></div>' +
          '<h2 class="fb-title" data-cm="fbThanks">' + esc(t("fbThanks")) + "</h2>" +
          '<p class="fb-sub" data-cm="fbThanksSub">' + esc(t("fbThanksSub")) + "</p>" +
          '<div class="fb-ticket" id="fb-ticket" role="button" tabindex="0"><span class="fb-ticket-k"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 8.5V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5a2.6 2.6 0 0 0 0 5V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3.5a2.6 2.6 0 0 0 0-5Z"/><path d="M13.5 5v14" stroke-dasharray="2.4 2.6"/></svg><span data-cm="fbTicket">' + esc(t("fbTicket")) + '</span></span><b id="fb-ticket-code">—</b><span class="fb-ticket-copy" data-cm="fbTicketCopy">' + esc(t("fbTicketCopy")) + '</span><span class="fb-copied" id="fb-copied" data-cm="fbCopied">' + esc(t("fbCopied")) + "</span></div>" +
          '<div class="fb-done-actions"><button type="button" class="fb-btn fb-btn-primary" id="fb-done" data-cm="fbDone">' + esc(t("fbDone")) + '</button><button type="button" class="fb-link" id="fb-done-check" data-cm="fbCheckLink">' + esc(t("fbCheckLink")) + "</button></div>" +
        "</div>" +
      "</div>";
    document.body.appendChild(overlay);

    modal = q(".fb-modal", overlay);

    q("#fb-close", overlay).addEventListener("click", closeFeedback);
    q("#fb-done", overlay).addEventListener("click", closeFeedback);
    overlay.addEventListener("mousedown", function (e) { if (e.target === overlay) closeFeedback(); });
    overlay.addEventListener("keydown", onModalKey);

    Array.prototype.forEach.call(overlay.querySelectorAll("[data-fb-tab]"), function (btn) {
      btn.addEventListener("click", function () { setTab(btn.getAttribute("data-fb-tab"), true); });
      btn.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        var next = btn.getAttribute("data-fb-tab") === "send" ? "check" : "send";
        setTab(next, true);
        q('[data-fb-tab="' + next + '"]', overlay).focus();
      });
    });

    var msg = q("#fb-msg", overlay);
    msg.addEventListener("input", function () {
      setCharCount(msg.value.length);
      clearFieldError();
      try { localStorage.setItem(K.draft, msg.value); } catch (e) { /* ignore */ }
    });
    try {
      var draft = localStorage.getItem(K.draft);
      if (draft) { msg.value = draft.slice(0, 2000); setCharCount(msg.value.length); }
    } catch (e) { /* ignore */ }

    q("#fb-send", overlay).addEventListener("click", sendFeedback);
    q("#fb-check", overlay).addEventListener("click", function () { checkTicket(q("#fb-ticket-in", overlay).value); });
    q("#fb-ticket-in", overlay).addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); checkTicket(this.value); }
    });
    q("#fb-ticket-in", overlay).addEventListener("input", function () {
      this.removeAttribute("aria-invalid");
      var info = q("#fb-check-msg", overlay);
      if (info && info.classList.contains("bad")) { info.textContent = ""; info.className = "fb-msg"; }
    });
    q("#fb-done-check", overlay).addEventListener("click", function () {
      var code = q("#fb-ticket-code", overlay).textContent.trim();
      q("#fb-view-done", overlay).hidden = true;
      q("#fb-view-form", overlay).hidden = false;
      if (code && code !== "—") q("#fb-ticket-in", overlay).value = code;
      setTab("check", true);
      if (code && code !== "—") checkTicket(code);
    });
    q("#fb-ticket", overlay).addEventListener("click", copyTicket);
    q("#fb-ticket", overlay).addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); copyTicket(); }
    });
    q("#fb-recent-list", overlay).addEventListener("click", function (e) {
      var chip = e.target.closest("[data-fb-ticket]");
      if (!chip) return;
      q("#fb-ticket-in", overlay).value = chip.getAttribute("data-fb-ticket");
      checkTicket(chip.getAttribute("data-fb-ticket"));
    });
  }

  function localize() {
    var root = document.body;
    Array.prototype.forEach.call(root.querySelectorAll("[data-cm]"), function (el) {
      el.textContent = t(el.getAttribute("data-cm"));
    });
    Array.prototype.forEach.call(root.querySelectorAll("[data-cm-ph]"), function (el) {
      el.setAttribute("placeholder", t(el.getAttribute("data-cm-ph")));
    });
    if (bell) bell.setAttribute("aria-label", t("notif"));
    if (overlay) {
      var close = q("#fb-close", overlay);
      if (close) close.setAttribute("aria-label", t("close"));
      var ticket = q("#fb-ticket", overlay);
      if (ticket) ticket.setAttribute("title", t("fbTicketTip"));
      var input = q("#fb-ticket-in", overlay);
      if (input) input.setAttribute("aria-label", t("fbTicketWord"));
    }
    renderRecent();
    refreshBell();
  }

  function openFeedback(tab, ticketId) {
    if (!overlay) return;
    var mnav = q("#mnav");
    if (mnav) { mnav.classList.remove("show"); }
    var mnavBtn = q("#mnav-btn");
    if (mnavBtn) mnavBtn.setAttribute("aria-expanded", "false");
    var more = q("#nav-info");
    if (more) more.classList.remove("open");
    var moreBtn = q("#nav-info .nav-more-btn");
    if (moreBtn) moreBtn.setAttribute("aria-expanded", "false");
    closeBell();
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.documentElement.classList.add("fb-lock");
    formOpened = Date.now();
    q("#fb-view-done", overlay).hidden = true;
    q("#fb-view-form", overlay).hidden = false;
    sendMsg("");
    clearFieldError();
    var checkMsg = q("#fb-check-msg", overlay);
    if (checkMsg) { checkMsg.textContent = ""; checkMsg.className = "fb-msg"; }
    var ticketIn = q("#fb-ticket-in", overlay);
    if (ticketIn) ticketIn.removeAttribute("aria-invalid");
    var replyWrap = q("#fb-reply-wrap", overlay);
    if (replyWrap) replyWrap.hidden = true;
    var replyOut = q("#fb-reply-out", overlay);
    if (replyOut) replyOut.textContent = "";
    var replyN = q("#fb-reply-n", overlay);
    if (replyN) replyN.hidden = true;
    setTab(tab || "send", false);
    if (ticketId) {
      q("#fb-ticket-in", overlay).value = ticketId;
      setTab("check", false);
      checkTicket(ticketId);
    }
    renderBanner();
    setTimeout(function () {
      var target = tab === "check" ? q("#fb-ticket-in", overlay) : q("#fb-msg", overlay);
      if (target) target.focus();
    }, 70);
  }

  function closeFeedback() {
    if (!overlay || overlay.hidden) return;
    var back = lastFocus;
    lastFocus = null;
    overlay.hidden = true;
    document.documentElement.classList.remove("fb-lock");
    renderBanner();
    if (!back || back === document.body || !back.getClientRects().length) {
      var fallback = [q("#nav-info .nav-more-btn"), q("#mnav-btn"), q(".foot-feedback")];
      back = null;
      for (var i = 0; i < fallback.length; i++) {
        if (fallback[i] && fallback[i].getClientRects().length) { back = fallback[i]; break; }
      }
    }
    if (back && back.focus) {
      try { back.focus(); } catch (e) { /* ignore */ }
    }
  }

  function onModalKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeFeedback();
      return;
    }
    if (e.key !== "Tab") return;
    var f = modal.querySelectorAll('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])');
    var list = Array.prototype.filter.call(f, function (el) {
      return !el.disabled && el.tabIndex !== -1 && el.offsetParent !== null;
    });
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function setTab(name, focus) {
    if (!overlay) return;
    var tab = name === "check" ? "check" : "send";
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-fb-tab]"), function (b) {
      var on = b.getAttribute("data-fb-tab") === tab;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-fb-pane]"), function (p) {
      p.hidden = p.getAttribute("data-fb-pane") !== tab;
    });
    if (tab === "check") renderRecent();
    else renderBanner();
    if (focus) {
      var el = tab === "check" ? q("#fb-ticket-in", overlay) : q("#fb-msg", overlay);
      if (el) setTimeout(function () { el.focus(); }, 40);
    }
  }

  function setCharCount(n) {
    if (!overlay) return;
    var count = q("#fb-count-n", overlay);
    if (!count) return;
    var num = count.querySelector("b");
    if (num) num.textContent = String(n);
    count.classList.toggle("near", n >= 1800);
    count.classList.toggle("max", n >= 2000);
  }

  function clearFieldError() {
    if (!overlay) return;
    var msg = q("#fb-msg", overlay);
    if (msg) msg.removeAttribute("aria-invalid");
    var field = q(".fb-field-msg", overlay);
    if (field) field.classList.remove("invalid");
    var err = q("#fb-send-msg", overlay);
    if (err && err.classList.contains("bad")) sendMsg("");
  }

  function sendMsg(text, kind) {
    var el = q("#fb-send-msg", overlay);
    if (!el) return;
    el.textContent = text || "";
    el.className = "fb-msg" + (kind ? " " + kind : "");
  }

  function sendFeedback() {
    var msgEl = q("#fb-msg", overlay);
    var text = String(msgEl.value || "").trim();
    if (text.length < 5) {
      msgEl.classList.add("fb-nudge");
      setTimeout(function () { msgEl.classList.remove("fb-nudge"); }, 500);
      sendMsg(t("fbWriteFirst"), "bad");
      msgEl.setAttribute("aria-invalid", "true");
      var field = msgEl.closest(".fb-field-msg");
      if (field) field.classList.add("invalid");
      msgEl.focus();
      return;
    }
    var btn = q("#fb-send", overlay);
    btn.classList.add("busy");
    btn.disabled = true;
    sendMsg("");
    api("/feedback", {
      method: "POST",
      body: {
        name: String(q("#fb-name", overlay).value || "").trim(),
        contact: String(q("#fb-contact", overlay).value || "").trim(),
        message: text,
        page: location.pathname + location.hash,
        company: String(q("#fb-company", overlay).value || ""),
        startedAt: formOpened
      }
    }).then(function (d) {
      if (!d || !d.id) throw new Error("no ticket");
      remember(d.id);
      cacheTicket({ id: d.id, ts: d.ts || Date.now(), status: "open", resolved: false, replies: [] });
      markSeen(d.id, Date.now());
      msgEl.value = "";
      setCharCount(0);
      clearFieldError();
      try { localStorage.removeItem(K.draft); } catch (e) { /* ignore */ }
      q("#fb-ticket-code", overlay).textContent = d.id;
      q("#fb-view-form", overlay).hidden = true;
      q("#fb-view-done", overlay).hidden = false;
      q("#fb-ticket-in", overlay).value = d.id;
      updateFeedbackDot();
      refreshBell();
    }).catch(function (e) {
      if (e && e.status === 429) sendMsg(t("fbRate"), "bad");
      else if (e && e.status === 400) sendMsg((e.data && e.data.error) || t("fbSendErr"), "bad");
      else if (!e || !e.status) sendMsg(t("fbNet"), "bad");
      else sendMsg(t("fbSendErr"), "bad");
    }).finally(function () {
      btn.classList.remove("busy");
      btn.disabled = false;
    });
  }

  function checkTicket(raw) {
    var id = String(raw == null ? "" : raw).trim().toUpperCase().replace(/\s+/g, "");
    var out = q("#fb-reply-out", overlay);
    var info = q("#fb-check-msg", overlay);
    var wrap = q("#fb-reply-wrap", overlay);
    var ticketIn = q("#fb-ticket-in", overlay);
    if (!id) {
      if (ticketIn) ticketIn.setAttribute("aria-invalid", "true");
      if (wrap) wrap.hidden = true;
      out.textContent = "";
      info.textContent = t("fbTicketRequired");
      info.className = "fb-msg bad";
      return;
    }
    if (ticketIn) ticketIn.removeAttribute("aria-invalid");
    if (wrap) wrap.hidden = true;
    var btn = q("#fb-check", overlay);
    btn.classList.add("busy");
    btn.disabled = true;
    info.textContent = t("fbChecking");
    info.className = "fb-msg";
    out.textContent = "";
    api("/feedback/status?id=" + encodeURIComponent(id)).then(function (d) {
      cacheTicket(d);
      remember(d.id);
      renderRecent();
      renderReplies(d);
      var last = latestReply(d);
      markSeen(d.id, last ? last.ts : Date.now());
      q("#fb-ticket-in", overlay).value = d.id;
      info.textContent = "";
      info.className = "fb-msg";
      if (ticketIn) ticketIn.removeAttribute("aria-invalid");
      updateFeedbackDot();
      refreshBell();
    }).catch(function (e) {
      out.textContent = "";
      if (wrap) wrap.hidden = true;
      if (ticketMissing(e)) {
        forgetTicket(id);
        renderRecent();
        updateFeedbackDot();
        refreshBell();
        info.textContent = t("fbNoTicket");
        info.className = "fb-msg bad";
      } else {
        info.textContent = t("fbNet");
        info.className = "fb-msg bad";
      }
    }).finally(function () {
      btn.classList.remove("busy");
      btn.disabled = false;
    });
  }

  function renderReplies(d) {
    var out = q("#fb-reply-out", overlay);
    var head = q("#fb-reply-n", overlay);
    var wrap = q("#fb-reply-wrap", overlay);
    if (!out) return;
    out.textContent = "";
    wrap.hidden = false;
    var replies = Array.isArray(d.replies) ? d.replies.filter(function (r) { return r && String(r.text || "").trim(); }) : [];
    head.hidden = !replies.length;
    head.textContent = replies.length ? String(replies.length) : "";

    var status = h("p", "fb-status-line" + (d.resolved ? " is-resolved" : ""));
    var label = d.resolved ? t("fbStatusResolved") : replies.length ? t("fbStatusAnswered") : t("fbStatusOpen");
    var b = h("b", null, label);
    status.appendChild(b);
    out.appendChild(status);

    if (!replies.length) {
      out.appendChild(h("p", "fb-empty-reply", t("fbEmptyReply")));
      return;
    }
    var list = h("div", "fb-reply-list");
    replies.sort(function (a, b2) { return Number(a.ts) - Number(b2.ts); });
    replies.forEach(function (r) {
      var card = h("div", "fb-reply");
      var time = h("time", null, fmtTime(r.ts));
      var p = h("p", null, String(r.text));
      card.append(time, p);
      list.appendChild(card);
    });
    out.appendChild(list);
  }

  function renderRecent() {
    if (!overlay) return;
    var wrap = q("#fb-recent", overlay);
    var list = q("#fb-recent-list", overlay);
    if (!wrap || !list) return;
    var recent = tickets().slice(-4).reverse();
    list.textContent = "";
    recent.forEach(function (t2) {
      var chip = h("button", "fb-chip", t2.id);
      chip.type = "button";
      chip.setAttribute("data-fb-ticket", t2.id);
      list.appendChild(chip);
    });
    wrap.hidden = !recent.length;
    var input = q("#fb-ticket-in", overlay);
    if (recent.length && input && !input.value.trim()) input.value = recent[0].id;
  }

  function renderBanner() {
    if (!overlay) return;
    var host = q("#fb-banner", overlay);
    if (!host) return;
    host.textContent = "";
    var hit = null;
    tickets().slice().reverse().some(function (x) {
      if (!hasUnread(x)) return false;
      var last = latestReply(cache()[x.id]);
      if (last) hit = { id: x.id, text: last.text };
      return !!hit;
    });
    if (!hit) return;

    var box = h("div", "fb-banner");
    var title = h("b", null, t("fbReplyTitle"));
    var line = h("div", "r");
    line.textContent = t("replyBody", { id: hit.id, text: hit.text.length > 150 ? hit.text.slice(0, 147) + "\u2026" : hit.text });
    var actions = h("div", "fb-banner-actions");
    var view = h("button", null, t("fbViewReply"));
    view.type = "button";
    view.addEventListener("click", function () {
      q("#fb-ticket-in", overlay).value = hit.id;
      setTab("check", true);
      checkTicket(hit.id);
    });
    var got = h("button", "ghost", t("fbGotIt"));
    got.type = "button";
    got.addEventListener("click", function () {
      markSeen(hit.id, Date.now());
      renderBanner();
      updateFeedbackDot();
      refreshBell();
    });
    actions.append(view, got);
    box.append(title, line, actions);
    host.appendChild(box);
  }

  function copyTicket() {
    var code = q("#fb-ticket-code", overlay).textContent.trim();
    if (!code || code === "\u2014") return;
    function done() {
      var c = q("#fb-copied", overlay);
      if (c) {
        c.classList.add("show");
        setTimeout(function () { c.classList.remove("show"); }, 1700);
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done).catch(function () { fallbackCopy(code); done(); });
    } else {
      fallbackCopy(code);
      done();
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    ta.remove();
  }

  function updateFeedbackDot() {
    var dot = q("#fb-dot");
    if (!dot) return;
    dot.hidden = !tickets().some(hasUnread);
  }

  /* ---------------------------------------------------------------- */
  /* Bell                                                             */
  /* ---------------------------------------------------------------- */

  function buildBell() {
    var slot = document.getElementById("tt-bell");
    if (!slot) {
      var langSwitch = q(".top-controls .lang-switch");
      if (!langSwitch) return;
      slot = document.createElement("span");
      slot.id = "tt-bell";
      langSwitch.parentNode.insertBefore(slot, langSwitch);
    }
    if (q(".tt-bell-wrap", slot)) return;

    slot.innerHTML =
      '<div class="tt-bell-wrap">' +
        '<button type="button" class="tt-bell-btn" id="tt-bell-btn" aria-label="' + esc(t("notif")) + '" aria-haspopup="dialog" aria-expanded="false" aria-controls="tt-notif-panel">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8.4a6 6 0 1 0-12 0c0 5.2-2 6.6-2 6.6h16s-2-1.4-2-6.6"/><path d="M10.3 19a2 2 0 0 0 3.4 0"/></svg>' +
          '<span class="tt-bell-n" id="tt-bell-n" hidden></span>' +
        "</button>" +
        '<div class="tt-notif" id="tt-notif-panel" role="dialog" aria-label="' + esc(t("notif")) + '" hidden>' +
          '<div class="tt-notif-head"><b data-cm="notif">' + esc(t("notif")) + '</b><span class="tt-notif-count" id="tt-notif-count"></span><button type="button" class="tt-notif-mark" id="tt-notif-mark" data-cm="notifMark">' + esc(t("notifMark")) + "</button></div>" +
          '<div class="tt-notif-body" id="tt-notif-body"></div>' +
          '<div class="tt-notif-foot"><button type="button" id="tt-notif-feedback" data-cm="notifFoot">' + esc(t("notifFoot")) + "</button></div>" +
        "</div>" +
      "</div>";

    bell = q("#tt-bell-btn", slot);
    bellPanel = q("#tt-notif-panel", slot);

    bell.addEventListener("click", function (e) {
      e.stopPropagation();
      if (bellPanel.hidden) openBell();
      else closeBell();
    });
    q("#tt-notif-mark", slot).addEventListener("click", markAllRead);
    q("#tt-notif-feedback", slot).addEventListener("click", function () {
      closeBell();
      openFeedback("send");
    });
    document.addEventListener("click", function (e) {
      if (!bellPanel || bellPanel.hidden) return;
      var target = e.target;
      /* A click handler may re-render the panel before this runs, detaching its
         own button. A detached target is not proof the click was outside. */
      if (!target || target.nodeType !== 1 || !document.contains(target)) return;
      if (!target.closest(".tt-bell-wrap")) closeBell();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && bellPanel && !bellPanel.hidden) closeBell();
    });
  }

  function ensureMeta() {
    var s = Number(localStorage.getItem(K.notifSeen) || 0);
    if (!s) {
      s = Date.now();
      try { localStorage.setItem(K.notifSeen, String(s)); } catch (e) { /* ignore */ }
    }
    notifSeen = s;
    var v = Number(localStorage.getItem(K.verifySince) || 0);
    if (!v) {
      v = Date.now() + 1;
      try { localStorage.setItem(K.verifySince, String(v)); } catch (e) { /* ignore */ }
    }
    verifySince = v;
  }

  function dismissed() {
    var a = read(K.dismissed, []);
    return Array.isArray(a) ? a : [];
  }

  function dismiss(id) {
    var a = dismissed().filter(function (x) { return x !== id; });
    a.push(id);
    write(K.dismissed, a.slice(-80));
  }

  function verifySnoozed() {
    return Date.now() - Number(localStorage.getItem(K.verifySnooze) || 0) < 30 * 86400000;
  }

  function bellItems() {
    var out = [];
    var c = cache();
    var gone = dismissed();
    tickets().forEach(function (x) {
      var rec = c[x.id];
      var last = latestReply(rec);
      if (!last) return;
      var itemId = "fb:" + x.id + ":" + last.ts;
      if (gone.indexOf(itemId) >= 0) return;
      out.push({
        id: itemId,
        kind: "feedback",
        ts: Number(last.ts) || Date.now(),
        title: t("replyTitle"),
        body: t("replyBody", { id: x.id, text: last.text.length > 140 ? last.text.slice(0, 137) + "\u2026" : last.text }),
        action: "feedback",
        ticket: x.id
      });
    });
    if (!hasClaim() && !verifySnoozed() && dismissed().indexOf("verify") === -1) {
      out.push({
        id: "verify",
        kind: "verify",
        ts: verifySince,
        title: t("verifyTitle"),
        body: t("verifyBody"),
        action: "verify"
      });
    }
    return out.sort(function (a, b) { return b.ts - a.ts; });
  }

  function unreadCount(items) {
    return items.filter(function (i) { return i.ts > notifSeen; }).length;
  }

  function refreshBell() {
    if (!bell) return;
    var items = bellItems();
    var n = unreadCount(items);
    var badge = q("#tt-bell-n");
    var count = q("#tt-notif-count");
    if (badge) {
      badge.hidden = !n;
      badge.textContent = n > 9 ? "9+" : String(n);
    }
    if (count) count.textContent = n ? t("notifNew", { n: n }) : "";
    if (bellPanel && !bellPanel.hidden) renderBell(items);
    updateFeedbackDot();
  }

  function renderBell(items) {
    if (!bellPanel) return;
    var body = q("#tt-notif-body");
    body.textContent = "";
    var liveBox = q("#tt-live");
    if (liveBox) liveBox.remove();

    if (live.count > 0 || live.loaded) {
      var a = document.createElement("a");
      a.className = "tt-live";
      a.id = "tt-live";
      a.href = "#/find";
      a.innerHTML = '<span class="tt-live-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4.5 20 10l-9.5 9.5H5v-5.5L14.5 4.5Z"/><path d="m12 7 5 5"/></svg></span>';
      if (live.count > 0) {
        var txt = h("span");
        var b = h("b", null, String(live.count));
        txt.appendChild(b);
        txt.appendChild(document.createTextNode(" " + t(live.count === 1 ? "liveOne" : "liveMany").replace(/^\{n\}\s*/, "")));
        a.appendChild(txt);
      } else {
        a.appendChild(h("span", null, t("liveNone")));
      }
      var arrow = h("span", "tt-live-arrow", "\u2192");
      a.appendChild(arrow);
      a.addEventListener("click", closeBell);
      body.appendChild(a);
    }

    if (!items.length) {
      var empty = h("div", "tt-notif-empty");
      empty.innerHTML = '<span class="tt-notif-empty-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8.4a6 6 0 1 0-12 0c0 5.2-2 6.6-2 6.6h16s-2-1.4-2-6.6"/><path d="M10.3 19a2 2 0 0 0 3.4 0"/></svg></span>';
      empty.appendChild(h("b", null, t("notifEmpty")));
      empty.appendChild(h("p", null, t("notifEmptySub")));
      body.appendChild(empty);
      return;
    }

    items.forEach(function (item) {
      var note = h("article", "tt-note kind-" + item.kind);
      var ico = h("span", "tt-note-ico");
      ico.innerHTML = item.kind === "feedback"
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/><path d="M8.5 11h7M8.5 14.5h4"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.3 2.8 7.6 7 9 4.2-1.4 7-4.7 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>';
      var bodyEl = h("div", "tt-note-body");
      var top = h("div", "tt-note-top");
      top.appendChild(h("b", null, item.title));
      top.appendChild(h("time", null, ago(item.ts)));
      var p = h("p", null, item.body);
      var actions = h("div", "tt-note-actions");
      var act = h("button", null, item.action === "feedback" ? t("readReply") : t("verifyCta"));
      act.type = "button";
      act.addEventListener("click", function () {
        if (item.action === "feedback") {
          closeBell();
          openFeedback("check", item.ticket);
        } else {
          closeBell();
          verifyNow();
        }
      });
      var x = h("button", "tt-note-x", t("dismiss"));
      x.type = "button";
      x.addEventListener("click", function (e) {
        /* Dismissing re-renders the list, which detaches this button. Without
           stopping here, the document click listener sees a detached target,
           decides the click was outside the bell, and closes the panel. */
        e.stopPropagation();
        var hadFocus = document.activeElement === x;
        var list = q("#tt-notif-body");
        var scrollTop = list ? list.scrollTop : 0;
        var note = x.closest(".tt-note");
        var notes = note && note.parentNode
          ? Array.prototype.slice.call(note.parentNode.querySelectorAll(".tt-note"))
          : [];
        var at = Math.max(0, notes.indexOf(note));
        if (item.action === "verify") {
          try { localStorage.setItem(K.verifySnooze, String(Date.now())); } catch (err) { /* ignore */ }
        } else {
          dismiss(item.id);
          markSeen(item.ticket, Date.now());
        }
        refreshBell();
        if (list) list.scrollTop = scrollTop;
        if (!hadFocus) return;
        /* Re-rendering removes the focused button. Keep keyboard users in the
           panel: next Dismiss, or Mark all read once the list is empty. */
        var left = document.querySelectorAll("#tt-notif-body .tt-note");
        var nextNote = left[Math.min(at, left.length - 1)];
        var focusEl = nextNote ? nextNote.querySelector(".tt-note-x") : q("#tt-notif-mark");
        if (!focusEl) return;
        try { focusEl.focus({ preventScroll: true }); } catch (err) { focusEl.focus(); }
      });
      actions.append(act, x);
      bodyEl.append(top, p, actions);
      note.append(ico, bodyEl);
      body.appendChild(note);
    });
  }

  function openBell() {
    if (!bellPanel) return;
    bellPanel.hidden = false;
    bell.setAttribute("aria-expanded", "true");
    renderBell(bellItems());
    loadLive();
    markAllRead();
    setTimeout(function () {
      if (!bellPanel || bellPanel.hidden) return;
      var badge = q("#tt-bell-n");
      if (badge) badge.hidden = true;
      var count = q("#tt-notif-count");
      if (count) count.textContent = "";
    }, 30);
  }

  function closeBell() {
    if (!bellPanel) return;
    bellPanel.hidden = true;
    bell.setAttribute("aria-expanded", "false");
    refreshBell();
  }

  function markAllRead() {
    notifSeen = Date.now();
    try { localStorage.setItem(K.notifSeen, String(notifSeen)); } catch (e) { /* ignore */ }
    var c = cache();
    tickets().forEach(function (x) {
      var last = latestReply(c[x.id]);
      markSeen(x.id, last ? last.ts : Date.now());
    });
    refreshBell();
  }

  function verifyNow() {
    if (typeof window.avVerifyOpen === "function") {
      try { window.avVerifyOpen(true); return; } catch (e) { /* fall through */ }
    }
    location.hash = "#/find";
  }

  function loadLive() {
    if (Date.now() - live.at < 60000) {
      if (bellPanel && !bellPanel.hidden) renderBell(bellItems());
      return;
    }
    fetch(LIVE_API + "/availability?cb=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok && Array.isArray(d.slots)) {
          var now = Number(d.now) || Date.now();
          live = {
            at: Date.now(),
            count: d.slots.filter(function (s) { return s && s.type === "now" && Number(s.end) > now; }).length,
            loaded: true
          };
        }
      }).catch(function () { /* quiet */ }).finally(function () {
        if (bellPanel && !bellPanel.hidden) renderBell(bellItems());
      });
  }

  /* ---------------------------------------------------------------- */
  /* Polling + init                                                   */
  /* ---------------------------------------------------------------- */

  function pollTickets() {
    if (polling || document.hidden) return;
    var all = tickets();
    if (!all.length) { updateFeedbackDot(); return; }
    var start = pollCursor % all.length;
    var list = all.slice(start).concat(all.slice(0, start)).slice(0, 8);
    pollCursor = (start + list.length) % all.length;
    polling = true;
    var changed = false;
    var chain = Promise.resolve();
    list.forEach(function (x) {
      chain = chain.then(function () {
        return api("/feedback/status?id=" + encodeURIComponent(x.id)).then(function (d) {
          if (!d || !d.id) return;
          var prev = cache()[x.id];
          var before = prev ? latestReply(prev) : null;
          var after = latestReply(d);
          if (after && (!before || Number(after.ts) > Number(before.ts))) changed = true;
          cacheTicket(d);
        }).catch(function (e) {
          if (ticketMissing(e)) {
            forgetTicket(x.id);
            changed = true;
          }
        });
      });
    });
    chain.then(function () {
      polling = false;
      updateFeedbackDot();
      refreshBell();
      if (changed && overlay && !overlay.hidden) renderBanner();
    });
  }

  function bindFeedbackTriggers() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-feedback-open]"), function (el) {
      if (el.getAttribute("data-fb-bound")) return;
      el.setAttribute("data-fb-bound", "1");
      el.addEventListener("click", function (e) {
        e.preventDefault();
        openFeedback("send");
      });
    });
  }

  function bootRulesToc(tries) {
    var page = document.getElementById("page-rules");
    var onRules = /\/rules\/?$/.test(location.pathname) || location.hash === "#/rules" || (page && page.classList.contains("active"));
    if (!onRules) return;
    if (page && page.classList.contains("active") && typeof window.lbRulesSync === "function") {
      window.lbRulesSync();
      return;
    }
    if ((tries || 0) < 60) {
      requestAnimationFrame(function () { bootRulesToc((tries || 0) + 1); });
    }
  }

  function init() {
    lang = pickLang();
    ensureMeta();
    if (!ADMIN_PAGE) {
      buildFeedback();
      bindFeedbackTriggers();
      buildBell();
      localize();
      bootRulesToc(0);
      window.addEventListener("hashchange", function () {
        requestAnimationFrame(function () { bootRulesToc(0); });
      });
      document.addEventListener("click", function (e) {
        var jump = e.target.closest && e.target.closest("[data-jump]");
        if (!jump) return;
        setTimeout(function () {
          if (typeof window.lbRulesSync === "function") window.lbRulesSync();
        }, 80);
      });
      updateFeedbackDot();
      refreshBell();
      setTimeout(pollTickets, 2500);
      setInterval(pollTickets, 30000);
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") {
          pollTickets();
          refreshBell();
          if (bellPanel && !bellPanel.hidden) loadLive();
        }
      });
      window.addEventListener("lb-lang", function () {
        lang = pickLang();
        localize();
      });
      window.addEventListener("lb-feedback-refresh", pollTickets);
    }
  }

  window.lbCommunity = {
    version: "1.0",
    api: api,
    adminLogin: adminLogin,
    adminLogout: adminLogout,
    adminApi: adminApi,
    adminToken: adminToken,
    openFeedback: function (tab, id) { if (!ADMIN_PAGE) openFeedback(tab, id); },
    refresh: function () { updateFeedbackDot(); refreshBell(); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
