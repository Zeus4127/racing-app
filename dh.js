/* Horse picks and Dog picks pages. Every result comes from TEStats (the one formatter). Display only; no real bets. */
(function () {
  "use strict";
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/[^\/]*$/, "");
  var LIVE = /github\.io$/.test(location.hostname) ? "https://raw.githubusercontent.com/Zeus4127/racing-app/live/races_today.json" : "";
  var C = null, R = null, G = null, D = null, B = null, ready = false, sig = "", OPEN = {}, LASTY = {};
  var ERR = { c: false, r: false, g: false, d: false, b: false };
  var PAGES = { "horse-picks": "horses", "dog-picks": "dogs" };
  function TS() { return window.TEStats; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function get(u, isCross) {
    var url = isCross ? (u + (u.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 60000)) : u;
    return fetch(url, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function hash() { return (location.hash || "").replace(/^#/, ""); }
  function isToday(h) { return h === "" || h === "tonight"; }
  function day(d) { return new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" }); }
  function time(s) { return new Date(s * 1000).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" }); }
  function fmtRet(roi, n, opts) { return TS().formatReturn(roi, n, opts); }
  function tone(r) { return r.cls === "up" ? "up" : r.cls === "down" ? "dn" : "fl"; }
  function pl(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function left(s) { var n = Math.ceil((s - Date.now() / 1000) / 60); return n <= 0 ? "now" : n < 60 ? "in " + n + " min" : "in " + Math.floor(n / 60) + " h " + (n % 60) + " min"; }

  function load() {
    return Promise.all([
      get(BASE + "code_pages.json", false),
      Promise.all([get(BASE + "races_today.json", false), LIVE ? get(LIVE, true) : null]).then(function (q) { return q[1] && (!q[0] || q[1].updated > q[0].updated) ? q[1] : q[0]; }),
      get(BASE + "goal.json", false),
      get(BASE + "day_report.json", false),
      get(BASE + "best_leads.json", false)
    ]).then(function (a) {
      C = a[0]; R = a[1]; G = a[2]; D = a[3]; B = a[4];
      ERR = { c: !a[0], r: !a[1], g: !a[2], d: !a[3], b: !a[4] };
      ready = true;
    });
  }

  function row(h) {
    var tabs = [["tonight", "All racing today"], ["horse-picks", "Horses only"], ["dog-picks", "Dogs only"]];
    return '<div class="dh-row" role="tablist" aria-label="Filter desk by all racing, horses only, or dogs only">' + tabs.map(function (t) {
      var on = t[0] === h || (t[0] === "tonight" && isToday(h));
      return '<a role="tab" href="#' + t[0] + '" class="dh-tab' + (on ? " on" : "") + '" aria-selected="' + on + '">' + t[1] + "</a>";
    }).join("") + "</div>";
  }

  function days(code) {
    if (code === "dogs") {
      var P = G && G.picks;
      if (!P || !P.daily) return null;
      var b = P.daily.reduce(function (a, x) { return a + x[1]; }, 0), u = P.daily.reduce(function (a, x) { return a + x[2]; }, 0);
      return { label: "Our star picks", daily: P.daily, days: P.days || P.daily.length, ahead: P.days_profit, bets: P.all_bets || b, pct: P.all_pct != null ? P.all_pct : (b ? 100 * u / b : null), since: P.since };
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

  function hero(code, M) {
    var dog = code === "dogs", now = Date.now() / 1000;
    var TK = B && B.tickets_today;
    var selUp = ((TK && (dog ? TK.upcoming_dogs : TK.upcoming_horses)) || []).filter(function (t) { return t.start && t.start > now; }).sort(function (a, b) { return a.start - b.start; });
    var nxSel = selUp[0];
    var nx = nxSel ? { where: nxSel.track + " R" + nxSel.race + " · " + (dog ? "Box " : "#") + nxSel.box + " " + nxSel.runner, start: nxSel.start } : picks(code).filter(function (x) { return !x.done && x.start > now; }).sort(function (a, b) { return a.start - b.start; })[0];
    var cd = B && B.countdowns && (dog ? B.countdowns.dogs : B.countdowns.horses);
    var targetTxt = cd && cd.target_date ? day(cd.target_date) : "Not proven yet";
    var baseRet = M ? fmtRet(M.pct, M.bets) : null;

    if (dog) {
      var bx1 = C && C.dogs && C.dogs.box && C.dogs.box[0];
      var dRet = cd ? fmtRet(cd.live_roi_pct, cd.live_bets) : null;
      var dFresh = cd ? fmtRet(cd.fresh_roi_pct, cd.fresh_bets) : null;
      return '<header class="dh-hero dh-hero-dogs"><div class="dh-hin">' +
        '<p class="dh-eye">Greyhounds · Paper test record (no real bets)</p><h1>Dog picks</h1>' +
        '<div class="dh-kstrip">' +
        '<div><span>Selective dog exchange rules</span><b class="' + (dRet ? dRet.cls : "") + '">' + esc(dRet ? dRet.text : "Could not load") + '</b><small>' +
          (dRet ? esc(dRet.countText) + (dFresh ? " · newest: " + esc(dFresh.withCount) : "") : "Feed unavailable") + '</small></div>' +
        (M && baseRet ? '<div><span>Every-race dog baseline</span><b class="' + baseRet.cls + '">' + esc(baseRet.text) + '</b><small>' + M.ahead + ' ahead / ' + (M.days - M.ahead) + ' behind (' + M.days + 'd, ' + esc(baseRet.countText) + ')</small></div>' : "") +
        (nx ? '<div><span>Next dog pick</span><b>' + esc(time(nx.start)) + '</b><small>' + esc(nx.where) + ' (' + left(nx.start) + ')</small>' + TS().paperBadge("dh-plbl") + '</div>' : '<div><span>Today\'s schedule</span><b>' + (ERR.r && ERR.b ? "Could not load" : "Finished") + '</b><small>' + (ERR.r && ERR.b ? "Feeds unavailable" : "No more dog races today") + '</small></div>') +
        '</div>' +
        '<p class="dh-vs">By box: <b>' + (bx1 ? "our box " + bx1.box + " picks landed " + esc(TS().say("rate", bx1.landed_pct, bx1.picks, 0)) : "not stated") + '</b> · Selective status: ' + esc(targetTxt) + '.</p></div></header>';
    }

    /* Horses hero: equally prominent bookmaker-promo record, Betfair exchange record and every-race baseline */
    var hPromo = cd ? fmtRet(cd.live_roi_pct, cd.live_bets) : null;
    var hExch = cd ? fmtRet(cd.exchange_dec_roi_pct, cd.exchange_dec_bets) : null;
    var hDaysTxt = cd && cd.green_days_text ? fmtGreenDays(cd.green_days_text) : "days not stated";
    return '<header class="dh-hero dh-hero-horses"><div class="dh-hin dh-hsplit">' +
      '<div class="dh-hleft"><p class="dh-eye">Gallops · Paper test record (no real bets)</p><h1>Horse picks</h1>' +
      '<p class="dh-hlead">The next pick: <b>' + (nx ? esc(nx.where) + " at " + esc(time(nx.start)) + " (" + left(nx.start) + ")" : (ERR.r && ERR.b ? "Could not load schedule" : "All horse races finished for today")) + '</b> · Status: <b>' + esc(targetTxt) + '</b>.</p>' + (nx ? '<div class="dh-hbadge">' + TS().paperBadge() + '</div>' : '') + '</div>' +
      '<div class="dh-hcmp" aria-label="Horse bookmaker promo, Betfair exchange, and every-race records">' +
      '<div class="dh-hrow"><span>Horses — bookmaker promo / bonus-back rule</span><b class="' + (hPromo ? hPromo.cls : "") + '">' + esc(hPromo ? hPromo.withCount : "Could not load") + ' · ' + esc(hDaysTxt) + '</b></div>' +
      '<div class="dh-hrow"><span>Horses — Betfair exchange minimum-price rules</span><b class="' + (hExch ? hExch.cls : "") + '">' + esc(hExch ? hExch.withCount : "not stated") + ' (exchange record)</b></div>' +
      (M && baseRet ? '<div class="dh-hrow"><span>Every-race horse favourite baseline</span><b class="' + baseRet.cls + '">' + esc(baseRet.withCount) + ' · ' + M.ahead + ' ahead / ' + (M.days - M.ahead) + ' behind (' + M.days + 'd)</b></div>' : "") +
      '</div></div></header>';
  }

  /* card 1: money. Every day in the feed, newest first, ahead or behind. No best or worst day is picked out. */
  function money(M, note, code) {
    if (!M) return "";
    var all = (M.daily || []).slice().sort(function (a, b) { return String(b[0]).localeCompare(String(a[0])); });
    var wins = all.filter(function (x) { return x[2] > 0; }).length, losses = all.filter(function (x) { return x[2] < 0; }).length, flat = all.length - wins - losses;
    var fig = all.map(function (x) { return fmtRet(x[1] ? 100 * x[2] / x[1] : null, x[1]); });
    var maxAbs = Math.max.apply(null, [1].concat(fig.map(function (r) { return r.ok ? Math.abs(r.roi) : 0; })));
    function dayLi(x, i) {
      var r = fig[i], cls = tone(r);
      return '<li class="' + cls + '"><span><b>' + esc(day(x[0])) + '</b><small>' + pl(x[1], "pick") + '</small></span>' +
        '<i aria-hidden="true">' + (r.ok ? '<u style="width:' + Math.max(3, 100 * Math.abs(r.roi) / maxAbs).toFixed(1) + '%"></u>' : '') + '</i>' +
        '<em>' + esc(r.tooSmall ? "not enough data" : r.text) + '</em></li>';
    }
    var li = all.map(dayLi), ov = fmtRet(M.pct, M.bets), comm = TS().getCommission(code === "horses" ? C : (G && G.picks)), span = TS().spanOf(all.map(function (x) { return x[0]; }));
    return '<section class="dh-card dh-money"><h3>Money, ahead and behind</h3>' +
      '<p class="dh-sub">' + esc(M.label) + ', $1 each to place (' + esc(span ? span.text : "dates not stated") + ' · ' + esc(comm.text) + '). Newest day first. A day under 30 picks says “not enough data”.</p>' +
      '<div class="dh-big ' + tone(ov) + '"><b>' + esc(ov.text) + '</b> overall on paper (' + esc(ov.countText) + ' · ' + wins + ' days ahead, ' + losses + ' behind' + (flat ? ', ' + flat + ' level' : '') + ')</div>' +
      (li.length ? '<ul class="dh-days">' + li.slice(0, 8).join("") + '</ul>' : '<p class="dh-empty">No finished days yet.</p>') +
      (li.length > 8 ? '<details class="dh-more" data-k="m-all"><summary>Showing 8 of ' + li.length + ' days. Show all ' + li.length + '</summary><ul class="dh-days" style="margin-top:8px">' + li.slice(8).join("") + '</ul></details>' : '') +
      '<details class="dh-more" data-k="m"><summary>How this was worked out</summary><p>$1 to place on each pick at the Betfair place price logged just before the race (' + esc(comm.text) + '). Every day is counted in the total. ' + esc(note || "") + "</p></details></section>";
  }

  function picks(code) {
    var rows = [];
    if (code === "dogs") {
      if (!D || !D.races) return rows;
      D.races.forEach(function (r) { rows.push({ name: r.dog, where: r.venue + " R" + r.race, start: Date.parse(r.start) / 1000, done: r.result === "WON" || r.result === "PLACED" || r.result === "missed", scr: r.result === "not scored", hit: r.result === "WON" || r.result === "PLACED", won: r.result === "WON" }); });
    } else {
      if (!R || !R.races) return rows;
      R.races.filter(function (r) { return r.code === "horses" && r.picks && r.picks.length; }).forEach(function (r) {
        rows.push({ name: r.picks[0].name, where: r.track + " R" + r.race, start: r.start, done: !!r.result && r.picks[0].placed != null, scr: !!r.result && r.picks[0].placed == null, hit: !!r.picks[0].placed, won: !!r.picks[0].won });
      });
    }
    return rows;
  }

  var ALL = {}, SEL = {};
  function rlist(done) {
    var li = function (x, i) { return '<li class="' + (x.won ? "w" : x.hit ? "up" : "ms") + (i >= done.length - 10 ? "" : " dh-old") + '"><i></i><b>' + esc(x.name) + "</b><span>" + esc(x.where) + ", " + time(x.start) + '</span><em>' + (x.won ? "Won" : x.hit ? "Placed" : "Missed") + "</em></li>"; };
    if (!done.length) return "";
    var all = ALL[isToday(hash()) ? "today" : hash()];
    return (done.length > 1 ? '<p class="dh-first">Ordered latest race first (wins, places, and misses together)</p>' : "") + '<ul class="dh-rr' + (done.length > 10 ? (all ? " dh-full" : " dh-cut") : "") + '">' + done.map(li).reverse().join("") + "</ul>" + (done.length > 10 ? '<button type="button" class="dh-all">' + (all ? "Show fewer" : "Showing 10 of " + done.length + " — Show all " + done.length) + "</button>" : "");
  }

  function tileBoard(done, bkey) {
    if (!done.length) return '<div class="dh-board dh-board-empty" data-bkey="' + esc(bkey) + '" data-total="0"><p class="dh-empty">No results yet today — squares fill in here as each race finishes.</p></div>';
    var wonN = 0, plcN = 0, bestS = 0, curS = 0;
    done.forEach(function (x) {
      if (x.won) wonN++; else if (x.hit) plcN++;
      if (x.hit) { curS++; if (curS > bestS) bestS = curS; } else curS = 0;
    });
    /* Neutral default selection: latest finished race (chronological order, not winner-first) */
    var defIdx = done.length - 1;
    var sel = SEL[bkey] != null && SEL[bkey] >= 0 && SEL[bkey] < done.length ? SEL[bkey] : defIdx;
    var tiles = done.map(function (x, i) {
      var st = x.won ? "won" : x.hit ? "up" : "dn";
      var cls = x.won ? "up won" : x.hit ? "up" : "dn";
      var where = x.where + ", " + time(x.start);
      var say = "#" + (i + 1) + " " + x.name + " (" + where + "): " + (x.won ? "won 1st" : x.hit ? "placed" : "missed");
      return '<i class="dh-t ' + cls + (i === sel ? " is-on" : "") + '" data-i="' + i + '" data-name="' + esc(x.name) + '" data-where="' + esc(where) + '" data-st="' + st + '" title="' + esc(say) + '" aria-hidden="true"></i>';
    }).join("");
    var sx = done[sel], sst = sx.won ? "won" : sx.hit ? "up" : "dn", slbl = sx.won ? "Won 1st" : sx.hit ? "Placed" : "Missed";
    var streakHtml = curS >= 2 ? "Current run: " + curS + " in a row" : bestS >= 2 ? "Best run: " + bestS + " in a row" : "";
    return '<div class="dh-board" data-bkey="' + esc(bkey) + '" data-total="' + done.length + '">' +
      '<div class="dh-bhead"><span class="dh-bk"><i class="dh-ki won" aria-hidden="true"></i><b>' + wonN + '</b> won 1st</span>' +
      '<span class="dh-bk"><i class="dh-ki up" aria-hidden="true"></i><b>' + plcN + '</b> placed</span>' +
      (done.length > wonN + plcN ? '<span class="dh-bk"><i class="dh-ki dn" aria-hidden="true"></i><b>' + (done.length - wonN - plcN) + '</b> missed</span>' : "") +
      (streakHtml ? '<span class="dh-bst">' + streakHtml + "</span>" : "") + "</div>" +
      '<div class="dh-tray"><div class="dh-tiles">' + tiles + "</div></div>" +
      '<div class="dh-spot" aria-live="polite"><div class="dh-sp-info"><div class="dh-sp-top"><span class="dh-sp-num">Race #' + (sel + 1) + " of " + done.length + '</span><em class="' + sst + '">' + slbl + '</em></div><b>' + esc(sx.name) + "</b><small>" + esc(sx.where + ", " + time(sx.start)) + " · jump order, use ‹ › to inspect any race</small></div>" +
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
    if (wh) wh.textContent = (t.getAttribute("data-where") || "") + " · jump order, use ‹ › to inspect any race";
    if (em) { em.className = st; em.textContent = lbl; }
  }

  function today(code) {
    var dog = code === "dogs", now = Date.now() / 1000, rows = picks(code);
    if (dog ? !(D && D.races) : !(R && R.races)) return "";
    rows.sort(function (a, b) { return a.start - b.start; });
    var done = rows.filter(function (x) { return x.done; }), hit = done.filter(function (x) { return x.hit; }), miss = done.length - hit.length;
    var scr = rows.filter(function (x) { return x.scr; }).length, to = rows.filter(function (x) { return !x.done && !x.scr; }), wait = to.filter(function (x) { return x.start <= now; }).length, nx = to.filter(function (x) { return x.start > now; })[0];
    var few = !TS().enough(done.length), C2 = 2 * Math.PI * 52, la = done.length ? C2 * hit.length / done.length : 0;
    var ring = '<svg viewBox="0 0 128 128" width="112" height="112" aria-hidden="true"><circle cx="64" cy="64" r="52" fill="none" stroke-width="14" class="r0"/>' +
      (done.length && !few ? '<circle cx="64" cy="64" r="52" fill="none" stroke-width="14" class="r1" stroke-dasharray="' + la.toFixed(1) + " " + (C2 - la).toFixed(1) + '" transform="rotate(-90 64 64)"/>' +
        (miss ? '<circle cx="64" cy="64" r="52" fill="none" stroke-width="14" class="r2" stroke-dasharray="' + (C2 - la).toFixed(1) + " " + la.toFixed(1) + '" stroke-dashoffset="' + (-la).toFixed(1) + '" transform="rotate(-90 64 64)"/>' : "") : "") +
      '<text x="64" y="66" text-anchor="middle" class="t0">' + (done.length ? hit.length : "–") + '</text><text x="64" y="86" text-anchor="middle" class="t1">of ' + done.length + " landed</text></svg>";
    var list = rlist(done);
    return '<section class="dh-card dh-mv"><h3>How today\'s ' + (dog ? "dog" : "horse") + " picks are going</h3>" +
      '<div class="dh-rg">' + ring + '<ul class="dh-lg"><li><i class="up"></i><b>' + hit.length + '</b> landed (won or placed)</li><li><i class="dn"></i><b>' + miss + "</b> missed</li><li><i class=\"to\"></i><b>" + to.length + "</b> to go</li></ul></div>" +
      '<p class="dh-plain">Win or place rate: ' + TS().show("rate", done.length ? 100 * hit.length / done.length : null, done.length, 0) + '</p>' + tileBoard(done, code) +
      (list || nx || wait ? '<details class="dh-more" data-k="d"><summary><span class="dh-ml">More detail ↓</span><span class="dh-ll">Less detail ↑</span></summary>' +
        '<p class="dh-plain">' + (nx ? "Next: " + esc(nx.where) + " at " + time(nx.start) + ", " + esc(nx.name) + ". " : "No more to run today. ") + (wait ? "Waiting on " + pl(wait, "result") + ". " : "") + (scr ? pl(scr, "pick") + " scratched, not counted." : "") + "</p>" +
        list + "</details>" : "") + "</section>";
  }

  /* card 3: today's ways — ALWAYS shows honest signed total across ALL ways (including losses),
     and gates every individual way's ROI % at N >= 30 via TEStats.formatReturn. */
  function ways(code) {
    var g = R && R.green_codes && R.green_codes[code] || (C && C[code] && C[code].top10) || null;
    if (!g) return "";
    /* Order neutrally by settled bets N descending, then name A-Z */
    var L = (g.green || []).slice().sort(function (a, b) {
      return (Number(b.bets) || 0) - (Number(a.bets) || 0) || String(a.way || "").localeCompare(String(b.way || ""));
    });
    var a = g.all_today || { bets: 0, units: 0 };
    var totRet = fmtRet(a.bets ? 100 * a.units / a.bets : null, a.bets);
    var waysTotalCount = (R && R.ways) ? R.ways : "not stated";
    var li = L.map(function (x, i) {
      var r = fmtRet(x.bets ? 100 * x.units / x.bets : null, x.bets);
      var names = (x.names || []).map(function (n) { return esc(n[0]) + (n[1] === true ? " ✓" : n[1] === false ? " ✕" : ""); });
      return (i === 5 ? '</ol><details class="dh-more" data-k="w"><summary>Showing 5 of ' + L.length + '. Show all ' + L.length + '</summary><ol class="dh-ways" start="6">' : "") +
        '<li><span class="dh-n">' + (i + 1) + "</span><div><b>" + esc(x.way) + "</b><span>" + x.placed + " of " + x.bets + " landed · " + esc(r.tooSmall ? "not enough data" : r.text) + (names.length ? " · " + names.slice(0, 4).join(", ") : "") + "</span></div></li>";
    }).join("");
    return '<section class="dh-card"><h3>Today’s ways tracked (' + esc(waysTotalCount) + ' ways total)</h3>' +
      '<p class="dh-tot"><b>All ways tracked together today:</b> ' + pl(a.bets, "finished paper bet") + ' · <b class="' + totRet.cls + '">' + esc(totRet.text) + '</b> (' + esc(TS().say("money", a.units, a.bets, 2, true)) + ' on paper, every way counted).</p>' +
      '<p class="dh-sub">The feed only lists ways that are ahead today with 5 or more bets, so this list leaves out the losing ones (' + L.length + ' listed, most bets first). The line above counts them all.</p>' +
      (li ? '<ol class="dh-ways">' + li + (L.length > 5 ? "</ol></details>" : "</ol>") : '<p class="dh-empty">No way has 5 finished bets in front yet today.</p>') +
      "</section>";
  }

  /* card 4: days ahead vs days behind (both shown equally, neutral class for flat 0.0% days) */
  function green(M) {
    if (!M || !M.daily) return "";
    var W = M.daily.filter(function (x) { return x[2] > 0; });
    var L = M.daily.filter(function (x) { return x[2] < 0; });
    var F = M.daily.length - W.length - L.length;
    return '<section class="dh-card"><h3>Days ahead vs behind</h3><p class="dh-sub">Winning, flat, and losing race days, ' + esc(M.label.toLowerCase()) + ' · latest 14 days, newest first</p>' +
      '<div class="dh-big"><b>' + W.length + '</b> ahead · <b>' + L.length + '</b> behind' + (F ? ' · <b>' + F + '</b> flat' : '') + ' in ' + M.days + ' race days (' + TS().countWords(M.bets) + ')</div>' +
      (M.daily.length ? '<div class="dh-chips">' + M.daily.slice(-14).reverse().map(function (x) {
        var r = fmtRet(x[1] ? 100 * x[2] / x[1] : null, x[1]);
        return '<span class="' + tone(r) + '">' + esc(day(x[0])) + " " + esc(r.tooSmall ? "not enough data (" + pl(x[1], "pick") + ")" : (r.cls === "up" ? "▲ ahead" : r.cls === "down" ? "▼ behind" : "level")) + '</span>';
      }).join("") + "</div>" : "") + "</section>";
  }

  function boxes(c) {
    var b = c && c.box;
    if (!b || !b.length) return "";
    var f = b.map(function (x) { return TS().figure("rate", x.landed_pct, x.picks, { decimals: 0 }); }), mx = Math.max.apply(null, [1].concat(f.map(function (r) { return r.ok ? r.value : 0; })));
    return '<section class="dh-card"><h3>Dogs only: our pick by box</h3><p class="dh-sub">How often our top pick landed from each box, last ' + esc(TS().statedOrNot(c.box_days)) + ' race days (ordered Box 1 to Box 8)</p><div class="dh-box">' +
      b.map(function (x, i) { return '<div><span>Box ' + x.box + '</span><i aria-hidden="true"><u style="width:' + (f[i].ok ? Math.round(100 * f[i].value / mx) : 0) + '%"></u></i><b>' + (f[i].ok ? f[i].text : "not enough data") + "</b><small>" + pl(x.picks, "pick") + "</small></div>"; }).join("") + "</div></section>";
  }

  function leadsCard(code) {
    if (!B || !B.countdowns) {
      return ERR.b ? '<section class="dh-card dh-leads"><h3>Selective rules</h3><p class="dh-empty">Could not load selective rules feed right now.</p></section>' : "";
    }
    var dog = code === "dogs", cd = dog ? B.countdowns.dogs : B.countdowns.horses;
    if (!cd) return "";
    var by = new Date(cd.target_date || 0), t0 = new Date(), nDays = Math.max(0, Math.round((new Date(by.getFullYear(), by.getMonth(), by.getDate()) - new Date(t0.getFullYear(), t0.getMonth(), t0.getDate())) / 864e5));
    /* All matching leads shown (never silently sliced), ordered neutrally by live_bets descending */
    var myLeads = (B.leads || []).filter(function (x) { return dog ? x.code !== "horses" : (x.code === "horses" || x.code === "both"); }).slice().sort(function (a, b) {
      return (Number(b.live_bets) || 0) - (Number(a.live_bets) || 0) || String(a.name || "").localeCompare(String(b.name || ""));
    });
    var myBench = (B.bench || []).filter(function (x) { return x.code === code; });
    var g = G && G.goal;

    var dogRet = dog ? fmtRet(cd.live_dec_roi_pct, cd.live_dec_bets) : null;
    var dogFresh = dog ? fmtRet(cd.fresh_roi_pct, cd.fresh_bets) : null;
    var hPromo = !dog ? fmtRet(cd.live_roi_pct, cd.live_bets) : null;
    var hExch = !dog ? fmtRet(cd.exchange_dec_roi_pct, cd.exchange_dec_bets) : null;

    var metaLine = dog
      ? 'Exchange paper record: <b class="' + dogRet.cls + '">' + esc(dogRet.withCount) + '</b>' + (dogFresh ? ' · newest: <b class="' + dogFresh.cls + '">' + esc(dogFresh.withCount) + '</b>' : '') + (cd.target_date ? " · Likely proof window: " + esc(cd.window_text) : "")
      : 'Horses bookmaker promo / bonus-back rule: <b class="' + hPromo.cls + '">' + esc(hPromo.withCount) + '</b> (' + esc(fmtGreenDays(cd.green_days_text)) + ') · Horses Betfair exchange min-price rules: <b class="' + hExch.cls + '">' + esc(hExch.withCount) + '</b>';

    return '<section class="dh-card dh-leads"><h3>' + (dog ? "Dogs" : "Horses") + " proof check &amp; all " + myLeads.length + " active selective rules</h3>" +
      '<p class="dh-sub">Paper testing only · ' + esc(TS().statedOrNot(B.roster_slots)) + " active paper-test slots + " + esc(TS().statedOrNot(B.bench_ready)) + " backups · " + esc(TS().statedOrNot(B.graveyard_count)) + " weak rules retired. Most results first. Paper records may include results filled in after the race; the feed does not give their dates.</p>" +
      '<div class="dh-cdbox"><div class="dh-cdtop"><b>' + (cd.target_date ? nDays + " days</b><span>Target date: " + esc(by.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric" })) : "No date yet</b><span>A rule has to stay ahead on enough new races first") + "</span></div>" +
      '<p class="dh-cdmeta">' + (cd.proven === true && cd.older_races === "held" ? "Past the luck check. " : "") + esc(TS().luck(cd.luck_z, cd.target_z, cd.live_bets)) + "</p>" +
      '<p class="dh-cdmeta">' + metaLine + "</p></div>" +
      '<ul class="dh-lrows">' + myLeads.map(function (x) {
        var rLive = fmtRet(x.live_roi_pct, x.live_bets);
        var rUnseen = x.unseen_roi_pct != null ? fmtRet(x.unseen_roi_pct, x.unseen_bets) : null;
        var emCls = rLive.tooSmall ? "early" : tone(rLive);
        return '<li><div><b>' + esc(plainLeadName(x.name)) + '</b><small>Paper record: ' + rLive.countText + ", " + esc(fmtGreenDays(x.live_green_days)) +
          (rUnseen ? " · Earlier test on past races: " + esc(rUnseen.withCount) : "") + "</small></div><em class=\"" + emCls + "\">" + esc(rLive.tooSmall ? "not enough data" : rLive.text) + "</em></li>";
      }).join("") + "</ul>" +
      '<details class="dh-more" data-k="bl"><summary>Backup rules (' + myBench.length + ") and how the luck check works</summary>" +
      (myBench.length ? '<ul class="dh-lrows" style="margin:6px 0 8px">' + myBench.map(function (x) {
        var rB = fmtRet(x.unseen_roi_pct, x.unseen_bets);
        var emCls = rB.tooSmall ? "early" : (rB.roi < 0 ? "dn" : rB.roi > 0 ? "up" : "fl");
        return '<li><div><b>[BACKUP] ' + esc(plainLeadName(x.name)) + '</b><small>Tested on past races only: ' + rB.countText + "</small></div><em class=\"" + emCls + "\">" + esc(rB.tooSmall ? "not enough data" : rB.text) + "</em></li>";
      }).join("") + "</ul>" : "") +
      "<p>The date is worked out from the paper results so far, and only shown while the rule is ahead." +
      (!dog && g ? " Earlier 1-min delayed horse gap watch (" + g.done + " of " + g.target + " days ahead on " + pl(g.bets, "bet") + ") is retired in the archive." : "") + "</p></details></section>";
  }

  function kash(m) {
    if (!m || !m.daily) return "";
    var W = m.daily.filter(function (x) { return x[2] > 0; });
    var L = m.daily.filter(function (x) { return x[2] < 0; });
    var ov = fmtRet(m.pct, m.bets);
    return '<section class="dh-card"><h3>Horses only: Kash rating\'s top pick</h3><p class="dh-sub">Kash ratings are fetched before each race · latest 10 days, newest first</p>' +
      '<div class="dh-big ' + tone(ov) + '"><b>' + esc(ov.text) + "</b> across " + W.length + " days ahead &amp; " + L.length + " behind (" + m.days + "d, " + esc(ov.countText) + ")</div>" +
      (m.daily.length ? '<div class="dh-chips">' + m.daily.slice(-10).reverse().map(function (x) {
        var r = fmtRet(x[1] ? 100 * x[2] / x[1] : null, x[1]);
        return '<span class="' + tone(r) + '">' + esc(day(x[0])) + " · " + esc(r.withCount) + "</span>";
      }).join("") + "</div>" : "") +
      '<p class="dh-tot">Overall on paper: <b>' + esc(ov.withCount) + "</b> (every win and loss included).</p></section>";
  }

  function selectiveCodeCard(code) {
    var TK = B && B.tickets_today;
    if (!TK) {
      return ERR.b ? '<section class="dh-card dh-sel-lead"><h3>Upcoming selective spots</h3><p class="dh-empty">Could not load selective spots feed right now.</p></section>' : "";
    }
    var dog = code === "dogs";
    var nowSec = Math.floor(Date.now() / 1000);
    var items = ((dog ? TK.upcoming_dogs : TK.upcoming_horses) || []).filter(function (t) { return !t.start || t.start > nowSec; });
    var rows = items.map(function (t) {
      var tag = (dog ? "Box " : "#") + t.box + " " + t.runner;
      var diff = Math.max(1, Math.ceil((t.start - nowSec) / 60));
      var eta = diff < 60 ? "in " + diff + " min" : "in " + Math.floor(diff / 60) + " h " + (diff % 60) + " min";
      var cleanL = String(t.lead || "").replace(/\s*\(58%\+\s*chance\)/i, "");
      var tr = TS().ticketRuleReturn(t, B && B.leads);
      var ruleTxt = t.side === "lay_sp"
        ? "Lay-place paper rule · scored after race finishes"
        : "Place paper rule · scored after race finishes";
      return '<li class="dh-srow"><div class="dh-stop"><b>' + esc(t.track) + " R" + t.race + " · " + esc(tag) + '</b>' + TS().paperBadge() + '<em>' + esc(time(t.start)) + " (" + eta + ')</em></div><small>' + esc(cleanL) + " (" + esc(tr.ret.withCount) + ") · " + t.field + " runners, " + pl(t.places, "place") + " · " + esc(ruleTxt) + "</small></li>";
    }).join("");
    return '<section class="dh-card dh-sel-lead"><div class="dh-card-hd"><h3>' + (dog ? "Today’s dog picks — selective spots (" + items.length + ")" : "Today’s horse picks — selective spots (" + items.length + ")") + "</h3>" + (items.length ? TS().paperBadge() : "") + "</div>" +
      '<p class="dh-sub">Ordered by race time. Rules are scored automatically on paper after each race finishes; no entry prices, stakes or betting instructions are shown.</p>' +
      (rows ? '<ul class="dh-lrows">' + rows + "</ul>" : '<p class="dh-empty">All selective ' + (dog ? "dog" : "horse") + " spots for today have jumped.</p>") + "</section>";
  }

  function page(code) {
    if (!ready) return row(code === "dogs" ? "dog-picks" : "horse-picks") + '<div class="dh-wrap"><p class="dh-empty">Loading…</p></div>';
    var M = days(code), c = C && C[code];
    var dogEvery = c && c.every_race ? fmtRet(c.every_race.pct, c.every_race.bets) : null;
    var body = code === "dogs"
      ? selectiveCodeCard("dogs") + today("dogs") + leadsCard("dogs") + money(M, "The same star picks as the money panel on Today. " + (dogEvery ? "Our top pick in every dog race, stars or not: " + dogEvery.withCount + "." : ""), "dogs") + ways("dogs") + green(M) + boxes(c)
      : selectiveCodeCard("horses") + leadsCard("horses") + today("horses") + money(M, "Every horse race, our top pick to place.", "horses") + ways("horses") + green(M) + kash(c && c.kash);
    return row(code === "dogs" ? "dog-picks" : "horse-picks") + hero(code, M) + '<div class="dh-wrap">' + body + '<p class="dh-how">Paper only, not betting advice. 18+. Figures update through the day.</p></div>';
  }

  var TLOPEN = false, BUSY = false;
  document.addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("dh-tl")) TLOPEN = e.target.open; }, true);
  setInterval(function () { if (isToday(location.hash.slice(1))) todayList(); }, 5000);
  function todayList() {
    var c = document.querySelector(".gl-mv"); if (!c || !ready || !D) return;
    var done = picks("dogs").filter(function (x) { return x.done; }).sort(function (a, b) { return a.start - b.start; });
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
    var tnb = document.querySelector('.nb[data-go="tonight"]');
    if (tnb) tnb.classList.toggle("on", !code);
    if (code) {
      var html = page(code), s = h + "|" + html.length + "|" + html.slice(-400);
      var mine = p.querySelector(":scope > .dh-row");
      if (mine && s === sig && !fresh) return;
      var open = keepOpen(p), y = window.scrollY;
      if (!Object.keys(open).length && OPEN[h]) open = OPEN[h];
      if (!p.querySelector(":scope > .dh-row") && LASTY[h] != null) y = LASTY[h];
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

  function top() {
    var sh = document.querySelector(".shell"), b = sh ? sh.offsetHeight : 0;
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
    document.addEventListener("click", function (e) {
      var g = e.target.closest && e.target.closest('.dh-tab[href="#tonight"]'), b = g && document.querySelector('[data-go="tonight"]');
      if (b) { e.preventDefault(); b.click(); setTimeout(function () { scrollTo(0, 0); }, 50); }
    }, true);
    document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest(".dh-all"); if (a) { var u = a.previousElementSibling; u.classList.toggle("dh-full", !u.classList.toggle("dh-cut")); ALL[isToday(hash()) ? "today" : hash()] = !u.classList.contains("dh-cut"); a.textContent = u.classList.contains("dh-cut") ? "Showing 10 of " + u.children.length + " — Show all " + u.children.length : "Show fewer"; } });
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
    window.addEventListener("hashchange", function () { sig = ""; setTimeout(function () { draw(true); }, 60); });
    load().then(function () { sig = ""; draw(fresh); fresh = false; });
    setInterval(function () { load().then(function () { if (PAGES[hash()]) draw(false); else if (isToday(hash())) todayList(); }); }, 120000);
    draw(fresh);
    top(); window.addEventListener("resize", top); setTimeout(top, 1500);
    var sh = document.querySelector(".shell"); if (sh && window.ResizeObserver) new ResizeObserver(top).observe(sh);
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
