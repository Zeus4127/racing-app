/* Money, Option B Selective Edge Twin Desk & Live Best-Leads Countdown Band (17 Dec):
   1. Option B Twin Desk (Dogs vs Horses): shows today's ~10-14 high-edge pre-jump practice tickets with exact model-derived
      minimum starting-price floors / max lay caps, live 60-min & settled filters, automatic $5 -> $1 Cruise Mode badge,
      and strict decided-race odds hiding (zero pre-race odds/floors once a race jumps).
   2. Accurate Dogs, Horses & 5-Stream proof countdowns + active 10/10 1-cut-1-add live roster. Paper bets only. */
(function () {
  "use strict";
  var G = null, B = null, TKB_FILTER = "all";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct(v) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%"; }
  function d(s) { if (!s) return ""; var x = new Date(s.length > 10 ? s : s + "T12:00:00"); return x.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" }); }
  function pl(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function money(v) { return (v < 0 ? "−$" : v > 0 ? "+$" : "$") + Math.abs(v).toFixed(2); }
  function fmtTime(tsSec) {
    if (!tsSec) return "";
    return new Date(tsSec * 1000).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
  }
  function pd(s) { return d(s) || "No date yet"; }
  function lucky(c) { return c.proven === true && c.older_races === "held"; }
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
      .replace(/3-Trap Short Place-Lay \(fixed risk: Maiden \/ Graveyard \/ 2-Fav\)/i, "Overbet short runners (bet against placing, capped fixed risk)")
      .replace(/Horse Short-Band Favourite Win \+ Bonus-Back 2nd\/3rd \(Promo Races\)/i, "Short-priced horse favourites (win + bonus back for 2nd or 3rd)")
      .replace(/8-9 Runner '3-Place Sweet-Spot' Horses \(25% SP-Floor Back\)/i, "8–9 horse fields (full 3 places paid, with minimum price floor)")
      .replace(/Low-Comm 8% States \(Skip 10% NSW\) Short Horse Lay \(capped fixed risk\)/i, "Overbet short horses in lower-fee states (capped fixed risk)")
      .replace(/SP-Floor Place Back/gi, "minimum price floor")
      .replace(/SP-Floor Back/gi, "minimum price floor");
  }
  function fmtGreenDays(s) {
    var m = /^(\d+)\/(\d+)$/.exec(String(s || "").trim());
    return m ? (m[1] + " of " + m[2] + " days ahead") : String(s || "");
  }

  function ticketRow(t, nowSec) {
    var jumped = Boolean(t.decided) || (t.start && nowSec >= t.start);
    var runnerTag = (t.code === "dogs" ? "Box " : "#") + t.box + " " + t.runner;
    var timeTxt = fmtTime(t.start) + (jumped ? "" : " (" + fmtEta(t.start, nowSec) + ")");
    var cleanLead = String(t.lead || "").replace(/\s*\(58%\+\s*chance\)/i, "");
    var metaLine = jumped
      ? esc(cleanLead) + " · " + (t.side === "lay_sp" ? "Bet against placing (fixed risk)" : "Back to place (with minimum price)")
      : esc(cleanLead) + " · " + t.field + " runners, " + pl(t.places, "place") + (t.dist_m ? ", " + t.dist_m + "m" : "") + " · " + t.chance_pct + "% est. to place (rule " + esc(t.edge_note || "") + ")";

    var badges = "";
    if (jumped) {
      /* Decided / jumped events strictly hide pre-race odds & price floors */
      var st = t.status || "running";
      var bCls = st === "won" ? "tkb-act won" : "tkb-act dec";
      var bTxt = st === "won"
        ? "LANDED " + (t.pnl_units != null ? "(" + money(t.pnl_units) + " paper)" : "")
        : st === "cancelled_floor"
          ? "FLOOR SAVED ($0.00)"
          : st === "missed"
            ? "RECORDED IN PAPER LEDGER"
            : "IN RUNNING";
      var outTxt = t.outcome_line || "Race jumped — pre-race price floor hidden while settling";
      badges = '<div class="tkb-tags" data-tk-decided="1"><span class="' + bCls + '">' + esc(bTxt) + '</span><span class="tkb-out">' + esc(outTxt) + "</span></div>";
    } else {
      var stake = Number(t.stake_units || 5).toFixed(2);
      var isCruise = Number(t.stake_units || 5) <= 1.5;
      if (t.side === "lay_sp") {
        badges = '<div class="tkb-tags" data-tk-live="1"><span class="tkb-act lay">Bet against placing · Max $' + Number(t.limit_num).toFixed(2) + '</span><span class="tkb-stk">' + (isCruise ? "$1.00 max risk" : "$" + stake + " max risk") + "</span></div>";
      } else {
        badges = '<div class="tkb-tags" data-tk-live="1"><span class="tkb-act back">Back to place · Min $' + Number(t.limit_num).toFixed(2) + '+</span><span class="tkb-stk">' + (isCruise ? "$1.00 stake" : "$" + stake + " stake") + "</span></div>";
      }
    }

    return '<li class="tkb-item" data-tk-start="' + (t.start || 0) + '" data-tk-dec="' + (jumped ? "1" : "0") + '">' +
      '<div class="tkb-itop"><b>' + esc(t.track) + " R" + t.race + " · " + esc(runnerTag) + '</b><span class="tkb-itime" data-tk-eta="' + (t.start || 0) + '">' + esc(timeTxt) + "</span></div>" +
      '<span class="tkb-imeta">' + metaLine + "</span>" +
      badges + "</li>";
  }

  function renderColList(items, codeLabel, nowSec) {
    if (!items.length) {
      var msg = TKB_FILTER === "60m"
        ? "No selective " + codeLabel + " spots jump in the next 60 minutes — skipping low-value races until the next edge."
        : TKB_FILTER === "settled"
          ? "No selective " + codeLabel + " tickets have settled yet today."
          : "All selective " + codeLabel + " tickets for today have finished.";
      return '<p class="tkb-empty">' + esc(msg) + "</p>";
    }
    var head = items.slice(0, 4).map(function (t) { return ticketRow(t, nowSec); }).join("");
    var tail = items.slice(4);
    if (!tail.length) return '<ul class="tkb-list">' + head + "</ul>";
    return '<ul class="tkb-list">' + head + "</ul>" +
      '<details class="tkb-more"><summary>Show ' + tail.length + " more selective " + codeLabel + " " + (tail.length === 1 ? "ticket" : "tickets") + " later today</summary>" +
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

    /* Move any ticket whose jump clock just passed into decided/settled view so pre-race odds NEVER display after jump */
    var upDogs = [], upHor = [];
    rawDogs.forEach(function (t) {
      if (t.start && nowSec >= t.start) rawSet.push({ code: "dogs", track: t.track, race: t.race, start: t.start, box: t.box, runner: t.runner, lead: t.lead, side: t.side, stake_units: t.stake_units, status: "running", outcome_line: "Race jumped — pre-race price floor hidden while settling", pnl_units: null, decided: true });
      else upDogs.push(t);
    });
    rawHor.forEach(function (t) {
      if (t.start && nowSec >= t.start) rawSet.push({ code: "horses", track: t.track, race: t.race, start: t.start, box: t.box, runner: t.runner, lead: t.lead, side: t.side, stake_units: t.stake_units, status: "running", outcome_line: "Race jumped — pre-race price floor hidden while settling", pnl_units: null, decided: true });
      else upHor.push(t);
    });

    var soonDogs = upDogs.filter(function (t) { return t.start - nowSec <= 3600; });
    var soonHor = upHor.filter(function (t) { return t.start - nowSec <= 3600; });
    var setDogs = rawSet.filter(function (t) { return t.code === "dogs"; });
    var setHor = rawSet.filter(function (t) { return t.code === "horses"; });

    var allUpCount = upDogs.length + upHor.length;
    var soonCount = soonDogs.length + soonHor.length;
    var setCount = rawSet.length;

    var showDogs = TKB_FILTER === "60m" ? soonDogs : TKB_FILTER === "settled" ? setDogs : upDogs;
    var showHor = TKB_FILTER === "60m" ? soonHor : TKB_FILTER === "settled" ? setHor : upHor;

    var banked = Number(TK.banked_units || 0);
    var target = Number(TK.cruise_target_units || 4);
    var toCruise = Math.max(0, target - banked);
    var cruiseBadge = TK.in_cruise
      ? "Daily profit locked (" + money(banked) + " ahead · $1.00 stakes active)"
      : banked > 0
        ? "Today ahead: " + money(banked) + " · $" + toCruise.toFixed(2) + " more locks in $1.00 stakes"
        : "Practice stake: $5.00 (steps down to $1.00 once +$4.00 ahead)";

    return '<div class="tkb-wrap" id="teSelectiveDesk">' +
      '<div class="tkb-bar">' +
      '<div class="tkb-title">' +
      '<span class="tkb-eye">Paper Test · Selective Minimum-Price &amp; Capped-Risk Spots</span>' +
      "<h2>Today’s Selective Spots — Dogs vs Horses</h2>" +
      "<p><b>" + allUpCount + "</b> upcoming spots + <b>" + setCount + "</b> settled today (<b>" + (TK.skipped_races || 0) + "</b> lower-value races skipped) · Starts at $5.00 practice stake and steps down to $1.00 once today is +$4.00 ahead. All +% figures show return per $1 risked after fees." +
      (TK.cancelled_count ? " Price rule skipped " + pl(TK.cancelled_count, "short-priced race") + " for $0." : "") + "</p></div>" +
      '<div class="tkb-controls">' +
      '<div class="tkb-pills" role="group" aria-label="Filter selective tickets">' +
      '<button type="button" class="tkb-pill' + (TKB_FILTER === "all" ? " on" : "") + '" data-tkb-f="all" aria-pressed="' + (TKB_FILTER === "all") + '">Upcoming (' + allUpCount + ")</button>" +
      '<button type="button" class="tkb-pill' + (TKB_FILTER === "60m" ? " on" : "") + '" data-tkb-f="60m" aria-pressed="' + (TKB_FILTER === "60m") + '">Next 60m (' + soonCount + ")</button>" +
      '<button type="button" class="tkb-pill' + (TKB_FILTER === "settled" ? " on" : "") + '" data-tkb-f="settled" aria-pressed="' + (TKB_FILTER === "settled") + '">Settled (' + setCount + ")</button>" +
      "</div>" +
      '<span class="tkb-cruise' + (TK.in_cruise ? " active" : "") + '">' + esc(cruiseBadge) + "</span>" +
      "</div></div>" +
      '<p class="tkb-guide"><b>How to read each spot:</b> <em>Back to place</em> means backing the runner to finish in the top 2–3 only if its starting price is at or above our minimum price. <em>Bet against placing</em> means winning when an overpriced short runner misses the top places (capped at $5.00 max risk).</p>' +
      '<div class="tkb-cols">' +
      '<div class="tkb-col">' +
      '<div class="tkb-chd"><h3>Dog Selective Spots (' + showDogs.length + ')</h3><span>Target proof date: ' + pd(dogC.target_date) + "</span></div>" +
      renderColList(showDogs, "dog", nowSec) +
      "</div>" +
      '<div class="tkb-col">' +
      '<div class="tkb-chd"><h3>Horse Selective Spots (' + showHor.length + ')</h3><span>Target proof date: ' + pd(horC.target_date) + "</span></div>" +
      renderColList(showHor, "horse", nowSec) +
      "</div></div></div>";
  }

  function leadRow(x, isBench) {
    var tag = isBench ? "BACKUP" : x.code === "horses" ? "HORSES" : x.code === "dogs" ? "DOGS" : "BOTH";
    var val = isBench ? x.unseen_roi_pct : x.live_roi_pct;
    var earlyTag = (!isBench && x.live_bets != null && x.live_bets < 30)
      ? ' <span class="pt-form cool">Early Sample (N&lt;30 &mdash; not statistically significant)</span>'
      : "";
    var sub = isBench
      ? "Past unseen races: " + pct(x.unseen_roi_pct) + " across " + x.unseen_bets + " bets · steps in if an active rule slips"
      : "Dec paper test: " + pct(x.live_roi_pct) + " (N=" + x.live_bets + " bets, " + fmtGreenDays(x.live_green_days) + ")" + (x.unseen_roi_pct != null ? " · Unseen races " + pct(x.unseen_roi_pct) : " · No unseen split yet");
    return '<li class="gl-lrow"><span class="gl-ltag' + (isBench ? " bench" : "") + '">' + tag + '</span><div class="gl-ltxt"><b>' + esc(plainLeadName(x.name)) + "</b>" + earlyTag + "<small>" + esc(sub) + '</small></div><em class="gl-lpct">' + pct(val) + "</em></li>";
  }

  function formBadgeHtml(state, r30, bets) {
    if (bets != null && Number(bets) > 0 && Number(bets) < 30) {
      return '<span class="pt-form cool">Early Sample (N&lt;30 &mdash; not statistically significant)</span>';
    }
    if (!state || state === "NO_DATA" || state === "COLD") return "";
    var cls = state === "HOT" ? "hot" : state === "COOLING" ? "cool" : "steady";
    var r30txt = (typeof r30 === "number" && isFinite(r30)) ? " · L30 " + pct(r30) : "";
    return '<span class="pt-form ' + cls + '">' + esc(state) + r30txt + '</span>';
  }

  function positiveTrialsHtml() {
    var PT = B && B.positive_trials;
    if (!PT || !PT.positive_tests || !PT.positive_tests.length) return "";
    var bt = PT.best_test;
    var boardHtml = "";
    if (bt && bt.tiles && bt.tiles.length) {
      var tiles = bt.tiles;
      var last = tiles[tiles.length - 1];
      var lastIdx = tiles.length - 1;
      var lastCls = last.res === "W" ? "won" : last.res === "P" ? "up" : "dn";
      var lastWord = last.res === "W" ? "Won" : last.res === "P" ? "Saved" : "Missed";
      var btns = tiles.map(function (t, i) {
        var cls = t.res === "W" ? "won" : t.res === "P" ? "up" : "dn";
        var w = t.res === "W" ? "Won" : t.res === "P" ? "Saved" : "Missed";
        var detail = t.day + " · " + t.pl_text + " · use < > to inspect any race";
        return '<button type="button" class="dh-t pt-t ' + cls + (i === lastIdx ? " is-on" : "") + '" data-i="' + i + '" data-n="' + t.n + '" data-name="' + esc(t.label) + '" data-time="' + esc(detail) + '" data-cls="' + cls + '" data-word="' + w + '" aria-label="Bet ' + t.n + ": " + esc(t.label) + ", " + w + '"></button>';
      }).join("");
      var btCI = window.TE90 && window.TE90.wilsonCI ? window.TE90.wilsonCI(bt.won_clean, bt.bets) : null;
      var btDD = window.TE90 && window.TE90.maxDrawdownFromTiles ? window.TE90.maxDrawdownFromTiles(tiles) : null;
      var btMeta = btCI && btDD ? (' · Wilson 95% CI ' + btCI.lo.toFixed(1) + '–' + btCI.hi.toFixed(1) + '% · Max DD −' + btDD.maxDD.toFixed(2) + 'u') : '';
      boardHtml = '<div class="pt-best">' +
        '<div class="pt-bhd">' +
        '<div><div class="pt-tags"><span class="pt-tag">#1 Hot Positive Test · ' + (bt.code === "horses" ? "Horses" : "Dogs") + '</span>' + formBadgeHtml(bt.form_state, bt.recent30_roi, bt.bets) + '</div><h3>' + esc(bt.name) + '</h3><p>' + esc(bt.rule_short) + esc(btMeta) + '</p></div>' +
        '<div class="pt-kpis"><div><b>' + pct(bt.roi_pct) + '</b><small>return</small></div><div><b>' + bt.bets + '</b><small>paper bets (N)</small></div><div><b>' + bt.green_days + "/" + bt.total_days + '</b><small>green days</small></div></div>' +
        '</div>' +
        '<div class="dh-board pt-board" data-total="' + tiles.length + '">' +
        '<div class="dh-key"><span><i class="dh-ki pt-won"></i> <b>' + bt.won_clean + '</b> won</span>' +
        (bt.placed_or_saved ? '<span><i class="dh-ki up"></i> <b>' + bt.placed_or_saved + '</b> saved</span>' : '') +
        '<span><i class="dh-ki dn"></i> <b>' + bt.missed + '</b> missed</span>' +
        '<span class="dh-bst">Best run: ' + bt.best_streak + ' in a row</span></div>' +
        '<div class="dh-tray"><div class="dh-tiles" role="group" aria-label="Latest ' + tiles.length + ' settled bets for #1 best positive test">' + btns + '</div></div>' +
        '<div class="dh-spot" aria-live="polite"><div class="dh-sp-info"><div class="dh-sp-top"><span class="dh-sp-num">Bet #' + last.n + ' of ' + tiles.length + '</span><em class="' + lastCls + '">' + lastWord + '</em></div><b>' + esc(last.label) + '</b><small>' + esc(last.day + " · " + last.pl_text + " · use < > to inspect any race") + '</small></div>' +
        '<div class="dh-sp-act"><button type="button" class="dh-step" data-step="-1" aria-label="Previous bet">&#8249;</button><button type="button" class="dh-step" data-step="1" aria-label="Next bet">&#8250;</button></div></div>' +
        '</div></div>';
    }
    var rows = PT.positive_tests.map(function (x, i) {
      var tag = x.code === "horses" ? "HORSES" : "DOGS";
      return '<li class="pt-row' + (i === 0 ? " top" : "") + '">' +
        '<span class="pt-rank">#' + (i + 1) + '</span>' +
        '<span class="gl-ltag' + (x.code === "horses" ? " hor" : "") + '">' + tag + '</span>' +
        '<div class="pt-info"><div class="pt-title-line"><b>' + esc(x.name) + '</b>' + formBadgeHtml(x.form_state, x.recent30_roi, x.bets) + '</div><small>' + esc(x.rule_short) + ' · N=' + x.bets + ' paper bets · ' + x.green_days + ' of ' + x.total_days + ' green days</small></div>' +
        '<em class="pt-roi">' + pct(x.roi_pct) + '</em></li>';
    }).join("");
    return '<section class="pt-wrap" id="tePositiveTrials">' +
      '<div class="pt-head"><span class="tkb-eye">Always-On Paper Library · Both Halves Green</span>' +
      '<h2>Paper tests in front (' + PT.positive_count + ' so far)</h2>' +
      '<p>Every horse and dog angle stays running on paper so backups are always warm. Only tests finishing green in both halves of the month appear below, ranked with HOT / STEADY / COOLING last-30-bet form guards. Results before 23 December were filled in afterwards from saved prices.</p></div>' +
      boardHtml +
      '<ul class="pt-list">' + rows + '</ul></section>';
  }

  function html() {
    var P = G.picks, Q = G.goal, H = G.history || {};
    if (!B || !B.countdowns) {
      /* graceful fallback if best_leads.json has not loaded yet */
      return '<div class="gl-in"><div class="gl-hd"><h2>How long until betting ends the day ahead?</h2><p>Paper bets only.</p></div></div>';
    }
    var CD = B.countdowns, CR = B.cruise_portfolio || {}, dogC = CD.dogs || {}, horC = CD.horses || {}, cmbC = CD.combined || {};
    var dogLeads = (B.leads || []).filter(function (x) { return x.code !== "horses"; });
    var horLeads = (B.leads || []).filter(function (x) { return x.code === "horses" || x.code === "both"; });
    var horBench = (B.bench || []).filter(function (x) { return x.code === "horses"; });
    var allBench = B.bench || [];

    return '<div class="gl-in">' + ticketsDeskHtml() + positiveTrialsHtml() +
      '<div class="gl-hd"><h2>How long until our best live rules are proven?</h2>' +
      "<p>Paper testing only · " + dogLeads.length + " active rules (10 pre-jump + 3 live-move) + " + (B.bench_ready || 5) + " tested backups · " + (B.graveyard_count || 99) + " weak rules retired (every retired rule is replaced with a stronger tested one).</p></div>" +
      '<div class="gl-grid">' +

      /* CARD 1: DOGS & 5-STREAM GREEN-DAY ENGINE */
      '<div class="gl-a"><div class="gl-c1">' +
      '<span class="gl-k">Dogs &amp; Combined Selective Rules · ' + CR.unseen_green_pct + "% days ahead on unseen races (" + CR.unseen_green_days + " of " + CR.unseen_days + ")</span>" +
      '<b class="gl-ans" data-gl-l>' + (dogC.target_date || cmbC.target_date ? "Dogs: " + pd(dogC.target_date) + " · Combined: " + pd(cmbC.target_date) : "No date yet") + "</b>" +
      cdBox(dogC, "") +
      '<div class="gl-row"><span class="gl-chip up">' + (lucky(dogC) ? "Past the luck check" : "Not proven yet") + ' (score ' + dogC.luck_z + ', 3.50 needed)</span>' +
      '<span class="gl-mid">Dec paper test: <b>' + CR.live_green_days + " of " + CR.live_days + '</b> days ahead · <span class="gl-chip up">' + pct(CR.live_roi_pct) + "</span> (" + CR.live_bets + " bets)</span></div>" +
      '<p class="gl-win-note">' + (dogC.target_date ? "Likely proof window: Dogs <b>" + esc(dogC.window_text) + "</b> · Combined <b>" + esc(cmbC.window_text) + "</b>. " : "No date yet. A rule has to stay ahead on enough new races first. ") + "A luck-check score of 3.50+ means less than a 1-in-2,000 chance results are just luck.</p>" +
      "</div>" +
      '<div class="gl-c2"><div class="gl-lhead"><b>Active dog &amp; combined selective rules</b><span>' + dogLeads.length + " active rules</span></div>" +
      '<ul class="gl-llist dark">' + dogLeads.slice(0, 4).map(function (x) { return leadRow(x, false); }).join("") + "</ul>" +
      '<details class="gl-more"><summary>All ' + dogLeads.length + " active dog rules, " + allBench.length + " backup rules &amp; earlier every-race record</summary>" +
      '<ul class="gl-llist dark" style="margin-top:8px">' + dogLeads.slice(4).map(function (x) { return leadRow(x, false); }).join("") +
      allBench.map(function (x) { return leadRow(x, true); }).join("") + "</ul>" +
      "<p>Earlier every-race dog star picks (retired because betting without a minimum price loses value): " + P.days_profit + " of " + P.days + " days in front since " + d(P.since) + " across " + pl(P.all_bets, "recorded pick") + " (every win and loss is kept in the paper data).</p></details></div></div>" +

      /* CARD 2: HORSES PROOF COUNTDOWN & ACTIVE HORSE LEADS */
      '<div class="gl-b gl-hcard"><div class="gl-c1">' +
      '<span class="gl-k">Horses · 2nd/3rd refund promos &amp; big-field minimum-price rules</span>' +
      '<b class="gl-ans" data-gl-l>' + (horC.target_date ? "Likely by " + d(horC.target_date) : "No date yet") + "</b>" +
      cdBox(horC, " light") +
      '<div class="gl-pbar" aria-label="' + horC.pct_to_z + '% of 3.50 luck-check target"><u style="width:' + horC.pct_to_z + '%"></u><span>' + horC.pct_to_z + "% to proof target (score " + horC.luck_z + " of 3.50)</span></div>" +
      '<div class="gl-row"><span class="gl-mid">Selective horse rule: <b>' + esc(horC.green_days_text) + '</b> days ahead · <span class="gl-chip up">' + pct(horC.live_roi_pct) + "</span> (" + horC.live_bets + " paper bets) · Minimum-price rules: <b>" + pct(horC.exchange_dec_roi_pct) + "</b> (" + horC.exchange_dec_bets + " Dec bets)</span></div>" +
      '<p class="gl-win-note light">' + (horC.target_date ? "Likely proof window: <b>" + esc(horC.window_text) + "</b>. " : "No date yet. A rule has to stay ahead on enough new races first. ") + "(Every-race horse favourite baseline: 10 of 30 days ahead.)</p>" +
      "</div>" +
      '<div class="gl-c2"><div class="gl-lhead light"><b>Active &amp; backup horse rules</b><span>Auto-replaces weak rules</span></div>' +
      '<ul class="gl-llist light">' + horLeads.map(function (x) { return leadRow(x, false); }).join("") +
      horBench.map(function (x) { return leadRow(x, true); }).join("") + "</ul>" +
      '<details class="gl-more"><summary>About these horse rules</summary>' +
      "<p>Worked out from the paper results so far, and only shown while the rule is ahead. Earlier 1-minute delayed horse gap watch (" + Q.done + " of " + Q.target + " days ahead on " + pl(Q.bets, "bet") + ", " + (H.bets_slow || 864) + " past 2025 bets break-even) was retired into the " + (B.graveyard_count || 99) + "-rule archive.</p></details></div></div>" +

      "</div></div>";
  }

  function ring(c) {
    var sv = c.querySelector(".dn svg"); if (!sv || sv.getAttribute("data-gl")) return;
    var lg = c.querySelectorAll(".lg.col b"), a = lg[0] ? +lg[0].textContent : NaN, m = lg[1] ? +lg[1].textContent : NaN;
    if (!(a + m > 0)) return;
    var C = 2 * Math.PI * 52, la = C * a / (a + m), cs = sv.querySelectorAll("circle");
    if (cs.length < 3) return;
    cs[0].setAttribute("stroke-dasharray", la.toFixed(1) + " " + (C - la).toFixed(1)); cs[0].setAttribute("stroke-dashoffset", "0");
    cs[1].setAttribute("stroke-dasharray", (C - la).toFixed(1) + " " + la.toFixed(1)); cs[1].setAttribute("stroke-dashoffset", (-la).toFixed(1));
    cs[2].style.display = "none";
    var t = sv.querySelectorAll("text"); if (t[1]) { t[1].textContent = "of " + (a + m) + " run"; var f0 = parseFloat(t[0] && (t[0].getAttribute("font-size") || getComputedStyle(t[0]).fontSize)) || 26; t[1].setAttribute("font-size", Math.round(f0 * .55)); t[1].style.fontSize = Math.round(f0 * .55) + "px"; t[1].style.fontWeight = "700"; }
    sv.setAttribute("data-gl", "1");
  }
  function syncHeroNextSpot() {
    var nx = document.querySelector(".g-hero .g-next");
    var TK = B && B.tickets_today;
    if (!nx || !TK) return;
    var nowSec = Math.floor(Date.now() / 1000);
    var allUp = [].concat(TK.upcoming_dogs || [], TK.upcoming_horses || []).filter(function (t) {
      return t.start && t.start > nowSec;
    }).sort(function (a, b) { return a.start - b.start; });
    if (!allUp.length) return;
    var t = allUp[0];
    var sig = t.track + "|" + t.race + "|" + t.box + "|" + fmtEta(t.start, nowSec) + "|" + allUp.length;
    if (nx.getAttribute("data-gl-nx") === sig) return;
    nx.setAttribute("data-gl-nx", sig);
    nx.classList.remove("none");
    var badgeLbl = t.code === "dogs" ? "Box " + t.box : "#" + t.box;
    var actionTxt = t.side === "lay_sp"
      ? "Bet against placing (max $" + Number(t.limit_num).toFixed(2) + ")"
      : "Back to place (min $" + Number(t.limit_num).toFixed(2) + "+)";
    var cleanNxLead = String(t.lead || "").replace(/\s*\(58%\+\s*chance\)/i, "");
    nx.innerHTML =
      '<div class="tk-top"><span class="when">Next selective spot · ' + (t.code === "dogs" ? "Greyhounds" : "Horses") + '</span><span class="bet">PAPER PRACTICE</span></div>' +
      '<div class="tk-main"><span class="bx lg b6">' + esc(String(t.box)) + '</span><div class="who">' + esc(t.runner) + '<small>' + esc(t.track) + ' · Race ' + t.race + ' (' + esc(badgeLbl) + ' · ' + t.field + ' runners, ' + pl(t.places, "place") + ')</small></div></div>' +
      '<div class="cd"><span>Action<b>' + esc(t.side === "lay_sp" ? "Against place" : "Back to place") + '</b></span><span>Price rule<b>' + esc(t.side === "lay_sp" ? "Max $" + Number(t.limit_num).toFixed(2) : "Min $" + Number(t.limit_num).toFixed(2) + "+") + '</b></span><span>Jumps<b>' + esc(fmtTime(t.start) + " (" + fmtEta(t.start, nowSec) + ")") + '</b></span></div>' +
      '<p class="why"><b>Why it qualifies:</b> ' + esc(cleanNxLead) + ' · ' + t.chance_pct + '% est. to place (rule ' + esc(t.edge_note || "") + '). Practice stake: $' + Number(t.stake_units || 5).toFixed(2) + '.</p>' +
      '<div class="tk-foot"><span>' + allUp.length + ' selective spots still to jump today (' + (TK.skipped_races || 0) + ' lower-value races skipped)</span><button type="button" data-gl-jump-desk="1">See all ' + allUp.length + ' spots ↓</button></div>';
    var jb = nx.querySelector("[data-gl-jump-desk]");
    if (jb) jb.onclick = function () {
      var dsk = document.getElementById("teSelectiveDesk") || document.querySelector(".gl-band");
      if (dsk) dsk.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  }
  function movePicks() {
    var nx = document.querySelector(".g-hero .g-next"), body = document.querySelector(".g-body");
    if (!nx) return;
    var c = nx.parentNode.querySelector(":scope > .g-chart.gl-mv");
    if (c && c.previousElementSibling === nx) { ring(c); return; }
    var src = body && [].filter.call(body.querySelectorAll(":scope > .g-chart"), function (e) { var h = e.querySelector("h4"); return h && /picks are going/i.test(h.textContent); })[0];
    if (!src) return;
    if (!body.querySelector(".lv4-toc") && !movePicks.go) { if (!movePicks.t) movePicks.t = setTimeout(function () { movePicks.t = 0; movePicks.go = 1; movePicks(); movePicks.go = 0; }, 1200); return; }
    if (c) c.remove();
    src.classList.add("gl-mv");
    nx.insertAdjacentElement("afterend", src);
    ring(src);
  }
  function greens() {
    var pg = document.getElementById("page");
    if (!pg || !pg.querySelector(".g-hero .g-next")) { if (pg) pg.classList.remove("gl-green"); return; }
    pg.classList.add("gl-green");
    var each = function (q, f) { [].forEach.call(pg.querySelectorAll(q), function (e) { if (!e.getAttribute("data-gg")) { e.setAttribute("data-gg", "1"); f(e); } }); };
    /* Keep 12-hour clock consistent on Next Pick card & clarify hourly feed age vs live jump feed */
    each(".g-next .cd b", function (b) {
      var m = /^(\d{2}):(\d{2})$/.exec(b.textContent.trim());
      if (m) {
        var hr = +m[1], ap = hr >= 12 ? " pm" : " am";
        b.textContent = ((hr % 12) || 12) + ":" + m[2] + ap;
      }
    });
    [].forEach.call(document.querySelectorAll(".mast *"), function (el) {
      if (el.children.length === 0 && !el.classList.contains("rv-p2") && /Updated\s+\d+\s*(min|h)/i.test(el.textContent)) {
        el.textContent = "Live race feed";
      }
    });
    /* Simplify hero CTAs to 2 clear actions so first-time visitors have 1 unmistakable starting point */
    var ctas = document.querySelectorAll(".g-hero .g-cta .g-btn");
    if (ctas.length >= 4 && !ctas[0].getAttribute("data-gl-cta")) {
      ctas[0].setAttribute("data-gl-cta", "1");
      ctas[0].textContent = "See today’s selective spots ↓";
      ctas[0].onclick = function (ev) {
        var dsk = document.getElementById("teSelectiveDesk") || document.querySelector(".gl-band");
        if (dsk) { ev.preventDefault(); ev.stopPropagation(); dsk.scrollIntoView({ behavior: "smooth", block: "start" }); }
      };
      ctas[1].textContent = "Browse all races today";
      ctas[1].onclick = function (ev) {
        var rb = document.querySelector('.nb[data-go="races"]');
        if (rb) { ev.preventDefault(); ev.stopPropagation(); rb.click(); }
      };
      ctas[2].style.display = "none";
      ctas[3].style.display = "none";
    }
    var lede = document.querySelector(".g-hero .g-lede");
    if (lede && /One dog per race/i.test(lede.textContent)) {
      lede.innerHTML = "Paper-testing horse and greyhound place rules before risking real money. Start with <b>Today’s Selective Spots</b> below (only races meeting our minimum price), or check every race on the card.";
    }
    var TK2 = B && B.tickets_today, now2 = Math.floor(Date.now() / 1000);
    var upDogsCnt = TK2 ? (TK2.upcoming_dogs || []).filter(function (x) { return x.start && x.start > now2; }).length : null;
    var upHorCnt = TK2 ? (TK2.upcoming_horses || []).filter(function (x) { return x.start && x.start > now2; }).length : null;
    var upCnt = (upDogsCnt != null && upHorCnt != null) ? (upDogsCnt + upHorCnt) : null;
    [].forEach.call(document.querySelectorAll(".g-kpi .k"), function (k) {
      var txt = k.textContent.trim();
      if (/^(picks still to run|on-trial dog picks? left|selective spots left today)$/i.test(txt)) {
        var v = k.parentNode && k.parentNode.querySelector(".v");
        if (v && upCnt != null && v.textContent !== String(upCnt)) v.textContent = String(upCnt);
        if (upCnt != null && k.textContent !== "Selective spots left today") k.textContent = "Selective spots left today";
      } else if (/^(on trial left today|active trial signals? left|dog selective spots left)$/i.test(txt)) {
        var v2 = k.parentNode && k.parentNode.querySelector(".v");
        if (v2 && upDogsCnt != null && v2.textContent !== String(upDogsCnt)) v2.textContent = String(upDogsCnt);
        if (upDogsCnt != null && k.textContent !== "Dog selective spots left") k.textContent = "Dog selective spots left";
      }
    });
    var ns = document.querySelector(".nsearch");
    if (ns) {
      [].forEach.call(ns.childNodes, function (cn) {
        if (cn.nodeType === 3 && /dog or track/i.test(cn.nodeValue)) cn.nodeValue = " Search a runner or track";
      });
    }
    /* 24 Dec 2026: an old race feed says so; it is no longer relabelled "Live feed" */
    each(".gl-mv", function (c) {
      var lg = c.querySelectorAll(".lg.col span"); if (lg[0]) lg[0].lastChild.nodeValue = " landed (won or placed)"; if (lg[2]) lg[2].lastChild.nodeValue = " to go";
      var tp = c.querySelector(".tape"); if (tp) tp.setAttribute("aria-label", "Races already run: green landed, red missed");
    });
    each(".g-kpi .v.down", function (v) {
      var n = v.textContent.trim(); v.classList.remove("down");
      if (/^\d+ of \d+$/.test(n)) v.classList.add("up"); else v.classList.add("gl-pl");
    });
    each(".tnt .v.down", function (v) { v.classList.remove("down"); v.classList.add("gl-pl"); });
    each(".kpis", function (k) {
      var off = [].filter.call(k.children, function (x) { return x.querySelector("b.down"); }); if (!off.length) return;
      var say = function (x) { return [x.querySelector("span").textContent.trim(), x.querySelector("b").textContent.trim().replace("-", "−"), x.querySelector("small").textContent.trim()]; };
      var all = off.filter(function (x) { return /^all picks/i.test(x.textContent.trim()); })[0], rest = off.filter(function (x) { return x !== all; }).map(say);
      off.forEach(function (x) { x.style.display = "none"; });
      var w = document.createElement("div"), a = all && say(all); w.className = "gl-tt";
      w.innerHTML = (a ? "<p>Overall: <b>" + a[1] + "</b> on paper, " + a[2] + "</p>" : "") + (rest.length ? "<details><summary>How this was worked out</summary><p>Every pick counts in the total. " + rest.map(function (r) { return r[0] + ": " + r[1] + ", " + r[2]; }).join(". ") + ".</p></details>" : "");
      k.insertAdjacentElement("afterend", w);
    });
    each("table.tt", function (t) {
      var rows = [].slice.call(t.tBodies[0] ? t.tBodies[0].rows : []), no = rows.filter(function (r) { return r.querySelector("td.down"); }); if (!no.length) return;
      var ran = rows.filter(function (r) { return r.querySelector("td.down,td.up"); }).length;
      var p = document.createElement("p"); p.className = "gl-tt"; p.textContent = (ran - no.length) + " of the last " + ran + " landed. Only those are listed."; t.parentNode.insertAdjacentElement("afterend", p);
    });
  }
  function pill() {
    var old = document.querySelector(".gl-pill");
    if (old) old.remove();
  }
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
    pill(); syncHeroNextSpot(); movePicks(); greens();
    var host = document.querySelector(".g-trust");
    if (!host) return;
    var el = host.parentNode.querySelector(":scope > .gl-band");
    if (el && el.previousElementSibling === host) return;
    if (el) el.remove();
    el = document.createElement("section");
    el.className = "gl-band"; el.id = "money"; el.setAttribute("aria-label", "Selective Edge Desk and live proof countdowns (paper)");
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
    syncHeroNextSpot();
  }
  function load() {
    Promise.all([
      fetch("goal.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("best_leads.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      var j = res[0];
      if (!j || !j.picks || !j.goal) return;
      G = j; B = res[1];
      [".gl-band", ".gl-pill"].forEach(function (q) { var o = document.querySelector(q); if (o) o.remove(); });
      draw();
    });
  }
  new MutationObserver(function () {
    movePicks(); greens();
    if (G && ((document.querySelector(".g-trust") && !document.querySelector(".gl-band")) || (document.querySelector(".g-hero.desk .g-h") && !document.querySelector(".gl-pill")) || (document.querySelector(".g-hero .g-next") && !document.querySelector(".g-next + .gl-mv")))) draw();
  }).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(tick, 1000); setInterval(draw, 15000); movePicks(); setInterval(load, 15 * 60 * 1000); load();
})();
