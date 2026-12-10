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
      '<div class="gl-a"><span class="gl-k">Horses · new rule · goal: ' + Q.target + " days that end ahead</span>" +
      '<b class="gl-ans" data-gl-l>' + (done ? "Goal reached" : Q.likely_by ? "Likely by " + d(Q.likely_by) : "Date to come") + "</b>" +
      (done || !Q.likely_by ? "" : '<div class="gl-cd" data-gl-to="' + Q.likely_by + '"><span>0<small>days</small></span><span>0<small>hrs</small></span><span>0<small>min</small></span><span>0<small>sec</small></span></div>') +
      '<div class="gl-row"><div class="gl-dots" aria-hidden="true">' + dotsA + '</div><span class="gl-mid">' + Q.done + " of " + Q.target + " days ahead so far" + (Q.pl_pct != null ? ' · money so far <span class="gl-chip ' + (Q.pl_pct > 0 ? "up" : "dn") + '">' + pct(Q.pl_pct) + "</span>" : "") + "</span></div>" +
      '<table class="gl-odds"><caption>Chance of ending in profit <span style="white-space:nowrap">(past races, 2024–25)</span></caption>' +
      '<tr><th></th><th>1 bet</th><th>10 bets</th><th>100 bets<small>about 3 months</small></th></tr>' +
      "<tr><th>Best case<small>" + (H.n_slow ? "price 1 min before: our feed can’t see it in time" : "price 1 min before") + "</small></th><td>" + q(n, "1") + "</td><td>" + q(n, "10") + "</td><td>" + q(n, "100") + "</td></tr>" +
      (H.n_slow ? "<tr><th>With the price feed we have<small>picked from a 2-minute-old price, paid at Betfair starting price</small></th><td>" + q(H.n_slow, "1") + "</td><td>" + q(H.n_slow, "10") + "</td><td>" + q(H.n_slow, "100") + "</td></tr></table>" :
      "<tr><th>Expect this<small>Betfair starting price</small></th><td>" + q(s, "1") + "</td><td>" + q(s, "10") + "</td><td>" + q(s, "100") + "</td></tr></table>") +
      '<details class="gl-more"><summary>How this was worked out</summary><p>Best case from ' + H.bets + " bets on past races" + (H.bets_at_sp ? ", starting price from " + H.bets_at_sp : "") + ", not live money yet. The top row is the best case: it needs the price a minute before the start, and our live price runs 1 to 3 minutes late. At the starting price the same rule only just made money. " + (H.n_slow ? "Picked from a 2-minute-old price (what our live feed shows) and paid at the starting price, it was about break-even in 2025 (" + H.bets_slow + " bets), so the second row is the one to expect. " : "") + "It finds about 1 or 2 bets on a race day, so 100 bets takes about 3 months. The likely date is the middle guess (8 times in 10 it comes within about a week after it) and moves later on days that do not end ahead. A day counts as ahead at the price we logged a minute before the start; the cut is 8%, 10% in NSW and ACT. Live paper bets since " + d(Q.start) + ": " + pl(Q.bets, "bet") + " on " + pl(Q.days_with_bets, "race day") + ".</p></details></div>" +
      /* dogs */
      '<div class="gl-b"><span class="gl-k">Dogs · today’s star picks</span>' +
      '<b class="gl-ans ' + (ahead ? "gl-up" : "gl-dn") + '">' + (ahead ? "Ahead overall " + pct(P.all_pct) : "No date yet: losing " + pct(P.all_pct)) + "</b>" +
      '<span class="gl-sub">All ' + P.all_bets + " star picks since " + d(P.since) + ", after the 8% cut</span>" +
      '<div class="gl-row"><div class="gl-dots b" aria-hidden="true">' + dotsB + '</div><span class="gl-mid">last 5 race days (green = ended ahead)</span></div>' +
      '<div class="gl-stats">' +
      '<div class="gl-st ' + cls(P.last_day_pct) + '"><b>' + pct(P.last_day_pct) + "</b><span>Last race day, " + d(P.last_day) + "</span></div>" +
      '<div class="gl-st ' + cls(P.week_pct) + '"><b>' + pct(P.week_pct) + "</b><span>" + P.week_label + "</span></div>" +
      '<div class="gl-st ' + (P.days_profit * 2 > P.days ? "gl-up" : "gl-dn") + '"><b>' + P.days_profit + "/" + P.days + "</b><span>days ended ahead</span></div></div>" +
      '<div class="gl-strip"><span class="gl-mid">Every race day since ' + d(P.since) + "</span><div>" + (P.updown || []).map(function (x) { return '<i class="' + (x[1] ? "up" : "dn") + '" title="' + d(x[0]) + '"></i>'; }).join("") + "</div><span class=\"gl-small\">" + P.days_profit + " green, " + (P.days - P.days_profit) + " red</span></div>" +
      '<p class="gl-small">Horses have no picks here yet, only the new paper rule in the horses card.</p>' +
      '<details class="gl-more"><summary>How this was worked out</summary><p>' + P.all_bets + " star picks since " + d(P.since) + " (" + pl(P.last_day_bets, "bet") + " on the last race day, " + pl(P.week_bets, "bet") + " " + P.week_label.toLowerCase() + "), $1 to place at Betfair prices after the 8% cut. These picks lose on average, so more bets makes a losing day more likely, not less. The combined-system box further down is a different count: before the 8% cut and fewer bets.</p></details></div>" +
      "</div></div>";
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
    pill();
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
  new MutationObserver(function () {
    if (G && ((document.querySelector(".g-trust") && !document.querySelector(".gl-band")) || (document.querySelector(".g-hero.desk .g-h") && !document.querySelector(".gl-pill")))) draw();
  }).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(tick, 1000); setInterval(draw, 15000); setInterval(load, 30 * 60 * 1000); load();
})();
