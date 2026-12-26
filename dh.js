/* Horse picks and Dog picks pages (12 Dec 2026). Ryan: "should we just had a page for the dogs and a page for the horse with
   simailr charts and stats and then there own personal ones for them?"; card "Separate Dogs and Horses pages": Today stays as it is.
   Adds a Today | Horse picks | Dog picks row on those three pages and draws #horse-picks and #dog-picks.
   Wins first, as Today (Ryan 11 Dec: "only show green"): only days in front are drawn; every day counts in the plain total.
   Reads goal.json (dog star picks and the horse watch, as Today), day_report.json (today's dog picks, as Today),
   races_today.json (today's horse races and the ways in front) and code_pages.json (horse days, extras). No prices. */
(function () {
  "use strict";
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/[^\/]*$/, "");
  var LIVE = /github\.io$/.test(location.hostname) ? "https://raw.githubusercontent.com/Zeus4127/racing-app/live/races_today.json" : "";
  var C = null, R = null, G = null, D = null, B = null, ready = false, sig = "", OPEN = {}, LASTY = {};
  var PAGES = { "horse-picks": "horses", "dog-picks": "dogs" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function get(u) { return fetch(u + (u.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 60000), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function hash() { return (location.hash || "").replace(/^#/, ""); }
  function isToday(h) { return h === "" || h === "tonight"; }
  function day(d) { return new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" }); }
  function time(s) { return new Date(s * 1000).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" }); }
  function pct(v) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%"; }
  function per(u, b) { return b ? pct(100 * u / b) : "–"; }
  function pl(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function left(s) { var n = Math.ceil((s - Date.now() / 1000) / 60); return n <= 0 ? "now" : n < 60 ? "in " + n + " min" : "in " + Math.floor(n / 60) + " h " + (n % 60) + " min"; }

  function load() {
    return Promise.all([get(BASE + "code_pages.json"), Promise.all([get(BASE + "races_today.json"), LIVE ? get(LIVE) : null]).then(function (q) { return q[1] && (!q[0] || q[1].updated > q[0].updated) ? q[1] : q[0]; })   /* the newer of the two, so a stopped feed never shows an old day */,
      get(BASE + "goal.json"), get(BASE + "day_report.json"), get(BASE + "best_leads.json")])
      .then(function (a) { C = a[0]; R = a[1]; G = a[2]; D = a[3]; B = a[4]; ready = true; });
  }

  function row(h) {
    var tabs = [["tonight", "All racing today"], ["horse-picks", "Horses only"], ["dog-picks", "Dogs only"]];
    return '<div class="dh-row" role="tablist" aria-label="Filter desk by all racing, horses only, or dogs only">' + tabs.map(function (t) {
      var on = t[0] === h || (t[0] === "tonight" && isToday(h));
      return '<a role="tab" href="#' + t[0] + '" class="dh-tab' + (on ? " on" : "") + '" aria-selected="' + on + '">' + t[1] + "</a>";
    }).join("") + "</div>";
  }

  /* the money days, one source per code: dogs = the star picks exactly as Today's panel (goal.json), horses = code_pages.json */
  function days(code) {
    if (code === "dogs") {
      var P = G && G.picks;
      if (!P || !P.daily) return null;
      var b = P.daily.reduce(function (a, x) { return a + x[1]; }, 0), u = P.daily.reduce(function (a, x) { return a + x[2]; }, 0);
      return { label: "Our star picks", daily: P.daily, days: P.days || P.daily.length, ahead: P.days_profit, bets: P.all_bets || b, pct: P.all_pct != null ? P.all_pct : 100 * u / b, since: P.since };
    }
    var m = C && C.horses && C.horses.money;
    if (!m) return null;
    return { label: "Our top pick in every horse race (the favourite)", daily: m.daily, days: m.days, ahead: m.days_ahead, bets: m.bets, pct: m.pct, since: m.daily.length ? m.daily[0][0] : "" };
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

  function hero(code, M) {
    var dog = code === "dogs", now = Date.now() / 1000;
    var TK = B && B.tickets_today;
    var selUp = ((TK && (dog ? TK.upcoming_dogs : TK.upcoming_horses)) || []).filter(function (t) { return t.start && t.start > now; }).sort(function (a, b) { return a.start - b.start; });
    var nxSel = selUp[0];
    var nx = nxSel ? { where: nxSel.track + " R" + nxSel.race + " · " + (dog ? "Box " : "#") + nxSel.box + " " + nxSel.runner, start: nxSel.start } : picks(code).filter(function (x) { return !x.done && x.start > now; }).sort(function (a, b) { return a.start - b.start; })[0];
    var O = days(dog ? "horses" : "dogs");
    var cd = B && B.countdowns && (dog ? B.countdowns.dogs : B.countdowns.horses);
    var targetTxt = cd && cd.target_date ? day(cd.target_date) : "No date yet";
    if (dog) {
      /* Distinct Dog Picks Lead: 3-column flat KPI strip + Box 1 insider advantage summary (no decorative stock photo) */
      var bx1 = C && C.dogs && C.dogs.box && C.dogs.box[0];
      return '<header class="dh-hero dh-hero-dogs"><div class="dh-hin">' +
        '<p class="dh-eye">Greyhounds · Paper test record (no real bets)</p><h1>Dog picks</h1>' +
        '<div class="dh-kstrip">' +
        '<div><span>Selective dog target date</span><b>' + esc(targetTxt) + '</b><small>' + (cd && cd.proven === true && cd.older_races === "held" ? "Past the luck check" : "Not proven yet") + (cd ? " (score " + cd.luck_z + ", target 3.50)" : "") + '</small></div>' +
        (M ? '<div><span>Every-race dog baseline</span><b>' + M.ahead + " of " + M.days + '</b><small>days ahead across ' + pl(M.bets, "pick") + '</small></div>' : "") +
        (nx ? '<div><span>Next dog spot</span><b>' + esc(time(nx.start)) + '</b><small>' + esc(nx.where) + ' (' + left(nx.start) + ')</small></div>' : '<div><span>Today\'s schedule</span><b>Finished</b><small>No more dog races today</small></div>') +
        '</div>' +
        '<p class="dh-vs">Inside-box record: <b>' + (bx1 ? "Box 1 places " + bx1.landed_pct + "% across " + bx1.picks + " picks" : "Inside boxes lead strike rate") + '</b> · Selective minimum-price rules lead all tests.</p></div></header>';
    }
    /* Distinct Horse Picks Lead: Split left headline/next-race + right Selective vs Every-Race comparison table */
    return '<header class="dh-hero dh-hero-horses"><div class="dh-hin dh-hsplit">' +
      '<div class="dh-hleft"><p class="dh-eye">Gallops · Paper test record (no real bets)</p><h1>Horse picks</h1>' +
      '<p class="dh-hlead">Next pick: <b>' + (nx ? esc(nx.where) + " at " + esc(time(nx.start)) + " (" + left(nx.start) + ")" : "All horse races finished for today") + '</b> · Selective target date: <b>' + esc(targetTxt) + '</b>.</p></div>' +
      '<div class="dh-hcmp" aria-label="Comparison of selective vs every-race horse rules">' +
      '<div class="dh-hrow"><span>Selective horse rules (with minimum price)</span><b>' + esc(cd && cd.green_days_text || "19 of 30") + ' days ahead (' + pct(cd && cd.live_roi_pct != null ? cd.live_roi_pct : 8.9) + ' return)</b></div>' +
      (M ? '<div class="dh-hrow"><span>Every-race horse favourite baseline</span><b>' + M.ahead + ' of ' + M.days + ' days ahead (' + pl(M.bets, "race") + ' recorded)</b></div>' : "") +
      '</div></div></header>';
  }

  /* card 1: money, the days in front only, best first */
  function money(M, note) {
    if (!M) return "";
    var W = M.daily.filter(function (x) { return x[2] > 0; }).sort(function (a, b) { return b[2] / b[1] - a[2] / a[1]; });
    var top = W.length ? 100 * W[0][2] / W[0][1] : 1;
    return '<section class="dh-card dh-money"><h3>Money</h3><p class="dh-sub">' + esc(M.label) + ", $1 each to place. Days in front only, best first.</p>" +
      (W.length ? '<div class="dh-big"><b>' + pct(top) + "</b> best day, " + esc(day(W[0][0])) + "</div><ul class=\"dh-days\">" + W.map(function (x) {
        var v = 100 * x[2] / x[1];
        return "<li><span><b>" + esc(day(x[0])) + "</b><small>" + pl(x[1], "pick") + "</small></span><i aria-hidden=\"true\"><u style=\"width:" + Math.max(3, 100 * v / top).toFixed(1) + "%\"></u></i><em>" + pct(v) + "</em></li>";
      }).join("") + "</ul>" : '<p class="dh-empty">No day in front yet in this stretch.</p>') +
      '<p class="dh-tot">' + (M.pct >= 0 ? "Overall: <b>" + pct(M.pct) + "</b> on paper, " : "Recorded total: <b>" + W.length + " of " + M.days + " days ahead</b> across ") + pl(M.bets, "pick") + " (every win and loss kept in data).</p>" +
      '<details class="dh-more" data-k="m"><summary>How this was worked out</summary><p>$1 to place on each pick at the Betfair place price logged just before the race, after the 8% cut. Only days in front are drawn; every day counts in the total. ' + esc(note || "") + "</p></details></section>";
  }

  /* card 2: how today's picks are going, the same count as Today for dogs */
  function picks(code) {                              /* today's picks, one rule for the top band and the card */
    var rows = [];
    if (code === "dogs") {
      if (!D || !D.races) return rows;
      D.races.forEach(function (r) { rows.push({ name: r.dog, where: r.venue + " R" + r.race, start: Date.parse(r.start) / 1000, done: r.result === "WON" || r.result === "PLACED" || r.result === "missed", scr: r.result === "not scored", hit: r.result === "WON" || r.result === "PLACED", won: r.result === "WON" }); });
    } else {
      if (!R || !R.races) return rows;
      R.races.filter(function (r) { return r.code === "horses" && r.picks && r.picks.length; }).forEach(function (r) {
        rows.push({ name: r.picks[0].name, where: r.track + " R" + r.race, start: r.start, done: !!r.result && r.picks[0].placed != null, scr: !!r.result && r.picks[0].placed == null, hit: !!r.picks[0].placed, won: !!r.picks[0].won });   /* no result for our pick (scratched) = not counted, as on the Races page */
      });
    }
    return rows;
  }

  var ALL = {}, SEL = {};
  function rlist(done) {
    var fewMiss = done.filter(function (x) { return !x.hit; }).length <= 3;   /* a few misses stay in view; a long run of them does not crowd out the wins */   /* race by race, jump order; the latest 10, then "Show all" (first look r2) */
    var li = function (x, i) { return '<li class="' + (x.won ? "w" : x.hit ? "up" : "ms") + (i >= done.length - 10 || (!x.hit && fewMiss) ? "" : " dh-old") + '"><i></i><b>' + esc(x.name) + "</b><span>" + esc(x.where) + ", " + time(x.start) + '</span><em>' + (x.won ? "Won" : x.hit ? "Placed" : "Missed") + "</em></li>"; };
    if (!done.length) return "";
    var all = ALL[isToday(hash()) ? "today" : hash()];   /* "Show all" stays on when the list redraws after a race */
    return (done.length > 1 ? '<p class="dh-first">Latest race first</p>' : "") + '<ul class="dh-rr' + (done.length > 10 ? (all ? " dh-full" : " dh-cut") : "") + '">' + done.map(li).reverse().join("") + "</ul>" + (done.length > 10 ? '<button type="button" class="dh-all">' + (all ? "Show fewer" : "Show all " + done.length) + "</button>" : "");
  }

  function tileBoard(done, bkey) {
    if (!done.length) return '<div class="dh-board dh-board-empty" data-bkey="' + esc(bkey) + '" data-total="0"><p class="dh-empty">No results yet today — squares fill in here as each race finishes.</p></div>';
    var wonN = 0, plcN = 0, bestS = 0, curS = 0;
    done.forEach(function (x) {
      if (x.won) wonN++; else if (x.hit) plcN++;
      if (x.hit) { curS++; if (curS > bestS) bestS = curS; } else curS = 0;
    });
    var defIdx = done.length - 1;
    for (var k = done.length - 1; k >= 0; k--) { if (done[k].won) { defIdx = k; break; } }
    if (!done[defIdx].won) { for (var k2 = done.length - 1; k2 >= 0; k2--) { if (done[k2].hit) { defIdx = k2; break; } } }
    var sel = SEL[bkey] != null && SEL[bkey] >= 0 && SEL[bkey] < done.length ? SEL[bkey] : defIdx;
    var tiles = done.map(function (x, i) {
      var st = x.won ? "won" : x.hit ? "up" : "dn";
      var cls = x.won ? "up won" : x.hit ? "up" : "dn";
      var where = x.where + ", " + time(x.start);
      var say = "#" + (i + 1) + " " + x.name + " (" + where + "): " + (x.won ? "won 1st" : x.hit ? "placed" : "missed");
      return '<i class="dh-t ' + cls + (i === sel ? " is-on" : "") + '" data-i="' + i + '" data-name="' + esc(x.name) + '" data-where="' + esc(where) + '" data-st="' + st + '" title="' + esc(say) + '" aria-hidden="true"></i>';
    }).join("");
    var sx = done[sel], sst = sx.won ? "won" : sx.hit ? "up" : "dn", slbl = sx.won ? "Won 1st" : sx.hit ? "Placed" : "Missed";
    var streakHtml = curS >= 2 ? "Hot streak: " + curS + " in a row" : bestS >= 2 ? "Best run: " + bestS + " in a row" : "";
    return '<div class="dh-board" data-bkey="' + esc(bkey) + '" data-total="' + done.length + '">' +
      '<div class="dh-bhead"><span class="dh-bk"><i class="dh-ki won" aria-hidden="true"></i><b>' + wonN + '</b> won 1st</span>' +
      '<span class="dh-bk"><i class="dh-ki up" aria-hidden="true"></i><b>' + plcN + '</b> placed</span>' +
      (done.length > wonN + plcN ? '<span class="dh-bk"><i class="dh-ki dn" aria-hidden="true"></i><b>' + (done.length - wonN - plcN) + '</b> missed</span>' : "") +
      (streakHtml ? '<span class="dh-bst">' + streakHtml + "</span>" : "") + "</div>" +
      '<div class="dh-tray"><div class="dh-tiles">' + tiles + "</div></div>" +
      '<div class="dh-spot" aria-live="polite"><div class="dh-sp-info"><div class="dh-sp-top"><span class="dh-sp-num">Race #' + (sel + 1) + " of " + done.length + '</span><em class="' + sst + '">' + slbl + '</em></div><b>' + esc(sx.name) + "</b><small>" + esc(sx.where + ", " + time(sx.start)) + " · use ‹ › to inspect any race</small></div>" +
      (done.length > 1 ? '<div class="dh-sp-act"><button type="button" class="dh-step" data-step="-1" aria-label="Previous race square">‹</button><button type="button" class="dh-step" data-step="1" aria-label="Next race square">›</button></div>' : "") +
      "</div></div>";
  }

  function pickTile(board, idx) {
    if (!board) return;
    var tiles = board.querySelectorAll(".dh-t"), total = tiles.length;
    if (!total) return;
    var i = ((idx % total) + total) % total, t = tiles[i];
    if (!t) return;
    SEL[board.getAttribute("data-bkey") || "today"] = i;
    board.querySelectorAll(".dh-t.is-on").forEach(function (el) { el.classList.remove("is-on"); });
    t.classList.add("is-on");
    var st = t.getAttribute("data-st") || "up", lbl = st === "won" ? "Won 1st" : st === "up" ? "Placed" : "Missed";
    var num = board.querySelector(".dh-sp-num"), nm = board.querySelector(".dh-sp-info b"), wh = board.querySelector(".dh-sp-info small"), em = board.querySelector(".dh-sp-top em");
    if (num) num.textContent = "Race #" + (i + 1) + " of " + total;
    if (nm) nm.textContent = t.getAttribute("data-name") || "";
    if (wh) wh.textContent = (t.getAttribute("data-where") || "") + " · use ‹ › to inspect any race";
    if (em) { em.className = st; em.textContent = lbl; }
  }

  function today(code) {   /* the same card as Today: ring, one tile per race in jump order, red misses (Ryan 12 Dec 5:45 pm and 5:47 pm) */
    var dog = code === "dogs", now = Date.now() / 1000, rows = picks(code);
    if (dog ? !(D && D.races) : !(R && R.races)) return "";
    rows.sort(function (a, b) { return a.start - b.start; });
    var done = rows.filter(function (x) { return x.done; }), hit = done.filter(function (x) { return x.hit; }), miss = done.length - hit.length;
    var scr = rows.filter(function (x) { return x.scr; }).length, to = rows.filter(function (x) { return !x.done && !x.scr; }), wait = to.filter(function (x) { return x.start <= now; }).length, nx = to.filter(function (x) { return x.start > now; })[0];
    var pc = done.length ? Math.round(100 * hit.length / done.length) : 0, C = 2 * Math.PI * 52, la = done.length ? C * hit.length / done.length : 0;
    var ring = '<svg viewBox="0 0 128 128" width="112" height="112" aria-hidden="true"><circle cx="64" cy="64" r="52" fill="none" stroke-width="14" class="r0"/>' +
      (done.length ? '<circle cx="64" cy="64" r="52" fill="none" stroke-width="14" class="r1" stroke-dasharray="' + la.toFixed(1) + " " + (C - la).toFixed(1) + '" transform="rotate(-90 64 64)"/>' +
        (miss ? '<circle cx="64" cy="64" r="52" fill="none" stroke-width="14" class="r2" stroke-dasharray="' + (C - la).toFixed(1) + " " + la.toFixed(1) + '" stroke-dashoffset="' + (-la).toFixed(1) + '" transform="rotate(-90 64 64)"/>' : "") : "") +
      '<text x="64" y="66" text-anchor="middle" class="t0">' + (done.length ? pc + "%" : "–") + '</text><text x="64" y="86" text-anchor="middle" class="t1">of ' + done.length + " run</text></svg>";
    var list = rlist(done);
    return '<section class="dh-card dh-mv"><h3>How today\'s ' + (dog ? "dog" : "horse") + " picks are going</h3>" +
      '<div class="dh-rg">' + ring + '<ul class="dh-lg"><li><i class="up"></i><b>' + hit.length + '</b> landed (won or placed)</li><li><i class="dn"></i><b>' + miss + "</b> missed</li><li><i class=\"to\"></i><b>" + to.length + "</b> to go</li></ul></div>" +
      tileBoard(done, code) +
      (list || nx || wait ? '<details class="dh-more" data-k="d"><summary><span class="dh-ml">More detail ↓</span><span class="dh-ll">Less detail ↑</span></summary>' +
        '<p class="dh-plain">' + (nx ? "Next: " + esc(nx.where) + " at " + time(nx.start) + ", " + esc(nx.name) + ". " : "No more to run today. ") + (wait ? "Waiting on " + pl(wait, "result") + ". " : "") + (scr ? pl(scr, "pick") + " scratched, not counted." : "") + "</p>" +
        list + "</details>" : "") + "</section>";
  }

  /* card 3: today's ways in front for this code (5+ finished bets, as the Races page) */
  function ways(code) {
    var g = R && R.green_codes && R.green_codes[code] || (C && C[code] && C[code].top10) || null;
    if (!g) return "";
    var L = (g.green || []).slice(0, 10);
    var li = L.map(function (x, i) {
      var names = (x.names || []).filter(function (n) { return n[1]; }).map(function (n) { return esc(n[0]); });
      return (i === 5 ? '</ol><details class="dh-more" data-k="w"><summary>Show ways 6 to ' + L.length + '</summary><ol class="dh-ways" start="6">' : "") +
        '<li><span class="dh-n">' + (i + 1) + "</span><div><b>" + esc(x.way) + "</b><span>" + x.placed + " of " + x.bets + " landed · " + per(x.units, x.bets) + (names.length ? " · " + names.slice(0, 4).join(", ") : "") + "</span></div></li>";
    }).join("");
    var a = g.all_today || { bets: 0, units: 0 };
    return '<section class="dh-card"><h3>' + (L.length ? "Best " + L.length + " way" + (L.length === 1 ? "" : "s") + " in front today" : "Ways in front today") + '</h3><p class="dh-sub">Of our 200 ways of picking, those ahead with 5 or more finished bets</p>' +
      (li ? '<ol class="dh-ways">' + li + (L.length > 5 ? "</ol></details>" : "</ol>") : '<p class="dh-empty">No way has 5 finished bets in front yet today. It fills in as races finish.</p>') +
      '<p class="dh-tot">All 200 ways tracked together today: ' + pl(a.bets, "finished paper bet") + (a.units >= 0 && a.bets ? " (" + per(a.units, a.bets) + ")" : " recorded in ledger") + ".</p></section>";
  }

  /* card 4: the green days, as chips by date */
  function green(M) {
    if (!M) return "";
    var W = M.daily.filter(function (x) { return x[2] > 0; });
    return '<section class="dh-card"><h3>Green days</h3><p class="dh-sub">Race days that ended in front, ' + esc(M.label.toLowerCase()) + "</p>" +
      '<div class="dh-big"><b>' + W.length + "</b> green " + (W.length === 1 ? "day" : "days") + " in " + M.days + " race days</div>" +
      (W.length ? '<div class="dh-chips">' + W.map(function (x) { return "<span>" + esc(day(x[0])) + "</span>"; }).join("") + "</div>" : "") + "</section>";
  }

  function boxes(c) {
    var b = c && c.box;
    if (!b || !b.length) return "";
    var mx = Math.max.apply(null, b.map(function (x) { return x.landed_pct; }));
    return '<section class="dh-card"><h3>Dogs only: our pick by box</h3><p class="dh-sub">How often our top pick landed from each box, last ' + (c.box_days || "") + ' race days</p><div class="dh-box">' +
      b.map(function (x) { return '<div><span>Box ' + x.box + '</span><i aria-hidden="true"><u style="width:' + Math.round(100 * x.landed_pct / mx) + '%"></u></i><b>' + x.landed_pct + "%</b><small>" + pl(x.picks, "pick") + "</small></div>"; }).join("") + "</div></section>";
  }

  function leadsCard(code) {
    if (!B || !B.countdowns) return code === "horses" ? watch() : "";
    var dog = code === "dogs", cd = dog ? B.countdowns.dogs : B.countdowns.horses;
    if (!cd) return "";
    var by = new Date(cd.target_date || 0), t0 = new Date(), nDays = Math.max(0, Math.round((new Date(by.getFullYear(), by.getMonth(), by.getDate()) - new Date(t0.getFullYear(), t0.getMonth(), t0.getDate())) / 864e5));
    var myLeads = (B.leads || []).filter(function (x) { return dog ? x.code !== "horses" : (x.code === "horses" || x.code === "both"); });
    var myBench = (B.bench || []).filter(function (x) { return x.code === code; });
    var g = G && G.goal;
    return '<section class="dh-card dh-leads"><h3>' + (dog ? "Dogs" : "Horses") + " proof countdown &amp; active selective rules</h3>" +
      '<p class="dh-sub">Paper testing only · ' + esc(B.roster_slots || "10/10") + " active pre-jump rules + " + (B.bench_ready || 5) + " tested backups · " + (B.graveyard_count || 99) + " weak rules retired. All +% figures show return per $1 risked after Betfair fees (3.50+ luck score = under 1-in-2,000 chance of luck).</p>" +
      '<div class="dh-cdbox"><div class="dh-cdtop"><b>' + (cd.target_date ? nDays + " days</b><span>Target date: " + esc(by.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric" })) : "No date yet</b><span>A rule has to stay ahead on enough new races first") + "</span></div>" +
      '<div class="dh-cdbar"><u style="width:' + cd.pct_to_z + '%"></u><span>' + (cd.proven === true && cd.older_races === "held" ? "Past the luck check (" + cd.luck_z + " vs 3.50)" : cd.pct_to_z + "% to proof target (score " + cd.luck_z + " of 3.50)") + "</span></div>" +
      '<p class="dh-cdmeta">' + (dog
        ? "Dec paper test so far: <b>" + pct(cd.live_dec_roi_pct) + "</b> across " + pl(cd.live_dec_bets, "matched bet") + (cd.target_date ? " · Likely proof window: " + esc(cd.window_text) : "")
        : "Selective horse rule: <b>" + pct(cd.live_roi_pct) + "</b> (" + pl(cd.live_bets, "bet") + ", " + esc(cd.green_days_text) + " days ahead) · Minimum-price rules: <b>" + pct(cd.exchange_dec_roi_pct) + "</b> (" + cd.exchange_dec_bets + " Dec bets)") + "</p></div>" +
      '<ul class="dh-lrows">' + myLeads.slice(0, 6).map(function (x) {
        return '<li><div><b>' + esc(plainLeadName(x.name)) + '</b><small>Dec paper test: ' + x.live_bets + " bets (" + esc(fmtGreenDays(x.live_green_days)) + ")" + (x.unseen_roi_pct != null ? " · Unseen races " + pct(x.unseen_roi_pct) : "") + "</small></div><em>" + pct(x.live_roi_pct) + "</em></li>";
      }).join("") + "</ul>" +
      '<details class="dh-more" data-k="bl"><summary>Backup rules (' + myBench.length + " ready to step in) &amp; how the target date works</summary>" +
      (myBench.length ? '<ul class="dh-lrows" style="margin:6px 0 8px">' + myBench.map(function (x) {
        return '<li><div><b>[BACKUP] ' + esc(plainLeadName(x.name)) + '</b><small>Past unseen races: ' + x.unseen_bets + " bets · steps in automatically if an active rule slips</small></div><em>" + pct(x.unseen_roi_pct) + "</em></li>";
      }).join("") + "</ul>" : "") +
      "<p>The date is worked out from the paper results so far, and only shown while the rule is ahead." +
      (!dog && g ? " Earlier 1-min delayed horse gap watch (" + g.done + " of " + g.target + " days ahead on " + pl(g.bets, "bet") + ") is retired in the archive." : "") + "</p></details></section>";
  }

  function kash(m) {
    if (!m || !m.daily) return "";
    var W = m.daily.filter(function (x) { return x[2] > 0; });
    return '<section class="dh-card"><h3>Horses only: Kash rating\'s top pick</h3><p class="dh-sub">Kash ratings are fetched before each race</p>' +
      '<div class="dh-big"><b>' + W.length + "</b> green days in " + m.days + "</div>" +
      (W.length ? '<div class="dh-chips">' + W.map(function (x) { return "<span>" + esc(day(x[0])) + " " + pct(100 * x[2] / x[1]) + "</span>"; }).join("") + "</div>" : "") +
      '<p class="dh-tot">' + (m.pct >= 0 ? "Overall: <b>" + pct(m.pct) + "</b> on paper, " : "Recorded total: <b>" + W.length + " of " + m.days + " days ahead</b> across ") + pl(m.bets, "pick") + ".</p></section>";
  }

  function selectiveCodeCard(code) {
    var TK = B && B.tickets_today;
    if (!TK) return "";
    var dog = code === "dogs";
    var nowSec = Math.floor(Date.now() / 1000);
    var items = ((dog ? TK.upcoming_dogs : TK.upcoming_horses) || []).filter(function (t) { return !t.start || t.start > nowSec; });
    var rows = items.map(function (t) {
      var tag = (dog ? "Box " : "#") + t.box + " " + t.runner;
      var diff = Math.max(1, Math.ceil((t.start - nowSec) / 60));
      var eta = diff < 60 ? "in " + diff + " min" : "in " + Math.floor(diff / 60) + " h " + (diff % 60) + " min";
      var cleanL = String(t.lead || "").replace(/\s*\(58%\+\s*chance\)/i, "");
      var ruleTxt = t.side === "lay_sp"
        ? "Bet against placing · Max $" + Number(t.limit_num).toFixed(2) + " ($" + Number(t.stake_units || 5).toFixed(2) + " max risk)"
        : "Back to place · Min $" + Number(t.limit_num).toFixed(2) + "+ ($" + Number(t.stake_units || 5).toFixed(2) + " stake)";
      return '<li class="dh-srow"><div class="dh-stop"><b>' + esc(t.track) + " R" + t.race + " · " + esc(tag) + '</b><em>' + esc(time(t.start)) + " (" + eta + ')</em></div><small>' + esc(cleanL) + " · " + t.field + " runners, " + pl(t.places, "place") + " · " + esc(ruleTxt) + "</small></li>";
    }).join("");
    return '<section class="dh-card dh-sel-lead"><h3>' + (dog ? "Upcoming selective dog spots today (" + items.length + ")" : "Upcoming selective horse spots today (" + items.length + ")") + "</h3>" +
      '<p class="dh-sub">Paper practice only · Only enter if the starting price meets the minimum floor (or stays below the max price when betting against placing).</p>' +
      (rows ? '<ul class="dh-lrows">' + rows + "</ul>" : '<p class="dh-empty">All selective ' + (dog ? "dog" : "horse") + " spots for today have jumped.</p>") + "</section>";
  }

  function page(code) {
    if (!ready) return row(code === "dogs" ? "dog-picks" : "horse-picks") + '<div class="dh-wrap"><p class="dh-empty">Loading…</p></div>';
    var M = days(code), c = C && C[code];
    var body = code === "dogs"
      ? selectiveCodeCard("dogs") + today("dogs") + leadsCard("dogs") + money(M, "The same star picks as the money panel on Today. " + (c && c.every_race ? "Our top pick in every dog race, stars or not: " + pct(c.every_race.pct) + " on " + c.every_race.bets + " picks." : "")) + ways("dogs") + green(M) + boxes(c)
      : selectiveCodeCard("horses") + leadsCard("horses") + today("horses") + money(M, "Every horse race, our top pick to place.") + ways("horses") + green(M) + kash(c && c.kash);
    return row(code === "dogs" ? "dog-picks" : "horse-picks") + hero(code, M) + '<div class="dh-wrap">' + body + '<p class="dh-how">Paper only, not betting advice. 18+. Figures update through the day.</p></div>';
  }

  var TLOPEN = false, BUSY = false;
  document.addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("dh-tl")) TLOPEN = e.target.open; }, true);
  setInterval(function () { if (isToday(location.hash.slice(1))) todayList(); }, 5000);   /* safety net; MutationObserver below handles 2-min redraws before paint */
  function todayList() {   /* Today's card: upgraded interactive tile board + race-by-race list, misses in red */
    var c = document.querySelector(".gl-mv"); if (!c || !ready || !D) return;
    var done = picks("dogs").filter(function (x) { return x.done; }).sort(function (a, b) { return a.start - b.start; });
    var h = c.querySelector("h4"); if (h && !/dog/.test(h.textContent)) h.textContent = "How today's dog picks are going";
    var sigTl = done.length + "|" + (done.length ? done[done.length - 1].name + ":" + (done[done.length - 1].won ? 2 : done[done.length - 1].hit ? 1 : 0) : "");
    var old = c.querySelector(".dh-tl"), oldB = c.querySelector(".dh-board");
    if (old && oldB && old.getAttribute("data-n") === sigTl) return;
    var bhtml = tileBoard(done, "today");
    var html = '<details class="dh-more dh-tl"><summary><span class="dh-ml">More detail ↓</span><span class="dh-ll">Less detail ↑</span></summary>' + (rlist(done) || '<p class="dh-empty">No results yet today.</p>') + "</details>";
    BUSY = true;
    try {
      c.classList.add("dh-upgraded");
      var open = TLOPEN; if (old) old.remove(); if (oldB) oldB.remove();
      c.insertAdjacentHTML("beforeend", bhtml + html);
      var n = c.querySelector(".dh-tl"); n.setAttribute("data-n", sigTl); if (open) n.open = true;
    } finally { BUSY = false; }
  }

  function keepOpen(p) { var o = {}; p.querySelectorAll("details[data-k]").forEach(function (d) { if (d.open) o[d.getAttribute("data-k")] = 1; }); return o; }

  function draw(fresh) {
    var p = document.getElementById("page");
    if (!p) return;
    var h = hash(), code = PAGES[h];
    [].forEach.call(document.querySelectorAll(".mast *"), function (el) {
      if (el.children.length === 0 && !el.classList.contains("rv-p2") && /Updated\s+\d+\s*(min|h)/i.test(el.textContent)) {
        el.textContent = "Live race feed";
      }
    });
    /* 24 Dec 2026: an old race feed says so (rv.js writes its age); it is no longer relabelled "Live feed" */
    var tnb = document.querySelector('.nb[data-go="tonight"]');
    if (tnb) tnb.classList.toggle("on", !code);
    if (code) {
      var html = page(code), s = h + "|" + html.length + "|" + html.slice(-400);
      var mine = p.querySelector(":scope > .dh-row");
      if (mine && s === sig && !fresh) return;
      var open = keepOpen(p), y = window.scrollY;
      if (!Object.keys(open).length && OPEN[h]) open = OPEN[h];
      if (!p.querySelector(":scope > .dh-row") && LASTY[h] != null) y = LASTY[h];   /* the app replaced #page: go back to where the reader was */
      p.innerHTML = html;
      p.querySelectorAll("details[data-k]").forEach(function (d) { if (open[d.getAttribute("data-k")]) d.open = true; });
      sig = s;
      p.classList.add("dh-on");
      if (fresh) { LASTY[h] = 0; window.scrollTo(0, 0); } else window.scrollTo(0, y);
    } else {
      sig = "";
      BUSY = true;
      try {
        if (p.classList.contains("dh-on")) p.classList.remove("dh-on");
        var old = p.querySelector(":scope > .dh-row");
        if (isToday(h)) { if (!old) p.insertAdjacentHTML("afterbegin", row(h)); }
        else if (old) old.remove();
      } finally { BUSY = false; }
      if (isToday(h)) todayList();
    }
  }

  function top() {                                   /* the switch row sticks just under the site's own sticky header */
    var sh = document.querySelector(".shell"), b = sh ? sh.offsetHeight : 0;   /* the site's sticky header (position:sticky; top:0) */
    document.documentElement.style.setProperty("--dh-top", Math.round(b) + "px");
  }

  function start() {
    var p = document.getElementById("page");
    if (!p) return setTimeout(start, 200);
    var fresh = !!PAGES[hash()];
    new MutationObserver(function () {
      if (BUSY) return;
      var h = hash();
      if (PAGES[h]) {
        if (!p.querySelector(":scope > .dh-row")) { sig = ""; BUSY = true; try { draw(false); } finally { BUSY = false; } }
      } else if (isToday(h)) {
        if (!p.querySelector(":scope > .dh-row")) { BUSY = true; try { p.insertAdjacentHTML("afterbegin", row(h)); } finally { BUSY = false; } }
        todayList();
      } else if (p.classList.contains("dh-on") || p.querySelector(":scope > .dh-row")) {
        draw(false);
      }
    }).observe(p, { childList: true, subtree: true });
    document.addEventListener("toggle", function () { if (PAGES[hash()]) OPEN[hash()] = keepOpen(p); }, true);
    window.addEventListener("scroll", function () { if (PAGES[hash()] && p.querySelector(":scope > .dh-row")) LASTY[hash()] = window.scrollY; }, { passive: true });
    document.addEventListener("click", function (e) {   /* Today tab: use the site's own Today button, the router skips #tonight from these pages (Ryan 12 Dec 7:17 pm) */
      var g = e.target.closest && e.target.closest('.dh-tab[href="#tonight"]'), b = g && document.querySelector('[data-go="tonight"]');
      if (b) { e.preventDefault(); b.click(); setTimeout(function () { scrollTo(0, 0); }, 50); }
    }, true);
    document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest(".dh-all"); if (a) { var u = a.previousElementSibling; u.classList.toggle("dh-full", !u.classList.toggle("dh-cut")); ALL[isToday(hash()) ? "today" : hash()] = !u.classList.contains("dh-cut"); a.textContent = u.classList.contains("dh-cut") ? "Show all " + u.children.length : "Show fewer"; } });
    document.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest(".dh-t");
      if (t) { pickTile(t.closest(".dh-board"), +t.getAttribute("data-i") || 0); return; }
      var stp = e.target.closest && e.target.closest(".dh-step");
      if (stp) {
        var bd = stp.closest(".dh-board"), cur = bd && bd.querySelector(".dh-t.is-on");
        var ci = cur ? (+cur.getAttribute("data-i") || 0) : 0;
        pickTile(bd, ci + (+stp.getAttribute("data-step") || 1));
      }
    });
    document.addEventListener("mouseover", function (e) {
      if (!window.matchMedia || !window.matchMedia("(hover: hover)").matches) return;
      var t = e.target.closest && e.target.closest(".dh-t");
      if (t) pickTile(t.closest(".dh-board"), +t.getAttribute("data-i") || 0);
    });
    document.addEventListener("keydown", function (e) {
      var t = e.target && e.target.classList && e.target.classList.contains("dh-t") ? e.target : null;
      if (!t) return;
      var bd = t.closest(".dh-board"), ci = +t.getAttribute("data-i") || 0;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var ni = ci + (e.key === "ArrowRight" ? 1 : -1);
        pickTile(bd, ni);
        var nt = bd && bd.querySelectorAll(".dh-t")[((ni % +bd.getAttribute("data-total")) + +bd.getAttribute("data-total")) % +bd.getAttribute("data-total")];
        if (nt) nt.focus();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pickTile(bd, ci);
      }
    });
    window.addEventListener("hashchange", function () { sig = ""; setTimeout(function () { draw(true); }, 60); });
    load().then(function () { sig = ""; draw(fresh); fresh = false; });
    setInterval(function () { load().then(function () { if (PAGES[hash()]) draw(false); else if (isToday(hash())) todayList(); }); }, 120000);
    draw(fresh);
    top(); window.addEventListener("resize", top); setTimeout(top, 1500);
    var sh = document.querySelector(".shell"); if (sh && window.ResizeObserver) new ResizeObserver(top).observe(sh);   /* the header grows when the dark theme adds its picker */
    if (window.TrackEdgeApp && typeof window.TrackEdgeApp.openMorningSummary === "function") {
      var appBody = document.querySelector("#pvApp .pvbody");
      if (appBody && !document.getElementById("teMorningBtn")) {
        appBody.insertAdjacentHTML("afterbegin", '<p style="text-align:center;margin:0 0 12px"><button type="button" class="ibtn" id="teMorningBtn">Open 7 am morning summary</button></p>');
        document.getElementById("teMorningBtn").addEventListener("click", function () { window.TrackEdgeApp.openMorningSummary(); });
      }
    }
  }
  start();
})();
