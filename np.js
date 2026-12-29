/* The next pick: Today's first screen. Shows what Track Edge is, the next selective spot, how today and the paper records
   have really gone, and the next jumps. Every result comes from TEStats (the one formatter). Display only. */
(function () {
  "use strict";
  var d = document, W = window, pg = d.getElementById("page"); if (!pg) return;
  var T = null, R = null, S = null, L = null, lab = null, show = "every", all = false, want = "", sig = "", box = null;
  var loadState = "loading", slowTimer = null;
  var feedStatus = { leads: "loading", races: "loading", sports: "loading", racing: "loading" };
  var LIVE = /github\.io$/.test(location.hostname) ? "https://raw.githubusercontent.com/Zeus4127/racing-app/live/races_today.json" : "";
  function TS() { return W.TEStats; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function now() { return Date.now() / 1000; }
  function time(s) { return new Date(s * 1000).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" }); }
  function left(s) {
    var n = Math.floor(s - now()); if (n <= 0) return "Now";
    var h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, x = n % 60;
    return h ? h + "h " + m + "m" : m + ":" + (x < 10 ? "0" : "") + x;
  }
  function soon(s) { var n = Math.ceil((s - now()) / 60); return n <= 0 ? "Jumping now" : n < 60 ? "in " + n + " min" : "at " + time(s); }
  function get(u) { return fetch(u, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function load() {
    if (loadState === "offline") { loadState = "loading"; sig = ""; draw(); }
    if (slowTimer) clearTimeout(slowTimer);
    slowTimer = setTimeout(function () {
      if (loadState === "loading" && !T && !R) { loadState = "slow"; sig = ""; draw(); }
    }, 3000);
    Promise.all([
      get("best_leads.json"),
      LIVE ? get(LIVE).then(function (x) { return x || get("races_today.json"); }) : get("races_today.json"),
      get("sports_lab.json"),
      get("racing_lab.json")
    ]).then(function (a) {
      if (slowTimer) { clearTimeout(slowTimer); slowTimer = null; }
      feedStatus.leads = a[0] ? "ok" : (T ? "ok" : "error");
      feedStatus.races = a[1] ? "ok" : (R ? "ok" : "error");
      feedStatus.sports = a[2] ? "ok" : (S ? "ok" : "error");
      feedStatus.racing = a[3] ? "ok" : (L ? "ok" : "error");
      T = a[0] || T; R = a[1] || R; S = a[2] || S; L = a[3] || L;
      loadState = (T || R) ? "ready" : "offline";
      sig = ""; draw(); nav();
      if (/[?&]open=tests/.test(location.search) && !W._teOpened) { W._teOpened = 1; tab("Racing tests"); }
    });
  }
  function day(iso) { var x = new Date(iso); return isNaN(x) ? "" : x.toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" }); }
  function rug(code, n, big) { return code === "dogs" ? '<span class="bx b' + n + (big ? " lg" : "") + '">' + n + "</span>" : '<span class="np-no">' + n + "</span>"; }

  function fmtRet(roi, n, opts) { return TS().formatReturn(roi, n, opts); }

  function results() {
    var c = pg.querySelector(".g-hero .g-chart"); if (!c) return null;
    var b = [].map.call(c.querySelectorAll(".lg.col b"), function (x) { return parseInt(x.textContent, 10); });
    if (b.length < 3 || b.some(isNaN)) return null;
    var won = c.querySelectorAll(".dh-t.won").length, pl = c.querySelectorAll(".dh-t.up:not(.won)").length;
    return { land: b[0], miss: b[1], togo: b[2], won: won, pl: pl, split: won + pl === b[0], run: b[0] + b[1] };
  }
  function lanes(race, me) {
    if (!race || !race.picks || !race.picks.length) return "";
    return '<div class="np-lanes"><p>Chance to finish in the first ' + (race.places || 2) + "</p>" + race.picks.slice(0, 3).map(function (q) {
      return '<div class="np-lane' + (q.no === me ? " me" : "") + '">' + rug(race.code, q.no) + "<b>" + esc(q.name) + '</b><span class="np-bar" aria-hidden="true"><i style="width:' + Math.min(100, q.chance) + '%"></i></span><em>' + TS().estimate(q.chance) + "</em></div>";
    }).join("") + "</div>";
  }

  function partialErrorHtml() {
    var errs = [];
    if (feedStatus.leads === "error" && (T || R)) errs.push("today’s selective picks");
    if (feedStatus.races === "error" && (T || R)) errs.push("today’s race list");
    if (!errs.length) return "";
    return '<div class="np-err" role="alert"><b>Could not load ' + esc(errs.join(" and ")) + '.</b> Only part of the page is up to date. Missing figures are not zero. <button type="button" class="np-retry-sm" data-np="retry">Try again</button></div>';
  }

  function staleAlertHtml() {
    var msgs = [];
    if (R && R.updated) {
      var ageM = Math.round((now() - Number(R.updated)) / 60);
      if (isFinite(ageM) && ageM > 20) {
        var ageTxt = ageM < 90 ? ageM + " min old" : ageM < 1440 ? Math.floor(ageM / 60) + "h " + (ageM % 60) + "m old" : Math.floor(ageM / 1440) + "d old";
        msgs.push("Race feed is " + ageTxt + ". Results may not be up to date.");
      }
    }
    if (T && T.updated && W.TE90 && W.TE90.checkFeedFreshness) {
      var lf = W.TE90.checkFeedFreshness(T.updated, 1440);
      if (lf && lf.stale) msgs.push("The rules feed is " + lf.label + ".");
    }
    if (!msgs.length) return "";
    return '<div class="np-stale" role="status"><b>This page is out of date.</b> ' + esc(msgs.join(" ")) + '</div>';
  }

  function html() {
    var tk = T && T.tickets_today || {}, t0 = now(), races = R && R.races || [];
    var up = [].concat(tk.upcoming_dogs || [], tk.upcoming_horses || []).filter(function (t) { return t.start > t0; }).sort(function (a, b) { return a.start - b.start; });
    var next = races.filter(function (r) { return r.start > t0 && r.places !== 0; }).sort(function (a, b) { return a.start - b.start; });
    var t = up[0], race, m = "";
    var isOffline = loadState === "offline" && !T && !R;
    var isSlow = loadState === "slow" && !T && !R;
    var leadsErr = feedStatus.leads === "error" && !T;
    var mainAttrs = ' data-np-state="empty"';

    if (isOffline) {
      mainAttrs = ' data-np-state="offline"';
      m = '<div class="np-top"><span>Connection notice</span><span class="np-paper">18+, paper only</span></div>' +
        '<div class="np-name"><h1>Could not load today’s feeds</h1></div>' +
        '<p class="np-say">Could not reach today’s racing or paper-test files (offline or server error). Check your connection and try again — local paper tools and saved records on this device still work.</p>' +
        '<div class="np-act"><button type="button" class="np-b pri" data-np="retry">Try again</button><button type="button" class="np-b" data-go="tools">Open paper tools</button></div>';
    } else if (isSlow) {
      mainAttrs = ' data-np-state="slow"';
      m = '<div class="np-top"><span>Loading today’s data</span><span class="np-paper">18+, paper only</span></div>' +
        '<div class="np-name"><h1>Still loading…</h1></div>' +
        '<p class="np-say">Connection is slow right now. Today’s picks and paper records will appear as soon as the files arrive.</p>' +
        '<div class="np-act"><button type="button" class="np-b pri" data-np="retry">Retry now</button><button type="button" class="np-b" data-go="records">View saved stats</button></div>';
    } else if (t) {
      mainAttrs = ' data-np-state="pick" data-np-ticket-id="' + esc(TS().ticketId(t)) + '" data-np-lead="' + esc(t.lead || "") + '" data-np-code="' + esc(t.code || "") + '"';
      race = races.filter(function (r) { return r.code === t.code && r.track === t.track && r.race === t.race; })[0];
      var lay = t.side === "lay_sp";
      var tr = TS().ticketRuleReturn(t, T && T.leads);
      var edgeClause = ". This rule’s paper record so far: " + esc(tr.ret.withCount);
      m = '<div class="np-top"><span>The next pick: ' + esc(t.track) + " race " + t.race + '</span>' + TS().paperBadge("np-paper") + '</div>' +
        '<div class="np-name"><h1>' + esc(t.runner) + '</h1><div class="np-cd"><small>Jumps in</small><b data-np-to="' + t.start + '">' + left(t.start) + "</b></div></div>" +
        '<dl class="np-facts"><div><dt>Paper pick</dt><dd>' + (lay ? "Lay-place rule" : "Place rule") + "</dd></div><div><dt>Scoring</dt><dd>Logged after race finishes</dd></div><div><dt>Jumps</dt><dd>" + time(t.start) + "</dd></div><div><dt>Rule record</dt><dd>" + esc(tr.ret.withCount) + "</dd></div></dl>" +
        lanes(race, t.box) + '<p class="np-why"><b>Why it qualifies:</b> ' + esc(t.lead) + (t.chance_pct ? ". Model estimated place chance: " + TS().estimate(t.chance_pct) : "") + edgeClause + ".</p>" +
        '<div class="np-act"><button type="button" class="np-b pri" data-np="spots">See all ' + up.length + ' spots</button><button type="button" class="np-b" data-go="races">Browse all races</button></div>';
    } else if (next[0]) {
      mainAttrs = ' data-np-state="next-race"';
      race = next[0];
      var sayTxt = leadsErr
        ? "Could not load today’s selective paper picks feed. Showing the highest-rated runners in the next race (watch only) until the picks feed is reachable."
        : "No selective paper picks are left today. These are the highest-rated runners in the next race (watch only).";
      m = '<div class="np-top"><span>Next race: ' + esc(race.track) + " race " + race.race + '</span>' + TS().paperBadge("np-paper") + '</div>' +
        '<div class="np-name"><h1>' + (race.picks && race.picks[0] ? esc(race.picks[0].name) : "Waiting for prices") + '</h1><div class="np-cd"><small>Jumps in</small><b data-np-to="' + race.start + '">' + left(race.start) + "</b></div></div>" +
        '<p class="np-say">' + esc(sayTxt) + '</p>' + lanes(race, race.picks && race.picks[0] && race.picks[0].no) +
        '<div class="np-act">' + (leadsErr ? '<button type="button" class="np-b pri" data-np="retry">Try again</button>' : '<button type="button" class="np-b pri" data-np="spots">See today’s spots</button>') + '<button type="button" class="np-b" data-go="races">Browse all races</button></div>';
    } else {
      var noDataYet = !(T || R);
      mainAttrs = noDataYet ? ' data-np-state="loading"' : ' data-np-state="empty"';
      var emptyHead = noDataYet ? "Loading today’s races…" : leadsErr ? "Could not load selective picks" : "No more races today";
      var emptySay = noDataYet
        ? "Fetching today’s races and paper records. Nothing is staked with real money."
        : leadsErr
          ? "Could not load the selective picks feed right now. Tap Try again or inspect saved records below."
          : "The next pick shows here as soon as the new day’s races are loaded.";
      m = '<div class="np-top"><span>The next pick</span><span class="np-paper">18+, paper only</span></div>' +
        '<div class="np-name"><h1>' + esc(emptyHead) + '</h1></div>' +
        '<p class="np-say">' + esc(emptySay) + '</p>' +
        '<div class="np-act">' + (leadsErr ? '<button type="button" class="np-b pri" data-np="retry">Try again</button>' : '<button type="button" class="np-b pri" data-go="records">See full record</button>') + '<button type="button" class="np-b" data-np="tests">Browse racing tests</button></div>';
    }

    var g = results(), a = "";
    if (g && g.run) {
      var bits = g.split ? [["won", g.won, "won"], ["pl", g.pl, "placed"]] : [["won", g.land, "landed"]]; bits.push(["dn", g.miss, "missed"], ["go", g.togo, "to run"]);
      a = '<section class="np-res"><h2>How today’s dog picks are going</h2><p class="np-big">' + g.land + ' of ' + g.run + '<small>landed</small></p><p class="np-est">Win or place rate: ' + esc(TS().say("rate", 100 * g.land / g.run, g.run, 0)) + "</p>" +
        '<div class="np-split" aria-hidden="true">' + bits.map(function (b) { return b[1] ? '<i class="' + b[0] + '" style="flex:' + b[1] + '"></i>' : ""; }).join("") + "</div><ul>" + bits.map(function (b) { return '<li><i class="' + b[0] + '"></i><b>' + b[1] + "</b> " + b[2] + "</li>"; }).join("") + "</ul></section>";
    }

    var c = T && T.countdowns, comb = c && c.combined;
    var tone = function (r) { return r.cls === "up" ? "up" : r.cls === "down" ? "dn" : "early"; };
    var proofCell = function (label, r, subTxt, foot) {
      return '<div class="np-pcell"><span>' + esc(label) + '</span><b class="np-pret ' + tone(r) + '">' + esc(r.withCount) + '</b><small>' + (foot ? esc(foot) + '. ' : "") + '<span class="np-subrec">' + esc(subTxt) + '</span></small></div>';
    };
    var honestStrip = "", pr = "";
    if (comb) {
      var cRet = fmtRet(comb.live_roi_pct, comb.live_bets), fRet = fmtRet(comb.fresh_roi_pct, comb.fresh_bets);
      honestStrip = '<div class="np-honest"><span class="' + tone(cRet) + '">All exchange rules <b>' + esc(cRet.withCount) + '</b></span><span class="' + tone(fRet) + '">Newest of those <b>' + esc(fRet.withCount) + '</b></span></div>';
    }
    if (c) {
      var held = ["dogs", "horses", "combined"].filter(function (k) { return c[k] && c[k].proven === true && c[k].older_races === "held"; });
      var fresh = function (x) { return "Newest: " + fmtRet(x.fresh_roi_pct, x.fresh_bets).withCount; }, days = function (x) { var p = TS().parseDaysSplit(x.green_days_text); return p ? p.sentence : "days not stated"; };
      var luck = function (x) { return TS().luck(x.luck_z, x.target_z, x.live_bets); };
      var cells = "";
      if (c.dogs) cells += proofCell("Dogs, exchange rules", fmtRet(c.dogs.live_roi_pct, c.dogs.live_bets), fresh(c.dogs), luck(c.dogs));
      if (c.horses) {
        cells += proofCell("Horses, bookmaker promo rule", fmtRet(c.horses.live_roi_pct, c.horses.live_bets), days(c.horses), luck(c.horses));
        cells += proofCell("Horses, exchange rules", fmtRet(c.horses.exchange_dec_roi_pct, c.horses.exchange_dec_bets), "Also counted in all exchange rules", "");
      }
      pr = '<section class="np-proof"><h2>Is anything proven?</h2><p class="np-big">' + (held.length ? held.join(" and ") + " passed" : "Not yet") + '</p>' + honestStrip +
        '<p class="np-est">' + (held.length ? "Passed the luck check and held on older races. Past results are not a promise." : "No group of rules has passed the luck check and also held on older races.") + ' Bookmaker promo and exchange records are kept apart.</p>' +
        '<div class="np-dates np-dates-3">' + cells + '</div></section>';
    } else if (leadsErr) {
      pr = '<section class="np-proof"><h2>Is anything proven?</h2><p class="np-est">Could not load the paper records right now.</p></section>';
    }

    var rail = next.slice(0, 6).map(function (r, i) {
      return '<button type="button" data-go="races"' + (i ? "" : ' class="on"') + '><em data-np-soon="' + r.start + '">' + soon(r.start) + "</em><b>" + esc(r.track) + "</b><span>" + (r.code === "dogs" ? "Dogs" : "Horses") + ", race " + r.race + " <i>" + time(r.start) + "</i></span></button>";
    }).join("");

    var whatIsIt = '<div class="np-what" role="note">' +
      '<strong>Track Edge (18+, paper only):</strong> Testing horse and dog place rules on paper for research only (no real money, no betting advice). ' +
      '<span>Gambling Help 1800 858 858.</span></div>';

    return whatIsIt + partialErrorHtml() + staleAlertHtml() +
      '<div class="np-grid"><section class="np-main"' + mainAttrs + '>' + m + '</section><div class="np-side">' + a + pr + "</div></div>" +
      (rail ? '<div class="np-rail">' + rail + "</div>" : "") +
      '<div class="np-tests"><button type="button" data-np="tests"><b>Racing tests</b><span>' + (L ? L.total_tests + " tests, dogs and horses" : "Dogs and horses, on paper") + '</span></button><button type="button" data-np="sports"><b>Sports Lab</b><span>' + (S ? S.total_tests + " tests across " + (S.sports || []).length + " sports" : "Every sport, on paper") + "</span></button></div>";
  }

  /* Every racing test — ALL winners and losers shown by default in neutral order (largest sample N first).
     Inserted at the TOP of #tePositiveTrials so Racing tests NEVER opens winner-first. */
  function newLab() {
    lab = d.createElement("section");
    lab.className = "np-lab";
    lab.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lab]"); if (!b) return;
      if (b.dataset.lab === "all") all = !all;
      else { show = b.dataset.lab; all = false; }
      lab.dataset.s = ""; labList();
    });
  }
  function labList() {
    var at = pg.querySelector("#tePositiveTrials"); if (!at) return;
    if (!L || !L.tests) {
      if (feedStatus.racing === "error") {
        if (!lab) newLab();
        if (lab.parentNode !== at) at.insertBefore(lab, at.firstChild);
        /* draw the message once: redrawing it every time would set the page watchers off again */
        if (lab.dataset.s === "error") return; lab.dataset.s = "error";
        lab.innerHTML = '<h3>All racing tests</h3><div class="np-err" role="alert"><b>Could not load racing tests feed.</b> <button type="button" class="np-retry-sm" data-np="retry">Try again</button></div>';
      }
      return;
    }
    if (!lab) newLab();
    if (lab.parentNode !== at || lab.previousElementSibling) at.insertBefore(lab, at.firstChild);
    var k = [L.updated, show, all].join("|"); if (lab.dataset.s === k) return; lab.dataset.s = k;

    var F = {
      every: ["All", function () { return true; }],
      front: ["Ahead", function (x) { return fmtRet(x.roi_pct, x.bets).cls === "up"; }],
      behind: ["Behind or level", function (x) { var r = fmtRet(x.roi_pct, x.bets); return !r.tooSmall && r.cls !== "up"; }],
      small: ["Under 30 bets", function (x) { return !TS().enough(x.bets); }],
      dogs: ["Dogs", function (x) { return x.code === "dogs"; }],
      horses: ["Horses", function (x) { return x.code === "horses"; }]
    };
    var frontN = L.tests.filter(F.front[1]).length;
    var behindN = L.tests.filter(F.behind[1]).length;
    var smallN = L.tests.filter(F.small[1]).length;

    /* Neutral order: largest sample size (N) first, then name A-Z — never winner-first */
    var rows = L.tests.filter(F[show][1]).slice().sort(function (a, b) {
      return (Number(b.bets) || 0) - (Number(a.bets) || 0) || String(a.name || "").localeCompare(String(b.name || ""));
    });
    var few = all ? rows : rows.slice(0, 8), hid = L.kept_private || [];
    var dayVals = L.tests.map(function (x) { return Number(x.total_days); }).filter(function (v) { return isFinite(v) && v > 0; });
    var dayRange = dayVals.length ? (Math.min.apply(null, dayVals) + " to " + Math.max.apply(null, dayVals) + " betting days") : "date span not stated";

    lab.innerHTML =
      "<h3>All " + L.tests.length + " racing paper tests (" + frontN + " ahead, " + behindN + " behind" + (smallN ? ", " + smallN + " under 30 bets" : "") + ")</h3>" +
      "<p>Paper only. Most results first, ahead and behind together. Each test covers " + esc(dayRange) + ". The feed does not state commission for these. The feed does not mark any of these as proven." +
      (rows.length > few.length ? " Showing " + few.length + " of " + rows.length + " matching tests." : "") + "</p>" +
      '<div class="np-fil" role="group" aria-label="Which tests to show">' +
      Object.keys(F).map(function (n) { return '<button type="button" data-lab="' + n + '" aria-pressed="' + (n === show) + '">' + F[n][0] + " (" + L.tests.filter(F[n][1]).length + ")</button>"; }).join("") +
      "</div><ul>" +
      few.map(function (x) {
        var r = fmtRet(x.roi_pct, x.bets);
        var r30 = fmtRet(x.recent30_roi, x.bets >= 30 ? 30 : x.bets), rng = TS().range(x.green_days, x.total_days);
        var roiCell = '<em class="' + (r.cls === "up" ? "" : r.cls === "down" ? "neg" : "early") + '">' + esc(r.withCount) + "</em>";
        return '<li><span class="np-tag">' + (x.code === "dogs" ? "Dogs" : "Horses") + "</span><div><b>" + esc(x.name) + "</b>" +
          "<small>" + esc(x.rule_short) + "</small><small>" + x.green_days + " of " + x.total_days + " days ahead" + (rng ? " (the share of days ahead " + esc(rng) + ")" : "") + (r30.ok ? ". Last 30 bets: " + esc(r30.text) : "") + "</small></div>" + roiCell + "</li>";
      }).join("") + "</ul>" +
      (rows.length > 8 ? '<button type="button" class="np-b" data-lab="all" aria-expanded="' + all + '">' + (all ? "Show first 8 of " + rows.length : "Showing 8 of " + rows.length + ". Show all " + rows.length) + "</button>" : "") +
      (hid.length ? '<p class="np-priv">' + hid.length + " more tests are running but their results stay private, because they use bookmaker prices: " + hid.map(esc).join("; ") + ".</p>" : "");
  }

  function draw() {
    labList();
    var hero = pg.querySelector(".g-hero.desk"), on = !!hero; pg.classList.toggle("np-on", on);
    if (!on) return;
    var t0 = now(), g = results();
    var nx = R && R.races ? R.races.filter(function (r) { return r.start > t0; }).length : 0, u = T && T.tickets_today ? [].concat(T.tickets_today.upcoming_dogs || [], T.tickets_today.upcoming_horses || []).filter(function (t) { return t.start > t0; }).length : 0;
    var s = [loadState, feedStatus.leads, feedStatus.races, !!T, !!R, !!S, nx, u, R && R.updated, g && [g.land, g.miss, g.togo, g.won].join()].join("|");
    if (!box) { box = d.createElement("div"); box.className = "np"; box.addEventListener("click", click); }
    if (box.nextElementSibling !== hero) hero.parentNode.insertBefore(box, hero);
    if (s !== sig) { sig = s; box.innerHTML = html(); }
  }
  function click(e) {
    var b = e.target.closest("[data-np]"); if (!b) return;
    if (b.dataset.np === "retry") { load(); if (W.TE14K && W.TE14K.reload) W.TE14K.reload(); return; }
    if (b.dataset.np === "sports") sports(); else tab(b.dataset.np === "tests" ? "Racing tests" : "Spots");
  }
  function sports() { var b = [].filter.call(d.querySelectorAll(".sl-nav-btn"), function (x) { return x.offsetParent; })[0] || d.querySelector(".sl-nav-btn"); if (b) b.click(); }
  function tab(name) { if (W.teTab) W.teTab(name); }

  function nav() {
    var row = d.getElementById("pgrow"); if (!row) return;
    var sp = row.querySelector(".sl-nav-btn"), b = row.querySelector(".np-nav");
    if (!b) {
      b = d.createElement("button"); b.type = "button"; b.className = "np-nav"; b.textContent = "Racing tests";
      b.addEventListener("click", function () {
        var go = row.querySelector('[data-pg="tonight"]'); if (go) go.click();
        setTimeout(function () { tab("Racing tests"); }, 60);
      });
      if (sp) row.insertBefore(b, sp); else row.appendChild(b);
    } else if (sp && b.nextElementSibling !== sp) row.insertBefore(b, sp);
    var on = pg.dataset.upName === "Racing tests" && !d.body.classList.contains("sl-open");
    if (b.classList.contains("on") !== on) b.classList.toggle("on", on);
    d.documentElement.classList.toggle("np-rt", on);
  }
  var wide = matchMedia("(min-width:1000px)"), mast = d.querySelector(".mast"), top = d.querySelector(".pvbar"), pgr = d.getElementById("pgrow"), home = pgr && pgr.parentNode, tools = [];
  function bars() {
    if (!mast || !top || !pgr) return;
    if (wide.matches && !tools.length) {
      var at = d.createElement("span"); at.className = "np-status"; top.insertBefore(at, top.querySelector(".pvb"));
      ["#fresh", ".rv-p2", "#clk"].forEach(function (q) { var e = mast.querySelector(q); if (e) { tools.push([e, e.parentNode, e.nextSibling]); at.appendChild(e); } });
      var pb = top.querySelector(".pvb"); ["#themeB", "#skinsel", "#rescanB"].forEach(function (q) { var e = mast.querySelector(q); if (e) { tools.push([e, e.parentNode, e.nextSibling]); pb.appendChild(e); } });
      mast.insertBefore(pgr, mast.querySelector(".sp"));
      d.documentElement.classList.add("np-wide");
    } else if (!wide.matches && tools.length) {
      tools.reverse().forEach(function (t) { t[1].insertBefore(t[0], t[2] && t[2].parentNode === t[1] ? t[2] : null); }); tools = [];
      home.insertBefore(pgr, home.firstChild); d.documentElement.classList.remove("np-wide"); var x = top.querySelector(".np-status"); if (x) x.remove();
    }
  }
  var under = d.querySelector(".lv4-band") || d.querySelector(".sitefoot"); if (top && under) under.parentNode.insertBefore(top, under);
  bars(); if (wide.addEventListener) wide.addEventListener("change", bars);
  var busy = false;
  new MutationObserver(function () { if (busy) return; busy = true; try { draw(); nav(); } finally { busy = false; } }).observe(pg, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-up-name"] });
  if (pgr) new MutationObserver(function () { nav(); }).observe(pgr, { childList: true });
  new MutationObserver(function () { nav(); }).observe(d.body, { attributes: true, attributeFilter: ["class"] });
  setInterval(function () {
    if (d.hidden || !box) return;
    [].forEach.call(box.querySelectorAll("[data-np-to]"), function (e) { e.textContent = left(+e.dataset.npTo); });
    [].forEach.call(box.querySelectorAll("[data-np-soon]"), function (e) { var x = soon(+e.dataset.npSoon); if (e.textContent !== x) e.textContent = x; });
    draw();
  }, 1000);
  setInterval(function () { if (!d.hidden) load(); }, 300000);
  d.addEventListener("visibilitychange", function () { if (!d.hidden) load(); });
  draw(); nav(); load();
  d.addEventListener("click", function (e) {
    var h = e.target.closest("[data-go], [data-pg]"); if (!h || pg.contains(h)) return;
    var to = h.dataset.go || h.dataset.pg, w = h.textContent.trim(), name = to === "tonight" ? (w === "Today's signals" ? "Spots" : "Now") : (w === "Paper test log" || w === "My bets journal") ? "Break-even & log" : "";
    if (name && !want) { want = name; setTimeout(function () { var x = want; want = ""; tab(x); W.scrollTo(0, 0); }, 30); }
  });
  d.addEventListener("click", function (e) {
    var b = e.target.closest("[data-go]"); if (!b || pg.contains(b)) return;
    var n = [].filter.call(d.querySelectorAll("[data-pg]"), function (x) { return x.dataset.pg === b.dataset.go; })[0];
    if (n && !n.contains(b)) { n.click(); W.scrollTo(0, 0); }
  });
})();
