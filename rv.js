/* Race view: the next races with a live countdown, today's 10 best dogs and horses by pre-race chance
   (1 to 10, wins and misses together), what is next at each track, and every race with our three most likely placers.
   Every result comes from TEStats (the one formatter). */
(function () {
  "use strict";
  var D = null, code = "b", track = "", show = "up", pg = 0, data = false, all = false, seg = "r", dead = false, open_ = false, want = "";
  var LIVE = /github\.io$/.test(location.hostname) ? "https://raw.githubusercontent.com/Zeus4127/racing-app/live/races_today.json" : "";
  try { code = { d: "d", h: "h" }[localStorage.getItem("te-rv-code2")] || "b"; } catch (e) {}
  var ONE = { b: "race", d: "dog race", h: "horse race" }, MANY = { b: "dogs and horses", d: "dogs", h: "horses" }, FULL = { b: "both", d: "dogs", h: "horses" };
  var calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  function TS() { return window.TEStats; }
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
  function fair(c) { return '<span class="rv-f">' + TS().price(100 / Math.max(c, 1)) + "</span>"; }
  function est(c) { return TS().estimate(c); }
  function fmtRet(roi, n, opts) { return TS().formatReturn(roi, n, opts); }
  function mine(r) { return code === "b" || r.k === code; }
  function upNext(k) { var t = now() - 20; return D.races.filter(function (r) { return r.k === k && r.s > t && r.q.length; }); }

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
    return '<article class="rv-nx">' + head(esc(r.v) + " race " + r.r + ", " + time(r.s) + " " + TS().paperBadge(), '<div class="rv-cd"><span>' + (r.s <= now() ? "Jumping" : "Jumps in") + '</span><b data-rv-to="' + r.s + '">' + left(r.s) + "</b></div>") +
      '<div class="rv-lb"><span>Most likely in the first ' + r.pl + '</span><span>Chance</span><span>Fair price</span></div><ol>' +
      r.q.map(function (q) {
        return "<li>" + chip(k, q.b) + '<span class="rv-n">' + esc(q.n) + '</span><span class="rv-bar" aria-hidden="true"><i style="width:' + q.c + '%"></i></span><b class="rv-c">' + est(q.c) + "</b>" + fair(q.c) + "</li>";
      }).join("") + "</ol></article>";
  }
  function pair(c) {
    if (c === "b") return '<div class="rv-pair">' + card("d", upNext("d")[0], "Next dog race") + card("h", upNext("h")[0], "Next horse race") + "</div>";
    var q = upNext(c), n = c === "d" ? "dog" : "horse";
    return '<div class="rv-pair">' + card(c, q[0], "Next " + n + " race") + (q[1] ? card(c, q[1], "Then", true) : "") + "</div>";
  }

  function best(list, f) {
    var q = [];
    D.races.forEach(function (r) { if (mine(r)) r.q.forEach(function (x) { if (x[f]) q.push({ r: r, x: x, o: x[f] }); }); });
    return q.sort(function (a, b) { return a.o - b.o; });
  }
  function id(r, x) { return r.k + "|" + r.v + "|" + r.r + "|" + x.b; }
  function mark(r, x) {
    if (x.w) return ["won", "Won"];
    if (x.p === 1) return ["pl", "Placed"];
    if (x.p === 0) return ["ms", "Missed"];
    if (r.s > now() - 20) return ["up", soon(r.s)];
    return ["wait", now() - r.s > 5400 ? "No result" : "Result due"];
  }
  function total(t, rObj, x) {
    return '<p class="rv-tot">' + t + ' <b class="' + rObj.cls + '">' + esc(rObj.tooSmall ? rObj.text : rObj.text) + "</b> " + x + "</p>";
  }
  function how(x) { return '<details class="rv-how"' + (open_ ? " open" : "") + "><summary>How this was worked out</summary>" + x + "</details>"; }
  function board() {
    var T = best(D, "o").slice(0, 10), ran = 0, hit = 0, ex = 0, t = D.test[FULL[code]];
    T.forEach(function (q) { if (q.x.p != null) { ran++; ex += q.x.c / 100; if (q.x.p) hit++; } });
    var one = function (q) {
      var m = mark(q.r, q.x), decided = !!(q.r.res || q.x.p != null);
      return '<li class="is-' + m[0] + '" data-k="' + esc(id(q.r, q.x)) + '"><button type="button" data-rv-race="' + esc(q.r.k + "|" + q.r.v + "|" + q.r.r) + '">' + chip(q.r.k, q.x.b) + '<span class="rv-n">' + esc(q.x.n) + "<small>" + esc(q.r.v) + " R" + q.r.r + (decided ? " · race decided" : ", " + est(q.x.c) + " chance") + "</small></span><em" + (m[0] === "up" ? ' data-rv-in="' + q.r.s + '"' : "") + ">" + m[1] + "</em></button></li>";
    };
    var wait = T.filter(function (q) { return q.x.p == null; });
    /* Keep exact pre-race chance rank order T (1 to 10) — NEVER winner-first */
    return '<div class="rv-sc"><b>' + (ran ? hit + " of " + ran : T.length) + "</b><span>" + (ran ? "placed" + (wait.length ? " so far" : "") + (ran > hit ? ", " + (ran - hit) + " missed" : "") : D.races.length ? "top picks, none run yet" : "picks: no races loaded for today") + "</span></div>" +
      '<p class="rv-sub">Highest pre-race place chance first, 1 to 10. Landed, missed and still to run are listed together.</p>' +
      '<ol class="rv-best">' + T.map(one).join("") + "</ol>" +
      (t ? '<p class="rv-tot">Past test of picks like these: ' + t[0] + " days. The feed does not say how many bets that was, so no return is shown.</p>" : "") +
      how("<p>These are the 10 highest chances to place on a race day, in that order." + (ran ? " Going by those chances, about " + Math.round(ex) + " of the " + ran + " run so far were expected to place." : "") + " Being likely to place is not the same as making money: the prices are short.</p>");
  }
  function top() { return '<section class="rv-top"><div class="rv-top-hd"><h2>Today’s top 10 ' + MANY[code] + " (hits &amp; misses)</h2>" + TS().paperBadge() + "</div>" + board() + "</section>"; }
  function wname(t) { return esc(t.w).replace(" (", " <small>").replace(/\)$/, "</small>"); }
  function ways() {
    /* Order neutrally by settled count b descending, then name A–Z */
    var L = D.green.slice().sort(function (a, b) { return (b.b || 0) - (a.b || 0) || String(a.w || "").localeCompare(String(b.w || "")); });
    var a = D.sum, n = innerWidth < 640 ? 10 : innerWidth < 1200 ? 5 : 6;
    var allRet = a && a.bets ? fmtRet(100 * a.units / a.bets, a.bets) : null;
    var mx = Math.max.apply(null, [1].concat(L.map(function (t) { var r = fmtRet(t.b ? 100 * t.u / t.b : null, t.b); return r.ok ? Math.abs(r.roi) : 0; })));
    return '<section class="rv-ways"><h2>Today’s ways tracked (' + esc(D.ways || "not stated") + ' in all)</h2>' +
      (a && a.bets && allRet ? total("Every way today, ahead or behind:", allRet, "on paper from " + TS().countWords(a.bets) + ", " + esc(TS().say("money", a.units, a.bets, 2, true))) : a ? '<p class="rv-tot">All ways today: no finished bets yet</p>' : "") +
      '<p class="rv-sub">The feed only lists ways that are ahead today with 5 or more bets, so the losing ones are not named here' + (code === "b" ? "" : ", dogs and horses together") + ". Most bets first. The total above counts them all.</p>" +
      (L.length ? "<ol>" + L.slice(0, n).map(function (t) {
        var r = fmtRet(t.b ? 100 * t.u / t.b : null, t.b);
        return '<li><span class="rv-n">' + wname(t).replace("</small>", ", " + t.p + " of " + t.b + " placed</small>") + '</span><b class="' + r.cls + '">' + esc(r.tooSmall ? "not enough data" : r.text) + '</b>' + (r.ok ? '<i aria-hidden="true"><u style="width:' + Math.max(2, 100 * Math.abs(r.roi) / mx).toFixed(1) + '%"></u></i>' : '') + '</li>';
      }).join("") + "</ol>" : '<p class="rv-none">No way with 5 bets is in front ' + (a && a.bets ? "right now." : "yet. They show here as races finish.") + "</p>") +
      how("<p>" + D.ways + " ways of picking run on paper every day. The total counts every finished bet of every way, in front or behind. One day is mostly luck.</p>") +
      (L.length ? '<button type="button" class="rv-all" data-rv-ways="1" aria-expanded="' + all + '">' + (all ? "Hide who they picked" : "Who each way picked (" + L.length + " listed)") + "</button>" : "") + "</section>";
  }
  function full() {
    if (!all || !D.green.length) return "";
    var n = D.nightly || {};
    return '<section class="rv-full"><h2>Who each way picked</h2><p class="rv-sub">The ways the feed lists today, most bets first. ✓ landed, ✕ missed, no mark still to run.</p>' +
      '<table><thead><tr><th scope="col">What it picks</th><th scope="col">Placed</th><th scope="col">Today ($1 paper)</th></tr></thead><tbody>' +
      D.green.slice().sort(function (a, b) { return (b.b || 0) - (a.b || 0) || String(a.w || "").localeCompare(String(b.w || "")); }).map(function (t) {
        return '<tr><th scope="row">' + wname(t) + '<span class="rv-who">' + t.n.map(function (q) {
          var cls = q[1] === true ? "y" : q[1] === false ? "n" : "";
          var markTxt = q[1] === true ? " ✓" : q[1] === false ? " ✕" : "";
          return '<i class="' + cls + '">' + esc(q[0]) + markTxt + "</i>";
        }).join("") + "</span></th><td>" + t.p + " of " + t.b + '</td><td>' + TS().show("money", t.u, t.b, 2, true) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<p class="rv-sub"><b>Nightly trial ledger:</b> ' +
      (n.nights ? n.nights + (n.nights === 1 ? " night" : " nights") + " so far: " + n.trying + " on trial, " + n.took_over + " took over, " + n.went_back + " went back, " + n.no_good + " thrown out." : "Not stated.") + "</p></section>";
  }

  function tracks() {
    var M = {}, t = now() - 20;
    D.races.forEach(function (r) { if (!mine(r)) return; var m = M[r.k + r.v] = M[r.k + r.v] || { v: r.v, k: r.k, n: 0, left: 0, r: null, done: 0, hit: 0 }; m.n++; if (r.res && r.q.length) { m.done++; if (r.q[0].p || r.q[0].w) m.hit++; } if (r.s > t) { m.left++; if (!m.r) m.r = r; } });
    /* Neutral order: next jump time, then track name A–Z (not winner-first) */
    return Object.keys(M).map(function (k) { return M[k]; }).sort(function (a, b) { return (a.r ? a.r.s : 9e9) - (b.r ? b.r.s : 9e9) || b.done - a.done || String(a.v).localeCompare(String(b.v)); });
  }
  function tcard() {
    var T = tracks(), L = T.slice(0, innerWidth < 640 ? 4 : 6), run = T.filter(function (m) { return m.left; }).length;
    return '<section class="rv-tk" aria-label="' + (run ? "Next at each track" : "How each track went") + '"><h2>' + (run ? "Next at each track" : "How each track went") + '</h2><p class="rv-nt rv-nt1">' + (run ? run + " of " + T.length + " meetings still racing (ordered by next jump). Tap one for its races." : "Ordered by races completed (most races first). Tap one for its results.") + "</p><ul>" +
      L.map(function (m) {
        return '<li><button type="button" data-rv-trk="' + esc(m.k + "|" + m.v) + '"><span class="rv-n">' + esc(m.v) + "<small>" + (m.k === "d" ? "Dogs" : "Horses") + ", " + (m.left ? m.left + " of " + m.n + " to run" : m.n + " races run") + "</small></span>" +
          (m.r ? "<span>R" + m.r.r + '</span><em data-rv-in="' + m.r.s + '">' + soon(m.r.s) + "</em>" : '<span></span><em class="is-due">' + (m.done ? m.hit + " of " + m.done : "No result") + "</em>") + "</button></li>";
      }).join("") + "</ul></section>";
  }

  function state(r) {
    if (r.why) return r.s > now() - 20 ? ["", ""] : ["wait", "Run"];
    if (r.res) { var q = r.q[0]; return q.w ? ["won", "Won"] : q.p ? ["pl", "Placed"] : ["", ""]; }
    return r.s > now() - 20 ? ["", ""] : ["wait", now() - r.s > 5400 ? "No result" : "Result due"];
  }
  function row(r, T) {
    var s = state(r);
    var isPreRace = !r.res && !r.why && r.s > now() - 20;
    return '<li class="rv-r' + (s[0] ? " is-" + s[0] : "") + '" data-r="' + esc(r.k + "|" + r.v + "|" + r.r) + '"><div class="rv-w"><b>' + time(r.s) + "</b><span>" + esc(r.v) + " R" + r.r + (code === "b" ? (r.k === "d" ? ", dogs" : ", horses") : "") + "</span>" + (isPreRace ? TS().paperBadge() : "") + (s[1] ? "<em>" + s[1] + "</em>" : "") + "</div>" +
      (r.why ? "<p>" + (r.why === "few" ? "No prediction. Fewer than 5 runners, too few to rate fairly." : r.why === "wait" ? (r.s > now() - 20 ? "Waiting for prices before we rate it." : "No prediction. No steady prices before the start.") : "Ran before today’s predictions began at " + time(D.from) + ".") + "</p>" :
      (r.res ? '<p class="rv-decided">Race decided — pre-race odds hidden.</p>' : "") +
      "<ol>" + r.q.map(function (q) { var n = T[id(r, q)]; return '<li class="' + (q.p === 1 ? "hit" : "") + '">' + chip(r.k, q.b) + '<span class="rv-n">' + esc(q.n) + (n ? '<i class="rv-t10">Top 10</i>' : "") + (q.p === 1 ? "<small>" + (q.w ? "won" : "placed") + "</small>" : "") + "</span>" + (r.res ? "" : '<b class="rv-c">' + est(q.c) + "</b>" + fair(q.c)) + "</li>"; }).join("") + "</ol>") + "</li>";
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
    if (want) { L.forEach(function (r, i) { if (r.k + "|" + r.v + "|" + r.r === want) pg = Math.floor(i / per); }); want = ""; }
    pg = Math.min(pg, n - 1);
    var b = function (k, x, c) { return '<button type="button" data-rv-show="' + k + '" aria-pressed="' + (show === k) + '"' + (c ? "" : " disabled") + ">" + x + " <span>" + c + "</span></button>"; };
    return '<section class="rv-list"><div class="rv-th"><div class="rv-top-hd"><h2>Every ' + ONE[code] + " today</h2>" + (up.length ? TS().paperBadge() : "") + "</div><p>The three most likely to place in each race, their chance, and the fair place price for it." +
      (ran.length ? " Our top pick placed in " + hit + " of " + ran.length + " " + (up.length ? "so far." : "today.") : "") + "</p></div>" +
      '<div class="rv-fl"><div class="rv-sh">' + b("up", "Still to run", up.length) + b("old", "Already run", old.length) + '</div><label class="rv-tr">Track <select data-rv-track><option value="">All ' + Object.keys(N).length + " tracks</option>" + Object.keys(N).sort().map(function (v) { return '<option value="' + esc(v) + '"' + (v === track ? " selected" : "") + ">" + esc(v) + " (" + N[v] + ")</option>"; }).join("") + "</select></label></div>" +
      '<ul class="rv-g">' + L.slice(pg * per, pg * per + per).map(function (r) { return row(r, T); }).join("") + "</ul>" +
      '<nav class="rv-pg" aria-label="More races">' + (n > 1 ? '<button type="button" data-rv-pg="-1"' + (pg ? "" : " disabled") + ">Back</button><span>" + (pg * per + 1) + " to " + Math.min(L.length, pg * per + per) + " of " + L.length + '</span><button type="button" data-rv-pg="1"' + (pg < n - 1 ? "" : " disabled") + ">More races</button>" : "") + "</nav></section>";
  }
  function page() {
    var b = function (k, t) { var n = D.races.filter(function (r) { return k === "b" || r.k === k; }).length; return '<button type="button" role="tab" aria-selected="' + (code === k) + '" data-rv-code="' + k + '">' + t + " <span>" + n + "</span></button>"; };
    return '<div class="rv"><div class="rv-hd"><div class="rv-in"><div class="rv-tt"><h1>Races today</h1><div class="rv-sw" role="tablist" aria-label="Dogs, horses or both">' + b("b", "Both") + b("d", "Dogs") + b("h", "Horses") + '</div><button type="button" class="rv-dt" data-rv-data="1">Charts<span> and full data</span></button></div>' + pair(code) +
      '</div></div><div class="rv-in rv-bd">' + (innerWidth < 640 ? '<div class="rv-seg rv-sh"><button type="button" data-rv-seg="r" aria-pressed="' + (seg === "r") + '">Top 10 runners</button><button type="button" data-rv-seg="w" aria-pressed="' + (seg === "w") + '">Today’s ways</button></div>' : "") + '<div class="rv-two rv-on-' + seg + '">' + top() + '<div class="rv-rt">' + ways() + (D.green.length < 4 ? tcard() : "") + "</div></div>" + full() + (D.green.length < 4 ? "" : tcard()) + list() + '<p class="rv-ft">Paper only, not betting advice. Chance is how often a runner like this places, worked out from prices about a minute or more before the jump. Updated ' + time(D.updated) + ". Photos: Nancy W Beach (CC BY-SA 3.0), Paul Kehrer (CC BY 2.0), cropped.</p></div></div>";
  }

  function route() { if (!document.querySelector("#page")) return ""; return document.querySelector("#page .g-hero.desk") ? "today" : /^#races/.test(location.hash) ? "races" : ""; }
  function pill() {
    var m = document.querySelector("#mkt"), f = document.querySelector("#fresh"), on = !!D, a = D ? Math.max(0, Math.round((now() - D.updated) / 60)) : 0, n, x;
    document.documentElement.classList.toggle("rv-pill", !!on);
    if (!on || !m || !f) return;
    var A = m.querySelector(".rv-p1") || m.appendChild(Object.assign(document.createElement("span"), { className: "rv-p1" })), B = document.querySelector(".rv-p2") || f.insertAdjacentElement("afterend", Object.assign(document.createElement("span"), { className: "fresh rv-p2" }));
    n = D.races.filter(function (q) { return q.s > now() - 20; })[0];
    x = !D.races.length ? "No races loaded" : !n ? "Racing done for today" : n.s <= now() ? "Racing live · jumping now" : "Racing live · next jump in " + Math.ceil((n.s - now()) / 60) + " min";
    if (innerWidth < 1100) x = n ? "Racing live" : D.races.length ? "Racing done" : "No races";
    if (innerWidth < 700) x = n ? "Live" : D.races.length ? "Done" : "No races";
    if (n && a > 10) x = (innerWidth < 700 ? "" : "Race data ") + (a < 90 ? a + (innerWidth < 700 ? "m old" : " min old") : Math.round(a / 60) + " h old");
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
    pill();
  }
  function tick() {
    if (!D) return;
    var j = false;
    document.querySelectorAll("[data-rv-to]").forEach(function (b) { var s = +b.getAttribute("data-rv-to"); b.textContent = left(s); if (s <= now()) b.previousElementSibling.textContent = "Jumping"; if (now() - 20 > s) j = true; });
    document.querySelectorAll("[data-rv-in]").forEach(function (b) { var s = +b.getAttribute("data-rv-in"), x = soon(s); if (b.textContent !== x) b.textContent = x; if (now() - 20 > s) j = true; });
    pill();
    if (j) draw("feed");
  }
  function short(j) {
    return { updated: j.updated, from: j.from, ways: j.ways, wasAt: j.was_at, test: j.best_test || {}, nightly: j.nightly,
      fewer: j.fewer, sum: j.all_today,
      green: (j.green || j.top10.filter(function (t) { return t.units > 0 && t.bets >= 5; })).map(function (t) { return { w: t.way, h: t.test_per_100, b: t.bets, p: t.placed, u: t.units, n: t.names || [] }; }),
      races: j.races.map(function (r) { return { k: r.code[0], v: r.track, r: r.race, s: r.start, pl: r.places, res: r.result, why: r.why, q: r.picks.map(function (q) { return { b: q.no, n: q.name, c: q.chance, w: q.won, p: q.placed == null ? null : q.placed ? 1 : 0, o: q.rank, ow: q.was }; }) }; }) };
  }
  function get(u) { return fetch(u + (u === LIVE ? "?t=" + Math.floor(now() / 60) : ""), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function load() {
    Promise.all([get("races_today.json"), LIVE ? get(LIVE) : null]).then(function (q) {
      var j = q.filter(function (x) { return x && x.races && x.best_test; }).sort(function (a, b) { return b.updated - a.updated; })[0];
      if (LIVE && window.caches) caches.keys().then(function (K) { K.forEach(function (k) { caches.open(k).then(function (c) { c.keys().then(function (R) {
        R.filter(function (r) { return r.url.indexOf(LIVE + "?t=") === 0; }).slice(0, -1).forEach(function (r) { c.delete(r); }); }); }); }); }).catch(function () {});
      if (j && (!D || j.updated !== D.updated)) { D = short(j); draw("feed"); }
      else if (!D) { dead = true; draw(); }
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
  document.addEventListener("click", function (e) {
    var b = e.target.closest("#mbAdd"); if (!b) return;
    var h = b.closest("details"), was = h && h.textContent;
    setTimeout(function () {
      if (!document.contains(b) || !h || h.textContent !== was) return;
      var m = document.getElementById("rv-mbmsg"); if (!m) { m = document.createElement("p"); m.id = "rv-mbmsg"; m.setAttribute("role", "status"); m.style.cssText = "margin:8px 0 0;font-size:16px"; b.parentNode.insertAdjacentElement("afterend", m); }
      m.textContent = "Pick a race or type one first, then click Log paper test (no real money).";
    }, 250);
  }, true);
  document.addEventListener("toggle", function (e) { if (e.target.matches && e.target.matches(".rv-how")) open_ = e.target.open; }, true);
  document.addEventListener("change", function (e) { if (e.target.matches("[data-rv-track]")) { track = e.target.value; pg = 0; draw(true); var s = document.querySelector("[data-rv-track]"); if (s) s.focus({ preventScroll: true }); } });
  new MutationObserver(function () { draw(); }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("hashchange", function () { draw(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
  setInterval(tick, 1000); setInterval(load, 2 * 60 * 1000); load();
})();
