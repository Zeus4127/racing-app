/* Today's selective spots, proof dates and the rule lists. Every result comes from TEStats (the one formatter);
   nothing here edits text that another file has drawn. Paper bets only. */
(function () {
  "use strict";
  var G = null, B = null, CP = null, TKB_FILTER = "all";
  function TS() { return window.TEStats; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmtRet(roi, n, opts) { return TS().formatReturn(roi, n, opts); }
  function d(s) { if (!s) return ""; var x = new Date(s.length > 10 ? s : s + "T12:00:00"); return x.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" }); }
  function pl(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function fmtTime(tsSec) {
    if (!tsSec) return "";
    return new Date(tsSec * 1000).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
  }
  function pd(s) { return d(s) || "No date yet"; }
  function lucky(c) { return c.proven === true && c.older_races === "held"; }
  function cc(r) { return r.cls === "up" ? "up" : r.cls === "down" ? "dn" : "early"; }
  function luck(c) { return TS().luck(c.luck_z, c.target_z, c.live_bets); }
  function paid(t) { var k = TS().num(t.stake_units), p = TS().num(t.pnl_units); return k == null || p == null ? "payout not stated" : TS().receipt(k, k + p) + " on paper"; }
  function cdBox(c, cls) { return c.target_date ? '<div class="gl-cd' + cls + '" data-gl-to="' + esc(c.target_date) + '">' + cdSpans(c.target_date) + "</div>" : ""; }
  function cdSpans(iso) {
    var s = Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));
    var v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    return "<span>" + v[0] + "<small>days</small></span><span>" + v[1] + "<small>hrs</small></span><span>" + v[2] + "<small>min</small></span><span>" + v[3] + "<small>sec</small></span>";
  }
  function fmtEta(tsSec, nowSec) {
    var diff = Math.ceil((tsSec - nowSec) / 60);
    if (diff <= 0) return "jumping";
    if (diff < 60) return "in " + diff + "m";
    var h = Math.floor(diff / 60), m = diff % 60;
    return "in " + h + "h" + (m ? " " + m + "m" : "");
  }
  function plainLeadName(s) {
    return String(s || "")
      .replace(/58%\+ Top-Contender Bankers \(24% SP-Floor Place Back\)/i, "Strong place favourites (58%+ chance, with minimum price floor)")
      .replace(/410m\+ Middle & Staying Dogs \(38% SP-Floor Place Back\)/i, "Middle & staying dogs 410m+ (with minimum price floor)")
      .replace(/Short Sprint Dogs <=410m \(45% SP-Floor Place Back\)/i, "Short sprint dogs up to 410m (with minimum price floor)")
      .replace(/10\+ Runner Big-Field Horses \(35% SP-Floor Place Back\)/i, "Big-field horses 10+ runners (3 places paid, with price floor)")
      .replace(/3-Trap Short Place-Lay \(fixed risk: Maiden \/ Graveyard \/ 2-Fav\)/i, "Overbet short runners (lay-place paper test, capped risk)")
      .replace(/Horse Short-Band Favourite Win \+ Bonus-Back 2nd\/3rd \(Promo Races\)/i, "Horse favourites — bookmaker promo (win + bonus back 2nd/3rd)")
      .replace(/8-9 Runner '3-Place Sweet-Spot' Horses \(25% SP-Floor Back\)/i, "8–9 horse fields (full 3 places paid, with minimum price floor)")
      .replace(/Low-Comm 8% States \(Skip 10% NSW\) Short Horse Lay \(capped fixed risk\)/i, "Overbet short horses in lower-fee states (capped fixed risk)")
      .replace(/SP-Floor Place Back/gi, "minimum price floor")
      .replace(/SP-Floor Back/gi, "minimum price floor");
  }
  function fmtGreenDays(s) {
    var p = TS().parseDaysSplit(s);
    return p ? p.sentence : (s ? String(s) : "not stated");
  }

  function ticketRow(t, nowSec) {
    var jumped = Boolean(t.decided) || (t.start && nowSec >= t.start);
    var runnerTag = (t.code === "dogs" ? "Box " : "#") + t.box + " " + t.runner;
    var timeTxt = fmtTime(t.start) + (jumped ? "" : " (" + fmtEta(t.start, nowSec) + ")");
    var cleanLead = String(t.lead || "").replace(/\s*\(58%\+\s*chance\)/i, "");
    var tr = TS().ticketRuleReturn(t, B && B.leads);
    var ruleRecStr = "rule so far: " + tr.ret.withCount;
    var metaLine = jumped
      ? esc(cleanLead) + " · " + (t.side === "lay_sp" ? "Lay-place paper test" : "Place paper test")
      : esc(cleanLead) + " · " + t.field + " runners, " + pl(t.places, "place") + (t.dist_m ? ", " + t.dist_m + "m" : "") + " · " + TS().estimate(t.chance_pct) + " estimated chance to place (" + esc(ruleRecStr) + ")";

    var badges = "";
    if (jumped) {
      var st = t.status || "running";
      var bCls = st === "won" ? "tkb-act won" : st === "missed" ? "tkb-act miss" : "tkb-act dec";
      var bTxt = st === "won"
        ? "LANDED (" + paid(t) + ")"
        : st === "cancelled_floor"
          ? "NOT SCORED (outside price range)"
          : st === "missed"
            ? "MISSED (" + paid(t) + ")"
            : "IN RUNNING";
      var outTxt = t.outcome_line || "Race jumped, result to come";
      badges = '<div class="tkb-tags" data-tk-decided="1"><span class="' + bCls + '">' + esc(bTxt) + '</span><span class="tkb-out">' + esc(outTxt) + "</span></div>";
    } else {
      var kindLbl = t.side === "lay_sp" ? "Lay-place paper rule" : "Place paper rule";
      badges = '<div class="tkb-tags" data-tk-live="1">' + TS().paperBadge() + '<span class="tkb-act dec">' + kindLbl + '</span><span class="tkb-out">Scored automatically after race finishes</span></div>';
    }

    return '<li class="tkb-item" data-tk-start="' + (t.start || 0) + '" data-tk-dec="' + (jumped ? "1" : "0") + '">' +
      '<div class="tkb-itop"><b>' + esc(t.track) + " R" + t.race + " · " + esc(runnerTag) + '</b><span class="tkb-itime" data-tk-eta="' + (t.start || 0) + '">' + esc(timeTxt) + "</span></div>" +
      '<span class="tkb-imeta">' + metaLine + "</span>" +
      badges + "</li>";
  }

  function renderColList(items, codeLabel, nowSec) {
    if (!items.length) {
      var msg = TKB_FILTER === "60m"
        ? "No selective " + codeLabel + " spots jump in the next 60 minutes."
        : TKB_FILTER === "settled"
          ? "No selective " + codeLabel + " tickets have settled yet today."
          : "All selective " + codeLabel + " tickets for today have finished.";
      return '<p class="tkb-empty">' + esc(msg) + "</p>";
    }
    var head = items.slice(0, 4).map(function (t) { return ticketRow(t, nowSec); }).join("");
    var tail = items.slice(4);
    if (!tail.length) return '<ul class="tkb-list">' + head + "</ul>";
    return '<ul class="tkb-list">' + head + "</ul>" +
      '<details class="tkb-more"><summary>Showing 4 of ' + items.length + " selective " + codeLabel + " tickets — Show " + tail.length + " more</summary>" +
      '<ul class="tkb-list tkb-sublist">' + tail.map(function (t) { return ticketRow(t, nowSec); }).join("") + "</ul></details>";
  }

  function ticketsDeskHtml() {
    var TK = B && B.tickets_today;
    if (!TK) return "";
    var CD = B.countdowns || {}, dogC = CD.dogs || {}, horC = CD.horses || {};
    var nowSec = Math.floor(Date.now() / 1000);

    var rawDogs = TK.upcoming_dogs || [];
    var rawHor = TK.upcoming_horses || [];
    var rawSet = (TK.settled_today || []).slice();

    var upDogs = [], upHor = [];
    rawDogs.forEach(function (t) {
      if (t.start && nowSec >= t.start) rawSet.push({ code: "dogs", track: t.track, race: t.race, start: t.start, box: t.box, runner: t.runner, lead: t.lead, side: t.side, stake_units: t.stake_units, status: "running", outcome_line: "Race jumped, result to come", pnl_units: null, decided: true });
      else upDogs.push(t);
    });
    rawHor.forEach(function (t) {
      if (t.start && nowSec >= t.start) rawSet.push({ code: "horses", track: t.track, race: t.race, start: t.start, box: t.box, runner: t.runner, lead: t.lead, side: t.side, stake_units: t.stake_units, status: "running", outcome_line: "Race jumped, result to come", pnl_units: null, decided: true });
      else upHor.push(t);
    });

    /* Order settled tickets neutrally newest jump time first so recent wins and misses are immediately visible */
    rawSet.sort(function (a, b) { return (Number(b.start) || 0) - (Number(a.start) || 0); });
    var setWon = rawSet.filter(function (t) { return t.status === "won"; });
    var setMiss = rawSet.filter(function (t) { return t.status === "missed"; });
    var setCanc = rawSet.filter(function (t) { return t.status === "cancelled_floor"; });
    var missPnl = setMiss.reduce(function (a, t) { return a + (Number(t.pnl_units) || 0); }, 0);
    var wonPnl = setWon.reduce(function (a, t) { return a + (Number(t.pnl_units) || 0); }, 0);
    var soonDogs = upDogs.filter(function (t) { return t.start - nowSec <= 3600; });
    var soonHor = upHor.filter(function (t) { return t.start - nowSec <= 3600; });
    var setDogs = rawSet.filter(function (t) { return t.code === "dogs"; });
    var setHor = rawSet.filter(function (t) { return t.code === "horses"; });

    var allUpCount = upDogs.length + upHor.length;
    var soonCount = soonDogs.length + soonHor.length;
    var setCount = rawSet.length;

    var showDogs = TKB_FILTER === "60m" ? soonDogs : TKB_FILTER === "settled" ? setDogs : upDogs;
    var showHor = TKB_FILTER === "60m" ? soonHor : TKB_FILTER === "settled" ? setHor : upHor;

    var setN = setWon.length + setMiss.length;
    var cruiseBadge = "Settled paper result today: " + TS().say("money", wonPnl + missPnl, setN) + " (past races only)";

    return '<div class="tkb-wrap" id="teSelectiveDesk">' +
      '<div class="tkb-bar">' +
      '<div class="tkb-title">' +
      '<span class="tkb-eye">Paper Test · Selective Minimum-Price &amp; Capped-Risk Spots</span> ' + TS().paperBadge() +
      "<h2>Today’s Selective Spots — Dogs vs Horses</h2>" +
      "<p><b>" + allUpCount + "</b> upcoming spots + <b>" + setCount + "</b> settled today (<b>" + (TK.skipped_races || 0) + "</b> lower-value races skipped) · Ordered by jump time. Wins and losses are listed together; any total under 30 results says “not enough data”." +
      (TK.cancelled_count ? " Price rule skipped " + pl(TK.cancelled_count, "short-priced race") + "." : "") + "</p></div>" +
      '<div class="tkb-controls">' +
      '<div class="tkb-pills" role="group" aria-label="Filter selective tickets">' +
      '<button type="button" class="tkb-pill' + (TKB_FILTER === "all" ? " on" : "") + '" data-tkb-f="all" aria-pressed="' + (TKB_FILTER === "all") + '">Upcoming (' + allUpCount + ")</button>" +
      '<button type="button" class="tkb-pill' + (TKB_FILTER === "60m" ? " on" : "") + '" data-tkb-f="60m" aria-pressed="' + (TKB_FILTER === "60m") + '">Next hour (' + soonCount + ")</button>" +
      '<button type="button" class="tkb-pill' + (TKB_FILTER === "settled" ? " on" : "") + '" data-tkb-f="settled" aria-pressed="' + (TKB_FILTER === "settled") + '">Settled (' + setCount + ")</button>" +
      "</div>" +
      '<span class="tkb-cruise' + (TK.in_cruise ? " active" : "") + '">' + esc(cruiseBadge) + "</span>" +
      "</div></div>" +
      (TKB_FILTER === "settled"
        ? '<p class="tkb-guide"><b>Settled today (newest first):</b> ' + setWon.length + ' landed · ' + setMiss.length + ' missed · ' + setCanc.length + ' not scored (price outside test range). Together: ' + esc(TS().say("money", wonPnl + missPnl, setN)) + '.</p>'
        : '<p class="tkb-guide"><b>Paper research log only:</b> Races matching a paper rule are tracked automatically and scored after the race finishes. No live entry prices, stakes or betting instructions are shown.</p>') +
      '<div class="tkb-cols">' +
      '<div class="tkb-col">' +
      '<div class="tkb-chd"><h3>Dog Selective Spots (' + showDogs.length + ')</h3><span>Status: ' + pd(dogC.target_date) + "</span></div>" +
      renderColList(showDogs, "dog", nowSec) +
      "</div>" +
      '<div class="tkb-col">' +
      '<div class="tkb-chd"><h3>Horse Selective Spots (' + showHor.length + ')</h3><span>Status: ' + pd(horC.target_date) + "</span></div>" +
      renderColList(showHor, "horse", nowSec) +
      "</div></div></div>";
  }

  function leadRow(x, isBench) {
    var tag = isBench ? "BACKUP" : x.code === "horses" ? "HORSES" : x.code === "dogs" ? "DOGS" : "BOTH";
    var r = isBench ? fmtRet(x.unseen_roi_pct, x.unseen_bets) : fmtRet(x.live_roi_pct, x.live_bets);
    var old = !isBench && x.unseen_bets != null ? fmtRet(x.unseen_roi_pct, x.unseen_bets) : null;
    var sub = isBench ? "Backup rule, tested on past races only: " + r.countText
      : "Paper record: " + r.countText + ", " + fmtGreenDays(x.live_green_days) + (old ? ". Earlier test on past races: " + old.withCount : "");
    return '<li class="gl-lrow"><span class="gl-ltag' + (isBench ? " bench" : "") + '">' + tag + '</span><div class="gl-ltxt"><b>' + esc(plainLeadName(x.name)) + "</b><small>" + esc(sub) + '</small></div><em class="gl-lpct ' + cc(r) + '">' + esc(r.tooSmall ? "not enough data" : r.text) + "</em></li>";
  }

  /* Holds the full list of racing tests (np.js puts it here). The feed's "ahead in both halves" list is a picked set of winners,
     so it stays folded under the full list, most results first, and none of it is held up as a best one. */
  function positiveTrialsHtml() {
    var PT = B && B.positive_trials, L = (PT && PT.positive_tests || []).slice().sort(function (a, b) {
      return (Number(b.bets) || 0) - (Number(a.bets) || 0) || String(a.name || "").localeCompare(String(b.name || ""));
    });
    var rows = L.map(function (x, i) {
      var r = fmtRet(x.roi_pct, x.bets);
      return '<li class="pt-row"><span class="pt-rank">' + (i + 1) + '</span><span class="gl-ltag' + (x.code === "horses" ? " hor" : "") + '">' + (x.code === "horses" ? "HORSES" : "DOGS") + '</span>' +
        '<div class="pt-info"><div class="pt-title-line"><b>' + esc(x.name) + '</b></div><small>' + esc(x.rule_short) + ' · ' + r.countText + ' · ' + x.green_days + ' of ' + x.total_days + ' days ahead</small></div>' +
        '<em class="pt-roi ' + r.cls + '">' + esc(r.tooSmall ? "not enough data" : r.text) + '</em></li>';
    }).join("");
    return '<section class="pt-wrap" id="tePositiveTrials">' + (rows ? '<details class="gl-more"><summary>Tests that were ahead in both halves of their run (' + L.length + ' listed of ' + PT.positive_count + ' ahead, from ' + PT.tested_total + ' tried)</summary>' +
      '<p>This list was picked because it was ahead, so it looks better than it should. The full list above has the losing tests too. Most results first. Some results were filled in after the races from saved prices, and the feed does not mark which.</p>' +
      '<ul class="pt-list">' + rows + '</ul></details>' : "") + '</section>';
  }

  function html() {
    var P = G.picks, Q = G.goal, H = G.history || {};
    if (!B || !B.countdowns) {
      return '<div class="gl-in"><div class="gl-hd"><h2>Could not load selective picks &amp; proof dates</h2><p>The rules feed did not load, so no figures are shown. It tries again by itself. Paper bets only.</p></div></div>';
    }
    var CD = B.countdowns, CR = B.cruise_portfolio || {}, dogC = CD.dogs || {}, horC = CD.horses || {}, cmbC = CD.combined || {};
    var dogLeads = (B.leads || []).filter(function (x) { return x.code !== "horses"; }).slice().sort(function (a, b) { return (Number(b.live_bets) || 0) - (Number(a.live_bets) || 0); });
    var horLeads = (B.leads || []).filter(function (x) { return x.code === "horses" || x.code === "both"; }).slice().sort(function (a, b) { return (Number(b.live_bets) || 0) - (Number(a.live_bets) || 0); });
    var horBench = (B.bench || []).filter(function (x) { return x.code === "horses"; });
    var allBench = B.bench || [];

    var crRet = fmtRet(CR.live_roi_pct, CR.live_bets);
    var hPromo = fmtRet(horC.live_roi_pct, horC.live_bets);
    var hExch = fmtRet(horC.exchange_dec_roi_pct, horC.exchange_dec_bets);
    var hm = CP && CP.horses && CP.horses.money;
    var hmRet = hm ? fmtRet(hm.pct, hm.bets) : null;
    var horseBaseLine = hm && hmRet
      ? "Every-race horse favourite baseline: " + hm.days_ahead + " of " + hm.days + " days ahead (" + hmRet.withCount + ")."
      : "Every-race horse favourite baseline: not stated in this feed.";
    var dogBaseRet = fmtRet(P.all_pct, P.all_bets);

    return '<div class="gl-in">' + ticketsDeskHtml() + positiveTrialsHtml() +
      '<div class="gl-hd"><h2>Proof checks &amp; selective rules</h2>' +
      "<p>Paper testing only · " + (B.leads || []).length + " active rules (" + esc(TS().statedOrNot(B.roster_slots)) + " core slots) + " + allBench.length + " backups · " + esc(TS().statedOrNot(B.graveyard_count)) + " weak rules retired. Most results first. Paper records may include results filled in after the race; the feed does not give their dates.</p></div>" +
      '<div class="gl-grid">' +

      /* CARD 1: DOGS & COMBINED EXCHANGE RULES */
      '<div class="gl-a"><div class="gl-c1">' +
      '<span class="gl-k">Dogs &amp; Combined Selective Exchange Rules</span>' +
      '<b class="gl-ans" data-gl-l>' + (dogC.target_date || cmbC.target_date ? "Dogs: " + pd(dogC.target_date) + " · Combined: " + pd(cmbC.target_date) : "No date yet") + "</b>" +
      cdBox(dogC, "") +
      '<div class="gl-row"><span class="gl-chip early">' + (lucky(dogC) ? "Past the luck check" : "Not proven yet") + '. ' + esc(luck(dogC)) + '</span>' +
      '<span class="gl-mid">All rules together: <b>' + TS().statedOrNot(CR.live_green_days) + " of " + TS().statedOrNot(CR.live_days) + '</b> days ahead · <span class="gl-chip ' + cc(crRet) + '">' + esc(crRet.withCount) + "</span></span></div>" +
      '<p class="gl-win-note">Earlier test on past races: ahead on ' + TS().statedOrNot(CR.unseen_green_days) + ' of ' + TS().statedOrNot(CR.unseen_days) + ' days. ' +
      (dogC.target_date ? "Likely proof window: Dogs <b>" + esc(dogC.window_text) + "</b> · Combined <b>" + esc(cmbC.window_text) + "</b>. " : "No date yet — a rule has to stay ahead on enough new races first. ") + '</p>' +
      "</div>" +
      '<div class="gl-c2"><div class="gl-lhead"><b>Dog rules on paper now, most results first</b><span>' + dogLeads.length + " active rules</span></div>" +
      '<ul class="gl-llist dark">' + dogLeads.slice(0, 4).map(function (x) { return leadRow(x, false); }).join("") + "</ul>" +
      '<details class="gl-more"><summary>Showing 4 of ' + dogLeads.length + " active dog rules — Show all " + dogLeads.length + ", " + allBench.length + " backups &amp; every-race baseline</summary>" +
      '<ul class="gl-llist dark" style="margin-top:8px">' + dogLeads.slice(4).map(function (x) { return leadRow(x, false); }).join("") +
      allBench.map(function (x) { return leadRow(x, true); }).join("") + "</ul>" +
      "<p>Every-race dog star picks baseline (" + esc(d(P.since)) + " onward): " + TS().statedOrNot(P.days_profit) + " of " + TS().statedOrNot(P.days) + " days ahead, " + esc(dogBaseRet.withCount) + ".</p></details></div></div>" +

      /* CARD 2: HORSES — bookmaker promo and Betfair exchange records side by side */
      '<div class="gl-b gl-hcard"><div class="gl-c1">' +
      '<span class="gl-k">Horses · Bookmaker Promo Rule vs Betfair Exchange Rules</span>' +
      '<b class="gl-ans" data-gl-l>' + (horC.target_date ? "Likely by " + d(horC.target_date) : "No date yet") + "</b>" +
      cdBox(horC, " light") +
      '<div class="gl-row"><span class="gl-mid">' + esc(luck(horC)) + '</span></div>' +
      '<div class="gl-row"><span class="gl-mid"><b>Bookmaker promo / bonus-back rule:</b> ' + esc(fmtGreenDays(horC.green_days_text)) + ' · <span class="gl-chip ' + cc(hPromo) + '">' + esc(hPromo.withCount) + '</span></span></div>' +
      '<div class="gl-row"><span class="gl-mid"><b>Betfair exchange min-price rules:</b> <span class="gl-chip ' + cc(hExch) + '">' + esc(hExch.withCount) + '</span></span></div>' +
      '<p class="gl-win-note light">' + (horC.target_date ? "Likely proof window: <b>" + esc(horC.window_text) + "</b>. " : "No date yet — a rule has to stay ahead on enough new races first. ") + esc(horseBaseLine) + "</p>" +
      "</div>" +
      '<div class="gl-c2"><div class="gl-lhead light"><b>Horse rules, most results first</b><span>' + horLeads.length + ' active · ' + horBench.length + ' backup</span></div>' +
      '<ul class="gl-llist light">' + horLeads.map(function (x) { return leadRow(x, false); }).join("") +
      horBench.map(function (x) { return leadRow(x, true); }).join("") + "</ul>" +
      '<details class="gl-more"><summary>About these horse rules</summary>' +
      "<p>Worked out from the paper results so far, and only shown while the rule is ahead. Earlier 1-minute delayed horse gap watch (" + Q.done + " of " + Q.target + " days ahead on " + pl(Q.bets, "bet") + (H.bets_slow != null ? ", an older test on past races had " + TS().countWords(H.bets_slow) : "") + ") was retired into the " + esc(TS().statedOrNot(B.graveyard_count)) + "-rule archive.</p></details></div></div>" +

      "</div></div>";
  }

  /* only a style hook: Today keeps its layout class; no text is touched */
  function greens() { var pg = document.getElementById("page"); if (pg) pg.classList.toggle("gl-green", !!pg.querySelector(".g-hero .g-next")); }
  function bindDesk(root) {
    if (!root) return;
    [].forEach.call(root.querySelectorAll("[data-tkb-f]"), function (btn) {
      btn.addEventListener("click", function () {
        var f = btn.getAttribute("data-tkb-f");
        if (f && f !== TKB_FILTER) {
          TKB_FILTER = f;
          var band = document.querySelector(".gl-band");
          if (band && G) { band.innerHTML = html(); bindDesk(band); tick(); }
        }
      });
    });
  }
  function draw() {
    if (!G) return;
    greens();
    var host = document.querySelector(".g-trust");
    if (!host) return;
    var el = host.parentNode.querySelector(":scope > .gl-band");
    if (el && el.previousElementSibling === host) return;
    if (el) el.remove();
    el = document.createElement("section");
    el.className = "gl-band"; el.id = "money"; el.setAttribute("aria-label", "Selective Edge Desk and live proof checks (paper)");
    el.innerHTML = html();
    host.parentNode.insertBefore(el, host.nextSibling);
    bindDesk(el);
    tick();
  }
  function tick() {
    var cds = document.querySelectorAll(".gl-band [data-gl-to]");
    cds.forEach(function (cd) {
      var s = Math.floor((new Date(cd.getAttribute("data-gl-to")).getTime() - Date.now()) / 1000);
      if (s <= 0) { cd.remove(); return; }
      var v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
      cd.querySelectorAll("span").forEach(function (n, i) { n.firstChild.nodeValue = String(v[i]); });
    });
    var nowSec = Math.floor(Date.now() / 1000), needRedraw = false;
    [].forEach.call(document.querySelectorAll(".gl-band [data-tk-start]"), function (li) {
      var st = +li.getAttribute("data-tk-start"), wasDec = li.getAttribute("data-tk-dec") === "1";
      if (!st) return;
      if (!wasDec && nowSec >= st) { needRedraw = true; return; }
      if (!wasDec) {
        var tm = li.querySelector("[data-tk-eta]");
        if (tm) tm.textContent = fmtTime(st) + " (" + fmtEta(st, nowSec) + ")";
      }
    });
    if (needRedraw && G) {
      var band = document.querySelector(".gl-band");
      if (band) { band.innerHTML = html(); bindDesk(band); }
    }
  }
  function load() {
    Promise.all([
      fetch("goal.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("best_leads.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("code_pages.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      var j = res[0];
      if (!j || !j.picks || !j.goal) return;
      G = j; B = res[1]; CP = res[2];
      var o = document.querySelector(".gl-band"); if (o) o.remove();
      draw();
    });
  }
  new MutationObserver(function () { greens(); if (G && document.querySelector(".g-trust") && !document.querySelector(".gl-band")) draw(); }).observe(document.getElementById("page") || document.documentElement, { childList: true, subtree: true });
  setInterval(tick, 1000); setInterval(draw, 15000); setInterval(load, 15 * 60 * 1000); load();
})();
