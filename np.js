/* The next pick (24 Dec 2026): Today's first screen. Shows the next selective spot, its race, today's results and the next jumps.
   Reads the same published files as the rest of the site and the results card already on the page. Look only: it works out no pick, price or result.
   Also puts the racing tests in the top menu. Remove np.js and np.css to go back. */
(function () {
  "use strict";
  var d = document, W = window, pg = d.getElementById("page"); if (!pg) return;
  var T = null, R = null, S = null, L = null, lab = null, show = "front", all = false, want = "", sig = "", box = null;
  var LIVE = /github\.io$/.test(location.hostname) ? "https://raw.githubusercontent.com/Zeus4127/racing-app/live/races_today.json" : "";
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
    Promise.all([get("best_leads.json"), LIVE ? get(LIVE).then(function (x) { return x || get("races_today.json"); }) : get("races_today.json"), get("sports_lab.json"), get("racing_lab.json")]).then(function (a) {
      T = a[0] || T; R = a[1] || R; S = a[2] || S; L = a[3] || L; sig = ""; draw(); nav(); if (/[?&]open=tests/.test(location.search) && !W._teOpened) { W._teOpened = 1; tab("Racing tests"); }
    });
  }
  function day(iso) { var x = new Date(iso); return isNaN(x) ? "" : x.toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" }); }
  function rug(code, n, big) { return code === "dogs" ? '<span class="bx b' + n + (big ? " lg" : "") + '">' + n + "</span>" : '<span class="np-no">' + n + "</span>"; }
  /* today's results come from the card already on the page, so the two can never disagree */
  function results() {
    var c = pg.querySelector(".g-hero .g-chart"); if (!c) return null;
    var b = [].map.call(c.querySelectorAll(".lg.col b"), function (x) { return parseInt(x.textContent, 10); });
    if (b.length < 3 || b.some(isNaN)) return null;
    var won = c.querySelectorAll(".dh-t.won").length, pl = c.querySelectorAll(".dh-t.up:not(.won)").length;
    return { land: b[0], miss: b[1], togo: b[2], won: won, pl: pl, split: won + pl === b[0], pct: b[0] + b[1] ? Math.round(100 * b[0] / (b[0] + b[1])) : null };
  }
  function lanes(race, me) {
    if (!race || !race.picks || !race.picks.length) return "";
    return '<div class="np-lanes"><p>Chance to finish in the first ' + (race.places || 2) + "</p>" + race.picks.slice(0, 3).map(function (q) {
      return '<div class="np-lane' + (q.no === me ? " me" : "") + '">' + rug(race.code, q.no) + "<b>" + esc(q.name) + '</b><span class="np-bar" aria-hidden="true"><i style="width:' + Math.min(100, q.chance) + '%"></i></span><em>' + q.chance + "%</em></div>";
    }).join("") + "</div>";
  }
  function html() {
    var tk = T && T.tickets_today || {}, t0 = now(), races = R && R.races || [];
    var up = [].concat(tk.upcoming_dogs || [], tk.upcoming_horses || []).filter(function (t) { return t.start > t0; }).sort(function (a, b) { return a.start - b.start; });
    var next = races.filter(function (r) { return r.start > t0 && r.places !== 0; }).sort(function (a, b) { return a.start - b.start; });
    var t = up[0], race, m = "";
    if (t) {
      race = races.filter(function (r) { return r.code === t.code && r.track === t.track && r.race === t.race; })[0];
      var lay = t.side === "lay_sp", lim = "$" + Number(t.limit_num).toFixed(2);
      m = '<div class="np-top"><span>Next pick: ' + esc(t.track) + " race " + t.race + '</span><span class="np-paper">18+, paper only</span></div>' +
        '<div class="np-name"><h1>' + esc(t.runner) + '</h1><div class="np-cd"><small>Jumps in</small><b data-np-to="' + t.start + '">' + left(t.start) + "</b></div></div>" +
        '<dl class="np-facts"><div><dt>Action</dt><dd>' + (lay ? "Bet against placing" : "Back to place") + "</dd></div><div><dt>Price rule</dt><dd>" + (lay ? "Max " + lim : "Min " + lim + "+") + "</dd></div><div><dt>Jumps</dt><dd>" + time(t.start) + "</dd></div><div><dt>Practice stake</dt><dd>$" + Number(t.stake_units || 5).toFixed(2) + "</dd></div></dl>" +
        lanes(race, t.box) + '<p class="np-why"><b>Why it qualifies:</b> ' + esc(t.lead) + (t.chance_pct ? ". This rule puts the place chance at " + t.chance_pct + "%" : "") + (t.edge_note ? ", and it is " + esc(t.edge_note) : "") + ".</p>";
    } else if (next[0]) {
      race = next[0];
      m = '<div class="np-top"><span>Next race: ' + esc(race.track) + " race " + race.race + '</span><span class="np-paper">Watch only</span></div>' +
        '<div class="np-name"><h1>' + (race.picks[0] ? esc(race.picks[0].name) : "Waiting for prices") + '</h1><div class="np-cd"><small>Jumps in</small><b data-np-to="' + race.start + '">' + left(race.start) + "</b></div></div>" +
        '<p class="np-say">No selective spots are left today. These are the most likely runners in the next race.</p>' + lanes(race, race.picks[0] && race.picks[0].no);
    } else m = '<div class="np-top"><span>Today</span></div><div class="np-name"><h1>' + (T || R ? "No more races today" : "Loading today’s races") + '</h1></div><p class="np-say">The next pick shows here as soon as the new day’s races are loaded.</p>';
    m += '<div class="np-act"><button type="button" class="np-b pri" data-np="spots">' + (up.length ? "See all " + up.length + " spots" : "See today’s spots") + '</button><button type="button" class="np-b" data-go="races">Browse all races</button></div>';

    var g = results(), a = "";
    if (g && g.pct != null) {
      var bits = g.split ? [["won", g.won, "won"], ["pl", g.pl, "placed"]] : [["won", g.land, "landed"]]; bits.push(["dn", g.miss, "missed"], ["go", g.togo, "to run"]);
      a = '<section class="np-res"><h2>How today’s dog picks are going</h2><p class="np-big">' + g.pct + "%<small>landed</small></p>" +
        '<div class="np-split" aria-hidden="true">' + bits.map(function (b) { return b[1] ? '<i class="' + b[0] + '" style="flex:' + b[1] + '"></i>' : ""; }).join("") + "</div><ul>" + bits.map(function (b) { return '<li><i class="' + b[0] + '"></i><b>' + b[1] + "</b> " + b[2] + "</li>"; }).join("") + "</ul></section>";
    }
    var c = T && T.countdowns, z = function (n, k) { return k ? "<div><span>" + n + "</span><b>" + (k.target_date ? day(k.target_date) : Math.min(99, k.pct_to_z || 0) + "%") + '</b><u aria-hidden="true"><i style="width:' + Math.min(100, k.pct_to_z || 0) + '%"></i></u><small>' + (k.proven === true && k.older_races === "held" ? "Past the luck check" : (k.target_date ? Math.min(99, k.pct_to_z || 0) + "% of the luck check" : "of the luck check so far")) + "</small></div>" : ""; };
    var pr = c ? '<section class="np-proof"><h2>Proven to make money?</h2><p class="np-big">Not yet</p><p class="np-est">' + ((c.dogs && c.dogs.target_date) || (c.horses && c.horses.target_date) ? "Earliest likely dates" : "No date yet. A rule has to stay ahead on enough new races first.") + '</p><div class="np-dates">' + z("Dogs", c.dogs) + z("Horses", c.horses) + "</div></section>" : "";
    var rail = next.slice(0, 6).map(function (r, i) {
      return '<button type="button" data-go="races"' + (i ? "" : ' class="on"') + '><em data-np-soon="' + r.start + '">' + soon(r.start) + "</em><b>" + esc(r.track) + "</b><span>" + (r.code === "dogs" ? "Dogs" : "Horses") + ", race " + r.race + " <i>" + time(r.start) + "</i></span></button>";
    }).join("");
    return '<div class="np-grid"><section class="np-main">' + m + '</section><div class="np-side">' + a + pr + "</div></div>" + (rail ? '<div class="np-rail">' + rail + "</div>" : "") +
      '<div class="np-tests"><button type="button" data-np="tests"><b>Racing tests</b><span>' + (L ? L.total_tests + " tests, dogs and horses" : "Dogs and horses, on paper") + '</span></button><button type="button" data-np="sports"><b>Sports Lab</b><span>' + (S ? S.total_tests + " tests across " + (S.sports || []).length + " sports" : "Every sport, on paper") + "</span></button></div>" +
      '<p class="np-intro">Paper-testing horse and greyhound place rules before risking real money. Start with the selective spots, which only list races meeting our minimum price, or check every race on the card. Updates about once an hour while racing is on. 18+ only, not betting advice. Gambling Help 1800 858 858.</p>';
  }
  /* every racing test, the ones behind as well as the ones in front */
  function pct(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(1) + "%"; }
  function labList() {
    var at = pg.querySelector("#tePositiveTrials"); if (!at || !L || !L.tests) return;
    if (!lab) { lab = d.createElement("section"); lab.className = "np-lab"; lab.addEventListener("click", function (e) { var b = e.target.closest("[data-lab]"); if (!b) return; if (b.dataset.lab === "all") all = !all; else { show = b.dataset.lab; all = false; } lab.dataset.s = ""; labList(); }); }
    if (lab.parentNode !== at) at.appendChild(lab);
    var k = [L.updated, show, all].join("|"); if (lab.dataset.s === k) return; lab.dataset.s = k;
    var F = { front: ["In front", function (x) { return x.roi_pct > 0; }], dogs: ["Dogs", function (x) { return x.code === "dogs"; }], horses: ["Horses", function (x) { return x.code === "horses"; }], behind: ["Behind", function (x) { return x.roi_pct <= 0; }], every: ["All", function () { return true; }] };
    var rows = L.tests.filter(F[show][1]), few = all ? rows : rows.slice(0, 8), hid = L.kept_private || [];
    lab.innerHTML = "<h3>All " + L.total_tests + ' racing tests</h3><p>Paper only. Most of these results are worked out from about 38 days of saved races, so none is proven yet.</p><div class="np-fil" role="group" aria-label="Which tests to show">' +
      Object.keys(F).map(function (n) { return '<button type="button" data-lab="' + n + '" aria-pressed="' + (n === show) + '">' + F[n][0] + " " + L.tests.filter(F[n][1]).length + "</button>"; }).join("") + "</div><ul>" +
      few.map(function (x) {
        var early = x.bets < 30 ? ' <span class="te90-early">Early Sample (N&lt;30 &mdash; not statistically significant)</span>' : "";
        var ciTxt = (window.TE90 && window.TE90.wilsonCI && x.total_days) ? (function () { var c = window.TE90.wilsonCI(x.green_days, x.total_days); return ", green-day 95% CI " + c.lo.toFixed(0) + "–" + c.hi.toFixed(0) + "%"; })() : "";
        return '<li><span class="np-tag">' + (x.code === "dogs" ? "Dogs" : "Horses") + "</span><div><b>" + esc(x.name) + "</b>" + early + "<small>" + esc(x.rule_short) + "</small><small>N=" + x.bets.toLocaleString("en-AU") + " bets, " + x.green_days + " of " + x.total_days + " days ahead" + ciTxt + ", last 30 bets " + pct(x.recent30_roi) + '</small></div><em class="' + (x.roi_pct > 0 ? "" : "neg") + '">' + pct(x.roi_pct) + "</em></li>";
      }).join("") + "</ul>" +
      (rows.length > 8 ? '<button type="button" class="np-b" data-lab="all" aria-expanded="' + all + '">' + (all ? "Show the first 8" : "Show all " + rows.length) + "</button>" : "") +
      (hid.length ? '<p class="np-priv">' + hid.length + " more tests are running but their results stay private, because they use bookmaker prices: " + hid.map(esc).join("; ") + ".</p>" : "");
  }
  function draw() {
    labList();
    var hero = pg.querySelector(".g-hero.desk"), on = !!hero; pg.classList.toggle("np-on", on);
    if (!on) return;
    var t0 = now(), g = results();
    var nx = R && R.races ? R.races.filter(function (r) { return r.start > t0; }).length : 0, u = T && T.tickets_today ? [].concat(T.tickets_today.upcoming_dogs || [], T.tickets_today.upcoming_horses || []).filter(function (t) { return t.start > t0; }).length : 0;
    var s = [!!T, !!R, !!S, nx, u, g && [g.land, g.miss, g.togo, g.won].join()].join("|");
    if (!box) { box = d.createElement("div"); box.className = "np"; box.addEventListener("click", click); }
    if (box.nextElementSibling !== hero) hero.parentNode.insertBefore(box, hero);
    if (s !== sig) { sig = s; box.innerHTML = html(); }
  }
  function click(e) {
    var b = e.target.closest("[data-np]"); if (!b) return;
    if (b.dataset.np === "sports") sports(); else tab(b.dataset.np === "tests" ? "Racing tests" : "Spots");
  }
  function sports() { var b = [].filter.call(d.querySelectorAll(".sl-nav-btn"), function (x) { return x.offsetParent; })[0] || d.querySelector(".sl-nav-btn"); if (b) b.click(); }
  function tab(name) { if (W.teTab) W.teTab(name); }

  /* the racing tests get their own place in the top menu, beside Sports Lab */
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
  /* laptop: status and small tools go in the slim top line, the menu sits beside the name, so there is one bar instead of three */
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
  /* one top bar only: the 18+ line, clock and small tools sit under the page, above the green band */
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
  /* the green band above the footer sits outside the page area, so its button needs its own link */
  /* logo, Next signal and Today always come back to the next pick, from any tab */
  d.addEventListener("click", function (e) {
    var h = e.target.closest("[data-go], [data-pg]"); if (!h || pg.contains(h)) return;
    var to = h.dataset.go || h.dataset.pg, w = h.textContent.trim(), name = to === "tonight" ? (w === "Today's signals" ? "Spots" : "Now") : w === "My bets journal" ? "My bets & guide" : "";
    if (name && !want) { want = name; setTimeout(function () { var x = want; want = ""; tab(x); W.scrollTo(0, 0); }, 30); }
  });
  d.addEventListener("click", function (e) {
    var b = e.target.closest("[data-go]"); if (!b || pg.contains(b)) return;
    var n = [].filter.call(d.querySelectorAll("[data-pg]"), function (x) { return x.dataset.pg === b.dataset.go; })[0];
    if (n && !n.contains(b)) { n.click(); W.scrollTo(0, 0); }
  });
})();
