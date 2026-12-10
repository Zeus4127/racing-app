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
    var P = G.picks, Q = G.goal, H = G.history || {}, n = H.n || {}, s = H.n_at_sp || {}, q = function (o, k) { return o[k] == null ? "–" : o[k] + "%"; }, dotsA = "", dotsB = "", i;
    for (i = 0; i < Q.target; i++) dotsA += '<i class="' + (i < Q.done ? "on" : "") + '"></i>';
    (P.last5 || []).forEach(function (u) { dotsB += '<i class="' + (u ? "up" : "dn") + '"></i>'; });
    var done = Q.done >= Q.target, ahead = P.all_pct > 0;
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
      /* dogs (r6, Ryan 10 Dec: "way better chart or graph") */
      '<div class="gl-b gl-d2"><div class="d2-top"><div class="d2-h"><span class="gl-k">Dogs · today’s star picks</span>' +
      '<span class="d2-tag ' + (ahead ? "gl-up" : "gl-dn") + '">' + (ahead ? "Ahead overall" : "No date yet: losing on average") + "</span></div>" +
      (P.daily && P.daily.length > 1 ? '<span class="gl-rng" role="group" aria-label="Range"><button type="button" data-r="7">7 days</button><button type="button" data-r="0" aria-pressed="true">All</button></span>' : "") + "</div>" +
      '<div class="d2-hero"><b class="d2-big ' + (P.all_pl < 0 || (P.all_pl == null && !ahead) ? "gl-dn" : "gl-up") + '" data-d2-big>' + (P.daily && P.daily.length ? money(P.daily.reduce(function (a, x) { return a + x[2]; }, 0)) : pct(P.all_pct)) + "</b>" +
      '<span class="d2-cap" aria-live="polite" data-d2-cap>if you had bet $1 on every star pick since ' + d(P.since) + "</span></div>" +
      (P.daily && P.daily.length > 1 ? '<div class="d2-ch gl-svg" data-gl-ch></div><p class="d2-hint">Drag along the line to read any day · tap the same day again to clear</p>' : "") +
      '<div class="d2-nums">' +
        '<div class="d2-n ' + cls(P.all_pct) + '" data-n1><b>' + pct(P.all_pct) + "</b><span>back per $1 (" + P.all_bets + " picks)</span></div>" +
        '<div class="d2-n ' + (P.days_profit * 2 > P.days ? "gl-up" : "gl-dn") + '" data-n2><b>' + P.days_profit + " of " + P.days + "</b><span>days ahead</span></div>" +
        '<div class="d2-n ' + cls(P.week_pct) + '"><b>' + pct(P.week_pct) + "</b><span>this week (" + pl(P.week_bets, "pick") + ")</span></div></div>" +
      '<details class="gl-more"><summary>How this was worked out</summary><p>' + P.all_bets + " star picks since " + d(P.since) + ", $1 each to place at Betfair prices after the 8% cut. " +
        "Last race day (" + d(P.last_day) + "): " + pct(P.last_day_pct) + " on " + pl(P.last_day_bets, "pick") + ". " +
        (P.daily && P.daily.length ? (function () { var bd = P.daily.reduce(function (a, x) { return (x[1] && x[2] / x[1] > a[2] / a[1]) ? x : a; }), l7 = P.daily.slice(-7).reduce(function (a, x) { return a + x[2]; }, 0);
          return "Best race day: " + d(bd[0]) + ", " + pct(100 * bd[2] / bd[1]) + " on " + pl(bd[1], "pick") + ". Last 7 race days: " + money(l7) + ". "; })() : "") +
        "(The best day and this week can show the same size figure, one up and one down: they are different counts.) They lose on average, so there is no “ahead by” date, and more bets makes a losing day more likely, not less. Horses have no picks here yet, only the new paper rule in the horses card. " +
        "The combined-system box further down is a different count: before the 8% cut and fewer bets.</p></details>" +
      "</div></div></div>";
  }
  function money(v) { return (v < 0 ? "−$" : v > 0 ? "+$" : "$") + Math.abs(v).toFixed(2); }
  function chart(force) {   /* r6 redesign: one big running-total line; the big figure above follows your finger; one thin strip of race days */
    var box = document.querySelector(".gl-band [data-gl-ch]");
    if (!box || !G || !G.picks.daily) return;
    var W = Math.round(box.clientWidth), rg = +(box.getAttribute("data-r") || 0);
    if (W < 200 || (!force && box.getAttribute("data-w") === String(W))) return;
    box.setAttribute("data-w", W);
    var D = rg ? G.picks.daily.slice(-rg) : G.picks.daily, n = D.length, cum = 0;
    var pts = D.map(function (x) { cum += x[2]; return { d: x[0], b: x[1], pl: x[2], p: x[1] ? 100 * x[2] / x[1] : 0, c: cum }; });
    var big = document.querySelector(".gl-band [data-d2-big]"), cap = document.querySelector(".gl-band [data-d2-cap]");
    (function () { var nb = pts.reduce(function (t, q) { return t + q.b; }, 0), up = pts.filter(function (q) { return q.pl > 0; }).length, r = nb ? 100 * cum / nb : 0;
      var a = document.querySelector(".gl-band [data-n1]"), b2 = document.querySelector(".gl-band [data-n2]");
      if (a) { a.className = "d2-n " + cls(r); a.innerHTML = "<b>" + pct(r) + "</b><span>back per $1 (" + nb + " picks)</span>"; }
      if (b2) { b2.className = "d2-n " + (up * 2 > n ? "gl-up" : "gl-dn"); b2.innerHTML = "<b>" + up + " of " + n + "</b><span>days ahead</span>"; } })();
    var sm = W < 520, L = sm ? 40 : 50, R = 14, T = 26, H1 = sm ? 210 : 290, S = 42, B = 20, H = T + H1 + S + B, pw = W - L - R, slot = pw / n;
    var cs = pts.map(function (q) { return q.c; }), cmin = Math.min(0, Math.min.apply(null, cs)), cmax = Math.max(0, Math.max.apply(null, cs));
    var step = [5, 10, 20, 25, 50, 100, 200, 500].filter(function (st) { return (cmax - cmin) / st <= 4; })[0] || 1000;
    cmin = Math.floor(cmin / step) * step; cmax = Math.ceil(cmax / step) * step; if (cmax === cmin) cmax = cmin + step;
    var y = function (v) { return T + (cmax - v) / (cmax - cmin) * H1; }, x = function (i) { return n === 1 ? L + pw / 2 : L + pw * i / (n - 1); };
    var sg = cum < 0 ? "neg" : "pos", sd = function (st, wd) { return new Date(st + "T00:00:00").toLocaleDateString("en-AU", wd ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" }); };
    var o = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Running total ' + money(cum) + " over " + n + " race days; " + pts.filter(function (q) { return q.pl > 0; }).length + ' ended ahead">';
    o += '<defs><linearGradient id="d2-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14211c" stop-opacity=".02"/><stop offset="1" stop-color="#14211c" stop-opacity=".09"/></linearGradient>' +
      '<linearGradient id="d2-g" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#12804f" stop-opacity=".03"/><stop offset="1" stop-color="#12804f" stop-opacity=".14"/></linearGradient>' +
      '<clipPath id="d2-dn"><rect x="0" y="' + y(0) + '" width="' + W + '" height="' + (H1 + T) + '"/></clipPath><clipPath id="d2-up"><rect x="0" y="0" width="' + W + '" height="' + y(0) + '"/></clipPath></defs>';
    for (var v = cmin; v <= cmax + 1e-9; v += step) o += (v !== 0 && v !== cmin ? "" : '<line class="gr" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>') + '<text class="ax" x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + (v === 0 ? "$0" : money(v).replace(".00", "").replace("+", "")) + "</text>";
    var line = pts.map(function (q, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(q.c).toFixed(1); }).join(" ");
    var area = "M" + x(0).toFixed(1) + " " + y(0) + " " + line.replace(/^M/, "L") + " L" + x(n - 1).toFixed(1) + " " + y(0) + "Z";
    o += '<path d="' + area + '" fill="url(#d2-f)" clip-path="url(#d2-dn)"/><path d="' + area + '" fill="url(#d2-g)" clip-path="url(#d2-up)"/>';
    o += '<line class="z" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
    o += '<path class="ln d2-ln ' + sg + '" pathLength="1" d="' + line + '"/>';
    if (n > 2) { var bi = 0, wi = 0; pts.forEach(function (q, i) { if (q.p > pts[bi].p) bi = i; if (q.p < pts[wi].p) wi = i; });
      var lab = function (i, txt, c, up) { var tx = Math.max(L + 44, Math.min(W - R - 44, x(i))), ty = y(pts[i].c) + (up ? -22 : 26);
        return '<circle class="d2-mk ' + c + '" r="4.5" cx="' + x(i) + '" cy="' + y(pts[i].c) + '"/><text class="bw ' + c + '" x="' + tx + '" y="' + ty + '" text-anchor="middle">' + txt + "</text>"; };
      if (pts[bi].p > 0) o += lab(bi, "best " + sd(pts[bi].d) + " " + pct(pts[bi].p), "pos", true);
      if (wi !== n - 1) o += lab(wi, "worst day " + pct(pts[wi].p), "neg", false); else o += '<text class="bw neg" x="' + (x(wi) - 10) + '" y="' + (y(pts[wi].c) + 24) + '" text-anchor="end">worst day ' + pct(pts[wi].p) + "</text>"; }
    o += '<circle class="d2-glow ' + sg + '" r="6" cx="' + x(n - 1) + '" cy="' + y(cum) + '"/><circle class="dt ' + sg + '" r="6" cx="' + x(n - 1) + '" cy="' + y(cum) + '"/>';
    /* one thin strip: each race day, green = ended ahead, red = behind */
    var sy = T + H1 + 20, sw = Math.max(3, Math.min(14, slot * .62));
    o += '<text class="sl" x="' + (L - sw / 2 - 6) + '" y="' + (sy + 10) + '" text-anchor="end">days</text>';
    pts.forEach(function (q, i) { o += '<rect class="sq ' + (q.pl > 0 ? "pos" : "neg") + '" x="' + (x(i) - sw / 2).toFixed(1) + '" y="' + sy + '" width="' + sw.toFixed(1) + '" height="12" rx="2.5"/>'; });
    (n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : [0, n - 1]).forEach(function (i, k, arr) { o += '<text class="ax" x="' + x(i) + '" y="' + (H - 3) + '" text-anchor="' + (k === 0 ? "start" : k === arr.length - 1 ? "end" : "middle") + '">' + sd(pts[i].d) + "</text>"; });
    o += '<line class="cur" data-cur x1="0" x2="0" y1="24" y2="' + (sy + 12) + '" style="display:none"/><circle class="cdot" data-cdot r="6" style="display:none"/><g data-ctag style="display:none"><rect class="ctb" rx="7" height="24"/><text class="ctt"></text></g>';
    o += '<rect class="hit" x="0" y="0" width="' + W + '" height="' + H + '"><title>Tap or drag along the line to read any day</title></rect>';
    box.innerHTML = o + "</svg>";
    var cur = box.querySelector("[data-cur]"), cd = box.querySelector("[data-cdot]"), svg = box.querySelector("svg"), tg = box.querySelector("[data-ctag]");
    if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { svg.classList.add("go"); io.disconnect(); } }, { threshold: .35 }); io.observe(svg); } else svg.classList.add("go");
    var picked = -1;
    function show(i, mark) { var q = pts[i]; picked = mark ? i : -1;
      if (big) { big.textContent = money(q.c); big.className = "d2-big " + (q.c < 0 ? "gl-dn" : "gl-up"); }
      if (cap) cap.innerHTML = mark ? "by " + sd(q.d, 1) + ' · that day <span class="' + (q.pl > 0 ? "gl-up" : "gl-dn") + '">' + pct(q.p) + "</span> on " + pl(q.b, "pick")
        : "if you had bet $1 on every star pick " + (rg ? "over the last " + n + " race days" : "since " + d(pts[0].d));
      svg.classList.toggle("picking", !!mark);
      if (mark) { cur.setAttribute("x1", x(i)); cur.setAttribute("x2", x(i)); cur.style.display = ""; cd.setAttribute("cx", x(i)); cd.setAttribute("cy", y(q.c)); cd.style.display = "";
        var tt = tg.querySelector("text"), tb = tg.querySelector("rect"); tt.textContent = sd(q.d, 1); tg.style.display = "";
        var tw = tt.getComputedTextLength() + 18, tx = Math.min(Math.max(x(i) - tw / 2, 2), W - tw - 2); tb.setAttribute("x", tx); tb.setAttribute("y", 0); tb.setAttribute("width", tw); tt.setAttribute("x", tx + 9); tt.setAttribute("y", 16); }
      else { cur.style.display = "none"; cd.style.display = "none"; tg.style.display = "none"; } }
    function at(e) { var r = svg.getBoundingClientRect(), i = n === 1 ? 0 : Math.round((e.clientX - r.left - L) / (pw / (n - 1))); return Math.max(0, Math.min(n - 1, i)); }
    var t0 = null;
    svg.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") { t0 = { x: e.clientX, y: e.clientY, drag: false }; return; } show(at(e), true); });
    svg.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "touch") { show(at(e), true); return; }
      if (!t0) return; var dx = Math.abs(e.clientX - t0.x), dy = Math.abs(e.clientY - t0.y);
      if (t0.drag || (dx > 10 && dx > dy * 1.5)) { t0.drag = true; show(at(e), true); } });
    svg.addEventListener("pointerup", function (e) { if (e.pointerType !== "touch" || !t0) return;
      if (!t0.drag && Math.abs(e.clientX - t0.x) < 10 && Math.abs(e.clientY - t0.y) < 10) { var j = at(e); if (j === picked) show(n - 1, false); else show(j, true); } t0 = null; });
    svg.addEventListener("pointercancel", function () { t0 = null; });
    svg.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") show(n - 1, false); });
    show(n - 1, false);
  }
  function rangeBtns() {
    document.querySelectorAll(".gl-band .gl-rng button").forEach(function (bt) {
      if (bt.getAttribute("data-on")) return; bt.setAttribute("data-on", "1");
      bt.addEventListener("click", function () { var box = document.querySelector(".gl-band [data-gl-ch]"); if (!box) return;
        box.setAttribute("data-r", bt.getAttribute("data-r"));
        document.querySelectorAll(".gl-band .gl-rng button").forEach(function (o) { o.setAttribute("aria-pressed", o === bt ? "true" : "false"); });
        chart(true); });
    });
  }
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
    pill(); movePicks();
    var host = document.querySelector(".g-trust");
    if (!host) return;
    var el = host.parentNode.querySelector(":scope > .gl-band");
    if (el && el.previousElementSibling === host) return;
    if (el) el.remove();
    el = document.createElement("section");
    el.className = "gl-band"; el.id = "money"; el.setAttribute("aria-label", "How long until betting ends the day ahead (paper)");
    el.innerHTML = html();
    host.parentNode.insertBefore(el, host.nextSibling);
    tick(); chart(); rangeBtns();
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
  new MutationObserver(function () { movePicks();
    if (G && ((document.querySelector(".g-trust") && !document.querySelector(".gl-band")) || (document.querySelector(".g-hero.desk .g-h") && !document.querySelector(".gl-pill")) || (document.querySelector(".g-hero .g-next") && !document.querySelector(".g-next + .gl-mv")))) draw();
  }).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(tick, 1000); window.addEventListener("resize", function () { clearTimeout(chart.t); chart.t = setTimeout(chart, 150); }); setInterval(draw, 15000); movePicks(); setInterval(load, 30 * 60 * 1000); load();
})();
