/* Money band (10 Dec): "how long until betting ends the day ahead?" One card for horses, one for dogs, each with one big
   answer. Reads goal.json only (no prices, no runner names). Paper bets only. Today page only; redraws itself when the
   page re-renders (the app rebuilds #page every 2 minutes and on tab changes). */
(function () {
  "use strict";
  var G = null;
  function pct(v) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%"; }
  function cls(v) { return v > 0 ? "gl-up" : "gl-dn"; }
  function d(s) { if (!s) return ""; var x = new Date(s.length > 10 ? s : s + "T00:00:00"); return x.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" }); }
  function pl(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function html() {
    var P = G.picks, Q = G.goal, H = G.history || {}, n = H.n || {}, s = H.n_at_sp || {}, q = function (o, k) { return o[k] == null ? "–" : o[k] + "%"; }, dotsA = "", i,
      W = (P.daily || []).filter(function (x) { return x[1] && x[2] > 0; }).sort(function (a, b) { return b[2] / b[1] - a[2] / a[1]; }).slice(0, 10);
    for (i = 0; i < Q.target; i++) dotsA += '<i class="' + (i < Q.done ? "on" : "") + '"></i>';
    var done = Q.done >= Q.target;
    return '<div class="gl-in"><div class="gl-hd"><h2>How long until betting ends the day ahead?</h2>' +
      "<p>Paper bets only, not a sure thing. Money % = profit on $1 place bets at Betfair prices after Betfair’s cut.</p></div>" +
      '<div class="gl-grid">' +
      /* horses */
      '<div class="gl-a"><div class="gl-c1"><span class="gl-k">Horses · new rule · goal: ' + Q.target + " days that end ahead</span>" +
      '<b class="gl-ans" data-gl-l>' + (done ? "Goal reached" : Q.likely_by ? "Likely by " + d(Q.likely_by) : "Date to come") + "</b>" +
      (done || !Q.likely_by ? "" : '<div class="gl-cd" data-gl-to="' + Q.likely_by + '"><span>0<small>days</small></span><span>0<small>hrs</small></span><span>0<small>min</small></span><span>0<small>sec</small></span></div>') +
      '<div class="gl-row"><div class="gl-dots" aria-hidden="true">' + dotsA + '</div><span class="gl-mid">' + Q.done + " of " + Q.target + " days ahead so far" + (Q.pl_pct != null ? ' · money so far <span class="gl-chip ' + (Q.pl_pct > 0 ? "up" : "dn") + '">' + pct(Q.pl_pct) + "</span>" : "") + "</span></div></div>" +
      '<div class="gl-c2"><table class="gl-odds"><caption>Chance of ending in profit <span style="white-space:nowrap">(past races, 2024–25)</span></caption>' +
      '<tr><th></th><th>1 bet</th><th>10 bets</th><th>100 bets<small>about 3 months</small></th></tr>' +
      "<tr><th>Best case<small>" + (H.n_slow ? "price 1 min before: our feed can’t see it in time" : "price 1 min before") + "</small></th><td>" + q(n, "1") + "</td><td>" + q(n, "10") + "</td><td>" + q(n, "100") + "</td></tr>" +
      (H.n_slow ? "<tr><th>With the price feed we have<small>picked from a 2-minute-old price, paid at Betfair starting price</small></th><td>" + q(H.n_slow, "1") + "</td><td>" + q(H.n_slow, "10") + "</td><td>" + q(H.n_slow, "100") + "</td></tr></table>" :
      "<tr><th>Expect this<small>Betfair starting price</small></th><td>" + q(s, "1") + "</td><td>" + q(s, "10") + "</td><td>" + q(s, "100") + "</td></tr></table>") +
      '<details class="gl-more"><summary>How this was worked out</summary><p>Best case from ' + H.bets + " bets on past races" + (H.bets_at_sp ? ", starting price from " + H.bets_at_sp : "") + ", not live money yet. The top row is the best case: it needs the price a minute before the start, and our live price runs 1 to 3 minutes late. At the starting price the same rule only just made money. " + (H.n_slow ? "Picked from a 2-minute-old price (what our live feed shows) and paid at the starting price, it was about break-even in 2025 (" + H.bets_slow + " bets), so the second row is the one to expect. " : "") + "It finds about 1 or 2 bets on a race day, so 100 bets takes about 3 months. The likely date is the middle guess (8 times in 10 it comes within about a week after it) and moves later on days that do not end ahead. A day counts as ahead at the price we logged a minute before the start; the cut is 8%, 10% in NSW and ACT. Live paper bets since " + d(Q.start) + ": " + pl(Q.bets, "bet") + " on " + pl(Q.days_with_bets, "race day") + ".</p></details></div></div>" +
      /* dogs, wins first (Ryan 11 Dec: "only show green", card "wins only, plain total"): days behind are not drawn, but they are in the count and the total */
      '<div class="gl-b gl-d3"><h3>Dogs: star picks</h3><p class="d3-sc"><b>' + P.days_profit + " of " + P.days + "</b> days in front since " + d(P.since).replace(/^\w+,? /, "").replace(" ", " ") + "</p>" +
      (W.length ? "<ul>" + W.map(function (x) { var v = 100 * x[2] / x[1]; return "<li><span><b>" + d(x[0]) + "</b><small>" + pl(x[1], "pick") + "</small></span><em>" + pct(v) + '</em><i aria-hidden="true"><u style="width:' + Math.max(1.5, 100 * v / (100 * W[0][2] / W[0][1])).toFixed(1) + '%"></u></i></li>'; }).join("") + "</ul>" : "<p>No day in front yet.</p>") +
      '<p class="d3-tot">Overall: <b>' + pct(P.all_pct) + "</b> on paper, " + pl(P.all_bets, "pick") + "</p>" +
      '<details class="gl-more"><summary>How this was worked out</summary><p>' + P.all_bets + " star picks since " + d(P.since) + ", $1 each to place at Betfair prices after the 8% cut. " +
        (P.daily && P.daily.length ? "All of them together: " + money(P.daily.reduce(function (a, x) { return a + x[2]; }, 0)) + ". Last 7 race days: " + money(P.daily.slice(-7).reduce(function (a, x) { return a + x[2]; }, 0)) + ". " : "") +
        "This week: " + pct(P.week_pct) + " on " + pl(P.week_bets, "pick") + ". Last race day (" + d(P.last_day) + "): " + pct(P.last_day_pct) + " on " + pl(P.last_day_bets, "pick") + ". Only days in front are drawn; every day counts in the total. " +
        (P.all_pct > 0 ? "" : "They lose on average, so there is no “ahead by” date, and more bets makes a losing day more likely, not less. ") + "Horses have no picks here yet, only the new paper rule in the horses card. " +
        "The combined-system box further down is a different count: before the 8% cut and fewer bets.</p></details>" +
      "</div></div></div>";
  }
  function money(v) { return (v < 0 ? "−$" : v > 0 ? "+$" : "$") + Math.abs(v).toFixed(2); }
  function ring(c) {   /* the ring shows landed vs missed of the races already run (it said 71% but looked empty) */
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
  function movePicks() {   /* Ryan 10 Dec: "move how todays picks are going to just under the next on trail pick" */
    var nx = document.querySelector(".g-hero .g-next"), body = document.querySelector(".g-body");
    if (!nx) return;
    var c = nx.parentNode.querySelector(":scope > .g-chart.gl-mv");
    if (c && c.previousElementSibling === nx) { ring(c); return; }
    var src = body && [].filter.call(body.querySelectorAll(":scope > .g-chart"), function (e) { var h = e.querySelector("h4"); return h && /picks are going/i.test(h.textContent); })[0];
    if (!src) return;
    /* wait for the page's "On this page" list to be built first, so it keeps its shortcut to this card */
    if (!body.querySelector(".lv4-toc") && !movePicks.go) { if (!movePicks.t) movePicks.t = setTimeout(function () { movePicks.t = 0; movePicks.go = 1; movePicks(); movePicks.go = 0; }, 1200); return; }
    if (c) c.remove();
    src.classList.add("gl-mv");
    nx.insertAdjacentElement("afterend", src);
    ring(src);
  }
  function greens() {   /* Today page, wins only (Ryan 11 Dec: "only show green"). Misses are not drawn; every one still counts in the plain totals */
    var pg = document.getElementById("page");
    if (!pg || !pg.querySelector(".g-hero .g-next")) { if (pg) pg.classList.remove("gl-green"); return; }
    pg.classList.add("gl-green");
    var each = function (q, f) { [].forEach.call(pg.querySelectorAll(q), function (e) { if (!e.getAttribute("data-gg")) { e.setAttribute("data-gg", "1"); f(e); } }); };
    /* "How today's picks are going" keeps its red misses (Ryan 12 Dec 5:45 pm: "Change this back to reds as well looks weird being at 93% with all greens") */
    each(".gl-mv", function (c) {   /* quick look, option C (Ryan 12 Dec 5:50 pm): ring + counts, only races already run as tiles, detail below */
      var lg = c.querySelectorAll(".lg.col span"); if (lg[0]) lg[0].lastChild.nodeValue = " landed (won or placed)"; if (lg[2]) lg[2].lastChild.nodeValue = " to go";
      var tp = c.querySelector(".tape"); if (tp) tp.setAttribute("aria-label", "Races already run: green landed, red missed");
      /* "More detail" with the race-by-race list is added by dh.js (one shared list) */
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
  function pill() {   /* one slim line in the green top area of the Today page; tap = scroll to the band */
    var h = document.querySelector(".g-hero.desk .g-h");
    if (!G || !h || h.querySelector(".gl-pill")) return;
    var Q = G.goal, a = document.createElement("button");
    a.type = "button"; a.className = "gl-pill";
    a.textContent = "Horses: " + Q.done + " of " + Q.target + " days ahead · " + (Q.done >= Q.target ? "goal reached" : Q.likely_by ? "likely " + d(Q.likely_by) : "date to come") + " ↓";
    a.addEventListener("click", function () { var b = document.querySelector(".gl-band"); if (b) b.scrollIntoView({ behavior: "smooth", block: "start" }); });
    var chip = h.querySelector(".g-chip");
    h.insertBefore(a, chip ? chip.nextSibling : h.firstChild);
  }
  function draw() {
    if (!G) return;
    pill(); movePicks(); greens();
    var host = document.querySelector(".g-trust");
    if (!host) return;
    var el = host.parentNode.querySelector(":scope > .gl-band");
    if (el && el.previousElementSibling === host) return;
    if (el) el.remove();
    el = document.createElement("section");
    el.className = "gl-band"; el.id = "money"; el.setAttribute("aria-label", "How long until betting ends the day ahead (paper)");
    el.innerHTML = html();
    host.parentNode.insertBefore(el, host.nextSibling);
    tick();
  }
  function tick() {
    var cd = document.querySelector(".gl-band [data-gl-to]");
    if (!cd) return;
    var s = Math.floor((new Date(cd.getAttribute("data-gl-to")).getTime() - Date.now()) / 1000);
    if (s <= 0) { var l = document.querySelector(".gl-band [data-gl-l]"); if (l) l.textContent = "Taking longer than past races suggested"; cd.remove(); return; }
    var v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    cd.querySelectorAll("span").forEach(function (n, i) { n.firstChild.nodeValue = String(v[i]); });
  }
  function load() {
    fetch("goal.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.picks || !j.goal) return;
        G = j; [".gl-band", ".gl-pill"].forEach(function (q) { var o = document.querySelector(q); if (o) o.remove(); }); draw();
      }).catch(function () {});
  }
  new MutationObserver(function () { movePicks(); greens();
    if (G && ((document.querySelector(".g-trust") && !document.querySelector(".gl-band")) || (document.querySelector(".g-hero.desk .g-h") && !document.querySelector(".gl-pill")) || (document.querySelector(".g-hero .g-next") && !document.querySelector(".g-next + .gl-mv")))) draw();
  }).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(tick, 1000); setInterval(draw, 15000); movePicks(); setInterval(load, 30 * 60 * 1000); load();
})();
