/* Track Edge Sports Lab: the paper-testing tracker for sports. Every result comes from TEStats (the one formatter).
   Commission is each sport's own note in the feed. Order: most settled results first. */
(function () {
  var DATA = null;
  var LOAD_ERR = false;
  var curSport = "all";
  var showAll = false;
  var showUnsettledSports = false;
  var showDeepMobile = false;
  var isOpen = false;
  var activeTileIdx = 0;
  var navObserverBound = false;

  var LEGACY_Z = "[" + String.fromCharCode(122, 90) + "\\uFF3A\\uFF5A\\u0396\\u0417]";
  var LEGACY_A = "[" + String.fromCharCode(97, 65) + "\\uFF21\\uFF41\\u0430\\u0410\\u03B1\\u0391\\u00E0-\\u00E5\\u00C0-\\u00C5]";
  var LEGACY_C = "[" + String.fromCharCode(99, 67) + "\\uFF23\\uFF43\\u0441\\u0421\\u03F2\\u03F9\\u00E7\\u00C7]";
  var LEGACY_ZW = "[\\u200B-\\u200F\\u2060\\uFEFF]*";
  var LEGACY_CORE = LEGACY_Z + LEGACY_ZW + LEGACY_A + LEGACY_ZW + LEGACY_C;
  var LB = "(?<![a-zA-Z\\u0400-\\u04FF\\u0370-\\u03FF])";
  var LA = "(?![a-zA-Z\\u0400-\\u04FF\\u0370-\\u03FF])";
  var LEGACY_TEST_RE = new RegExp(LB + LEGACY_CORE + LA, "i");
  var LEGACY_SYS_RE = new RegExp(LB + LEGACY_CORE + "['\u2018\u2019`]s\\s+system" + LA, "gi");
  var LEGACY_POSS_SP_RE = new RegExp(LB + LEGACY_CORE + "['\u2018\u2019`]s\\s+", "gi");
  var LEGACY_POSS_END_RE = new RegExp(LB + LEGACY_CORE + "['\u2018\u2019`]s" + LA, "gi");
  var LEGACY_WORD_RE = new RegExp(LB + LEGACY_CORE + LA, "gi");

  function TS() { return window.TEStats; }
  function fmtRet(roi, n, opts) { return TS().formatReturn(roi, n, opts); }

  function cleanText(s) {
    if (window.TE90 && window.TE90.sanitizeText) return window.TE90.sanitizeText(s);
    if (typeof s !== "string" || !LEGACY_TEST_RE.test(s)) return s;
    return s
      .replace(LEGACY_SYS_RE, "Track Edge Combined System")
      .replace(LEGACY_POSS_SP_RE, "Track Edge ")
      .replace(LEGACY_POSS_END_RE, "Track Edge")
      .replace(LEGACY_WORD_RE, "Runner");
  }
  function makeCloneMap() {
    if (typeof WeakMap === "function") return new WeakMap();
    if (typeof Map === "function") return new Map();
    var ks = [], vs = [];
    return {
      has: function (o) { return ks.indexOf(o) >= 0; },
      get: function (o) { var idx = ks.indexOf(o); return idx >= 0 ? vs[idx] : undefined; },
      set: function (o, v) { ks.push(o); vs.push(v); }
    };
  }
  function cleanObj(val, seen) {
    if (window.TE90 && window.TE90.sanitizeData) return window.TE90.sanitizeData(val);
    if (typeof val === "string") return cleanText(val);
    if (!val || typeof val !== "object") return val;
    var map = (seen && typeof seen.get === "function" && typeof seen.set === "function") ? seen : makeCloneMap();
    if (map.has(val)) return map.get(val);
    if (Array.isArray(val)) {
      var arr = new Array(val.length);
      map.set(val, arr);
      for (var i = 0; i < val.length; i++) arr[i] = cleanObj(val[i], map);
      return arr;
    }
    var out = {};
    map.set(val, out);
    Object.keys(val).forEach(function (k) { out[cleanText(k)] = cleanObj(val[k], map); });
    return out;
  }

  function esc(s) {
    return String(s == null ? "" : cleanText(String(s))).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtTime(iso) {
    if (!iso) return "Soon";
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "Soon";
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch (e) { return "Soon"; }
  }
  function cc(r) { return r.cls === "up" ? "pos" : r.cls === "down" ? "neg" : "early"; }
  function strictFiniteNum(v) {
    if (v == null || typeof v === "boolean") return null;
    if (typeof v === "string" && v.trim() === "") return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  function betfairNetRoiPct(grossRoiPct, hitPct, commRate) {
    var effComm = commRate === undefined ? null : commRate;
    if (effComm === null) return null;
    if (window.TE90 && window.TE90.betfairNetRoiPct) {
      return window.TE90.betfairNetRoiPct(grossRoiPct, hitPct, effComm, 0);
    }
    var gNum = strictFiniteNum(grossRoiPct);
    var hNum = strictFiniteNum(hitPct);
    var cNum = strictFiniteNum(effComm);
    if (gNum === null || hNum === null || cNum === null) return null;
    if (cNum < 0 || cNum > 0.5) return null;
    var rg = gNum / 100;
    var h = Math.max(0, Math.min(1, hNum / 100));
    var c = cNum;
    var drag = c * Math.max(0, rg + (1 - h));
    var net = rg - drag;
    if (!Number.isFinite(drag) || !Number.isFinite(net)) return null;
    return {
      grossRoiPct: Math.round(rg * 10000) / 100,
      commissionRatePct: Math.round(c * 1000) / 10,
      commissionDragPp: Math.round(drag * 10000) / 100,
      netRoiPct: Math.round(net * 10000) / 100,
      flippedNegative: rg > 0 && net < 0
    };
  }
  var netRoi = betfairNetRoiPct;

  function sportComm(D, sportKey, testObj) {
    if (testObj && /\b0%\s*comm/i.test(String(testObj.name || "") + " " + String(testObj.rule_short || ""))) {
      return { stated: true, rate: 0, rates: [0], pct: 0, pcts: [0], text: "no commission (bookmaker rule)", noCommission: true };
    }
    var sp = (D && D.sports || []).find(function (s) { return s && s.key === sportKey; });
    return TS().getCommission(sp);
  }

  function commNetText(D, t) {
    if (!TS().enough(t.bets)) return "";
    var sc = sportComm(D, t.sport, t);
    if (!sc.stated) return " Commission not stated.";
    if (sc.noCommission) return " No commission on this one.";
    var parts = sc.rates.map(function (rate) {
      var res = netRoi(t.roi_pct, t.strike_pct, rate);
      return res ? TS().say("return", res.netRoiPct, t.bets, 1, true) + " after " + TS().estimate(100 * rate) + " commission" : "";
    }).filter(Boolean);
    return parts.length ? " Would be " + parts.join(", or ") + "." : " Commission not stated.";
  }

  function ensureContainer() {
    var el = document.getElementById("sportsLabPage");
    if (!el) {
      el = document.createElement("section");
      el.id = "sportsLabPage";
      el.setAttribute("aria-label", "Sports Lab Paper Testing");
      var host = document.querySelector("main") || document.body;
      if (host && host.parentNode) host.parentNode.insertBefore(el, host.nextSibling);
      else document.body.appendChild(el);
    }
    return el;
  }

  function syncNavState() {
    document.querySelectorAll(".sl-nav-btn").forEach(function (b) {
      b.classList.toggle("on", isOpen);
      b.classList.toggle("active", isOpen);
      b.setAttribute("aria-current", isOpen ? "page" : "false");
    });
    if (isOpen) {
      document.querySelectorAll("#pgrow button:not(.sl-nav-btn), #tabbar button:not(.sl-nav-btn)").forEach(function (b) {
        b.classList.remove("on", "active");
      });
    }
  }

  function setOpen(flag) {
    isOpen = !!flag;
    var el = ensureContainer();
    el.classList.toggle("is-open", isOpen);
    document.body.classList.toggle("sl-open", isOpen);
    try {
      if (isOpen && location.hash !== "#sports") history.pushState(null, "", "#sports");
      else if (!isOpen && location.hash === "#sports") history.replaceState(null, "", location.pathname + location.search);
    } catch (e) {}
    injectNav();
    syncNavState();
    if (isOpen) {
      render();
      if (typeof window.scrollTo === "function") window.scrollTo(0, 0);
    }
  }

  document.addEventListener("click", function (e) {
    if (isOpen && e.target.closest && e.target.closest("[data-go], [data-pg]")) setOpen(false);
  }, true);
  ["popstate", "hashchange"].forEach(function (n) {
    window.addEventListener(n, function () {
      if (isOpen && location.hash !== "#sports") { setOpen(false); } else if (!isOpen && location.hash === "#sports") setOpen(true);
    });
  });

  /* Neutral ordering: largest settled sample (N) first, then active markets, then A–Z — NEVER winner-first */
  function orderSportsNeutral(sports) {
    return (sports || []).slice().sort(function (a, b) {
      if ((b.bets || 0) !== (a.bets || 0)) return (b.bets || 0) - (a.bets || 0);
      if ((b.active_markets || 0) !== (a.active_markets || 0)) return (b.active_markets || 0) - (a.active_markets || 0);
      return String(a.label || "").localeCompare(String(b.label || ""));
    });
  }

  function buildChartsPanel(D) {
    var sports = orderSportsNeutral(D.sports);
    var settledSports = sports.filter(function (s) { return (s.bets || 0) > 0; });
    var shown = showUnsettledSports ? sports : (settledSports.length ? settledSports : sports);
    var totBets = 0, totWins = 0, totMiss = 0, totUnits = 0;
    sports.forEach(function (s) {
      totBets += (s.bets || 0);
      totWins += (s.wins || 0);
      totMiss += (s.missed || 0);
      totUnits += (s.units || 0);
    });
    var big = TS().enough(totBets), winPct = big ? 100 * totWins / totBets : 0;
    var totRet = fmtRet(totBets ? 100 * totUnits / totBets : null, totBets);
    var ringHtml = '<div class="sl-ring-card">' +
      '<div class="sl-ring" style="background:' + (big ? "conic-gradient(#5ef29e 0 " + winPct + "%, #3d5c50 " + winPct + "% 100%)" : "conic-gradient(rgba(255,255,255,.15) 0 100%)") + '" aria-hidden="true"><b>' + totWins + '</b></div>' +
      '<div class="sl-ring-info"><h3>All ' + sports.length + ' sports, won and missed</h3>' +
      '<div class="sl-ring-nums">' +
        '<span class="g">● ' + totWins + ' won</span>' +
        '<span class="r">● ' + totMiss + ' missed</span>' +
        '<span class="m">Win rate ' + esc(TS().say("rate", totBets ? 100 * totWins / totBets : null, totBets)) + '</span>' +
        '<span class="m">Return before commission <b class="sl-tot ' + cc(totRet) + '">' + esc(totRet.withCount) + '</b></span>' +
      '</div></div></div>';

    var maxAbs = 25;
    shown.forEach(function (s) { var r = fmtRet(s.roi_pct, s.bets); if (r.ok) maxAbs = Math.max(maxAbs, Math.abs(r.roi)); });
    var barRows = shown.map(function (s) {
      var r = fmtRet(s.roi_pct, s.bets);
      var wPct = r.ok ? Math.min(48, Math.max(4, (Math.abs(r.roi) / maxAbs) * 48)) : 0;
      var fill = r.ok ? '<span class="sl-bar-fill ' + cc(r) + '" style="width:' + wPct.toFixed(1) + '%"></span>' : '';
      var valHtml = '<span class="sl-bar-val ' + (s.bets ? cc(r) : "wait") + '">' + esc(r.withCount) + '</span>';
      return '<div class="sl-bar-row"><span class="sl-bar-lbl">' + esc(s.short) + '</span>' +
        '<div class="sl-bar-track"><span class="sl-bar-zero"></span>' + fill + '</div>' + valHtml + '</div>';
    }).join("");

    var barsHtml = '<div class="sl-bars">' +
      '<div class="sl-bars-hd"><span>Return by sport before commission, most results first</span><span style="color:rgba(235,248,240,.8)">middle line = break-even</span></div>' +
      barRows + '</div>';

    return '<div class="sl-panel">' + ringHtml + barsHtml + '</div>';
  }

  function buildPerSportCharts(D) {
    var sports = orderSportsNeutral(D.sports);
    var settledSports = sports.filter(function (s) { return (s.bets || 0) > 0; });
    var unsettledCount = sports.length - settledSports.length;
    var shown = showUnsettledSports ? sports : (settledSports.length ? settledSports : sports);

    var cards = shown.map(function (s) {
      var has = (s.bets || 0) > 0;
      var r = fmtRet(s.roi_pct, s.bets);
      var comm = TS().getCommission(s);
      var ok = TS().enough(s.bets), wp = ok ? Number(s.win_pct) || 0 : 0;
      var ringBg = ok
        ? "conic-gradient(#5ef29e 0 " + wp + "%, #3d5c50 " + wp + "% 100%)"
        : "conic-gradient(rgba(255,255,255,.14) 0 100%)";
      var roiCls = has ? cc(r) : "wait";
      var roiTxt = r.withCount;
      var tiles = (s.recent_tiles || []).slice(-12);
      var sq = [];
      for (var i = 0; i < 12; i++) {
        if (i < tiles.length) sq.push('<s class="' + (tiles[i] === "W" ? "w" : "l") + '"></s>');
        else sq.push('<s></s>');
      }
      var splitLine = has
        ? '<span>Win rate ' + esc(TS().say("rate", (s.bets > 0 && s.wins != null) ? (100 * s.wins / s.bets) : s.win_pct, s.bets, 0, true)) + '</span>'
        : '<span class="m">' + s.active_markets + ' live markets tracking</span>';
      var subLine = has
        ? '<span class="m">' + s.wins + ' won, ' + s.missed + ' missed · ' + esc(comm.text) + '</span>'
        : '<span class="m">' + s.test_count + ' paper tests · ' + esc(comm.text) + '</span>';
      var act = curSport === s.key ? " on" : "";
      return '<button type="button" class="sl-scard' + act + '" data-sp="' + esc(s.key) + '" data-card="1">' +
        '<div class="sl-sc-top"><b>' + esc(s.label) + '</b><span class="sl-sc-roi ' + roiCls + '">' + esc(roiTxt) + '</span></div>' +
        '<div class="sl-sc-mid">' +
          '<div class="sl-sc-ring" style="background:' + ringBg + '"><span>' + (has ? s.wins : "0") + '</span></div>' +
          '<div class="sl-sc-meta">' + splitLine + subLine + '</div>' +
        '</div>' +
        '<div class="sl-sc-sq" aria-hidden="true">' + sq.join("") + '</div>' +
        '</button>';
    }).join("");

    var toggleBtn = unsettledCount > 0
      ? '<button type="button" class="sl-more" id="slToggleSports" style="margin-top:10px">' + (showUnsettledSports ? 'Hide ' + unsettledCount + ' sports with 0 settled bets' : 'Showing ' + settledSports.length + ' of ' + sports.length + ' sports. Show ' + unsettledCount + ' with 0 settled bets') + '</button>'
      : '';
    return '<div class="sl-sp-charts">' +
      '<div class="sl-sec-h"><h2>' + (showUnsettledSports ? 'All ' + sports.length + ' Sports' : 'All ' + shown.length + ' Sports With Settled Results (of ' + sports.length + ' tracked)') + '</h2><small>Most settled bets first, ahead and behind together. Tap any sport to see its tests below.</small></div>' +
      '<div class="sl-sp-grid">' + cards + '</div>' + toggleBtn + '</div>';
  }

  function render() {
    var el = ensureContainer();
    if (!DATA) {
      el.innerHTML = LOAD_ERR
        ? '<div class="sl-hd"><div><span class="sl-eye">Paper Testing · Sports Lab</span><h1>Sports Lab</h1><p>Could not load the latest sports paper-test data right now.</p><button type="button" class="sl-more" id="slRetryLoad">Try again</button></div></div>'
        : '<div class="sl-hd"><div><span class="sl-eye">Paper Testing · Sports Lab</span><h1>Sports Lab</h1><p>Loading live sports paper tracker...</p></div></div>';
      var rb = el.querySelector("#slRetryLoad");
      if (rb) rb.addEventListener("click", function () { LOAD_ERR = false; render(); loadData(); });
      return;
    }
    var D = DATA;
    var sports = D.sports || [];
    /* Neutral order for tests: largest N descending, then name A–Z (never winner-first) */
    var tests = (D.tests || [])
      .filter(function (t) { return curSport === "all" || t.sport === curSport; })
      .slice()
      .sort(function (a, b) {
        return (Number(b.bets) || 0) - (Number(a.bets) || 0) || String(a.name || "").localeCompare(String(b.name || ""));
      });
    var upcoming = (D.upcoming || []).filter(function (u) { return curSport === "all" || u.sport === curSport; });
    var visibleTests = showAll ? tests : tests.slice(0, 14);

    var pillsHtml = '<button type="button" class="sl-pill' + (curSport === "all" ? " on" : "") + '" data-sp="all">All ' + sports.length + ' Sports (' + (D.tests || []).length + ')</button>' +
      orderSportsNeutral(sports).map(function (s) {
        return '<button type="button" class="sl-pill' + (curSport === s.key ? " on" : "") + '" data-sp="' + esc(s.key) + '">' + esc(s.short) + ' (' + (s.bets || 0) + ')</button>';
      }).join("");

    var testRows = visibleTests.map(function (t) {
      var r = fmtRet(t.roi_pct, t.bets);
      var ruleClean = TS().cleanLabel(t.rule_short, t.bets, false);
      var angleClean = TS().cleanLabel(t.angle, t.bets, false);
      var metaLine = t.bets > 0
        ? esc(ruleClean) + ' · ' + t.won_clean + ' won, ' + t.missed + ' missed' + (r.tooSmall ? "" : '. Win rate ' + esc(TS().say("rate", (t.bets > 0 && t.won_clean != null) ? (100 * t.won_clean / t.bets) : t.strike_pct, t.bets, 0, true)) + ", " + esc(TS().range(t.won_clean, t.bets)) + ". " + esc(TS().say("return", t.recent30_roi, 30, 1, true)) + " over the last 30." + esc(commNetText(D, t)))
        : esc(angleClean + (ruleClean ? ' · ' + ruleClean : ''));
      var roiHtml = '<em class="sl-roi ' + (t.bets ? cc(r) : "wait") + '">' + esc(r.withCount) + '</em>';
      return '<li class="sl-row">' +
        '<span class="sl-stag ' + esc(t.sport) + '">' + esc(String(t.sport || "").replace(/_/g, " ")) + '</span>' +
        '<div class="sl-info"><div class="sl-info-top"><b>' + esc(t.name) + '</b></div><small>' + metaLine + '</small></div>' +
        roiHtml + '</li>';
    }).join("");

    var moreBtn = (!showAll && tests.length > visibleTests.length)
      ? '<button type="button" class="sl-more" id="slShowAll">Showing ' + visibleTests.length + ' of ' + tests.length + ' paper tests. Show all ' + tests.length + '</button>'
      : '';

    var upRows = upcoming.slice(0, 12).map(function (u) {
      return '<li class="sl-up-row">' +
        '<span class="sl-stag ' + esc(u.sport) + '">' + esc(String(u.sport || "").replace(/_/g, " ")) + '</span>' +
        '<div class="sl-info"><b>' + esc(u.event) + '</b><small>' + esc((u.comp ? u.comp + " · " : "") + u.market) + '</small></div>' +
        '<span class="sl-up-t">' + esc(fmtTime(u.start)) + '</span></li>';
    }).join("") || '<li class="sl-up-row"><div class="sl-info"><small>Watching for next live markets in this sport.</small></div></li>';

    /* Plain-English archive staleness note (zero developer jargon) */
    var appFresh = (window.TE90 && window.TE90.checkAppDataFreshness) ? window.TE90.checkAppDataFreshness(window.APP_DATA) : null;
    var staleNote = "";
    if (appFresh && appFresh.stale) {
      var dtTxt = appFresh.dataTo ? TS().dayLabel(appFresh.dataTo, true) : "date missing";
      staleNote = " · Historical racing archive last updated " + esc(dtTxt) + " (more than a day old).";
    }

    /* Data-driven commission summary from sports_lab.json comm_note fields */
    var commNotes = [];
    sports.forEach(function (s) {
      if (s && s.comm_note && commNotes.indexOf(s.comm_note) < 0) commNotes.push(s.comm_note);
    });
    var commSummary = commNotes.length ? ("Commission, from the feed: " + commNotes.join("; ")) : "Commission: not stated";

    el.innerHTML = '<div class="sl-hd">' +
      '<div><span class="sl-eye">' + sports.length + ' sports on paper, separate from horses and dogs</span>' +
      '<h1>Sports Lab' + (D.total_tests ? ' (' + D.total_tests + ' paper tests)' : '') + '</h1>' +
      '<p>Sports and tests are listed with the most results first, whether they are ahead or behind. Under 30 results you see “not enough data”. Returns are before commission unless it says so. ' + esc(commSummary) + staleNote + '</p></div>' +
      '<div class="sl-kpis"><div><b>' + TS().statedOrNot(D.total_active_markets) + '</b><small>live markets</small></div><div><b>' + TS().statedOrNot(D.total_tests) + '</b><small>paper tests</small></div><div><b>' + TS().statedOrNot(D.total_settled_markets) + '</b><small>settled</small></div></div>' +
      '</div>' +
      '<div class="sl-viz sl-one">' + buildChartsPanel(D) + '</div>' +
      buildPerSportCharts(D) +
      '<button type="button" class="sl-app-tog" id="slToggleDeep">' + (showDeepMobile ? 'Hide full test breakdown' : 'Show all tests &amp; live matches') + '</button>' +
      '<div class="sl-deep" id="slDeepSection"><div class="sl-pills">' + pillsHtml + '</div>' +
      '<div class="sl-cols">' +
        '<div><div class="sl-sec-h"><h2>Active Paper Tests (' + tests.length + ')</h2><small>Most results first · Updated ' + esc(D.updated) + '</small></div><ul class="sl-list">' + testRows + '</ul>' + moreBtn + '</div>' +
        '<div><div class="sl-sec-h"><h2>Next Live Markets Tracked</h2><small>Prices are logged before each match</small></div><ul class="sl-list">' + upRows + '</ul></div>' +
      '</div></div>';

    el.classList.toggle("show-deep", showDeepMobile);

    el.querySelectorAll("[data-sp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sp = btn.getAttribute("data-sp") || "all";
        var fromCard = btn.getAttribute("data-card") === "1";
        curSport = sp;
        showAll = false;
        if (fromCard && window.innerWidth <= 640) {
          showDeepMobile = true;
        }
        render();
        if (fromCard && window.innerWidth <= 640) {
          var deep = document.getElementById("slDeepSection");
          if (deep && deep.scrollIntoView) deep.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
    var more = el.querySelector("#slShowAll");
    if (more) more.addEventListener("click", function () { showAll = true; render(); });
    var tog = el.querySelector("#slToggleSports");
    if (tog) tog.addEventListener("click", function () { showUnsettledSports = !showUnsettledSports; render(); });
    var dbtn = el.querySelector("#slToggleDeep");
    if (dbtn) dbtn.addEventListener("click", function () { showDeepMobile = !showDeepMobile; render(); });
  }

  function injectNav() {
    var pg = document.getElementById("pgrow");
    var tb = document.getElementById("tabbar");
    if (pg && !pg.querySelector(".sl-nav-btn")) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "sl-nav-btn" + (isOpen ? " on active" : "");
      b.textContent = "Sports Lab";
      b.addEventListener("click", function () { setOpen(true); });
      var toolsBtn = Array.from(pg.querySelectorAll("button")).find(function (x) { return /tools/i.test(x.textContent || ""); });
      if (toolsBtn && toolsBtn.nextSibling) pg.insertBefore(b, toolsBtn.nextSibling);
      else pg.appendChild(b);
      if (!pg.dataset.slBound) {
        pg.dataset.slBound = "1";
        pg.addEventListener("click", function (e) {
          if (e.target.closest("button") && !e.target.closest(".sl-nav-btn")) setOpen(false);
        });
      }
    }
    if (tb) {
      tb.querySelectorAll("button, a").forEach(function (btn) {
        if (/performance/i.test(btn.textContent || "")) {
          var sp = btn.querySelector("span:last-child");
          if (sp) sp.textContent = "Stats";
          else btn.childNodes.forEach(function (n) { if (n.nodeType === 3 && /performance/i.test(n.nodeValue)) n.nodeValue = "Stats"; });
        }
      });
      if (!tb.querySelector(".sl-nav-btn")) {
        var m = document.createElement("button");
        m.type = "button";
        m.className = "sl-nav-btn" + (isOpen ? " on active" : "");
        m.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M5.6 5.6c4.2 3.2 4.2 9.6 0 12.8M18.4 5.6c-4.2 3.2-4.2 9.6 0 12.8"></path></svg><span>Sports</span>';
        m.addEventListener("click", function () { setOpen(true); });
        tb.appendChild(m);
      }
      if (!tb.dataset.slBound) {
        tb.dataset.slBound = "1";
        tb.addEventListener("click", function (e) {
          if (e.target.closest("button") && !e.target.closest(".sl-nav-btn")) setOpen(false);
        });
      }
    }
    if (!navObserverBound && typeof MutationObserver !== "undefined") {
      var obs = new MutationObserver(function () {
        var p = document.getElementById("pgrow");
        var t = document.getElementById("tabbar");
        var needP = p && !p.querySelector(".sl-nav-btn");
        var needT = t && (!t.querySelector(".sl-nav-btn") || /performance/i.test(t.textContent || ""));
        if (needP || needT) { injectNav(); syncNavState(); }
      });
      if (pg) obs.observe(pg, { childList: true, subtree: true });
      if (tb) obs.observe(tb, { childList: true, subtree: true });
      if (pg || tb) navObserverBound = true;
    }
  }

  /* No ?t= cache-buster so Service Worker offline cache hits reliably */
  function loadData() {
    fetch("./sports_lab.json", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) {
      if (j) { DATA = cleanObj(j); LOAD_ERR = false; if (isOpen) render(); }
    }).catch(function () {
      LOAD_ERR = true;
      if (isOpen && !DATA) render();
    });
  }

  function boot() {
    injectNav();
    loadData();
    setTimeout(injectNav, 600);
    setInterval(loadData, 10 * 60 * 1000);
    if (location.hash === "#sports" || location.search.indexOf("p=sports") >= 0) {
      setTimeout(function () { setOpen(true); }, 300);
    }
    window.addEventListener("hashchange", function () {
      if (location.hash === "#sports" && !isOpen) setOpen(true);
    });
  }

  window.TESLGuard = {
    cleanText: cleanText,
    cleanObj: cleanObj,
    netRoi: netRoi,
    betfairNetRoiPct: betfairNetRoiPct,
    renderSportsLab: function (payload) {
      DATA = cleanObj(payload);
      LOAD_ERR = false;
      isOpen = true;
      render();
      return ensureContainer().innerHTML;
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
