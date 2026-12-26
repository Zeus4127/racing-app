/* Race view (11 Dec 2026): the next races with a live countdown, today's 10 best dogs and horses by name, what is next at each track, and every race with our three most likely placers. Reads races_today.json (our own chances, no prices).
   Draws on the Races page, and the next two races also on Today. Redraws itself when the app rebuilds the page. */
(function () {
  "use strict";
  var D = null, code = "b", track = "", show = "up", pg = 0, data = false, all = false, seg = "r", dead = false, open_ = false, want = "";
  /* the live copy is refreshed every 10 minutes on its own branch; the copy beside the page is the fallback */
  var LIVE = /github\.io$/.test(location.hostname) ? "https://raw.githubusercontent.com/Zeus4127/racing-app/live/races_today.json" : "";
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/[^\/]*$/, "");
  try { code = { d: "d", h: "h" }[localStorage.getItem("te-rv-code2")] || "b"; } catch (e) {}
  var ONE = { b: "race", d: "dog race", h: "horse race" }, MANY = { b: "dogs and horses", d: "dogs", h: "horses" }, FULL = { b: "both", d: "dogs", h: "horses" };
  var calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  function now() { return Date.now() / 1000; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function time(s) { return new Date(s * 1000).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" }); }
  function left(s) {
    var n = Math.floor(s - now());
    if (n <= 0) return "Now";
    var h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, x = n % 60;
    return h ? h + " h " + m + " min" : m + ":" + (x < 10 ? "0" : "") + x;
  }
  function soon(s) { var n = Math.ceil((s - now()) / 60); return n <= 0 ? "Jumping now" : n < 60 ? "in " + n + " min" : "at " + time(s); }
  function chip(k, b) { return k === "d" ? '<span class="bx b' + b + '">' + b + "</span>" : '<span class="rv-no">' + b + "</span>"; }
  function fair(c) { return '<span class="rv-f">$' + (100 / Math.max(c, 1)).toFixed(2) + "</span>"; }
  function money(u) { if (Math.abs(u) < .005) u = 0; return (u < 0 ? "−$" : "+$") + Math.abs(u).toFixed(2); }
  function mine(r) { return code === "b" || r.k === code; }
  function upNext(k) { var t = now() - 20; return D.races.filter(function (r) { return r.k === k && r.s > t && r.q.length; }); }

  /* ---- the two next races ---- */
  function card(k, r, title, bare) {
    var f = "photos/next-" + (k === "d" ? "dogs" : "horses"), alt = k === "d" ? "Three greyhounds racing" : "Two jockeys racing side by side";
    var head = function (sub, cd) {
      return bare ? '<header class="rv-bare"><i aria-hidden="true">R' + (r ? r.r : "") + '</i><div><h2>' + title + "</h2><p>" + sub + "</p></div>" + cd + "</header>" : '<header><img src="' + f + '-800.webp" srcset="' + f + "-800.webp 800w, " + f + '-1600.webp 1600w" sizes="(max-width:640px) 94vw, 580px" width="1600" height="455" alt="' + alt + '"><div><h2>' + title + "</h2><p>" + sub + "</p></div>" + cd + "</header>";
    };
    if (!r) {
      var n = k === "d" ? "dog" : "horse", R = D.races.filter(function (x) { return x.k === k; }), left_ = R.filter(function (x) { return x.s > now() - 20; }).length, C = R.filter(function (x) { return x.res && x.q.length; }), w = C.filter(function (x) { return x.q[0].w; }).length, p = C.filter(function (x) { return x.q[0].p || x.q[0].w; }).length;
      return '<article class="rv-nx">' + head(left_ ? "Waiting for prices" : "All run for today", "").replace("<h2>" + title, "<h2>" + (k === "d" ? "Dog racing" : "Horse racing")) +
        (C.length ? '<div class="rv-end"><p><b>' + p + " of " + C.length + "</b>top picks placed</p><p><b>" + w + " of " + C.length + "</b>top picks won</p></div>" : '<p class="rv-done">' + (left_ ? "Chances show here once " + n + " prices settle." : "No " + n + " results today.") + "</p>") + "</article>";
    }
    return '<article class="rv-nx">' + head(esc(r.v) + " race " + r.r + ", " + time(r.s), '<div class="rv-cd"><span>' + (r.s <= now() ? "Jumping" : "Jumps in") + '</span><b data-rv-to="' + r.s + '">' + left(r.s) + "</b></div>") +
      '<div class="rv-lb"><span>Most likely in the first ' + r.pl + '</span><span>Chance</span><span>Fair price</span></div><ol>' +
      r.q.map(function (q) {
        return "<li>" + chip(k, q.b) + '<span class="rv-n">' + esc(q.n) + '</span><span class="rv-bar" aria-hidden="true"><i style="width:' + q.c + '%"></i></span><b class="rv-c">' + q.c + "%</b>" + fair(q.c) + "</li>";
      }).join("") + "</ol></article>";
  }
  function pair(c) {
    if (c === "b") return '<div class="rv-pair">' + card("d", upNext("d")[0], "Next dog race") + card("h", upNext("h")[0], "Next horse race") + "</div>";
    var q = upNext(c), n = c === "d" ? "dog" : "horse";
    return '<div class="rv-pair">' + card(c, q[0], "Next " + n + " race") + (q[1] ? card(c, q[1], "Then", true) : "") + "</div>";
  }

  /* ---- today's 10 best runners, by our own chance, never by result ---- */
  function best(list, f) {
    var q = [];
    D.races.forEach(function (r) { if (mine(r)) r.q.forEach(function (x) { if (x[f]) q.push({ r: r, x: x, o: x[f] }); }); });
    return q.sort(function (a, b) { return a.o - b.o; });
  }
  function id(r, x) { return r.k + "|" + r.v + "|" + r.r + "|" + x.b; }
  function mark(r, x) {
    if (x.w) return ["won", "Won"];
    if (x.p === 1) return ["pl", "Placed"];
    if (r.s > now() - 20) return ["up", soon(r.s)];
    return ["wait", now() - r.s > 5400 ? "No result" : "Result due"];
  }
  /* wins first (Ryan 11 Dec: "only show green"): a miss has no row, but the line beside the count says how many missed */
  function pct(v) { v = Math.round(v * 10) / 10; return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%"; }
  function total(t, v, x) { return '<p class="rv-tot">' + t + " <b>" + pct(v) + "</b> " + x + "</p>"; }
  function how(x) { return '<details class="rv-how"' + (open_ ? " open" : "") + "><summary>How this was worked out</summary>" + x + "</details>"; }
  function board() {
    var T = best(D, "o").slice(0, 10), ran = 0, hit = 0, ex = 0, t = D.test[FULL[code]];
    T.forEach(function (q) { if (q.x.p != null) { ran++; ex += q.x.c / 100; if (q.x.p) hit++; } });
    var one = function (q) {
      var m = mark(q.r, q.x), decided = !!(q.r.res || q.x.p != null);
      return '<li class="is-' + m[0] + '" data-k="' + esc(id(q.r, q.x)) + '"><button type="button" data-rv-race="' + esc(q.r.k + "|" + q.r.v + "|" + q.r.r) + '">' + chip(q.r.k, q.x.b) + '<span class="rv-n">' + esc(q.x.n) + "<small>" + esc(q.r.v) + " R" + q.r.r + (decided ? " · race decided" : ", " + q.x.c + "% chance") + "</small></span><em" + (m[0] === "up" ? ' data-rv-in="' + q.r.s + '"' : "") + ">" + m[1] + "</em></button></li>";
    }, won = T.filter(function (q) { return q.x.p; }), wait = T.filter(function (q) { return q.x.p == null; });
    return '<div class="rv-sc"><b>' + (ran ? hit + " of " + ran : T.length) + "</b><span>" + (ran ? "placed" + (wait.length ? " so far" : "") + (ran > hit ? ", " + (ran - hit) + " missed" : "") : D.races.length ? "top picks, none run yet" : "picks: no races loaded for today") + "</span></div>" +
      '<ol class="rv-best">' + won.concat(wait).map(one).join("") + "</ol>" +
      (t ? total("Overall:", t[3], "on paper, picks like these over " + t[0] + " days") : "") +
      how("<p>These are the 10 highest chances to place on a race day." + (ran ? " At these chances " + ex.toFixed(1) + " of the " + ran + " were expected to place." : "") + " The order moves with the prices, and each chance locks when its race starts, so a finished runner can still be passed. Only the ones that placed, or are still to run, are listed. The ones that missed still count.</p>" +
        (t ? "<p>Does it make money? Not yet. Over " + t[0] + " past days " + Math.round(t[1]) + "% of picks like these placed, but the prices are short: every $100 bet came back as $" + (100 + t[3]).toFixed(2) + ".</p>" : ""));
  }
  function top() { var T = best(D, "o").slice(0, 10); return '<section class="rv-top"><h2>' + (T.some(function (q) { return q.x.p; }) ? "Top 10 " + MANY[code] + (T.some(function (q) { return q.x.p == null; }) ? ": landed or still to run" : ": the ones that landed") : "Today’s top 10 " + MANY[code]) + "</h2>" + board() + "</section>"; }
  function wname(t) { return esc(t.w).replace(" (", " <small>").replace(/\)$/, "</small>"); }
  function fewer() { var f = D.fewer; return f ? "<p>Is fewer better? It loses less. Over 17 months, ways picking 2 a day lost $" + (-f["2"]).toFixed(2) + " per $100 bet. Ways picking 10 a day lost $" + (-f["10"]).toFixed(2) + ". The best 2-a-day way made $" + f.best2.toFixed(2) + ", but that is not proven yet.</p>" : ""; }
  function ways() {
    var L = D.green, mx = L.length ? 100 * L[0].u / L[0].b : 1, a = D.sum, n = innerWidth < 640 ? 10 : innerWidth < 1200 ? 5 : 6;
    return '<section class="rv-ways"><h2>Ways winning today</h2><p class="rv-sub">$1 place bets on paper, ways with 5 or more bets' + (code === "b" ? "" : ", dogs and horses together") + ", best first</p>" +
      (L.length ? "<ol>" + L.slice(0, n).map(function (t) {
        var v = 100 * t.u / t.b;
        return '<li><span class="rv-n">' + wname(t).replace("</small>", ", " + t.p + " of " + t.b + " placed</small>") + "</span><b>" + pct(v) + '</b><i aria-hidden="true"><u style="width:' + Math.max(2, 100 * v / mx).toFixed(1) + '%"></u></i></li>';
      }).join("") + "</ol>" : '<p class="rv-none">No way with 5 bets is in front ' + (a && a.bets ? "right now." : "yet. They show here as races finish.") + "</p>") +
      (a && a.bets ? total("All ways today:", 100 * a.units / a.bets, "on paper, " + a.bets + " bets") : a ? '<p class="rv-tot">All ways today: no finished bets yet</p>' : "") +
      how("<p>" + D.ways + " ways of picking run on paper every day. The total counts every finished bet of every way, in front or behind. One day is mostly luck.</p>" + fewer()) +
      (L.length ? '<button type="button" class="rv-all" data-rv-ways="1" aria-expanded="' + all + '">' + (all ? "Hide who they picked" : "Who each way picked") + "</button>" : "") + "</section>";
  }
  function past() {   /* one plain line instead of a column: how these same ways did on old races */
    var h = D.green.map(function (t) { return t.h; }).filter(function (v) { return v != null; }); if (!h.length) return "";
    var lo = Math.min.apply(0, h), hi = Math.max.apply(0, h);
    return '<p class="rv-tot">Past races, 17 months: every $100 bet on these ways made ' + (lo === hi ? "<b>" + money(lo) + "</b>" : "between <b>" + money(lo) + "</b> and <b>" + money(hi) + "</b>") + ". Trust that more than one day.</p>";
  }
  function full() {
    if (!all || !D.green.length) return "";
    var n = D.nightly || {};
    return '<section class="rv-full"><h2>Who each way picked</h2><p class="rv-sub">The ones that placed, and any still to run. “Placed” counts every pick.</p>' +
      '<table><thead><tr><th scope="col">What it picks</th><th scope="col">Placed</th><th scope="col">Today</th></tr></thead><tbody>' +
      D.green.map(function (t) {
        return '<tr><th scope="row">' + wname(t) + '<span class="rv-who">' + t.n.filter(function (q) { return q[1] !== false; }).map(function (q) { return '<i class="' + (q[1] ? "y" : "") + '">' + esc(q[0]) + (q[1] ? " ✓" : "") + "</i>"; }).join("") + "</span></th><td>" + t.p + " of " + t.b + '</td><td><b class="up">' + money(t.u) + "</b></td></tr>";
      }).join("") + "</tbody></table>" + past() +
      '<p class="rv-sub"><b>Better, never worse.</b> 3 changes are tried on paper each night. One only takes over once it beats the old way on live races, and the old way comes back if it slips. ' +
      (n.nights ? n.nights + (n.nights === 1 ? " night" : " nights") + " so far: " + n.trying + " on trial, " + n.took_over + " took over, " + n.went_back + " went back, " + n.no_good + " thrown out." : "The first night is tonight.") + "</p></section>";
  }

  /* ---- what is next at each track ---- */
  function tracks() {
    var M = {}, t = now() - 20;
    D.races.forEach(function (r) { if (!mine(r)) return; var m = M[r.k + r.v] = M[r.k + r.v] || { v: r.v, k: r.k, n: 0, left: 0, r: null, done: 0, hit: 0 }; m.n++; if (r.res && r.q.length) { m.done++; if (r.q[0].p || r.q[0].w) m.hit++; } if (r.s > t) { m.left++; if (!m.r) m.r = r; } });
    return Object.keys(M).map(function (k) { return M[k]; }).sort(function (a, b) { return (a.r ? a.r.s : 9e9) - (b.r ? b.r.s : 9e9) || b.hit / (b.done || 1) - a.hit / (a.done || 1) || b.done - a.done; });
  }
  function tcard() {
    var T = tracks(), L = T.slice(0, innerWidth < 640 ? 4 : 6), run = T.filter(function (m) { return m.left; }).length;
    return '<section class="rv-tk" aria-label="' + (run ? "Next at each track" : "How each track went") + '"><h2>' + (run ? "Next at each track" : "How each track went") + '</h2><p class="rv-nt rv-nt1">' + (run ? run + " of " + T.length + " meetings still racing. Tap one for its races." : "How often our top pick placed, best first. Tap one for its results.") + "</p><ul>" +
      L.map(function (m) {
        return '<li><button type="button" data-rv-trk="' + esc(m.k + "|" + m.v) + '"><span class="rv-n">' + esc(m.v) + "<small>" + (m.k === "d" ? "Dogs" : "Horses") + ", " + (m.left ? m.left + " of " + m.n + " to run" : m.n + " races run") + "</small></span>" +
          (m.r ? "<span>R" + m.r.r + '</span><em data-rv-in="' + m.r.s + '">' + soon(m.r.s) + "</em>" : '<span></span><em class="is-due">' + (m.done ? m.hit + " of " + m.done : "No result") + "</em>") + "</button></li>";
      }).join("") + "</ul></section>";
  }

  /* ---- every race ---- */
  function state(r) {
    if (r.why) return r.s > now() - 20 ? ["", ""] : ["wait", "Run"];
    if (r.res) { var q = r.q[0]; return q.w ? ["won", "Won"] : q.p ? ["pl", "Placed"] : ["", ""]; }
    return r.s > now() - 20 ? ["", ""] : ["wait", now() - r.s > 5400 ? "No result" : "Result due"];
  }
  function row(r, T) {
    var s = state(r);
    return '<li class="rv-r' + (s[0] ? " is-" + s[0] : "") + '" data-r="' + esc(r.k + "|" + r.v + "|" + r.r) + '"><div class="rv-w"><b>' + time(r.s) + "</b><span>" + esc(r.v) + " R" + r.r + (code === "b" ? (r.k === "d" ? ", dogs" : ", horses") : "") + "</span>" + (s[1] ? "<em>" + s[1] + "</em>" : "") + "</div>" +
      (r.why ? "<p>" + (r.why === "few" ? "No prediction. Fewer than 5 runners, too few to rate fairly." : r.why === "wait" ? (r.s > now() - 20 ? "Waiting for prices before we rate it." : "No prediction. No steady prices before the start.") : "Ran before today’s predictions began at " + time(D.from) + ".") + "</p>" :
      (r.res ? '<p class="rv-decided">Race decided — pre-race odds hidden.</p>' : "") +
      "<ol>" + r.q.map(function (q) { var n = T[id(r, q)]; return '<li class="' + (q.p === 1 ? "hit" : "") + '">' + chip(r.k, q.b) + '<span class="rv-n">' + esc(q.n) + (n ? '<i class="rv-t10">Top 10</i>' : "") + (q.p === 1 ? "<small>" + (q.w ? "won" : "placed") + "</small>" : "") + "</span>" + (r.res ? "" : '<b class="rv-c">' + q.c + "%</b>" + fair(q.c)) + "</li>"; }).join("") + "</ol>") + "</li>";
  }
  function list() {
    var R = D.races.filter(mine), N = {}, T = {}, t = now() - 20, W = window.innerWidth;
    best(D, "o").slice(0, 10).forEach(function (q) { T[id(q.r, q.x)] = 1; });
    R.forEach(function (r) { N[r.v] = (N[r.v] || 0) + 1; });
    if (track && !N[track]) track = "";
    var S = R.filter(function (r) { return !track || r.v === track; }), up = S.filter(function (r) { return r.s > t; }), old = S.filter(function (r) { return r.s <= t; }).reverse(),
      ran = old.filter(function (r) { return r.res && r.q.length; }), hit = ran.filter(function (r) { return r.q[0].p || r.q[0].w; }).length;
    if (!up.length) show = "old"; else if (!old.length) show = "up";
    var L = show === "up" ? up : old, per = W < 640 ? 5 : 6, n = Math.max(1, Math.ceil(L.length / per));
    if (want) { L.forEach(function (r, i) { if (r.k + "|" + r.v + "|" + r.r === want) pg = Math.floor(i / per); }); want = ""; }      // open on the page that holds the race you tapped
    pg = Math.min(pg, n - 1);
    var b = function (k, x, c) { return '<button type="button" data-rv-show="' + k + '" aria-pressed="' + (show === k) + '"' + (c ? "" : " disabled") + ">" + x + " <span>" + c + "</span></button>"; };
    return '<section class="rv-list"><div class="rv-th"><h2>Every ' + ONE[code] + " today</h2><p>The three most likely to place in each race, their chance, and the fair place price for it." +
      (ran.length ? " Our top pick placed in " + hit + " of " + ran.length + " " + (up.length ? "so far." : "today.") : "") + "</p></div>" +
      '<div class="rv-fl"><div class="rv-sh">' + b("up", "Still to run", up.length) + b("old", "Already run", old.length) + '</div><label class="rv-tr">Track <select data-rv-track><option value="">All ' + Object.keys(N).length + " tracks</option>" + Object.keys(N).sort().map(function (v) { return '<option value="' + esc(v) + '"' + (v === track ? " selected" : "") + ">" + esc(v) + " (" + N[v] + ")</option>"; }).join("") + "</select></label></div>" +
      '<ul class="rv-g">' + L.slice(pg * per, pg * per + per).map(function (r) { return row(r, T); }).join("") + "</ul>" +
      '<nav class="rv-pg" aria-label="More races">' + (n > 1 ? '<button type="button" data-rv-pg="-1"' + (pg ? "" : " disabled") + ">Back</button><span>" + (pg * per + 1) + " to " + Math.min(L.length, pg * per + per) + " of " + L.length + '</span><button type="button" data-rv-pg="1"' + (pg < n - 1 ? "" : " disabled") + ">More races</button>" : "") + "</nav></section>";
  }
  function page() {
    var b = function (k, t) { var n = D.races.filter(function (r) { return k === "b" || r.k === k; }).length; return '<button type="button" role="tab" aria-selected="' + (code === k) + '" data-rv-code="' + k + '">' + t + " <span>" + n + "</span></button>"; };
    return '<div class="rv"><div class="rv-hd"><div class="rv-in"><div class="rv-tt"><h1>Races today</h1><div class="rv-sw" role="tablist" aria-label="Dogs, horses or both">' + b("b", "Both") + b("d", "Dogs") + b("h", "Horses") + '</div><button type="button" class="rv-dt" data-rv-data="1">Charts<span> and full data</span></button></div>' + pair(code) +
      '</div></div><div class="rv-in rv-bd">' + (innerWidth < 640 ? '<div class="rv-seg rv-sh"><button type="button" data-rv-seg="r" aria-pressed="' + (seg === "r") + '">Top 10 runners</button><button type="button" data-rv-seg="w" aria-pressed="' + (seg === "w") + '">Top 10 ways</button></div>' : "") + '<div class="rv-two rv-on-' + seg + '">' + top() + '<div class="rv-rt">' + ways() + (D.green.length < 4 ? tcard() : "") + "</div></div>" + full() + (D.green.length < 4 ? "" : tcard()) + list() + '<p class="rv-ft">Paper only, not betting advice. Chance is how often a runner like this places, worked out from prices about a minute or more before the jump. Updated ' + time(D.updated) + ". Photos: Nancy W Beach (CC BY-SA 3.0), Paul Kehrer (CC BY 2.0), cropped.</p></div></div>";
  }

  /* ---- drawing ---- */
  function route() { if (!document.querySelector("#page")) return ""; return document.querySelector("#page .g-hero.desk") ? "today" : /^#races/.test(location.hash) ? "races" : ""; }
  function pill(r) {
    var m = document.querySelector("#mkt"), f = document.querySelector("#fresh"), on = !!D, a = D ? Math.max(0, Math.round((now() - D.updated) / 60)) : 0, n, x;
    document.documentElement.classList.toggle("rv-pill", !!on);
    if (!on || !m || !f) return;
    var A = m.querySelector(".rv-p1") || m.appendChild(Object.assign(document.createElement("span"), { className: "rv-p1" })), B = document.querySelector(".rv-p2") || f.insertAdjacentElement("afterend", Object.assign(document.createElement("span"), { className: "fresh rv-p2" }));
    n = D.races.filter(function (q) { return q.s > now() - 20; })[0];
    x = !D.races.length ? "No races loaded" : !n ? "Racing done for today" : n.s <= now() ? "Racing live · jumping now" : "Racing live · next jump in " + Math.ceil((n.s - now()) / 60) + " min";
    if (innerWidth < 1100) x = n ? "Racing live" : D.races.length ? "Racing done" : "No races";
    if (innerWidth < 700) x = n ? "Live" : D.races.length ? "Done" : "No races";
    if (n && a > 10) x = (innerWidth < 700 ? "" : "Race data ") + (a < 90 ? a + (innerWidth < 700 ? "m old" : " min old") : Math.round(a / 60) + " h old");   // sent about every minute on race days: past 10 minutes it is late, so show its age and never call it live
    if (A.textContent !== x) A.textContent = x;
    x = a < 2 ? "Updated just now" : a < 90 ? "Updated " + a + " min ago" : "Updated " + Math.round(a / 60) + " h ago";
    if (B.textContent !== x) B.textContent = x;
  }
  function rects() { var o = {}; document.querySelectorAll(".rv-best li").forEach(function (e) { o[e.dataset.k] = e.getBoundingClientRect().top; }); return o; }
  function slide(o) {
    if (calm || !Object.keys(o).length) return;
    document.querySelectorAll(".rv-best li").forEach(function (e) {
      var a = o[e.dataset.k], b = e.getBoundingClientRect().top;
      if (a == null) e.animate([{ opacity: 0, transform: "translateX(-24px)" }, { opacity: 1, transform: "none" }], { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" });
      else if (Math.abs(a - b) > 2) { e.style.zIndex = 1; e.animate([{ transform: "translateY(" + (a - b) + "px)" }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" }); }
    });
  }
  function draw(force) {
    if (!D) {
      var w = !dead && route() === "races", h = document.querySelector(".rv-wait"); document.documentElement.classList.toggle("rv-on", w);
      if (w && !h) document.querySelector("#page").insertAdjacentHTML("afterbegin", '<div class="rv rv-wait" role="status"><div class="rv-in"><h1>Races today</h1><p>Getting today’s races</p></div></div>'); else if (!w && h) h.remove();
      return;
    }
    var P = document.querySelector("#page"), r = route(), old = document.querySelector(".rv");
    if (r !== "races") data = false;
    document.documentElement.classList.toggle("rv-on", r === "races" && !data);
    if (r === "races" && data) {
      if (old && old.classList.contains("rv-back") && old.parentElement === P) return; if (old) old.remove();
      P.insertAdjacentHTML("afterbegin", '<div class="rv rv-back"><div class="rv-in"><button type="button" data-rv-data="">Back to every race</button></div></div>');
    } else if (r === "races") {
      if (old && !force && old.parentElement === P && !old.classList.contains("rv-home") && !old.classList.contains("rv-back")) return;
      var y = window.scrollY, o = force === "feed" ? rects() : {}; if (old) old.remove();
      P.insertAdjacentHTML("afterbegin", page()); if (force) window.scrollTo(0, y); slide(o);
    } else if (r === "today") {
      var t = document.querySelector("#page .g-trust");
      if (!t || (old && !force)) return; if (old) old.remove();
      t.insertAdjacentHTML("beforebegin", '<div class="rv rv-home"><div class="rv-in"><div class="rv-tt"><h2>Next up to race</h2><button type="button" data-go="races">Top 10 and every race</button></div>' + pair("b") + "</div></div>");
    } else if (old) old.remove();
    pill(r);
  }
  function tick() {
    if (!D) return;
    var j = false;
    document.querySelectorAll("[data-rv-to]").forEach(function (b) { var s = +b.getAttribute("data-rv-to"); b.textContent = left(s); if (s <= now()) b.previousElementSibling.textContent = "Jumping"; if (now() - 20 > s) j = true; });
    document.querySelectorAll("[data-rv-in]").forEach(function (b) { var s = +b.getAttribute("data-rv-in"), x = soon(s); if (b.textContent !== x) b.textContent = x; if (now() - 20 > s) j = true; });
    pill(route());
    if (j) draw("feed");
  }
  /* feed (tools/race_feed.py) -> the short names used above */
  function short(j) {
    return { updated: j.updated, from: j.from, ways: j.ways, wasAt: j.was_at, test: j.best_test || {}, nightly: j.nightly,
      fewer: j.fewer, sum: j.all_today,
      green: (j.green || j.top10.filter(function (t) { return t.units > 0 && t.bets >= 5; }).sort(function (a, b) { return b.units / b.bets - a.units / a.bets; })).map(function (t) { return { w: t.way, h: t.test_per_100, b: t.bets, p: t.placed, u: t.units, n: t.names || [] }; }),
      races: j.races.map(function (r) { return { k: r.code[0], v: r.track, r: r.race, s: r.start, pl: r.places, res: r.result, why: r.why, q: r.picks.map(function (q) { return { b: q.no, n: q.name, c: q.chance, w: q.won, p: q.placed == null ? null : q.placed ? 1 : 0, o: q.rank, ow: q.was }; }) }; }) };
  }
  function get(u) { return fetch(u + (u === LIVE ? "?t=" + Math.floor(now() / 60) : ""), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function load() {
    Promise.all([get("races_today.json"), LIVE ? get(LIVE) : null]).then(function (q) {
      var j = q.filter(function (x) { return x && x.races && x.best_test; }).sort(function (a, b) { return b.updated - a.updated; })[0];
      if (LIVE && window.caches) caches.keys().then(function (K) { K.forEach(function (k) { caches.open(k).then(function (c) { c.keys().then(function (R) {       // keep one stored copy of the live numbers, not one a minute
        R.filter(function (r) { return r.url.indexOf(LIVE + "?t=") === 0; }).slice(0, -1).forEach(function (r) { c.delete(r); }); }); }); }); }).catch(function () {});
      if (j && (!D || j.updated !== D.updated)) { D = short(j); draw("feed"); }
      else if (!D) { dead = true; draw(); }          // no feed: the old page shows as before
    });
  }
  function toList() { var l = document.querySelector(".rv-list"); if (l) window.scrollTo({ top: l.getBoundingClientRect().top + window.scrollY - 120, behavior: calm ? "auto" : "smooth" }); }
  function only(v, k) { track = v; pg = 0; if (code !== "b" && code !== k) code = k; show = D.races.some(function (r) { return r.v === v && r.s > now() - 20; }) ? "up" : "old"; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rv-code],[data-rv-show],[data-rv-pg],[data-rv-data],[data-rv-race],[data-rv-ways],[data-rv-trk],[data-rv-seg]"); if (!b) return;
    var A = function (n) { return b.getAttribute(n); }, again;
    if (b.hasAttribute("data-rv-data")) { data = !!A("data-rv-data"); draw(true); window.scrollTo(0, 0); return; }
    if (A("data-rv-trk")) { only(A("data-rv-trk").slice(2), A("data-rv-trk")[0]); draw(true); toList(); return; }
    if (A("data-rv-race")) {
      var q = A("data-rv-race").split("|"), r = D.races.filter(function (x) { return x.k === q[0] && x.v === q[1] && x.r === +q[2]; })[0];
      only(q[1], q[0]); show = r.s > now() - 20 ? "up" : "old"; want = A("data-rv-race"); draw(true); toList();
      var t = [].filter.call(document.querySelectorAll(".rv-r"), function (x) { return x.dataset.r === A("data-rv-race"); })[0]; if (t) { t.classList.add("rv-hi"); if (t.getBoundingClientRect().bottom > innerHeight - 80) t.scrollIntoView({ block: "center", behavior: "instant" }); } return;
    }
    if (A("data-rv-code")) { code = A("data-rv-code"); track = ""; pg = 0; show = "up"; again = '[data-rv-code="' + code + '"]'; try { localStorage.setItem("te-rv-code2", code); } catch (x) {} }
    if (A("data-rv-seg")) { seg = A("data-rv-seg"); if (seg === "r") all = false; again = '[data-rv-seg="' + seg + '"]'; }
    if (A("data-rv-ways")) { all = !all; draw(true); var u = document.querySelector(all ? ".rv-full" : ".rv-ways"); if (u) window.scrollTo({ top: u.getBoundingClientRect().top + window.scrollY - 130, behavior: calm ? "auto" : "smooth" }); return; }
    if (A("data-rv-show")) { show = A("data-rv-show"); pg = 0; again = '[data-rv-show="' + show + '"]'; }
    if (A("data-rv-pg")) { pg = Math.max(0, pg + +A("data-rv-pg")); again = '[data-rv-pg="' + A("data-rv-pg") + '"]'; }
    draw(true); var f = document.querySelector(again); if (f) f.focus({ preventScroll: true });
    if (A("data-rv-pg")) { var l = document.querySelector(".rv-list"); if (l && l.getBoundingClientRect().top < 100) window.scrollTo(0, l.getBoundingClientRect().top + window.scrollY - 120); }
  });
  /* paper bet form: say what is missing instead of doing nothing */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("#mbAdd"); if (!b) return;
    var h = b.closest("details"), was = h && h.textContent;
    setTimeout(function () {
      if (!document.contains(b) || !h || h.textContent !== was) return;
      var m = document.getElementById("rv-mbmsg"); if (!m) { m = document.createElement("p"); m.id = "rv-mbmsg"; m.setAttribute("role", "status"); m.style.cssText = "margin:8px 0 0;font-size:16px"; b.parentNode.insertAdjacentElement("afterend", m); }
      m.textContent = "Pick a race or type one first, then log it.";
    }, 250);
  }, true);
  document.addEventListener("toggle", function (e) { if (e.target.matches && e.target.matches(".rv-how")) open_ = e.target.open; }, true);      // stays open when new numbers arrive
  document.addEventListener("change", function (e) { if (e.target.matches("[data-rv-track]")) { track = e.target.value; pg = 0; draw(true); var s = document.querySelector("[data-rv-track]"); if (s) s.focus({ preventScroll: true }); } });
  new MutationObserver(function () { draw(); }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("hashchange", function () { draw(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
  setInterval(tick, 1000); setInterval(load, 2 * 60 * 1000); load();
})();
