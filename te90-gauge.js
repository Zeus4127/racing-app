/* Track Edge data-age bar, commission what-if and paper watchlist (saved on this device).
   Every result comes from TEStats (the one formatter). Reads published files only; edits no text another file has drawn.
   18+ paper testing only. */
(function () {
  "use strict";
  var D = document, W = window;
  var DB_NAME = "te90_paper_blackbook_v1", STORE = "starred", LS_KEY = "te90_blackbook_fb";
  var DATA = { leads: null, races: null, racing: null, sports: null, goal: null, league: null, dayReport: null, appData: null };
  var STARRED = {};
  var OPEN_BB = false;
  var COMM_RATE = null; /* the visitor's choice; until then the lowest rate the feeds state */

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var containsLegacyName = W.TEClean.has, sanitizeText = W.TEClean.text, sanitizeData = W.TEClean.data, sanitizeInPlace = W.TEClean.inPlace;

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
    return /no\s+commission/i.test(String((obj && (obj.note || obj.how)) || ""));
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
        label: "no valid date"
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
      ? "no valid date"
      : futureDate
        ? "future-dated feed (" + Math.abs(innerHours).toFixed(1) + " hours ahead)"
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

  function injectStyles() {
    if (D.getElementById("te90-styles")) return;
    var st = D.createElement("style");
    st.id = "te90-styles";
    st.textContent =
      ".te90-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:12px 0;padding:12px 16px;border-radius:14px;background:#072c20;border:1px solid rgba(139,255,208,.22);color:#e7f7ee;font:500 13.5px/1.45 Inter,system-ui,sans-serif}" +
      ".te90-bar b{color:#fff}" +
      ".te90-pill{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font:700 12px/1.2 Inter,sans-serif;letter-spacing:.03em;white-space:nowrap}" +
      ".te90-pill.plain{background:#2b4a3e;color:#dce8e1;border:1px solid rgba(220,232,225,.4)}" +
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
      ".te90-btn{appearance:none;background:#0e6a46;color:#fff;border:1px solid rgba(139,255,208,.48);border-radius:10px;padding:8px 14px;font:700 13px/1.2 Inter,sans-serif;cursor:pointer;min-height:44px;min-width:44px}" +
      ".te90-btn:hover{background:#127d53}" +
      ".te90-btn.ghost{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.32);color:#fff}" +
      ".te90-star{appearance:none;background:rgba(255,255,255,.1);border:1px solid rgba(139,255,208,.4);color:#e7f7ee;border-radius:10px;padding:8px 12px;font:700 13px/1.2 Inter,sans-serif;cursor:pointer;min-height:44px;min-width:44px;white-space:nowrap}" +
      ".te90-star.on{background:#0e6a46;border-color:#8bffd0;color:#fff}" +
      ".te90-tblwrap{width:100%;overflow-x:auto}" +
      ".te90-tbl{width:100%;border-collapse:collapse;font:500 13px/1.35 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums}" +
      ".te90-tbl th,.te90-tbl td{padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.12);text-align:left}" +
      ".te90-tbl th{color:#b6d9c7;font-size:11.5px;text-transform:uppercase;letter-spacing:.03em}" +
      ".te90-tbl td.num,.te90-tbl th.num{text-align:right;white-space:nowrap}" +
      ".te90-pos{color:#8bffd0;font-weight:700}" +
      ".te90-neg{color:#ffb4aa;font-weight:700}" +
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
        ? "Race feed out of date: "
        : rFresh.futureDate
          ? "Race feed out of date: "
          : rFresh.stale
            ? "Race prices more than 20 minutes old: "
            : "Race feed: ";
      pills.push('<span class="te90-pill ' + (rFresh.stale ? "stale" : "ok") + '">' +
        racePrefix + esc(rFresh.label) + "</span>");
    }
    if (appFresh && appFresh.stale) {
      var maskNote = appFresh.wrapperMasked ? " (rebuilt more recently)" : "";
      var ageTxt = (appFresh.invalidDate || appFresh.innerHours == null)
        ? "missing date"
        : appFresh.futureDate
          ? ("future-dated (" + Math.abs(appFresh.innerHours).toFixed(1) + "h ahead)")
          : (appFresh.innerHours >= 48 ? Math.round(appFresh.innerHours / 24) + " days old" : appFresh.innerHours.toFixed(1) + "h old");
      pills.push('<span class="te90-pill stale">Older racing results stop at ' + esc(W.TEStats.dayLabel(appFresh.dataTo, true) || "no date") + " (" + esc(ageTxt) + maskNote + ")</span>");
    } else if (appFresh && !appFresh.invalidDate && !appFresh.futureDate && appFresh.dataTo) {
      pills.push('<span class="te90-pill ok">Older racing results to ' + esc(W.TEStats.dayLabel(appFresh.dataTo, true)) + "</span>");
    }
    if (staleSec.length) {
      pills.push('<span class="te90-pill stale">Out of date: ' + esc(staleSec.join(", ")) + "</span>");
    }
    if (missingSec.length) {
      pills.push('<span class="te90-pill stale">Could not load: ' + esc(missingSec.join(", ")) + "</span>");
    } else if (!staleSec.length && loadedLabCount === secFeeds.length) {
      pills.push('<span class="te90-pill ok">Daily feeds updated within a day</span>');
    }
    pills.push('<span class="te90-pill plain">Under 30 results: “not enough data”</span>');
    return '<div class="te90-bar" id="te90Bar" role="status">' + pills.join("") +
      '<span style="margin-left:auto;color:#cfe6da;font-size:12.5px">Paper testing only &middot; 18+</span></div>';
  }

  /* What-if: what a commission rate would do to records the feeds score with none. Rates come from the feeds. */
  function buildCommissionCard() {
    var T = W.TEStats, lg = hasNoCommissionDisclosure(DATA.league) ? DATA.league : null, dr = hasNoCommissionDisclosure(DATA.dayReport) ? DATA.dayReport : null;
    var rates = T.statedRates(DATA.sports && DATA.sports.sports);
    if ((!lg && !dr) || !rates.length) return "";
    var rate = rates.indexOf(COMM_RATE) >= 0 ? COMM_RATE : rates[0], word = T.estimate(100 * rate);
    var btns = rates.map(function (r) {
      return '<button type="button" class="te90-btn' + (r === rate ? "" : " ghost") + '" data-te90-comm="' + r + '" aria-pressed="' + (r === rate) + '">' + T.estimate(100 * r) + "</button>";
    }).join("");
    var rows = [];
    if (dr) [["stars", "Today: combined-rule picks"], ["all", "Today: every pick"]].forEach(function (k) {
      var b = dr.totals && dr.totals[k[0]]; if (b && b.bets) rows.push({ name: k[1], n: b.bets, hit: 100 * b.placed / b.bets, roi: b.profit_pct });
    });
    var styles = lg ? (lg.styles || []).filter(function (s) { return s && T.enough(s.bets); }).sort(function (a, b) { return b.bets - a.bets || String(a.style).localeCompare(String(b.style)); }) : [];
    var ahead = function (c) { return styles.filter(function (s) { return T.figure("return", c == null ? s.profit_pct : T.afterCommission(s.profit_pct, s.hit_pct, c), s.bets).cls === "up"; }).length; };
    styles.slice(0, 7).forEach(function (s) { rows.push({ name: sanitizeText(String(s.style || "")), n: s.bets, hit: s.hit_pct, roi: s.profit_pct }); });
    return '<div class="te90-card wide" id="te90CommCard"><h3><span>What commission would do</span></h3>' +
      '<p>Betfair takes a cut of each winning bet. These records are scored with no commission, so this shows them with it taken out. Pick a rate (these are the rates our feeds mention):</p>' +
      '<div class="te90-bbrow" role="group" aria-label="Commission rate">' + btns + '</div>' +
      (styles.length ? '<p>Of ' + styles.length + ' picking styles with 30 or more bets, <b>' + ahead(null) + '</b> are ahead before commission and <b>' + ahead(rate) + '</b> are still ahead after ' + word + '.</p>' : "") +
      '<div class="te90-tblwrap"><table class="te90-tbl"><thead><tr><th>Record, most bets first</th><th class="num">Bets</th><th class="num">Win or place rate</th><th class="num">No commission</th><th class="num">After ' + word + '</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td>' + esc(r.name) + '</td><td class="num">' + Number(r.n).toLocaleString("en-AU") + '</td><td class="num">' + T.show("rate", r.hit, r.n, 1, true) + '</td><td class="num">' + T.show("return", r.roi, r.n, 1, true) + '</td><td class="num">' + T.show("return", T.afterCommission(r.roi, r.hit, rate), r.n, 1, true) + '</td></tr>';
      }).join("") + '</tbody></table></div>' +
      '<p style="font-size:12px;color:#a5cbb8">A sum, not a result: it takes the rate off the winning side of each record.</p></div>';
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
      : '<p>Tap any runner below to add it to your local paper watchlist — saved on this device only, never leaves this device.</p>';

    return '<div class="te90-card" id="te90Blackbook">' +
      '<h3><span>Paper Blackbook (' + keys.length + ') <small style="font:600 12px Inter,sans-serif;color:#b6d9c7">Log paper test (no real money)</small></span>' +
      '<span class="te90-bbrow">' +
      '<button type="button" class="te90-btn ghost" data-te90-bbtog="1">' + (OPEN_BB ? "Hide list" : "Show list") + '</button>' +
      (keys.length ? '<button type="button" class="te90-btn" data-te90-csv="1">Export CSV</button>' : "") +
      '</span></h3>' +
      (quickBtns ? '<div class="te90-bbrow"><span style="font-size:12.5px;color:#b6d9c7">Quick add:</span>' + quickBtns + '</div>' : "") +
      (OPEN_BB || !keys.length ? listHtml : '<p>' + keys.length + ' paper tests saved on this device. Tap "Show list" or "Export CSV" anytime.</p>') +
      '</div>';
  }

  function renderDeck() {
    injectStyles();
    var host = D.querySelector(".np");
    var existing = D.getElementById("te90DeckWrap");
    if (!host) {
      if (existing) existing.remove();
      return;
    }
    var wrap = existing;
    if (!wrap) {
      wrap = D.createElement("section");
      wrap.id = "te90DeckWrap";
      wrap.setAttribute("aria-label", "Data age, commission what-if and paper watchlist");
    }
    if (wrap.parentNode !== host) host.appendChild(wrap);
    var html = buildStaleBar() + '<div class="te90-deck">' + buildBlackbookCard() + buildCommissionCard() + '</div>';
    if (wrap.dataset.h !== html) {
      wrap.dataset.h = html;
      wrap.innerHTML = html;
    }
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
    return fetch(u, { cache: "no-store" })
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

  W.TE90 = {
    parseTs: parseTs,
    ageMinutes: ageMinutes,
    fmtAge: fmtAge,
    checkFeedFreshness: checkFeedFreshness,
    buildStaleBar: buildStaleBar,
    betfairNetRoiPct: betfairNetRoiPct,
    hasNoCommissionDisclosure: hasNoCommissionDisclosure,
    checkAppDataFreshness: checkAppDataFreshness,
    containsLegacyName: containsLegacyName,
    sanitizeText: sanitizeText,
    sanitizeData: sanitizeData,
    sanitizeInPlace: sanitizeInPlace,
    toggleStar: toggleStar,
    isStarred: function (k) { return !!STARRED[k]; }
  };

  if (typeof MutationObserver !== "undefined") {
    var mo = new MutationObserver(function () {
      if (D.querySelector(".np") && !D.getElementById("te90DeckWrap")) renderDeck();
    });
    mo.observe(D.getElementById("page") || D.documentElement, { childList: true, subtree: true });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", loadAll);
  else loadAll();
  setInterval(loadAll, 5 * 60 * 1000);
})();
