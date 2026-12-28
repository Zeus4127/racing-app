(function () {
  var DATA = null;
  var LOAD_ERR = false;
  var curSport = "all";
  var showAll = false;
  var showAllSports = false;
  var showDeepMobile = false;
  var isOpen = false;
  var activeTileIdx = 0;
  var navObserverBound = false;

  /* Programmatic legacy third-party owner name pattern (never stored literally).
     Scrubs ASCII, fullwidth, Cyrillic/Greek lookalikes, zero-width obfuscations, shared & circular refs. */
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
  function pct(v) { return (v > 0 ? "+" : "") + Number(v || 0).toFixed(1) + "%"; }
  function fmtTime(iso) {
    if (!iso) return "Soon";
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "Soon";
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch (e) { return "Soon"; }
  }
  function wilsonCI(k, n) {
    if (window.TE90 && window.TE90.wilsonCI) return window.TE90.wilsonCI(k, n);
    k = Math.max(0, Number(k) || 0); n = Math.max(0, Number(n) || 0);
    if (!n) return { lo: 0, hi: 0, p: 0, n: 0 };
    var p = Math.min(1, k / n), z = 1.96, z2 = z * z, d = 1 + z2 / n, c = (p + z2 / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / d;
    return { lo: Math.max(0, (c - h) * 100), hi: Math.min(100, (c + h) * 100), p: p * 100, n: n };
  }
  function maxDD(tiles) {
    if (window.TE90 && window.TE90.maxDrawdownFromTiles) return window.TE90.maxDrawdownFromTiles(tiles);
    var eq = 0, pk = 0, dd = 0;
    (tiles || []).forEach(function (t) {
      var m = /([+-]?\d+(?:\.\d+)?)/.exec(String(t && t.pl_text || ""));
      eq += m ? parseFloat(m[1]) : (t && t.res === "W" ? 1 : -1);
      if (eq > pk) pk = eq;
      if (pk - eq > dd) dd = pk - eq;
    });
    return { maxDD: Math.round(dd * 100) / 100 };
  }
  function safeZ(z, bets) {
    var b = Number(bets) || 0, zv = Number(z);
    return b >= 30 && isFinite(zv) ? zv : null;
  }
  function strictFiniteNum(v) {
    if (v == null || typeof v === "boolean") return null;
    if (typeof v === "string" && v.trim() === "") return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  function betfairNetRoiPct(grossRoiPct, hitPct, commRate) {
    var effComm = commRate === undefined ? 0.05 : commRate;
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
  function badge(st, r30, bets) {
    var b = Number(bets) || 0;
    if (b > 0 && b < 30) {
      return '<span class="sl-form cool" title="Under 30 settled paper bets: not statistically significant">Early Sample (N&lt;30 &mdash; not statistically significant)</span>';
    }
    var cls = st === "HOT" ? "hot" : st === "STEADY" ? "steady" : st === "COOLING" ? "cool" : st === "COLD" ? "cold" : "wait";
    var lbl = st === "WAITING" ? "TRACKING" : st;
    if (st === "HOT" || st === "STEADY" || st === "COOLING") lbl += " · L30 " + pct(r30);
    return '<span class="sl-form ' + cls + '">' + esc(lbl) + '</span>';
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

  /* any other link on the page (logo, Next signal, footer) or the Back button leaves Sports Lab */
  document.addEventListener("click", function (e) {
    if (isOpen && e.target.closest && e.target.closest("[data-go], [data-pg]")) setOpen(false);
  }, true);
  ["popstate", "hashchange"].forEach(function (n) {
    window.addEventListener(n, function () {
      if (isOpen && location.hash !== "#sports") { setOpen(false); } else if (!isOpen && location.hash === "#sports") setOpen(true);
    });
  });

  function buildSquaresPanel(D) {
    var bt = D.best_test;
    var tiles = (bt && bt.tiles) ? bt.tiles : [];
    var totalSlots = 32;
    if (activeTileIdx >= tiles.length) activeTileIdx = Math.max(0, tiles.length - 1);

    var btCI = bt && bt.bets > 0 ? wilsonCI(bt.won_clean, bt.bets) : null;
    var btDD = bt ? maxDD(tiles) : { maxDD: 0 };
    var btZ = bt ? safeZ(bt.luck_z, bt.bets) : null;
    var btNet5 = bt && bt.bets > 0 ? netRoi(bt.roi_pct, bt.strike_pct != null ? bt.strike_pct : (btCI ? btCI.p : 50), 0.05) : null;
    var btGauge = (bt && btCI && window.TE90 && window.TE90.gaugeSVG) ? window.TE90.gaugeSVG({ p: btCI.p, lo: btCI.lo, hi: btCI.hi, n: bt.bets, minN: 30 }) : "";
    var headHtml = bt
      ? '<div class="sl-panel-hd"><div><span class="sl-tag-gold">' + (bt.bets >= 50 ? '#1 Leading Sports Test' : 'Early Sample (N&lt;30 &mdash; not statistically significant)') + ' · ' + esc(String(bt.sport || "").replace(/_/g, " ").toUpperCase()) + '</span><h2>' + esc(bt.name) + '</h2><p>' + esc(bt.rule_short) + (bt.bets >= 50 && btZ != null ? ' · luck z ' + btZ.toFixed(2) : bt.bets < 30 ? ' · Early Sample (N=' + bt.bets + ' < 30 — z suppressed)' : ' · only ' + bt.bets + ' settled, too few to rank') + (btCI ? ' · 95% Wilson CI ' + btCI.lo.toFixed(1) + '–' + btCI.hi.toFixed(1) + '% · Max DD −' + btDD.maxDD.toFixed(2) + 'u' : '') + (btNet5 ? ' · Net @ 5% Betfair comm ' + pct(btNet5.netRoiPct) : '') + '</p>' + btGauge + '</div>' +
        '<div class="sl-mini-kpis"><div><b class="' + (bt.roi_pct < 0 ? "neg" : "") + '">' + pct(bt.roi_pct) + '</b><small>gross return %</small></div><div><b>' + bt.bets + '</b><small>settled (N)</small></div><div><b>&minus;' + btDD.maxDD.toFixed(1) + 'u</b><small>max DD</small></div></div></div>'
      : '<div class="sl-panel-hd"><div><span class="sl-tag-gold">Live Red &amp; Green Results Board</span><h2>Waiting for First Settled Result</h2><p>Green dot = won bet, red = missed bet. Squares fill live as tonight\'s games finish.</p></div></div>';

    var wonN = bt ? bt.won_clean : 0;
    var missN = bt ? bt.missed : 0;
    var keyHtml = '<div class="sl-sq-key">' +
      '<span><i class="sl-ki won"></i> <b>' + wonN + '</b> won</span>' +
      '<span><i class="sl-ki dn"></i> <b>' + missN + '</b> missed</span>' +
      '<span><i class="sl-ki open"></i> <b>' + Math.max(0, totalSlots - tiles.length) + '</b> open slots</span>' +
      (bt && bt.best_streak ? '<span style="margin-left:auto;color:#8bffd0">Best run: ' + bt.best_streak + ' in a row</span>' : '') +
      '</div>';

    var btns = [];
    for (var i = 0; i < Math.max(totalSlots, tiles.length); i++) {
      if (i < tiles.length) {
        var t = tiles[i];
        var cls = t.res === "W" ? "won" : "dn";
        btns.push('<button type="button" class="sl-sq ' + cls + (i === activeTileIdx ? " is-on" : "") + '" data-ti="' + i + '" aria-label="Bet ' + t.n + ': ' + esc(t.label) + '"></button>');
      } else {
        btns.push('<span class="sl-sq open" aria-hidden="true"></span>');
      }
    }

    var spotHtml = "";
    if (tiles.length) {
      var cur = tiles[activeTileIdx] || tiles[tiles.length - 1];
      var isW = cur.res === "W";
      spotHtml = '<div class="sl-spot"><div><div class="sl-sp-top"><span>Bet #' + cur.n + ' of ' + tiles.length + '</span><em class="' + (isW ? "won" : "dn") + '">' + (isW ? "Won" : "Missed") + '</em></div>' +
        '<b>' + esc(cur.label) + '</b><small>' + esc(cur.day + " · " + cur.pl_text + " · tap any square or < > to inspect") + '</small></div>' +
        '<div class="sl-sp-act"><button type="button" class="sl-step" data-step="-1" aria-label="Previous">&#8249;</button><button type="button" class="sl-step" data-step="1" aria-label="Next">&#8250;</button></div></div>';
    } else {
      spotHtml = '<div class="sl-spot"><div><b>Logging live pre-match prices across ' + (D.total_active_markets || 0) + ' markets</b><small>First settled squares appear here automatically every 10 minutes.</small></div></div>';
    }

    return '<div class="sl-panel">' + headHtml + keyHtml + '<div class="sl-sq-tray"><div class="sl-sq-grid">' + btns.join("") + '</div></div>' + spotHtml + '</div>';
  }

  function rankSports(sports) {
    return (sports || []).slice().sort(function (a, b) {
      var aPos = (a.bets || 0) >= 1 && (a.roi_pct || 0) > 0 ? 1 : 0;
      var bPos = (b.bets || 0) >= 1 && (b.roi_pct || 0) > 0 ? 1 : 0;
      if (bPos !== aPos) return bPos - aPos;
      if ((b.bets || 0) !== (a.bets || 0)) return (b.bets || 0) - (a.bets || 0);
      if ((b.roi_pct || 0) !== (a.roi_pct || 0)) return (b.roi_pct || 0) - (a.roi_pct || 0);
      return (b.active_markets || 0) - (a.active_markets || 0);
    });
  }

  function buildChartsPanel(D) {
    var sports = rankSports(D.sports);
    var topSports = showAllSports ? sports : sports.slice(0, 5);
    var totBets = 0, totWins = 0, totMiss = 0, totUnits = 0;
    sports.forEach(function (s) {
      totBets += (s.bets || 0);
      totWins += (s.wins || 0);
      totMiss += (s.missed || 0);
      totUnits += (s.units || 0);
    });
    var winPct = totBets > 0 ? Math.round(1000 * totWins / totBets) / 10 : 0;
    var missPct = totBets > 0 ? Math.round((100 - winPct) * 10) / 10 : 0;
    var totRoi = totBets > 0 ? Math.round(1000 * totUnits / totBets) / 10 : 0;

    var ringBg = totBets > 0
      ? "conic-gradient(#5ef29e 0 " + winPct + "%, #c93838 " + winPct + "% 100%)"
      : "conic-gradient(rgba(255,255,255,.15) 0 100%)";

    var ringHtml = '<div class="sl-ring-card">' +
      '<div class="sl-ring" style="background:' + ringBg + '" aria-label="Win rate ' + winPct + '% green, ' + missPct + '% red"><b>' + (totBets ? winPct.toFixed(0) + "%" : "—") + '</b></div>' +
      '<div class="sl-ring-info"><h3>All ' + sports.length + ' Sports · Green % vs Red %</h3>' +
      '<div class="sl-ring-nums">' +
        '<span class="g">● ' + winPct.toFixed(1) + '% Won (' + totWins + ')</span>' +
        '<span class="r">● ' + missPct.toFixed(1) + '% Missed (' + totMiss + ')</span>' +
        '<span class="m">Net: <b style="color:' + (totRoi >= 0 ? "#5ef29e" : "#ff7b7b") + '">' + (totBets ? pct(totRoi) : "Tracking") + '</b></span>' +
      '</div></div></div>';

    var maxAbs = 25;
    topSports.forEach(function (s) { if (s.bets > 0) maxAbs = Math.max(maxAbs, Math.abs(s.roi_pct || 0)); });
    var barRows = topSports.map(function (s) {
      var has = (s.bets || 0) > 0;
      var v = s.roi_pct || 0;
      var wPct = has ? Math.min(48, Math.max(4, (Math.abs(v) / maxAbs) * 48)) : 0;
      var fill = has ? '<span class="sl-bar-fill ' + (v >= 0 ? "pos" : "neg") + '" style="width:' + wPct.toFixed(1) + '%"></span>' : '';
      var valHtml = has
        ? '<span class="sl-bar-val ' + (v >= 0 ? "pos" : "neg") + '">' + pct(v) + '</span>'
        : '<span class="sl-bar-val wait">' + s.active_markets + ' live</span>';
      return '<div class="sl-bar-row"><span class="sl-bar-lbl">' + esc(s.short) + '</span>' +
        '<div class="sl-bar-track"><span class="sl-bar-zero"></span>' + fill + '</div>' + valHtml + '</div>';
    }).join("");

    var barsHtml = '<div class="sl-bars">' +
      '<div class="sl-bars-hd"><span>Top ' + topSports.length + ' Sports Return % (Green + vs Red -)</span><span style="color:rgba(235,248,240,.6)">0% break-even</span></div>' +
      barRows + '</div>';

    return '<div class="sl-panel">' + ringHtml + barsHtml + '</div>';
  }

  function buildPerSportCharts(D) {
    var sports = rankSports(D.sports);
    var shown = showAllSports ? sports : sports.slice(0, 5);
    var cards = shown.map(function (s) {
      var has = (s.bets || 0) > 0;
      var wp = has ? (s.win_pct || 0) : 0;
      var mp = has ? Math.round((100 - wp) * 10) / 10 : 0;
      var ringBg = has
        ? "conic-gradient(#5ef29e 0 " + wp + "%, #c93838 " + wp + "% 100%)"
        : "conic-gradient(rgba(255,255,255,.14) 0 100%)";
      var roiCls = !has ? "wait" : (s.roi_pct >= 0 ? "pos" : "neg");
      var roiTxt = has ? pct(s.roi_pct) : (s.active_markets + " live");
      var tiles = (s.recent_tiles || []).slice(-12);
      var sq = [];
      for (var i = 0; i < 12; i++) {
        if (i < tiles.length) sq.push('<s class="' + (tiles[i] === "W" ? "w" : "l") + '"></s>');
        else sq.push('<s></s>');
      }
      var splitLine = has
        ? '<span><b class="g">' + wp.toFixed(0) + '% green</b> · <b class="r">' + mp.toFixed(0) + '% red</b></span>'
        : '<span class="m">' + s.active_markets + ' live markets tracking</span>';
      var subLine = has
        ? '<span class="m">' + s.wins + ' won / ' + s.missed + ' missed · ' + s.test_count + ' tests</span>'
        : '<span class="m">' + s.test_count + ' paper tests · ' + s.snaps_logged + ' snaps</span>';
      var act = curSport === s.key ? " on" : "";
      return '<button type="button" class="sl-scard' + act + '" data-sp="' + esc(s.key) + '" data-card="1">' +
        '<div class="sl-sc-top"><b>' + esc(s.label) + '</b><span class="sl-sc-roi ' + roiCls + '">' + esc(roiTxt) + '</span></div>' +
        '<div class="sl-sc-mid">' +
          '<div class="sl-sc-ring" style="background:' + ringBg + '"><span>' + (has ? wp.toFixed(0) + "%" : "—") + '</span></div>' +
          '<div class="sl-sc-meta">' + splitLine + subLine + '</div>' +
        '</div>' +
        '<div class="sl-sc-sq" aria-hidden="true">' + sq.join("") + '</div>' +
        '</button>';
    }).join("");
    var toggleBtn = sports.length > 5
      ? '<button type="button" class="sl-more" id="slToggleSports" style="margin-top:10px">' + (showAllSports ? 'Show Top 5 Best Sports' : 'Show all ' + sports.length + ' sports') + '</button>'
      : '';
    return '<div class="sl-sp-charts">' +
      '<div class="sl-sec-h"><h2>' + (showAllSports ? 'All ' + sports.length + ' Sports · Separate Live Charts' : 'Top 5 Best Sports · Separate Live Charts (of ' + sports.length + ' running)') + '</h2><small>Tap any sport chart to filter its tests below</small></div>' +
      '<div class="sl-sp-grid">' + cards + '</div>' + toggleBtn + '</div>';
  }

  function render() {
    var el = ensureContainer();
    if (!DATA) {
      el.innerHTML = LOAD_ERR
        ? '<div class="sl-hd"><div><span class="sl-eye">Paper Testing · 18 Sports</span><h1>Sports Lab</h1><p>Could not reach the latest paper data right now.</p><button type="button" class="sl-more" id="slRetryLoad">Retry now</button></div></div>'
        : '<div class="sl-hd"><div><span class="sl-eye">Paper Testing · 18 Sports</span><h1>Sports Lab</h1><p>Loading live 18-sport paper tracker...</p></div></div>';
      var rb = el.querySelector("#slRetryLoad");
      if (rb) rb.addEventListener("click", function () { LOAD_ERR = false; render(); loadData(); });
      return;
    }
    var D = DATA;
    var sports = D.sports || [];
    var tests = (D.tests || []).filter(function (t) { return curSport === "all" || t.sport === curSport; });
    var upcoming = (D.upcoming || []).filter(function (u) { return curSport === "all" || u.sport === curSport; });
    var visibleTests = showAll ? tests : tests.slice(0, 14);

    var pillsHtml = '<button type="button" class="sl-pill' + (curSport === "all" ? " on" : "") + '" data-sp="all">All ' + sports.length + ' Sports (' + D.total_tests + ')</button>' +
      rankSports(sports).map(function (s) {
        return '<button type="button" class="sl-pill' + (curSport === s.key ? " on" : "") + '" data-sp="' + esc(s.key) + '">' + esc(s.short) + ' (' + s.active_markets + ' live)</button>';
      }).join("");

    var testRows = visibleTests.map(function (t) {
      var roiHtml = t.bets > 0
        ? '<em class="sl-roi' + (t.roi_pct < 0 ? " neg" : "") + '">' + pct(t.roi_pct) + '</em>'
        : '<em class="sl-roi wait">Tracking</em>';
      var ci = t.bets > 0 ? wilsonCI(t.won_clean, t.bets) : null;
      var zSafe = safeZ(t.luck_z, t.bets);
      var net5 = t.bets > 0 ? netRoi(t.roi_pct, t.strike_pct != null ? t.strike_pct : (ci ? ci.p : 50), 0.05) : null;
      var commStr = net5
        ? ' · Net @ 5% comm ' + pct(net5.netRoiPct) + (net5.flippedNegative ? ' (flips neg)' : '')
        : '';
      var statStr = ci
        ? ' · 95% CI ' + ci.lo.toFixed(0) + '–' + ci.hi.toFixed(0) + '%' + (zSafe != null ? ' · z ' + zSafe.toFixed(2) : ' · z suppressed (N<30)') + commStr
        : '';
      var metaLine = t.bets > 0
        ? esc(t.rule_short) + ' · N=' + t.bets + ' · ' + t.won_clean + ' won / ' + t.missed + ' missed (' + t.strike_pct + '% green)' + statStr
        : esc(t.angle + ' · ' + t.rule_short);
      return '<li class="sl-row">' +
        '<span class="sl-stag ' + esc(t.sport) + '">' + esc(String(t.sport || "").replace(/_/g, " ")) + '</span>' +
        '<div class="sl-info"><div class="sl-info-top"><b>' + esc(t.name) + '</b>' + badge(t.form_state, t.recent30_roi, t.bets) + '</div><small>' + metaLine + '</small></div>' +
        roiHtml + '</li>';
    }).join("");

    var moreBtn = (!showAll && tests.length > visibleTests.length)
      ? '<button type="button" class="sl-more" id="slShowAll">Show all ' + tests.length + ' paper tests</button>'
      : '';

    var upRows = upcoming.slice(0, 12).map(function (u) {
      return '<li class="sl-up-row">' +
        '<span class="sl-stag ' + esc(u.sport) + '">' + esc(String(u.sport || "").replace(/_/g, " ")) + '</span>' +
        '<div class="sl-info"><b>' + esc(u.event) + '</b><small>' + esc((u.comp ? u.comp + " · " : "") + u.market) + '</small></div>' +
        '<span class="sl-up-t">' + esc(fmtTime(u.start)) + '</span></li>';
    }).join("") || '<li class="sl-up-row"><div class="sl-info"><small>Watching for next live markets in this sport.</small></div></li>';

    var appFresh = (window.TE90 && window.TE90.checkAppDataFreshness) ? window.TE90.checkAppDataFreshness(window.APP_DATA) : null;
    var staleNote = appFresh && appFresh.stale
      ? ' · Historical app_data STALE (data_to ' + esc(appFresh.dataTo || 'missing') + ', ' + (appFresh.invalidDate || appFresh.innerHours == null ? 'invalid/missing date' : (appFresh.innerHours.toFixed(1) + 'h old')) + ')'
      : '';

    el.innerHTML = '<div class="sl-hd">' +
      '<div><span class="sl-eye">' + sports.length + '-Sport Always-On Paper Lab · Separate From Horses &amp; Dogs</span>' +
      '<h1>Sports Lab (' + D.total_tests + ' Live Paper Tests)</h1>' +
      '<p>Top 5 best sports shown at a glance with separate red &amp; green % charts and live win squares — all ' + sports.length + ' sports run continuously on paper. Net-of-5%-commission estimates shown beside gross (Betfair AU racing uses 8%/10%)' + staleNote + '.</p></div>' +
      '<div class="sl-kpis"><div><b>' + D.total_active_markets + '</b><small>live markets</small></div><div><b>' + D.total_tests + '</b><small>paper tests</small></div><div><b>' + D.total_settled_markets + '</b><small>settled</small></div></div>' +
      '</div>' +
      '<div class="sl-viz">' + buildSquaresPanel(D) + buildChartsPanel(D) + '</div>' +
      buildPerSportCharts(D) +
      '<button type="button" class="sl-app-tog" id="slToggleDeep">' + (showDeepMobile ? 'Hide full test breakdown' : 'Show full ' + D.total_tests + ' tests &amp; live matches') + '</button>' +
      '<div class="sl-deep" id="slDeepSection"><div class="sl-pills">' + pillsHtml + '</div>' +
      '<div class="sl-cols">' +
        '<div><div class="sl-sec-h"><h2>Active Paper Tests (' + tests.length + ')</h2><small>Updated ' + esc(D.updated) + '</small></div><ul class="sl-list">' + testRows + '</ul>' + moreBtn + '</div>' +
        '<div><div class="sl-sec-h"><h2>Next Live Markets Tracked</h2><small>Pre-match velocity logging</small></div><ul class="sl-list">' + upRows + '</ul></div>' +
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
    el.querySelectorAll("[data-ti]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTileIdx = parseInt(btn.getAttribute("data-ti"), 10) || 0;
        render();
      });
    });
    el.querySelectorAll("[data-step]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var n = (D.best_test && D.best_test.tiles) ? D.best_test.tiles.length : 0;
        if (!n) return;
        activeTileIdx = (activeTileIdx + parseInt(btn.getAttribute("data-step"), 10) + n) % n;
        render();
      });
    });
    var more = el.querySelector("#slShowAll");
    if (more) more.addEventListener("click", function () { showAll = true; render(); });
    var tog = el.querySelector("#slToggleSports");
    if (tog) tog.addEventListener("click", function () { showAllSports = !showAllSports; render(); });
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
    // Keep Sports Lab / Stats button intact whenever the core SPA re-renders #pgrow or #tabbar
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

  function loadData() {
    fetch("./sports_lab.json?t=" + Date.now()).then(function (r) {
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
    safeZ: safeZ,
    wilsonCI: wilsonCI,
    maxDD: maxDD,
    netRoi: netRoi,
    betfairNetRoiPct: betfairNetRoiPct,
    badge: badge,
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
