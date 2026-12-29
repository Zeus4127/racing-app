/* Track Edge: sample-size meter, the recent / year by year comparison, and fold-away boxes on phones.
   Every result comes from TEStats (the one formatter) as each box is built; nothing here edits a figure on the page.
   18+ paper testing only. */
(function () {
  "use strict";
  var D = document, W = window;
  var STATE = {
    leads: null,
    goal: null,
    liveRec: null,
    codePages: null,
    racing: null,
    sports: null,
    appData: null,
    leadsFailed: false,
    view: "recent" // 'recent' | 'yearly'
  };

  function S() { return W.TEStats; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function clean(s) {
    return (W.TE90 && W.TE90.sanitizeText) ? W.TE90.sanitizeText(String(s == null ? "" : s)) : String(s == null ? "" : s);
  }
  function csvSafe(v) {
    var s = String(v == null ? "" : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function num(v) { return S() ? S().num(v) : (v == null || v === "" || !isFinite(Number(v)) ? null : Number(v)); }
  function normName(s) { return S() ? S().normName(s) : String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function fmtRet(roi, n, opts) { return S().formatReturn(roi, n, opts); }

  /* Plain verdict for ONE record: n and roi must always come from that same record. */
  function plainVerdict(n, roi) {
    var r = fmtRet(roi, n);
    if (r.tooSmall) {
      return { cls: "early", text: r.text };
    }
    if (!r.ok) return { cls: "early", text: "No return published" };
    if (r.roi > 0) return { cls: "profit", text: "▲ Ahead on paper (not proven)" };
    if (r.roi === 0) return { cls: "early", text: "• Break-even on paper" };
    return { cls: "down", text: "▼ Behind on paper" };
  }

  function gateText(n, roi) {
    return S().evidenceLabel(n, false);
  }

  /* Confidence stage for an ordinary person (never colour alone: icon + stage number + plain label) */
  function confidenceStage(n, proven) {
    var count = num(n);
    var lbl = S().evidenceLabel(count, proven);
    if (count == null || count < 30) {
      return {
        stage: 1, cls: "early", icon: "○",
        badge: "○ Stage 1 of 4 · " + lbl,
        explain: count == null || count === 0
          ? "No settled paper results for this rule yet."
          : count + " of the 30 paper bets needed before a return is shown."
      };
    }
    if (count < 50) {
      return {
        stage: 2, cls: "track", icon: "◐",
        badge: "◐ Stage 2 of 4 · " + lbl,
        explain: count + " of 50 paper bets settled. Enough to watch, still too small to trust."
      };
    }
    if (proven === true) {
      return {
        stage: 4, cls: "profit", icon: "●",
        badge: "● Stage 4 of 4 · " + lbl,
        explain: "Passed sample-size and luck checks on paper. Past results never guarantee future outcomes."
      };
    }
    return {
      stage: 3, cls: "track", icon: "◕",
      badge: "◕ Stage 3 of 4 · " + lbl,
      explain: count.toLocaleString("en-AU") + " settled paper bets. Enough to follow, but it could still be luck."
    };
  }

  /* 4-stage visual confidence & sample-size meter (shapes + labels + bar — never colour alone) */
  function stageGaugeHTML(n, proven) {
    var st = confidenceStage(n, proven);
    var count = Math.max(0, Number(n) || 0);
    var fillPct = Math.min(100, Math.round((count / 100) * 100));
    var steps = [
      [1, "1. Under 30", "Too few"],
      [2, "2. 30–49", "Early"],
      [3, "3. 50+", "Tracking"],
      [4, "4. Luck check", "Proven"]
    ];
    var segs = steps.map(function (s) {
      var isCur = s[0] === st.stage;
      var isDone = s[0] < st.stage;
      var cls = isCur ? "cur" : isDone ? "done" : "todo";
      return '<div class="te14-st ' + cls + '" aria-current="' + (isCur ? "step" : "false") + '">' +
        (isCur ? '<span class="te14-here" aria-hidden="true">▼ Here</span>' : '<span class="te14-here empty" aria-hidden="true">&nbsp;</span>') +
        '<span class="te14-st-bar" aria-hidden="true"></span>' +
        '<b>' + s[1] + '</b><small>' + s[2] + '</small></div>';
    }).join("");
    var aria = "Sample size " + (n == null ? "0" : count) + " bets. " + st.badge + ".";
    return '<div class="te14-meter" role="img" aria-label="' + esc(aria) + '">' +
      '<div class="te14-steps">' + segs + '</div>' +
      '<div class="te14-nbar" aria-hidden="true">' +
        '<span class="te14-nfill" style="width:' + fillPct + '%"></span>' +
        '<i class="te14-mk" style="left:30%" title="30-bet minimum"></i>' +
        '<i class="te14-mk m50" style="left:50%" title="50-bet tracking mark"></i>' +
      '</div>' +
      '<div class="te14-nscale"><span>0</span><span>30 min</span><span>50 track</span><span>100+</span></div>' +
      '</div>';
  }

  /* Bidirectional ROI bar: mint green right of 0% for gains, muted slate left of 0% for losses. Empty if N<30 or no ROI. */
  function roiBarSVG(roi, n) {
    var r = fmtRet(roi, n);
    if (!r.ok) return "";
    var clamped = Math.max(-40, Math.min(40, r.roi));
    var w = Math.abs(clamped) / 40 * 44;
    var x = clamped >= 0 ? 50 : (50 - w);
    var fill = r.cls === "up" ? "#8bffd0" : r.cls === "down" ? "#83a697" : "#b7c9c0";
    return '<svg class="te14-bar-svg" viewBox="0 0 100 14" width="100" height="14" aria-hidden="true">' +
      '<rect x="4" y="5" width="92" height="4" rx="2" fill="rgba(255,255,255,.14)"/>' +
      '<line x1="50" y1="1" x2="50" y2="13" stroke="rgba(255,255,255,.55)" stroke-width="1"/>' +
      '<rect x="' + x.toFixed(1) + '" y="3" width="' + Math.max(2, w).toFixed(1) + '" height="8" rx="2" fill="' + fill + '"/>' +
      '</svg>';
  }

  function matchLeadForTicket(t, leadsList) {
    var leads = Array.isArray(leadsList) ? leadsList : ((STATE.leads && STATE.leads.leads) || []);
    return S().matchLeadForTicket(t, leads);
  }

  /* The ticket that np.js is showing right now, tied strictly by data-np-ticket-id (never by words on the page).
     Returns { isPickCard: boolean, ticket: object|null, fallbackLead: string, fallbackCode: string } so a pick card
     can NEVER fall back to another test's or the combined 361-result figures. */
  function displayedTicketInfo(npMain) {
    var state = npMain.getAttribute("data-np-state") || "";
    var tid = npMain.getAttribute("data-np-ticket-id") || "";
    var isPick = state === "pick" || !!tid;
    if (!isPick) return { isPickCard: false, ticket: null, fallbackLead: "", fallbackCode: "" };
    var tk = (STATE.leads && STATE.leads.tickets_today) || {};
    var all = [].concat(tk.upcoming_dogs || [], tk.upcoming_horses || []);
    var hit = null;
    if (tid && S() && typeof S().ticketId === "function") {
      hit = all.filter(function (t) { return t && S().ticketId(t) === tid; })[0] || null;
    }
    return {
      isPickCard: true,
      ticket: hit,
      fallbackLead: npMain.getAttribute("data-np-lead") || "",
      fallbackCode: npMain.getAttribute("data-np-code") || ""
    };
  }

  function formatDaysSplit(txt) {
    var p = S().parseDaysSplit(txt);
    return p ? p.sentence : "";
  }

  /* 1. Render First Screen Confidence & Sample-Size (N) Gauge inside .np-main.
        Works for an active pick's OWN rule AND for the overall combined record when no pick is active.
        Shows an explicit load-error notice if best_leads.json failed to load. */
  function renderFirstScreenGauge() {
    var npMain = D.querySelector(".np-main");
    if (!npMain) return;
    var box = D.getElementById("te14FirstScreenGauge");

    if (!STATE.leads) {
      if (STATE.leadsFailed) {
        if (!box) {
          box = D.createElement("div");
          box.id = "te14FirstScreenGauge";
          box.className = "te14-c-gauge";
          var act0 = npMain.querySelector(".np-act");
          if (act0 && act0.parentNode === npMain) npMain.insertBefore(box, act0);
          else npMain.appendChild(box);
        }
        var errHtml = '<div class="te14-c-top"><div class="te14-c-head"><span class="te14-verdict down">Could not load confidence gauge</span></div>' +
          '<p class="te14-c-meta">Could not load the rules feed right now. Counts and returns show here once it loads.</p></div>';
        if (box.dataset.h !== errHtml) { box.dataset.h = errHtml; box.innerHTML = errHtml; }
      }
      return;
    }

    var info = displayedTicketInfo(npMain);
    var t = info.ticket;
    var comb = STATE.leads.countdowns && STATE.leads.countdowns.combined;

    if (!info.isPickCard && !comb) {
      if (box) box.remove();
      return;
    }
    if (!box) {
      box = D.createElement("div");
      box.id = "te14FirstScreenGauge";
      box.className = "te14-c-gauge";
      var act = npMain.querySelector(".np-act");
      if (act && act.parentNode === npMain) npMain.insertBefore(box, act);
      else npMain.appendChild(box);
    }

    var n, proven, titleLine, countHTML, extraLine, st;
    if (info.isPickCard) {
      /* Inside a pick card: ALWAYS show this pick's own rule record (NEVER another test's or combined figures). */
      var rec = t ? matchLeadForTicket(t) : null;
      n = rec ? num(rec.live_bets) : null;
      var ret = fmtRet(rec ? rec.live_roi_pct : null, n);
      proven = false;
      st = confidenceStage(n, proven);
      var leadName = (t && t.lead) || info.fallbackLead || "This rule";
      var codeLbl = ((t && t.code) || info.fallbackCode) === "horses" ? "Horses" : "Dogs";
      titleLine = "How much to trust this rule: " + clean(leadName) + " (" + codeLbl + ")";
      countHTML = '<span class="te14-c-n ' + ret.cls + '">Paper return ' + esc(ret.withCount) + '</span>';
      var daysStr = rec && rec.live_green_days ? formatDaysSplit(rec.live_green_days) : "";
      extraLine = st.explain + (daysStr && !ret.tooSmall ? " Record: " + daysStr + "." : "");
    } else {
      n = num(comb.live_bets);
      var cRet = fmtRet(comb.live_roi_pct, n);
      var fRet = fmtRet(comb.fresh_roi_pct, comb.fresh_bets);
      proven = comb.proven === true && comb.older_races === "held";
      st = confidenceStage(n, proven);
      titleLine = "How much to trust all exchange rules together, dogs and horses";
      countHTML = '<span class="te14-c-parts"><span class="te14-c-n ' + cRet.cls + '">Paper return ' + esc(cRet.withCount) + '</span><span class="te14-c-sep"> · </span><span class="te14-c-n ' + fRet.cls + '">newest ' + esc(fRet.withCount) + '</span></span>';
      var cDays = comb.green_days_text ? formatDaysSplit(comb.green_days_text) : "";
      extraLine = st.explain + (cDays ? " " + cDays + "." : "");
    }

    var html =
      '<div class="te14-c-top">' +
      '  <div class="te14-c-head">' +
      '    <span class="te14-verdict ' + st.cls + '">' + esc(st.badge) + '</span>' +
      '    ' + countHTML +
      '  </div>' +
      '  <p class="te14-c-meta">' + esc(titleLine) + '</p>' +
      '</div>' +
      stageGaugeHTML(n, proven) +
      '<div class="te14-c-sub"><span>' + esc(extraLine) + '</span></div>';

    if (box.dataset.h !== html) {
      box.dataset.h = html;
      box.innerHTML = html;
    }
  }

  /* Strictly SEALED paper dates ONLY (excludes post-hoc app_data.record model tests) */
  function sealedSpan() {
    var P = (STATE.goal && STATE.goal.picks) || {};
    var hm = (STATE.codePages && STATE.codePages.horses && STATE.codePages.horses.money) || {};
    var dates = [];
    (Array.isArray(P.daily) ? P.daily : []).forEach(function (d) { dates.push(d && d[0]); });
    (Array.isArray(hm.daily) ? hm.daily : []).forEach(function (d) { dates.push(d && d[0]); });
    ((STATE.liveRec && Array.isArray(STATE.liveRec.rows)) ? STATE.liveRec.rows : []).forEach(function (r) { dates.push(r && r.date); });
    return S().spanOf(dates);
  }

  /* Separate post-hoc model test date span (app_data.record) */
  function modelTestSpan() {
    var A = STATE.appData || W.APP_DATA || {};
    var rec = Array.isArray(A.record) ? A.record : [];
    return S().spanOf(rec.map(function (r) { return r && r.date; }));
  }

  function yearlyRangeLabel() {
    var A = STATE.appData || W.APP_DATA || {};
    var years = [];
    if (A.horses && Array.isArray(A.horses.fav_by_year)) {
      A.horses.fav_by_year.forEach(function (y) { if (y && y.segment) years.push(String(y.segment)); });
    }
    var sp = sealedSpan();
    if (sp && sp.toYear) years.push(sp.toYear);
    var msp = modelTestSpan();
    if (msp && msp.toYear) years.push(msp.toYear);
    years = years.filter(function (y) { return /^\d{4}$/.test(y); }).sort();
    return years.length ? (years[0] + "–" + years[years.length - 1]) : "Year-by-year";
  }

  function recentName(sp) { return sp ? "Recent (" + sp.days + " days)" : "Recent"; }

  /* 2. Recent and year by year rows, built from the published files. A win rate is kept as value and count until TEStats writes it. */
  function buildSplitModel() {
    var L = STATE.leads || {}, G = STATE.goal || {}, LR = STATE.liveRec || {}, CP = STATE.codePages || {}, A = STATE.appData || W.APP_DATA || {};
    var cd = L.countdowns || {}, P = G.picks || {}, H = G.history || null;
    var leads = (Array.isArray(L.leads) ? L.leads : []).filter(Boolean);
    var recentSealed = [], recentModel = [], yearly = [];
    var sealSp = sealedSpan();
    var modSp = modelTestSpan();
    var latestYr = (sealSp && sealSp.toYear) || (modSp && modSp.toYear) || (L.updated ? String(L.updated).slice(0, 4) : "Recent");

    function betDays(txt) {
      var p = S().parseDaysSplit(txt);
      if (!p) return { period: "Dates not published", metric: "not stated" };
      return { period: p.total + " betting days, dates not published", metric: p.text };
    }

    function pushRow(list, name, period, n, metric, roi, note, forceSmallMsg, kind) {
      var ret = fmtRet(roi, n);
      var count = num(n);
      list.push({
        kind: kind || "sealed",
        name: name,
        period: period || "not stated",
        n: count == null ? 0 : Math.round(count),
        hasN: count != null,
        metric: metric || "not stated",
        ret: ret,
        roi: ret.ok ? ret.roi : null,
        tooSmall: ret.tooSmall,
        verdict: ret.tooSmall ? "Not enough data" : plainVerdict(count, roi).text,
        note: note || gateText(count, ret.ok ? ret.roi : null)
      });
    }

    /* --- SECTION A: SEALED PAPER RESULTS (RECENT) --- */
    if (cd.combined) {
      var cg = betDays(cd.combined.green_days_text);
      pushRow(recentSealed, "All exchange rules, dogs and horses", cg.period, cd.combined.live_bets, cg.metric, cd.combined.live_roi_pct,
        gateText(cd.combined.live_bets, cd.combined.live_roi_pct) + " · commission not stated");
      pushRow(recentSealed, "All exchange rules, newest bets only", "Most recent subset of above", cd.combined.fresh_bets, "Newest run only", cd.combined.fresh_roi_pct);
    }
    if (cd.dogs) {
      var dg0 = betDays(cd.dogs.green_days_text);
      pushRow(recentSealed, "Dogs, exchange rules", dg0.period, cd.dogs.live_bets, dg0.metric, cd.dogs.live_roi_pct,
        gateText(cd.dogs.live_bets, cd.dogs.live_roi_pct) + " · commission not stated");
      pushRow(recentSealed, "Dogs, exchange rules, newest bets only", "Most recent subset of above", cd.dogs.fresh_bets, "Newest run only", cd.dogs.fresh_roi_pct);
    }
    if (cd.horses) {
      var hg0 = betDays(cd.horses.green_days_text);
      /* Equally prominent: BOTH bookmaker promo/bonus-back rule AND losing Betfair exchange record */
      pushRow(recentSealed, "Horses — bookmaker promo / bonus-back rule", hg0.period + " (bookmaker promo races)", cd.horses.live_bets, hg0.metric, cd.horses.live_roi_pct,
        "Bookmaker promo (2nd/3rd bonus-back) · not Betfair exchange");
      pushRow(recentSealed, "Horses — bookmaker promo / bonus-back (newest bets)", "Most recent subset of above", cd.horses.fresh_bets, "Newest run only", cd.horses.fresh_roi_pct,
        "Bookmaker promo subset");
      if (num(cd.horses.exchange_dec_bets) != null) {
        pushRow(recentSealed, "Horses — Betfair exchange minimum-price rules", "Exchange rules (dates not published)", cd.horses.exchange_dec_bets, "Exchange horse rules only", cd.horses.exchange_dec_roi_pct,
          "Also counted in all exchange rules");
      }
    }

    var ps = S().spanOf((Array.isArray(P.daily) ? P.daily : []).map(function (d) { return d && d[0]; }));
    var dogComm = S().getCommission(G && G.picks);
    if (num(P.all_bets) != null) {
      var pDown = num(P.days) != null && num(P.days_profit) != null ? (P.days - P.days_profit) : null;
      pushRow(recentSealed, "Every-race dog star picks (baseline)", ps ? (ps.text + " (" + P.days + " days)") : "Dates not stated", P.all_bets,
        pDown != null ? P.days_profit + " ahead / " + pDown + " behind (" + P.days + " days)" : "not stated", P.all_pct,
        "Includes all losing days · " + dogComm.text);
    }
    var hm = CP.horses && CP.horses.money;
    var horseCpComm = S().getCommission(CP);
    if (hm && num(hm.bets) != null) {
      var hs = S().spanOf((Array.isArray(hm.daily) ? hm.daily : []).map(function (d) { return d && d[0]; }));
      pushRow(recentSealed, "Every-race horse favourites (baseline)", hs ? (hs.text + " (" + hm.days + " days)") : "Dates not stated", hm.bets,
        hm.days_ahead + " ahead / " + (hm.days - hm.days_ahead) + " behind (" + hm.days + " days)", hm.pct,
        "Includes all losing days · " + horseCpComm.text);
    }
    if (num(LR.races)) {
      var lrSp = S().spanOf((Array.isArray(LR.rows) ? LR.rows : []).map(function (r) { return r && r.date; }));
      pushRow(recentSealed, "Dog picks sealed before the jump, wins only", lrSp ? ("Races of " + lrSp.text) : ("Updated " + S().stamp(LR.updated)), LR.races,
        num(LR.won) != null ? LR.won + " of " + LR.races + " won, " + S().say("rate", 100 * LR.won / LR.races, LR.races, 1, true) : "not stated", null, "Win record only, no prices kept");
    }

    /* ALL published selective leads (zero silent dropping), ordered neutrally by sample size N descending */
    var sortedLeads = leads.slice().sort(function (a, b) {
      return (Number(b.live_bets) || 0) - (Number(a.live_bets) || 0) || String(a.name || "").localeCompare(String(b.name || ""));
    });
    sortedLeads.forEach(function (ld) {
      var g = betDays(ld.live_green_days);
      var isPromo = /promo|bonus-back/i.test(String(ld.name || ""));
      pushRow(recentSealed, clean(ld.name), g.period + (isPromo ? " · bookmaker promo" : " · " + (ld.code === "horses" ? "horses" : "dogs")),
        ld.live_bets, g.metric, ld.live_roi_pct,
        (isPromo ? "Bookmaker promo rule · " : "") + gateText(ld.live_bets, ld.live_roi_pct));
    });

    /* --- SECTION B: POST-HOC MODEL BACKTESTS (KEPT APART FROM SEALED PAPER RESULTS) --- */
    var rec26 = Array.isArray(A.record) ? A.record : [];
    if (rec26.length) {
      var rRaces = rec26.reduce(function (a, x) { return a + (Number(x.races) || 0); }, 0);
      var rWins = rec26.reduce(function (a, x) { return a + (Number(x.wins) || 0); }, 0);
      if (rRaces > 0) {
        pushRow(recentModel, "Test worked out afterwards — unseen dog races", modSp ? (modSp.text + " (" + rec26.length + " days)") : "Dates not stated", rRaces,
          rWins + " of " + rRaces + " won, " + S().say("rate", 100 * rWins / rRaces, rRaces, 1, true), null,
          "Worked out after the races (not before)", null, "model");
      }
    }
    if (H && num(H.bets_slow) != null) {
      pushRow(recentModel, "Older test worked out afterwards (" + (H.slow_source || "source not stated") + ")", H.slow_source || "Dates not stated", H.bets_slow,
        H.n_slow && H.n_slow["100"] != null ? "Ahead after 100 bets in " + S().say("rate", H.n_slow["100"], H.bets_slow, 0, true) + " of re-runs" : "not stated", null,
        "Worked out after the races", null, "model");
    }

    /* --- YEAR-BY-YEAR computed directly from raw published records --- */
    var favYears = (A.horses && Array.isArray(A.horses.fav_by_year)) ? A.horses.fav_by_year : [];
    var horseAppComm = S().getCommission(A.horses);
    var totB = 0, totP = 0, totW = 0;
    favYears.forEach(function (yr) {
      var b = Number(yr.bets) || 0;
      var p = Number(yr.profit) || 0;
      var wr = Number(yr.win_rate) || 0;
      var roiPct = b > 0 ? Math.round((p / b) * 1000) / 10 : null;
      totB += b; totP += p; totW += wr * b;
      var seg = String(yr.segment || "");
      var cov = S().yearCoverage(seg, A.horses && A.horses.from, A.horses && A.horses.to);
      var note = (cov.partial ? "Partial year · " : "") + "Betfair starting price, " + horseAppComm.text;
      pushRow(yearly, seg + " · Horse favourites (Betfair starting price)", cov.period, b,
        S().say("rate", wr * 100, b, 1, true) + " won · average price " + S().say("odds", yr.avg_odds, b, 2, true), roiPct, note);
    });
    if (totB > 0) {
      var allRoi = Math.round((totP / totB) * 1000) / 10;
      var yFirst = favYears[0] && favYears[0].segment ? favYears[0].segment : "";
      var yLast = favYears[favYears.length - 1] && favYears[favYears.length - 1].segment ? favYears[favYears.length - 1].segment : "";
      var yRange = (yFirst && yLast) ? (yFirst + "–" + yLast) : "All years";
      pushRow(yearly, yRange + " combined · Horse favourites",
        (A.horses && A.horses.from && A.horses.to ? S().dayLabel(A.horses.from, true) + " to " + S().dayLabel(A.horses.to, true) : favYears.length + "-year Betfair starting price dataset"),
        totB,
        S().say("rate", 100 * totW / totB, totB, 1, true) + " won · " + S().say("money", totP, totB, 0, true) + " on $1 bets",
        allRoi, "Betfair starting price, " + horseAppComm.text);
    }
    /* Explicit gap row for any calendar year between last fav_by_year and latestYr */
    var lastHistYr = favYears.length ? Number(favYears[favYears.length - 1].segment) : null;
    var curYrNum = /^\d{4}$/.test(latestYr) ? Number(latestYr) : null;
    if (lastHistYr && curYrNum && curYrNum > lastHistYr + 1) {
      for (var gy = lastHistYr + 1; gy < curYrNum; gy++) {
        pushRow(yearly, gy + " · Horse favourites (Betfair starting price)", "Full year not in dataset", 0, "not stated", null, "Nothing published for this year");
      }
    }
    if (H && num(H.bets_slow) != null) {
      pushRow(yearly, "Test worked out afterwards (" + (H.slow_source || "dates not stated") + ")", H.slow_source || "Dates not stated", H.bets_slow,
        H.n_slow && H.n_slow["100"] != null ? "Ahead after 100 bets in " + S().say("rate", H.n_slow["100"], H.bets_slow, 0, true) + " of re-runs" : "not stated", null, "Test worked out afterwards", null, "model");
    }
    /* Recent sealed rows using dynamic spans derived from raw arrays */
    if (hm && num(hm.bets) != null) {
      var hs2 = S().spanOf((Array.isArray(hm.daily) ? hm.daily : []).map(function (d) { return d && d[0]; }));
      pushRow(yearly, (hs2 ? hs2.toYear : latestYr) + " paper · Every-race horse favourites", hs2 ? (hs2.text + " (" + hm.days + " days)") : (hm.days + " days"), hm.bets,
        hm.days_ahead + " ahead / " + (hm.days - hm.days_ahead) + " behind", hm.pct, "Every race · " + horseCpComm.text);
    }
    if (cd.horses && num(cd.horses.live_bets) != null) {
      var hg = betDays(cd.horses.green_days_text);
      pushRow(yearly, latestYr + " paper · Horses bookmaker promo / bonus-back rule", hg.period, cd.horses.live_bets, hg.metric, cd.horses.live_roi_pct,
        "Bookmaker promo rule · not exchange");
    }
    if (cd.horses && num(cd.horses.exchange_dec_bets) != null) {
      pushRow(yearly, latestYr + " paper · Horses Betfair exchange min-price rules", "Exchange rules (dates not published)", cd.horses.exchange_dec_bets, "Exchange horse rules", cd.horses.exchange_dec_roi_pct,
        "Betfair exchange horse record");
    }
    if (num(P.all_bets) != null) {
      pushRow(yearly, (ps ? ps.toYear : latestYr) + " paper · Every-race dog star picks", ps ? (ps.text + " (" + P.days + " days)") : (P.days + " days"), P.all_bets,
        P.days_profit + " ahead / " + (P.days - P.days_profit) + " behind", P.all_pct, "Every race · " + dogComm.text);
    }
    if (cd.dogs && num(cd.dogs.live_bets) != null) {
      var dg = betDays(cd.dogs.green_days_text);
      var dFreshRet = fmtRet(cd.dogs.fresh_roi_pct, cd.dogs.fresh_bets);
      var dFreshNote = "Newest: " + dFreshRet.withCount;
      pushRow(yearly, latestYr + " paper · Selective dog exchange rules", dg.period, cd.dogs.live_bets, dg.metric, cd.dogs.live_roi_pct, dFreshNote);
    }
    if (rec26.length) {
      var rRaces2 = rec26.reduce(function (a, x) { return a + (Number(x.races) || 0); }, 0);
      var rWins2 = rec26.reduce(function (a, x) { return a + (Number(x.wins) || 0); }, 0);
      if (rRaces2 > 0) {
        pushRow(yearly, (modSp ? modSp.toYear : latestYr) + " test worked out afterwards · Unseen dog races", modSp ? (modSp.text + " (" + rec26.length + " days)") : (rec26.length + " days"), rRaces2,
          rWins2 + " of " + rRaces2 + " won, " + S().say("rate", 100 * rWins2 / rRaces2, rRaces2, 1, true), null, "Worked out after the races", null, "model");
      }
    }

    var yrSummary = totB > 0 ? {
      bets: totB,
      roi: Math.round((totP / totB) * 1000) / 10,
      years: favYears.length,
      range: (favYears[0] && favYears[favYears.length - 1]) ? (favYears[0].segment + "–" + favYears[favYears.length - 1].segment) : "Historical",
      commText: horseAppComm.text
    } : null;

    return {
      recentSealedRows: recentSealed,
      recentModelRows: recentModel,
      yearlyRows: yearly,
      leadsCount: leads.length,
      cd: cd,
      lr: LR,
      goal: G,
      codePages: CP,
      yrSummary: yrSummary,
      sealSpan: sealSp,
      modelSpan: modSp,
      yrRangeLabel: yearlyRangeLabel()
    };
  }

  function exportSummaryCSV() {
    var model = buildSplitModel();
    var lines = [
      "# Track Edge paper summary: recent, worked out afterwards, and year by year (18+ Paper Testing Only - No Real Money)",
      "section,record,time_covered,results,wins_or_days,return,verdict,note"
    ];
    [
      [recentName(model.sealSpan), model.recentSealedRows],
      ["Worked out after the races", model.recentModelRows],
      ["Year-by-year (" + model.yrRangeLabel + ")", model.yearlyRows]
    ].forEach(function (s) {
      s[1].forEach(function (r) {
        var roiOut = r.ret.ok ? r.ret.valueText : r.ret.text;
        lines.push([s[0], r.name, r.period, r.n, r.metric, roiOut, r.verdict, r.note].map(csvSafe).join(","));
      });
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = D.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "track_edge_year_vs_recent_summary_" + new Date().toISOString().slice(0, 10) + ".csv";
    D.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function renderRowsHTML(rows) {
    if (!rows.length) return '<tr><td class="strat" colspan="6">Not enough data published yet</td></tr>';
    return rows.map(function (r) {
      var roiTxt = r.hasN ? r.ret.text : "not enough data (count not stated)", roiCls = r.ret.cls === "up" ? "pos" : r.ret.cls === "down" ? "neg" : "early";
      return '<tr>' +
        '<td class="strat">' + esc(r.name) + '<small>' + esc(r.period) + '</small></td>' +
        '<td class="num" data-l="Results">' + (r.hasN ? r.n.toLocaleString("en-AU") : "not stated") + '</td>' +
        '<td data-l="Wins / Days">' + esc(r.metric) + '</td>' +
        '<td class="num ' + roiCls + '" data-l="Return">' + roiBarSVG(r.roi, r.n) + ' <span>' + esc(roiTxt) + '</span></td>' +
        '<td data-l="Verdict">' + esc(r.verdict) + '</td>' +
        '<td data-l="Status">' + esc(r.note) + '</td>' +
        '</tr>';
    }).join("");
  }

  function buildSplitCardHTML(m) {
    var isRecent = STATE.view === "recent";
    var comb = m.cd.combined || {}, hor = m.cd.horses || {}, P = (m.goal && m.goal.picks) || {}, ys = m.yrSummary;

    function kpi(label, big, small, cls) {
      return '<div class="te14-kpi"><span>' + esc(label) + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(big) + '</b><small>' + esc(small) + '</small></div>';
    }
    function roiKpi(label, n, roi, extra) {
      var r = fmtRet(roi, n);
      var cls = r.cls === "up" ? "up" : r.cls === "down" ? "neg" : "early";
      if (r.tooSmall) return kpi(label, "not enough data", r.countText, cls);
      return kpi(label, r.text, r.countText + (extra ? " · " + extra : ""), cls);
    }

    var kpis = '<div class="te14-kpi-strip">' +
      roiKpi("Exchange rules, dogs and horses", comb.live_bets, comb.live_roi_pct, comb.green_days_text ? comb.green_days_text + " days up" : "") +
      roiKpi("Newest exchange bets", comb.fresh_bets, comb.fresh_roi_pct, "most recent bets") +
      roiKpi("Horses, bookmaker promo", hor.live_bets, hor.live_roi_pct, hor.green_days_text ? hor.green_days_text + " days (bonus-back)" : "promo rule") +
      roiKpi("Horses, exchange rules", hor.exchange_dec_bets, hor.exchange_dec_roi_pct, "Betfair exchange") +
      roiKpi("Recent dog baseline" + (P.days ? " (" + P.days + " days)" : ""), P.all_bets, P.all_pct, (P.days_profit != null && P.days) ? P.days_profit + "/" + P.days + " days up" : "") +
      (ys ? roiKpi("Year-by-year " + ys.range, ys.bets, ys.roi, ys.years + " yrs · " + ys.commText) : kpi("Year by year", "not enough data", S().countWords(0), "early")) +
      '</div>';

    var tableHTML;
    if (isRecent) {
      tableHTML =
        '<h4 class="te14-subh">Paper results: totals first, then all ' + m.leadsCount + ' rules with the most results first</h4>' +
        '<div class="te14-tbl-wrap"><table class="te14-tbl"><thead><tr>' +
        '<th>Paper record</th><th class="num">Results</th><th>Wins / Days</th><th class="num">Return</th><th>Verdict</th><th>Status</th>' +
        '</tr></thead><tbody>' + renderRowsHTML(m.recentSealedRows) + '</tbody></table></div>' +
        (m.recentModelRows.length
          ? '<h4 class="te14-subh te14-subh-model">Tests worked out after the races' + (m.modelSpan ? ', ' + esc(m.modelSpan.text) : '') + '</h4>' +
            '<div class="te14-tbl-wrap"><table class="te14-tbl"><thead><tr>' +
            '<th>Test</th><th class="num">Results</th><th>Wins / Check</th><th class="num">Return</th><th>Verdict</th><th>Status</th>' +
            '</tr></thead><tbody>' + renderRowsHTML(m.recentModelRows) + '</tbody></table></div>'
          : '');
    } else {
      tableHTML =
        '<h4 class="te14-subh">Year by year, ' + esc(m.yrRangeLabel) + ', oldest first</h4>' +
        '<div class="te14-tbl-wrap"><table class="te14-tbl"><thead><tr>' +
        '<th>Paper record</th><th class="num">Results</th><th>Wins / Days</th><th class="num">Return</th><th>Verdict</th><th>Status</th>' +
        '</tr></thead><tbody>' + renderRowsHTML(m.yearlyRows) + '</tbody></table></div>';
    }

    var errBanner = STATE.leadsFailed
      ? '<div class="np-err" role="alert" style="margin-bottom:10px"><b>Could not load selective picks feed.</b> Its totals show here once it loads.</div>'
      : '';

    return '<div class="te14-split-head">' +
      '  <div><h3>Recent paper results and year by year</h3><p>' +
      (m.sealSpan ? 'Dated paper records cover ' + esc(m.sealSpan.text) + '. ' : 'Dates not published. ') +
      (m.modelSpan ? 'Tests worked out after the races (' + esc(m.modelSpan.text) + ') are listed apart. ' : '') +
      'The number of results is beside every figure. ▲ is ahead, ▼ is behind. The dog and horse rules may include results filled in after the race; the feed does not give their dates.</p></div>' +
      '  <div class="te14-seg" role="group" aria-label="Recent results or year by year">' +
      '    <button type="button" data-te14-view="recent" aria-pressed="' + String(isRecent) + '">' + esc(recentName(m.sealSpan)) + '</button>' +
      '    <button type="button" data-te14-view="yearly" aria-pressed="' + String(!isRecent) + '">Year by year (' + esc(m.yrRangeLabel) + ')</button>' +
      '  </div>' +
      '</div>' +
      '<div class="te14-split-body">' + errBanner + kpis + tableHTML + '</div>' +
      '<div class="te14-split-foot">' +
      '  <span>Under 30 results we show no return. Paper testing only (18+).</span>' +
      '  <button type="button" class="te14-btn green" data-te14-csv-summary="1">Save as a spreadsheet file</button>' +
      '</div>';
  }

  function isPerfHash() {
    var h = (location.hash || "").replace(/^#/, "");
    return /^(records|systems|progress|winning|horses)$/.test(h);
  }

  function renderSplitCard() {
    if (!STATE.leads && !STATE.goal && !STATE.appData && !W.APP_DATA && !STATE.leadsFailed) return;
    var m = buildSplitModel();
    var full = buildSplitCardHTML(m);

    /* 1) On Today (inside #te90DeckWrap): folded on phones <=760px, open on desktop */
    var deckWrap = D.getElementById("te90DeckWrap");
    if (deckWrap) {
      var fold = D.getElementById("te14SplitFold");
      if (!fold) {
        fold = D.createElement("details");
        fold.id = "te14SplitFold";
        fold.className = "te14-fold";
        fold.open = W.innerWidth > 760;
        fold.innerHTML = '<summary>Recent paper results and year by year</summary><div class="te14-fold-in"><section class="te14-split-card" id="te14SplitCard"></section></div>';
        var deck = deckWrap.querySelector(".te90-deck");
        if (deck && deck.parentNode === deckWrap) deckWrap.insertBefore(fold, deck);
        else deckWrap.appendChild(fold);
      }
      var card = D.getElementById("te14SplitCard");
      if (card && card.dataset.h !== full) {
        card.dataset.h = full;
        card.innerHTML = full;
      }
    }

    /* 2) On Performance views (#records, #systems, #progress, #winning, #horses): cleanly placed inside .g-body AFTER hero */
    var existingPerf = D.getElementById("te14PerfSplit");
    if (isPerfHash()) {
      var gBody = D.querySelector("#page .g-body");
      if (gBody) {
        var host = existingPerf;
        if (!host) {
          host = D.createElement("section");
          host.id = "te14PerfSplit";
          host.className = "te14-split-card te14-perf-host";
          host.setAttribute("aria-label", "Year-by-year versus recent sealed paper performance");
          var kpis = gBody.querySelector(":scope > .g-kpis");
          if (kpis && kpis.nextSibling) gBody.insertBefore(host, kpis.nextSibling);
          else gBody.insertBefore(host, gBody.firstChild);
        } else if (host.parentNode !== gBody) {
          gBody.insertBefore(host, gBody.firstChild);
        }
        if (host.dataset.h !== full) {
          host.dataset.h = full;
          host.innerHTML = full;
        }
      }
    } else if (existingPerf) {
      existingPerf.remove();
    }
  }

  function wrapInFold(el, foldId, title, isMobile, fullWidth) {
    if (!el || !el.parentNode) return;
    if (el.parentNode.classList && el.parentNode.classList.contains("te14-fold-in")) return;
    var f = D.createElement("details");
    f.id = foldId;
    f.className = "te14-fold";
    if (fullWidth) f.style.gridColumn = "1 / -1";
    f.open = !isMobile;
    f.innerHTML = '<summary>' + esc(title) + '</summary><div class="te14-fold-in"></div>';
    el.parentNode.insertBefore(f, el);
    f.querySelector(".te14-fold-in").appendChild(el);
  }

  /* 3. Wrap secondary desktop cards in <=760px mobile fold-away drawers + ensure Law 2 bar + Paper log wording */
  function syncMobileFoldsAndLaw2() {
    var isMobile = W.innerWidth <= 760;

    var raceBoard = D.querySelector("#page.np-on .g-hero.desk .g-chart.gl-mv");
    if (raceBoard) {
      var doneN = raceBoard.querySelectorAll(".dh-t").length;
      wrapInFold(raceBoard, "te14RaceByRaceFold", "Today, race by race" + (doneN ? " (" + doneN + " run)" : ""), isMobile, false);
    }

    var deckWrap = D.getElementById("te90DeckWrap");
    if (deckWrap) {
      var bbCard = D.getElementById("te90Blackbook");
      if (bbCard) wrapInFold(bbCard, "te14BlackbookFold", "Paper watchlist", isMobile, false);

      var comm = D.getElementById("te90CommCard");
      if (comm) wrapInFold(comm, "te14CommFold", "What commission would do", isMobile, true);

      if (!D.getElementById("te14Law2Notice")) {
        var bar = D.createElement("div");
        bar.id = "te14Law2Notice";
        bar.className = "te14-law2";
        bar.innerHTML =
          "<b>18+ only. Paper testing only. Chances are you're about to lose.</b> " +
          "Log paper test (no real money) \u2014 not betting advice. " +
          'For free and confidential support call <b>Gambling Help 1800 858 858</b> or visit gamblinghelponline.org.au.';
        deckWrap.appendChild(bar);
      }
    }

    var mb = D.getElementById("mybets");
    if (mb) {
      var pg = D.getElementById("page");
      var onPaperLog = !!(pg && (pg.dataset.upName === "Paper log" || pg.dataset.upName === "My bets"));
      if (onPaperLog) {
        if (!mb.dataset.te14Opened) { mb.open = true; mb.dataset.te14Opened = "1"; }
        if (mb.parentNode && mb.parentNode.classList.contains("g-body")) {
          if (mb.previousElementSibling && !mb.previousElementSibling.classList.contains("up-off")) {
            mb.parentNode.insertBefore(mb, mb.parentNode.firstChild);
          }
        }
      } else if (mb.dataset.te14Opened) {
        delete mb.dataset.te14Opened;
      }
    }
  }

  function renderAll() {
    renderFirstScreenGauge();
    renderSplitCard();
    syncMobileFoldsAndLaw2();
  }

  /* No ?t= cache-buster so Service Worker offline cache hits reliably (cache: "no-store" already bypasses HTTP cache online) */
  function getJson(u) {
    return fetch(u, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function loadData() {
    if (W.APP_DATA) STATE.appData = W.APP_DATA;
    Promise.all([
      getJson("best_leads.json"),
      getJson("goal.json"),
      getJson("live_record.json"),
      getJson("code_pages.json"),
      getJson("racing_lab.json"),
      getJson("sports_lab.json"),
      STATE.appData ? Promise.resolve(STATE.appData) : getJson("app_data.json")
    ]).then(function (res) {
      if (res[0]) { STATE.leads = res[0]; STATE.leadsFailed = false; }
      else if (!STATE.leads) { STATE.leadsFailed = true; }
      if (res[1]) STATE.goal = res[1];
      if (res[2]) STATE.liveRec = res[2];
      if (res[3]) STATE.codePages = res[3];
      if (res[4]) STATE.racing = res[4];
      if (res[5]) STATE.sports = res[5];
      if (res[6]) STATE.appData = res[6];
      renderAll();
    });
  }

  D.addEventListener("click", function (e) {
    var vb = e.target.closest && e.target.closest("[data-te14-view]");
    if (vb) {
      STATE.view = vb.getAttribute("data-te14-view") === "yearly" ? "yearly" : "recent";
      renderSplitCard();
      return;
    }
    var cb = e.target.closest && e.target.closest("[data-te14-csv-summary]");
    if (cb) {
      exportSummaryCSV();
    }
  });

  var lastMob = W.innerWidth <= 760;
  W.addEventListener("resize", function () {
    var nowMob = W.innerWidth <= 760;
    if (nowMob !== lastMob) {
      lastMob = nowMob;
      ["te14SplitFold", "te14RaceByRaceFold", "te14BlackbookFold", "te14CommFold"].forEach(function (id) {
        var el = D.getElementById(id);
        if (el) el.open = !nowMob;
      });
    }
  });
  W.addEventListener("hashchange", function () { setTimeout(renderAll, 80); });

  if (typeof MutationObserver !== "undefined") {
    var tmr = null;
    new MutationObserver(function () {
      if (tmr) return;
      tmr = setTimeout(function () {
        tmr = null;
        renderAll();
      }, 60);
    }).observe(D.getElementById("page") || D.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-up-name"] });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", loadData);
  else loadData();

  W.TE14K = {
    plainVerdict: plainVerdict,
    confidenceStage: confidenceStage,
    matchLeadForTicket: matchLeadForTicket,
    buildSplitModel: buildSplitModel,
    exportSummaryCSV: exportSummaryCSV,
    reload: loadData,
    setView: function (v) { STATE.view = v === "yearly" ? "yearly" : "recent"; renderSplitCard(); }
  };
})();
