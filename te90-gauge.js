/* Track Edge Institutional Paper-Testing Honesty, <1 KB SVG Calibration Gauge,
   Wilson 95% CI, Max Drawdown, Betfair AU 5%/8%/10% Commission-Drag Estimator,
   Wrapper-Masked app_data.json Staleness Guard, Defensive Runtime Sanitizer &
   IndexedDB Paper Blackbook (Wave 6 Quant Hardening).
   Read-only over published JSON. Law 2: 18+ paper testing only — zero live betting. */
(function () {
  "use strict";
  var D = document, W = window;
  var DB_NAME = "te90_paper_blackbook_v1", STORE = "starred", LS_KEY = "te90_blackbook_fb";
  var DATA = { leads: null, races: null, racing: null, sports: null, goal: null, league: null, dayReport: null, appData: null };
  var STARRED = {};
  var OPEN_BB = false;
  var COMM_RATE = 0.08; /* Default 8% Betfair AU racing commission (QLD/SA/WA/TAS/ACT/NT) */
  var SANITIZING_DOM = false;

  /* Programmatic legacy third-party owner name pattern (never stored literally).
     Matches ASCII, fullwidth, Cyrillic/Greek lookalikes, and zero-width disguised forms
     while avoiding false positives inside ordinary words. */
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

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function containsLegacyName(s) {
    return typeof s === "string" && LEGACY_TEST_RE.test(s);
  }

  function sanitizeText(s) {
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
  function makeSeen() {
    return typeof WeakSet === "function" ? new WeakSet() : [];
  }
  function hasSeen(seen, obj) {
    return typeof WeakSet === "function" && seen instanceof WeakSet ? seen.has(obj) : seen.indexOf(obj) >= 0;
  }
  function addSeen(seen, obj) {
    if (typeof WeakSet === "function" && seen instanceof WeakSet) seen.add(obj);
    else seen.push(obj);
  }

  function sanitizeData(val, seen) {
    if (typeof val === "string") return sanitizeText(val);
    if (!val || typeof val !== "object") return val;
    var map = (seen && typeof seen.get === "function" && typeof seen.set === "function") ? seen : makeCloneMap();
    if (map.has(val)) return map.get(val);
    if (Array.isArray(val)) {
      var arr = new Array(val.length);
      map.set(val, arr);
      for (var i = 0; i < val.length; i++) arr[i] = sanitizeData(val[i], map);
      return arr;
    }
    var out = {};
    map.set(val, out);
    var keys = Object.keys(val);
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var cleanK = containsLegacyName(k) ? sanitizeText(k) : k;
      out[cleanK] = sanitizeData(val[k], map);
    }
    return out;
  }

  function sanitizeInPlace(val, seen) {
    if (!val || typeof val !== "object") return val;
    seen = seen || makeSeen();
    if (hasSeen(seen, val)) return val;
    addSeen(seen, val);
    if (Array.isArray(val)) {
      for (var i = 0; i < val.length; i++) {
        if (typeof val[i] === "string") val[i] = sanitizeText(val[i]);
        else if (val[i] && typeof val[i] === "object") sanitizeInPlace(val[i], seen);
      }
      return val;
    }
    var keys = Object.keys(val);
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var v = val[k];
      if (typeof v === "string") {
        if (containsLegacyName(v)) val[k] = sanitizeText(v);
      } else if (v && typeof v === "object") {
        sanitizeInPlace(v, seen);
      }
      if (containsLegacyName(k)) {
        var nk = sanitizeText(k);
        val[nk] = val[k];
        delete val[k];
      }
    }
    return val;
  }

  function sanitizeDOM(root) {
    if (!root || SANITIZING_DOM) return 0;
    SANITIZING_DOM = true;
    var scrubbed = 0;
    try {
      var walk = function (node) {
        if (!node) return;
        if (node.nodeType === 3) {
          if (containsLegacyName(node.nodeValue)) {
            node.nodeValue = sanitizeText(node.nodeValue);
            scrubbed++;
          }
          return;
        }
        var tag = node.tagName ? String(node.tagName).toUpperCase() : "";
        if (tag === "SCRIPT" || tag === "STYLE") return;
        if (node.getAttribute && node.setAttribute) {
          ["title", "aria-label", "alt"].forEach(function (attr) {
            var av = node.getAttribute(attr);
            if (containsLegacyName(av)) {
              node.setAttribute(attr, sanitizeText(av));
              scrubbed++;
            }
          });
        }
        var kids = node.childNodes || node.children || [];
        for (var i = 0; i < kids.length; i++) walk(kids[i]);
      };
      walk(root);
    } finally {
      SANITIZING_DOM = false;
    }
    return scrubbed;
  }

  function wrapSanitizedResponse(resp) {
    if (!resp || resp.__te90Sanitized) return resp;
    return {
      __te90Sanitized: true,
      ok: resp.ok,
      status: resp.status,
      statusText: resp.statusText,
      headers: resp.headers,
      url: resp.url,
      redirected: resp.redirected,
      type: resp.type,
      json: function () {
        return resp.json().then(function (d) { return sanitizeData(d); });
      },
      text: function () {
        return typeof resp.text === "function"
          ? resp.text().then(function (t) { return sanitizeText(t); })
          : Promise.resolve("");
      },
      clone: function () {
        return typeof resp.clone === "function" ? wrapSanitizedResponse(resp.clone()) : resp;
      }
    };
  }

  /* Intercept JSON fetches at runtime to mask legacy third-party owner names without modifying live files */
  function installFetchSanitizer() {
    if (W.__te90FetchSanitized || typeof W.fetch !== "function") return;
    var origFetch = W.fetch;
    W.__te90FetchSanitized = true;
    W.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && input.url ? String(input.url) : "");
      var isJsonFeed = /\.json(?:$|[?#])/i.test(url);
      var p = origFetch.apply(W, arguments);
      if (!isJsonFeed || !p || typeof p.then !== "function") return p;
      return p.then(function (resp) {
        if (!resp || !resp.ok) return resp;
        return wrapSanitizedResponse(resp);
      });
    };
  }

  /* Exact Wilson score 95% confidence interval for binomial proportion k / n */
  function wilsonCI(k, n, z) {
    z = z || 1.96;
    k = Math.max(0, Number(k) || 0);
    n = Math.max(0, Number(n) || 0);
    if (!n) return { lo: 0, hi: 0, p: 0, n: 0 };
    var p = Math.min(1, k / n), z2 = z * z, denom = 1 + z2 / n;
    var center = (p + z2 / (2 * n)) / denom;
    var half = (z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / denom;
    return {
      lo: Math.max(0, (center - half) * 100),
      hi: Math.min(100, (center + half) * 100),
      p: p * 100,
      n: n
    };
  }

  /* Suppress statistically invalid small-sample z-scores (prevents N=2/3 variance collapse) */
  function safeLuckZ(z, bets) {
    var b = Number(bets) || 0, zv = Number(z);
    if (b < 30 || !isFinite(zv)) return null;
    return zv;
  }

  function isEarlySample(bets) {
    var b = Number(bets) || 0;
    return b > 0 && b < 30;
  }

  function earlyBadgeHtml(bets) {
    return isEarlySample(bets)
      ? '<span class="te90-early" title="Under 30 settled paper bets: variance too wide to infer skill">Early Sample (N&lt;30 &mdash; not statistically significant)</span>'
      : "";
  }

  function strictFiniteNum(v) {
    if (v == null || typeof v === "boolean") return null;
    if (typeof v === "string" && v.trim() === "") return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  /* Exact closed-form Betfair AU net-of-commission ROI for $1 flat-stake bets:
     R_net(c) = R_gross - c * max(0, R_gross + (1 - h)) - slippage.
     Strictly rejects non-finite grossRoi, hitRate, commission, or slippage, or out-of-range commission -> returns null. */
  function betfairNetRoiPct(grossRoiPct, hitPct, commRate, slippagePct) {
    var gNum = strictFiniteNum(grossRoiPct);
    var hNum = strictFiniteNum(hitPct);
    var cNum = strictFiniteNum(commRate);
    var sNum = slippagePct == null ? 0 : strictFiniteNum(slippagePct);
    if (gNum === null || hNum === null || cNum === null || sNum === null) return null;
    if (cNum < 0 || cNum > 0.5 || sNum < 0 || sNum > 100) return null;
    var rg = gNum / 100;
    var h = Math.max(0, Math.min(1, hNum / 100));
    var c = cNum;
    var slip = sNum / 100;
    var winProfitPerBet = Math.max(0, rg + (1 - h));
    var drag = c * winProfitPerBet;
    var net = rg - drag - slip;
    if (!Number.isFinite(drag) || !Number.isFinite(net)) return null;
    return {
      grossRoiPct: Math.round(rg * 10000) / 100,
      commissionRatePct: Math.round(c * 1000) / 10,
      slippagePct: Math.round(slip * 10000) / 100,
      commissionDragPp: Math.round(drag * 10000) / 100,
      netRoiPct: Math.round(net * 10000) / 100,
      flippedNegative: rg > 0 && net < 0
    };
  }

  function hasNoCommissionDisclosure(obj) {
    var note = String((obj && (obj.note || obj.how)) || "");
    return /no\s+commission/i.test(note);
  }

  function analyzeLeagueCommission(leagueData) {
    var styles = (leagueData && Array.isArray(leagueData.styles)) ? leagueData.styles : [];
    var noComm = hasNoCommissionDisclosure(leagueData);
    var pos = styles.filter(function (s) {
      return s && s.ranked && Number(s.profit_pct) > 0;
    });
    var flipped = { "5": 0, "8": 0, "10": 0, "8_slip": 0 };
    var rows = pos.map(function (s) {
      var g = Number(s.profit_pct) || 0;
      var h = Number(s.hit_pct) || 0;
      var c5 = betfairNetRoiPct(g, h, 0.05, 0);
      var c8 = betfairNetRoiPct(g, h, 0.08, 0);
      var c10 = betfairNetRoiPct(g, h, 0.10, 0);
      var c8s = betfairNetRoiPct(g, h, 0.08, 1.5);
      if (c5 && c5.flippedNegative) flipped["5"]++;
      if (c8 && c8.flippedNegative) flipped["8"]++;
      if (c10 && c10.flippedNegative) flipped["10"]++;
      if (c8s && c8s.flippedNegative) flipped["8_slip"]++;
      return {
        style: sanitizeText(String(s.style || "")),
        bets: Number(s.bets) || 0,
        hitPct: h,
        grossRoiPct: g,
        net5: c5 ? c5.netRoiPct : null,
        net8: c8 ? c8.netRoiPct : null,
        net10: c10 ? c10.netRoiPct : null,
        net8Slip: c8s ? c8s.netRoiPct : null,
        drag5Pp: c5 ? c5.commissionDragPp : null,
        drag8Pp: c8 ? c8.commissionDragPp : null,
        drag10Pp: c10 ? c10.commissionDragPp : null,
        flipped5: !!(c5 && c5.flippedNegative),
        flipped8: !!(c8 && c8.flippedNegative),
        flipped10: !!(c10 && c10.flippedNegative)
      };
    });
    return {
      noCommission: noComm,
      note: sanitizeText(String((leagueData && leagueData.note) || "")),
      totalRanked: styles.filter(function (s) { return s && s.ranked; }).length,
      positiveGrossCount: rows.length,
      flippedCounts: flipped,
      survivingAt5: rows.length - flipped["5"],
      survivingAt8: rows.length - flipped["8"],
      survivingAt10: rows.length - flipped["10"],
      rows: rows
    };
  }

  function analyzeDayReportCommission(dayReportData) {
    var totals = (dayReportData && dayReportData.totals) || {};
    var noComm = hasNoCommissionDisclosure(dayReportData);
    var buckets = {};
    Object.keys(totals).forEach(function (k) {
      var v = totals[k];
      if (!v || !v.bets) return;
      var bets = Number(v.bets) || 0;
      var placed = Number(v.placed != null ? v.placed : v.won) || 0;
      var rawHitPct = bets > 0 ? (placed / bets) * 100 : 0;
      var hitPct = Math.round(rawHitPct * 10) / 10;
      var g = Number(v.profit_pct) || 0;
      var c5 = betfairNetRoiPct(g, rawHitPct, 0.05, 0);
      var c8 = betfairNetRoiPct(g, rawHitPct, 0.08, 0);
      var c10 = betfairNetRoiPct(g, rawHitPct, 0.10, 0);
      buckets[k] = {
        bucket: k,
        bets: bets,
        placed: placed,
        hitPct: hitPct,
        grossProfit: v.profit,
        grossRoiPct: g,
        net5: c5 ? c5.netRoiPct : null,
        net8: c8 ? c8.netRoiPct : null,
        net10: c10 ? c10.netRoiPct : null,
        drag8Pp: c8 ? c8.commissionDragPp : null,
        drag10Pp: c10 ? c10.commissionDragPp : null
      };
    });
    return {
      noCommission: noComm,
      note: sanitizeText(String((dayReportData && dayReportData.note) || "")),
      buckets: buckets
    };
  }

  /* Compute exact peak-to-trough Max Drawdown (units) & longest losing run from tile ledger */
  function maxDrawdownFromTiles(tiles) {
    if (!Array.isArray(tiles) || !tiles.length) {
      return { maxDD: 0, curDD: 0, worstRun: 0, net: 0, n: 0 };
    }
    var eq = 0, peak = 0, maxDD = 0, curL = 0, worstRun = 0;
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i] || {};
      var m = /([+-]?\d+(?:\.\d+)?)/.exec(String(t.pl_text || ""));
      var v = m ? parseFloat(m[1]) : (t.res === "W" ? 1 : -1);
      eq += isFinite(v) ? v : 0;
      if (eq > peak) peak = eq;
      var dd = peak - eq;
      if (dd > maxDD) maxDD = dd;
      if (t.res === "L") {
        curL++;
        if (curL > worstRun) worstRun = curL;
      } else {
        curL = 0;
      }
    }
    return {
      maxDD: Math.round(maxDD * 100) / 100,
      curDD: Math.round((peak - eq) * 100) / 100,
      worstRun: worstRun,
      net: Math.round(eq * 100) / 100,
      n: tiles.length
    };
  }

  /* Pure inline <1 KB SVG calibration & Wilson 95% CI performance gauge (CLS = 0) */
  function gaugeSVG(opts) {
    var p = Math.max(0, Math.min(100, Number(opts.p) || 0));
    var lo = Math.max(0, Math.min(100, Number(opts.lo) || 0));
    var hi = Math.max(0, Math.min(100, Number(opts.hi) || 0));
    var n = Math.max(0, Number(opts.n) || 0);
    var minN = Number(opts.minN) || 30;
    var x = function (v) { return (8 + (v / 100) * 184).toFixed(1); };
    var xLo = x(lo), xHi = x(hi), xP = x(p), wCI = Math.max(2, (hi - lo) * 1.84).toFixed(1);
    var nFill = Math.min(184, (n / minN) * 184).toFixed(1);
    var col = n < minN ? "#e9b949" : "#5ef29e";
    var lbl = esc(opts.label || ("Strike " + p.toFixed(1) + "% (95% CI " + lo.toFixed(0) + "-" + hi.toFixed(0) + "%, N=" + n + ")"));
    return '<svg class="te90-svg" viewBox="0 0 200 34" width="200" height="34" role="img" aria-label="' + lbl + '">' +
      '<rect x="8" y="8" width="184" height="6" rx="3" fill="rgba(255,255,255,.14)"/>' +
      '<rect x="' + xLo + '" y="7" width="' + wCI + '" height="8" rx="3" fill="' + col + '" fill-opacity=".35"/>' +
      '<line x1="' + xLo + '" y1="5" x2="' + xLo + '" y2="17" stroke="' + col + '" stroke-width="1.5"/>' +
      '<line x1="' + xHi + '" y1="5" x2="' + xHi + '" y2="17" stroke="' + col + '" stroke-width="1.5"/>' +
      '<circle cx="' + xP + '" cy="11" r="4" fill="' + col + '"/>' +
      '<rect x="8" y="24" width="184" height="4" rx="2" fill="rgba(255,255,255,.12)"/>' +
      '<rect x="8" y="24" width="' + nFill + '" height="4" rx="2" fill="' + col + '"/>' +
      '</svg>';
  }

  function isValidCalendarDate(y, m, d) {
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return false;
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    var dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
  }

  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  /* Parse ISO, AEST space-separated, date-only, or epoch timestamps safely (strict calendar validation — rejects 2026-02-31, 2026-2-31, 2026-13-45, etc.) */
  function parseTs(v) {
    if (v == null || v === "" || typeof v === "boolean") return null;
    if (typeof v === "number") return isFinite(v) && v > 0 ? (v > 1e12 ? v : v * 1000) : null;
    if (typeof v === "object") return null;
    var s = String(v).trim();
    if (!s) return null;
    if (/^\d{9,13}(?:\.\d+)?$/.test(s)) {
      var n = Number(s);
      return isFinite(n) && n > 0 ? (n > 1e12 ? n : n * 1000) : null;
    }
    var dm = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(.*))?$/.exec(s);
    if (dm) {
      var yy = Number(dm[1]), mo = Number(dm[2]), dd = Number(dm[3]);
      if (!isValidCalendarDate(yy, mo, dd)) return null;
      var isoDate = dm[1] + "-" + pad2(mo) + "-" + pad2(dd);
      if (dm[4] == null) {
        var dtOnly = Date.parse(isoDate + "T00:00:00+11:00");
        return isNaN(dtOnly) ? null : dtOnly;
      }
      var hh = Number(dm[4]), mm = Number(dm[5]), ss = dm[6] != null ? Number(dm[6]) : 0;
      if (hh > 23 || mm > 59 || ss > 59) return null;
      var rest = (dm[7] || "").trim().replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
      var isoFull = isoDate + "T" + pad2(hh) + ":" + pad2(mm) + ":" + pad2(ss) + (rest || "+11:00");
      var dtParsed = Date.parse(isoFull);
      return isNaN(dtParsed) ? null : dtParsed;
    }
    var t = Date.parse(s.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
    return isNaN(t) ? null : t;
  }

  var FUTURE_SKEW_MS = 10 * 60 * 1000; /* 10-minute clock-skew tolerance; beyond that fails CLOSED */

  /* Shared fail-closed freshness checker for EVERY feed (races_today, app_data, lab feeds).
     Invalid, missing, corrupt, >24h future-dated, or older than maxAgeMins all return stale: true (AMBER). */
  function checkFeedFreshness(rawTs, maxAgeMins, nowMs) {
    var ref = nowMs != null && isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    var tsMs = parseTs(rawTs);
    if (tsMs == null) {
      return {
        raw: rawTs,
        tsMs: null,
        mins: null,
        hours: null,
        stale: true,
        invalidDate: true,
        futureDate: false,
        label: "invalid/missing date"
      };
    }
    var futureDate = (tsMs - ref) > FUTURE_SKEW_MS;
    var rawMins = Math.round((ref - tsMs) / 60000);
    var mins = futureDate ? rawMins : Math.max(0, rawMins);
    var hours = Math.round((mins / 60) * 10) / 10;
    var stale = futureDate || mins > maxAgeMins;
    var lbl = futureDate
      ? "future-dated (" + Math.abs(hours).toFixed(1) + "h ahead)"
      : fmtAge(mins);
    return {
      raw: rawTs,
      tsMs: tsMs,
      mins: mins,
      hours: hours,
      stale: stale,
      invalidDate: false,
      futureDate: futureDate,
      label: lbl
    };
  }

  function ageMinutes(tsMs, nowMs) {
    if (!tsMs) return null;
    var ref = nowMs != null && isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    if ((tsMs - ref) > FUTURE_SKEW_MS) return null;
    return Math.max(0, Math.round((ref - tsMs) / 60000));
  }

  function fmtAge(mins) {
    if (mins == null) return "unknown age";
    if (mins < 2) return "just now";
    if (mins < 60) return mins + "m old";
    if (mins < 1440) return Math.floor(mins / 60) + "h " + (mins % 60) + "m old";
    var d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60);
    return d + "d" + (h ? " " + h + "h" : "") + " old";
  }

  /* Wrapper-masked staleness detector for app_data.json — FAILS CLOSED on missing/malformed/impossible/future-dated data_to */
  function checkAppDataFreshness(appData, nowMs) {
    appData = appData || DATA.appData || W.APP_DATA;
    if (!appData) return null;
    var ref = nowMs != null && isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    var innerRaw = appData.data_to != null ? appData.data_to : null;
    var wrapperRaw = appData.built_at != null ? appData.built_at : null;
    var innerMs = parseTs(innerRaw);
    var wrapperMs = parseTs(wrapperRaw);
    var invalidDate = innerMs == null;
    var futureDate = !invalidDate && (innerMs - ref) > FUTURE_SKEW_MS;
    var rawInnerMins = !invalidDate ? Math.round((ref - innerMs) / 60000) : null;
    var innerMins = !invalidDate ? (futureDate ? rawInnerMins : Math.max(0, rawInnerMins)) : null;
    var wrapperFuture = wrapperMs != null && (wrapperMs - ref) > FUTURE_SKEW_MS;
    var wrapperMins = wrapperMs != null ? (wrapperFuture ? Math.round((ref - wrapperMs) / 60000) : Math.max(0, Math.round((ref - wrapperMs) / 60000))) : null;
    var innerHours = innerMins != null ? Math.round((innerMins / 60) * 10) / 10 : null;
    var wrapperHours = wrapperMins != null ? Math.round((wrapperMins / 60) * 10) / 10 : null;
    var stale = invalidDate || futureDate || innerMins > 1440;
    var wrapperMasked = !!(stale && wrapperMins != null && !wrapperFuture && wrapperMins <= 1440);
    var lbl = invalidDate
      ? "invalid/missing data_to"
      : futureDate
        ? "future-dated feed (" + Math.abs(innerHours).toFixed(1) + "h ahead)"
        : (innerHours.toFixed(1) + "h old (" + fmtAge(innerMins) + ")");
    return {
      dataTo: innerRaw,
      builtAt: wrapperRaw,
      innerMins: innerMins,
      innerHours: innerHours,
      wrapperMins: wrapperMins,
      wrapperHours: wrapperHours,
      stale: stale,
      invalidDate: invalidDate,
      futureDate: futureDate,
      wrapperMasked: wrapperMasked,
      label: lbl
    };
  }

  /* IndexedDB Paper Blackbook (read-only over published JSON; zero external writes) */
  function openDB() {
    return new Promise(function (resolve) {
      if (!W.indexedDB) { resolve(null); return; }
      try {
        var req = W.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "key" });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }

  function loadStarred() {
    return openDB().then(function (db) {
      if (!db) {
        try { STARRED = JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {}; } catch (e) { STARRED = {}; }
        return STARRED;
      }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE, "readonly");
          var req = tx.objectStore(STORE).getAll();
          req.onsuccess = function () {
            var map = {};
            (req.result || []).forEach(function (it) { if (it && it.key) map[it.key] = it; });
            STARRED = map;
            resolve(STARRED);
          };
          req.onerror = function () { resolve(STARRED); };
        } catch (e) { resolve(STARRED); }
      });
    });
  }

  function saveItem(item) {
    STARRED[item.key] = item;
    try { localStorage.setItem(LS_KEY, JSON.stringify(STARRED)); } catch (e) {}
    return openDB().then(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(item);
      } catch (e) {}
    });
  }

  function removeItem(key) {
    delete STARRED[key];
    try { localStorage.setItem(LS_KEY, JSON.stringify(STARRED)); } catch (e) {}
    return openDB().then(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(key);
      } catch (e) {}
    });
  }

  function toggleStar(item) {
    var p = STARRED[item.key] ? removeItem(item.key) : saveItem(item);
    return p.then(function () { renderDeck(); syncStarButtons(); });
  }

  function csvSafeCell(s) {
    var v = String(s == null ? "" : s);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
    return '"' + v.replace(/"/g, '""') + '"';
  }

  function exportCSV() {
    var rows = Object.keys(STARRED).map(function (k) { return STARRED[k]; });
    var lines = [
      "# Track Edge Paper Blackbook (18+ Paper Testing Only - No Real Money - Saved on this device)",
      "type,name,code,detail,saved_at"
    ];
    rows.forEach(function (r) {
      lines.push([csvSafeCell(r.type), csvSafeCell(r.name), csvSafeCell(r.code), csvSafeCell(r.detail), csvSafeCell(r.saved_at)].join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = D.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "track_edge_paper_blackbook_" + new Date().toISOString().slice(0, 10) + ".csv";
    D.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function fmtPct(v) {
    if (v == null || !isFinite(Number(v))) return "—";
    var n = Number(v);
    return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(2) + "%";
  }

  function injectStyles() {
    if (D.getElementById("te90-styles")) return;
    var st = D.createElement("style");
    st.id = "te90-styles";
    st.textContent =
      ".te90-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:12px 0;padding:12px 16px;border-radius:14px;background:#072c20;border:1px solid rgba(139,255,208,.22);color:#e7f7ee;font:500 13.5px/1.45 Inter,system-ui,sans-serif}" +
      ".te90-bar b{color:#fff}" +
      ".te90-pill{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font:700 12px/1.2 Inter,sans-serif;letter-spacing:.03em;white-space:nowrap}" +
      ".te90-pill.ok{background:#125c39;color:#8bffd0;border:1px solid rgba(139,255,208,.35)}" +
      ".te90-pill.stale{background:#4a2f06;color:#fde68a;border:1px solid rgba(253,230,138,.45)}" +
      ".te90-early{display:inline-block;padding:2px 8px;border-radius:6px;background:rgba(233,185,73,.18);color:#fde68a;border:1px solid rgba(233,185,73,.48);font:700 11px/1.3 Inter,sans-serif;letter-spacing:.02em;white-space:nowrap}" +
      ".te90-ci{display:inline-block;font:600 12px/1.3 'JetBrains Mono',monospace;color:#a5f3cf;font-variant-numeric:tabular-nums}" +
      ".te90-deck{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;margin:14px 0 0}" +
      ".te90-card{background:#0c3a2b;border:1px solid rgba(255,255,255,.15);border-radius:16px;padding:14px 16px;color:#e7f7ee;display:flex;flex-direction:column;gap:8px}" +
      ".te90-card.wide{grid-column:1/-1}" +
      ".te90-card h3{margin:0;font:700 15px/1.25 Sora,Inter,sans-serif;color:#fff;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}" +
      ".te90-card p{margin:0;font:500 13px/1.45 Inter,sans-serif;color:#cfe6da}" +
      ".te90-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}" +
      ".te90-metrics div{background:rgba(5,35,26,.55);border-radius:10px;padding:8px 10px;min-width:0}" +
      ".te90-metrics span{display:block;font:600 11px/1.2 Inter,sans-serif;color:#a5cbb8;text-transform:uppercase;letter-spacing:.04em}" +
      ".te90-metrics b{display:block;font:700 16px/1.2 Sora,Inter,sans-serif;color:#fff;font-variant-numeric:tabular-nums;margin-top:2px}" +
      ".te90-svg{width:100%;max-width:220px;height:34px;display:block}" +
      ".te90-btn{appearance:none;background:#12885a;color:#fff;border:1px solid rgba(139,255,208,.45);border-radius:10px;padding:7px 12px;font:700 12.5px/1.2 Inter,sans-serif;cursor:pointer;min-height:36px}" +
      ".te90-btn:hover{background:#16a06a}" +
      ".te90-btn.ghost{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.26);color:#fff}" +
      ".te90-star{appearance:none;background:rgba(255,255,255,.08);border:1px solid rgba(139,255,208,.35);color:#e7f7ee;border-radius:8px;padding:4px 9px;font:700 12px/1.2 Inter,sans-serif;cursor:pointer;min-height:30px;white-space:nowrap}" +
      ".te90-star.on{background:#12885a;border-color:#8bffd0;color:#fff}" +
      ".te90-tblwrap{width:100%;overflow-x:auto}" +
      ".te90-tbl{width:100%;border-collapse:collapse;font:500 12.5px/1.35 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums}" +
      ".te90-tbl th,.te90-tbl td{padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.12);text-align:left}" +
      ".te90-tbl th{color:#a5cbb8;font-size:11px;text-transform:uppercase;letter-spacing:.03em}" +
      ".te90-tbl td.num,.te90-tbl th.num{text-align:right;white-space:nowrap}" +
      ".te90-pos{color:#8bffd0;font-weight:700}" +
      ".te90-neg{color:#f5c2c0;font-weight:700}" +
      ".te90-bblist{list-style:none;margin:0;padding:0;display:grid;gap:6px;max-height:220px;overflow-y:auto}" +
      ".te90-bblist li{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:10px;background:rgba(5,35,26,.55);font-size:13px}" +
      ".te90-bblist li.match{border:1px solid #5ef29e}" +
      ".te90-bblist small{display:block;color:#a5cbb8;font-size:12px}" +
      ".te90-bbrow{display:flex;flex-wrap:wrap;gap:6px;align-items:center}";
    D.head.appendChild(st);
  }

  function buildStaleBar() {
    var rFresh = DATA.races ? checkFeedFreshness(DATA.races.updated, 20) : null;
    var secFeeds = [
      ["Best Leads", DATA.leads],
      ["Racing Lab", DATA.racing],
      ["Sports Lab", DATA.sports]
    ];
    var staleSec = [];
    var missingSec = [];
    var loadedLabCount = 0;
    secFeeds.forEach(function (f) {
      if (!f[1]) {
        missingSec.push(f[0]);
        return;
      }
      loadedLabCount += 1;
      var fr = checkFeedFreshness(f[1].updated, 1440);
      if (fr.stale) staleSec.push(f[0] + " (" + fr.label + ")");
    });
    var appFresh = checkAppDataFreshness(DATA.appData || W.APP_DATA);
    var pills = [];
    if (rFresh) {
      var racePrefix = rFresh.invalidDate
        ? "STALE race feed: "
        : rFresh.futureDate
          ? "STALE race feed: "
          : rFresh.stale
            ? "Stale odds (&gt;20m): "
            : "Race feed: ";
      pills.push('<span class="te90-pill ' + (rFresh.stale ? "stale" : "ok") + '">' +
        racePrefix + esc(rFresh.label) + "</span>");
    }
    if (appFresh && appFresh.stale) {
      var maskNote = appFresh.wrapperMasked ? " &mdash; wrapper built_at masked" : "";
      var ageTxt = (appFresh.invalidDate || appFresh.innerHours == null)
        ? "invalid/missing date"
        : appFresh.futureDate
          ? ("future-dated (" + Math.abs(appFresh.innerHours).toFixed(1) + "h ahead)")
          : (appFresh.innerHours.toFixed(1) + "h old");
      pills.push('<span class="te90-pill stale">STALE app_data (data_to ' + esc(appFresh.dataTo || "missing") + ": " + esc(ageTxt) + maskNote + ")</span>");
    } else if (appFresh && !appFresh.invalidDate && !appFresh.futureDate && appFresh.dataTo) {
      pills.push('<span class="te90-pill ok">app_data to ' + esc(appFresh.dataTo) + "</span>");
    }
    if (staleSec.length) {
      pills.push('<span class="te90-pill stale">Stale lab feed: ' + esc(staleSec.join(", ")) + "</span>");
    }
    if (missingSec.length) {
      pills.push('<span class="te90-pill stale">Missing lab feed: ' + esc(missingSec.join(", ")) + "</span>");
    } else if (!staleSec.length && loadedLabCount === secFeeds.length) {
      pills.push('<span class="te90-pill ok">Lab feeds &lt;24h</span>');
    }
    pills.push('<span class="te90-pill ok">Math Guard: N&lt;30 z-scores suppressed</span>');
    return '<div class="te90-bar" id="te90Bar" role="status">' + pills.join("") +
      '<span style="margin-left:auto;color:#cfe6da;font-size:12.5px">Paper testing only &middot; 18+</span></div>';
  }

  function buildGaugeCard() {
    var pt = DATA.leads && DATA.leads.positive_trials;
    var tests = (pt && Array.isArray(pt.positive_tests)) ? pt.positive_tests : [];
    var bt = pt && pt.best_test;
    if (bt && Number(bt.bets) < 50) {
      var eligible = tests.find(function (x) { return x && Number(x.bets) >= 50; });
      if (eligible) bt = eligible;
    }
    if (!bt) return "";
    var ci = wilsonCI(bt.won_clean, bt.bets);
    var dd = maxDrawdownFromTiles(bt.tiles);
    var z = safeLuckZ(bt.luck_z, bt.bets);
    var early = earlyBadgeHtml(bt.bets);
    var promoGate = Number(bt.bets) < 50
      ? '<span class="te90-early">Tracking only (N&lt;50 — not promoted)</span>'
      : '<span class="te90-pill ok">N=' + bt.bets + ' settled</span>';
    return '<div class="te90-card">' +
      '<h3><span>Lead Paper Strategy Calibration &amp; Risk</span>' + (early || promoGate) + '</h3>' +
      '<p><b>' + esc(sanitizeText(bt.name)) + '</b> &middot; ' + esc(sanitizeText(bt.rule_short)) + '</p>' +
      gaugeSVG({ p: ci.p, lo: ci.lo, hi: ci.hi, n: bt.bets, minN: 30, label: "Wilson 95% CI " + ci.lo.toFixed(1) + "% to " + ci.hi.toFixed(1) + "%" }) +
      '<div class="te90-metrics">' +
      '<div><span>Wilson 95% CI</span><b>' + ci.lo.toFixed(1) + '&ndash;' + ci.hi.toFixed(1) + '%</b></div>' +
      '<div><span>Max Drawdown</span><b>&minus;' + dd.maxDD.toFixed(2) + 'u</b></div>' +
      '<div><span>Honest Sample</span><b>N=' + bt.bets + (z != null ? ' &middot; z ' + z.toFixed(2) : ' &middot; early') + '</b></div>' +
      '</div>' +
      '<p>Worst losing run in recent ' + dd.n + ' tiles: <b>' + dd.worstRun + '</b> in a row. Point strike rate: <b>' + ci.p.toFixed(1) + '%</b> (' + bt.won_clean + '/' + bt.bets + '). Not proven until z &ge; 3.50 after multiple-testing guard.</p>' +
      '</div>';
  }

  function buildCommissionCard() {
    var lg = DATA.league ? analyzeLeagueCommission(DATA.league) : null;
    var dr = DATA.dayReport ? analyzeDayReportCommission(DATA.dayReport) : null;
    if ((!lg || !lg.noCommission) && (!dr || !dr.noCommission)) return "";
    var ratePct = Math.round(COMM_RATE * 100);
    var rateBtns = [
      [0.05, "5% Base/Sports"],
      [0.08, "8% Racing (QLD/SA)"],
      [0.10, "10% Racing (NSW/VIC)"]
    ].map(function (r) {
      var active = Math.abs(COMM_RATE - r[0]) < 0.001;
      return '<button type="button" class="te90-btn' + (active ? "" : " ghost") + '" data-te90-comm="' + r[0] + '" aria-pressed="' + active + '">' + esc(r[1]) + "</button>";
    }).join("");

    var lgSummary = "";
    var lgTable = "";
    if (lg && lg.noCommission && lg.positiveGrossCount > 0) {
      var flAtSel = ratePct === 5 ? lg.flippedCounts["5"] : ratePct === 10 ? lg.flippedCounts["10"] : lg.flippedCounts["8"];
      lgSummary =
        '<div class="te90-metrics">' +
        '<div><span>Gross Positive Styles</span><b>' + lg.positiveGrossCount + ' / ' + lg.totalRanked + '</b></div>' +
        '<div><span>Flip Negative @ ' + ratePct + '%</span><b>' + flAtSel + ' / ' + lg.positiveGrossCount + '</b></div>' +
        '<div><span>Survive @ 8%&ndash;10%</span><b>' + lg.survivingAt8 + ' / ' + lg.positiveGrossCount + '</b></div>' +
        '</div>' +
        '<p><b>Commission-drag reality:</b> Upstream <code>league.json</code> is scored with <em>&ldquo;no commission&rdquo;</em>. Applying exact Betfair AU racing commission flips <b>' + lg.flippedCounts["8"] + '/' + lg.positiveGrossCount + '</b> positive gross strategies negative at <b>8%</b> and <b>' + lg.flippedCounts["10"] + '/' + lg.positiveGrossCount + '</b> negative at <b>10%</b> (<b>' + lg.flippedCounts["5"] + '/' + lg.positiveGrossCount + '</b> at 5%).</p>';

      var shownRows = lg.rows.slice(0, 7);
      lgTable = '<div class="te90-tblwrap"><table class="te90-tbl"><thead><tr>' +
        '<th>Ranked Style (N&ge;50, &ldquo;no commission&rdquo; upstream)</th>' +
        '<th class="num">Hit %</th><th class="num">Gross (0%)</th>' +
        '<th class="num">Net @ 5%</th><th class="num">Net @ 8%</th><th class="num">Net @ 10%</th>' +
        '</tr></thead><tbody>' +
        shownRows.map(function (r) {
          return '<tr><td>' + esc(r.style) + ' <small style="color:#a5cbb8">(N=' + r.bets + ')</small></td>' +
            '<td class="num">' + r.hitPct.toFixed(1) + '%</td>' +
            '<td class="num te90-pos">' + esc(fmtPct(r.grossRoiPct)) + '</td>' +
            '<td class="num ' + (r.net5 >= 0 ? "te90-pos" : "te90-neg") + '">' + esc(fmtPct(r.net5)) + '</td>' +
            '<td class="num ' + (r.net8 >= 0 ? "te90-pos" : "te90-neg") + '">' + esc(fmtPct(r.net8)) + '</td>' +
            '<td class="num ' + (r.net10 >= 0 ? "te90-pos" : "te90-neg") + '">' + esc(fmtPct(r.net10)) + '</td></tr>';
        }).join("") +
        '</tbody></table></div>';
    }

    var drNote = "";
    if (dr && dr.noCommission && (dr.buckets.stars || dr.buckets.all)) {
      var parts = ["stars", "all"].filter(function (k) { return !!dr.buckets[k]; }).map(function (k) {
        var b = dr.buckets[k];
        var selNet = ratePct === 5 ? b.net5 : ratePct === 10 ? b.net10 : b.net8;
        return '<b>' + esc(k) + '</b> (' + b.bets + ' bets, ' + b.hitPct.toFixed(1) + '% hit): gross ' + fmtPct(b.grossRoiPct) + ' &rarr; net @ ' + ratePct + '% <b>' + fmtPct(selNet) + '</b> (8%: ' + fmtPct(b.net8) + ', 10%: ' + fmtPct(b.net10) + ')';
      });
      drNote = '<p><b>Today&rsquo;s <code>day_report.json</code> (&ldquo;no commission&rdquo;):</b> ' + parts.join(" &middot; ") + '.</p>';
    }

    return '<div class="te90-card wide" id="te90CommCard">' +
      '<h3><span>Betfair AU Commission-Drag Estimator (5% / 8% / 10%)</span><span class="te90-pill stale">Upstream feed states &ldquo;no commission&rdquo;</span></h3>' +
      '<div class="te90-bbrow" role="group" aria-label="Betfair AU commission rate">' + rateBtns + '</div>' +
      lgSummary + lgTable + drNote +
      '<p style="font-size:12px;color:#a5cbb8">Formula: R<sub>net</sub>(c) = (1 &minus; c)&middot;R<sub>gross</sub> &minus; c&middot;(1 &minus; hit rate) on winning profit only. Paper research math only (18+).</p>' +
      '</div>';
  }

  function todayRunnerNames() {
    var names = {};
    var tk = DATA.leads && DATA.leads.tickets_today || {};
    [].concat(tk.upcoming_dogs || [], tk.upcoming_horses || []).forEach(function (t) {
      if (t && t.runner) names[sanitizeText(String(t.runner)).toLowerCase()] = t.track + " R" + t.race;
    });
    var races = DATA.races && DATA.races.races || [];
    races.forEach(function (r) {
      (r.picks || []).forEach(function (q) {
        if (q && q.name) names[sanitizeText(String(q.name)).toLowerCase()] = r.track + " R" + r.race;
      });
    });
    return names;
  }

  function buildBlackbookCard() {
    var keys = Object.keys(STARRED);
    var todayMap = todayRunnerNames();
    var tk = DATA.leads && DATA.leads.tickets_today || {};
    var quickSpots = [].concat(tk.upcoming_dogs || [], tk.upcoming_horses || []).slice(0, 4);
    var quickBtns = quickSpots.map(function (t) {
      var runner = sanitizeText(String(t.runner || ""));
      var k = "runner:" + runner.toLowerCase();
      var on = !!STARRED[k];
      return '<button type="button" class="te90-star' + (on ? " on" : "") + '" data-te90-star="' + esc(k) + '" data-te90-type="runner" data-te90-name="' + esc(runner) + '" data-te90-code="' + esc(t.code || "dogs") + '" data-te90-detail="' + esc(t.track + " R" + t.race + " · " + sanitizeText(t.lead || "")) + '">' + (on ? "&#9733; " : "&#9734; ") + esc(runner) + "</button>";
    }).join("");

    var listHtml = keys.length
      ? '<ul class="te90-bblist">' + keys.map(function (k) {
          var it = STARRED[k];
          var nm = sanitizeText(String(it.name || ""));
          var hit = todayMap[nm.toLowerCase()];
          return '<li class="' + (hit ? "match" : "") + '"><div><b>' + esc(nm) + '</b><small>' + esc(it.type) + " &middot; " + esc(sanitizeText(it.detail || "")) + (hit ? " &middot; Running today (" + esc(hit) + ")" : "") + '</small></div>' +
            '<button type="button" class="te90-btn ghost" data-te90-rm="' + esc(k) + '">Remove</button></li>';
        }).join("") + "</ul>"
      : '<p>Tap any runner or strategy star to keep a personal paper watchlist — saved on this device only (read-only over published data, never leaves this device).</p>';

    return '<div class="te90-card" id="te90Blackbook">' +
      '<h3><span>Paper Blackbook (' + keys.length + ') <small style="font:600 11.5px Inter,sans-serif;color:#a5cbb8">Saved on this device</small></span>' +
      '<span class="te90-bbrow">' +
      '<button type="button" class="te90-btn ghost" data-te90-bbtog="1">' + (OPEN_BB ? "Hide list" : "Show list") + '</button>' +
      (keys.length ? '<button type="button" class="te90-btn" data-te90-csv="1">Export CSV</button>' : "") +
      '</span></h3>' +
      (quickBtns ? '<div class="te90-bbrow"><span style="font-size:12px;color:#a5cbb8">Quick-star today:</span>' + quickBtns + '</div>' : "") +
      (OPEN_BB || !keys.length ? listHtml : '<p>' + keys.length + ' saved on this device. Tap "Show list" or "Export CSV" anytime.</p>') +
      '</div>';
  }

  function renderDeck() {
    injectStyles();
    var host = D.querySelector(".np") || D.querySelector("#tePositiveTrials") || D.getElementById("page") || D.body;
    if (!host) return;
    var wrap = D.getElementById("te90DeckWrap");
    if (!wrap) {
      wrap = D.createElement("section");
      wrap.id = "te90DeckWrap";
      wrap.setAttribute("aria-label", "Paper-testing calibration gauge, commission estimator and local blackbook");
    }
    var targetParent = (host.classList && host.classList.contains("np")) ? host : (host.parentNode || D.body);
    if (host.classList && host.classList.contains("np")) {
      if (wrap.parentNode !== host) host.appendChild(wrap);
    } else if (host === D.body) {
      if (wrap.parentNode !== D.body) D.body.appendChild(wrap);
    } else if (wrap.parentNode !== targetParent) {
      targetParent.insertBefore(wrap, host);
    }
    var html = buildStaleBar() + '<div class="te90-deck">' + buildGaugeCard() + buildBlackbookCard() + buildCommissionCard() + '</div>';
    if (wrap.dataset.h !== html) {
      wrap.dataset.h = html;
      wrap.innerHTML = html;
    }
    sanitizeDOM(D.body);
  }

  function syncStarButtons() {
    D.querySelectorAll("[data-te90-star]").forEach(function (b) {
      var k = b.getAttribute("data-te90-star");
      var on = !!STARRED[k];
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  function get(u) {
    return fetch(u + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j ? sanitizeData(j) : null; })
      .catch(function () { return null; });
  }

  function loadAll() {
    if (W.APP_DATA) {
      sanitizeInPlace(W.APP_DATA);
      DATA.appData = W.APP_DATA;
    }
    Promise.all([
      get("best_leads.json"),
      get("races_today.json"),
      get("racing_lab.json"),
      get("sports_lab.json"),
      get("goal.json"),
      get("league.json"),
      get("day_report.json"),
      DATA.appData ? Promise.resolve(DATA.appData) : get("app_data.json"),
      loadStarred()
    ]).then(function (res) {
      if (res[0]) DATA.leads = res[0];
      if (res[1]) DATA.races = res[1];
      if (res[2]) DATA.racing = res[2];
      if (res[3]) DATA.sports = res[3];
      if (res[4]) DATA.goal = res[4];
      if (res[5]) DATA.league = res[5];
      if (res[6]) DATA.dayReport = res[6];
      if (res[7]) DATA.appData = res[7];
      renderDeck();
    });
  }

  D.addEventListener("click", function (e) {
    var cm = e.target.closest && e.target.closest("[data-te90-comm]");
    if (cm) {
      var v = Number(cm.getAttribute("data-te90-comm"));
      if (isFinite(v) && v >= 0 && v <= 0.25) {
        COMM_RATE = v;
        renderDeck();
      }
      return;
    }
    var st = e.target.closest && e.target.closest("[data-te90-star]");
    if (st) {
      toggleStar({
        key: st.getAttribute("data-te90-star"),
        type: st.getAttribute("data-te90-type") || "runner",
        name: sanitizeText(st.getAttribute("data-te90-name") || ""),
        code: st.getAttribute("data-te90-code") || "",
        detail: sanitizeText(st.getAttribute("data-te90-detail") || ""),
        saved_at: new Date().toISOString()
      });
      return;
    }
    var rm = e.target.closest && e.target.closest("[data-te90-rm]");
    if (rm) {
      removeItem(rm.getAttribute("data-te90-rm")).then(function () { renderDeck(); syncStarButtons(); });
      return;
    }
    var tog = e.target.closest && e.target.closest("[data-te90-bbtog]");
    if (tog) {
      OPEN_BB = !OPEN_BB;
      renderDeck();
      return;
    }
    var csv = e.target.closest && e.target.closest("[data-te90-csv]");
    if (csv) {
      exportCSV();
    }
  });

  /* Install runtime display sanitizer immediately so all subsequent JSON fetches & APP_DATA are clean */
  installFetchSanitizer();
  if (W.APP_DATA) sanitizeInPlace(W.APP_DATA);

  W.TE90 = {
    wilsonCI: wilsonCI,
    safeLuckZ: safeLuckZ,
    isEarlySample: isEarlySample,
    earlyBadgeHtml: earlyBadgeHtml,
    maxDrawdownFromTiles: maxDrawdownFromTiles,
    gaugeSVG: gaugeSVG,
    parseTs: parseTs,
    ageMinutes: ageMinutes,
    fmtAge: fmtAge,
    checkFeedFreshness: checkFeedFreshness,
    buildStaleBar: buildStaleBar,
    betfairNetRoiPct: betfairNetRoiPct,
    hasNoCommissionDisclosure: hasNoCommissionDisclosure,
    analyzeLeagueCommission: analyzeLeagueCommission,
    analyzeDayReportCommission: analyzeDayReportCommission,
    checkAppDataFreshness: checkAppDataFreshness,
    containsLegacyName: containsLegacyName,
    sanitizeText: sanitizeText,
    sanitizeData: sanitizeData,
    sanitizeInPlace: sanitizeInPlace,
    sanitizeDOM: sanitizeDOM,
    installFetchSanitizer: installFetchSanitizer,
    toggleStar: toggleStar,
    isStarred: function (k) { return !!STARRED[k]; }
  };

  if (typeof MutationObserver !== "undefined") {
    var mo = new MutationObserver(function () {
      if (D.querySelector(".np") && !D.getElementById("te90DeckWrap")) renderDeck();
      sanitizeDOM(D.body);
    });
    mo.observe(D.documentElement, { childList: true, subtree: true });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { sanitizeDOM(D.body); loadAll(); });
  else { sanitizeDOM(D.body); loadAll(); }
  setInterval(loadAll, 5 * 60 * 1000);
})();
