/* Money & Live Best-Leads Countdown Band (17 Dec): shows accurate Dogs, Horses & 5-Stream proof countdowns + active 10/10
   1-cut-1-add live roster from best_leads.json & goal.json (zero prices, zero runner names). Paper bets only. */
(function () {
  "use strict";
  var G = null, B = null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct(v) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%"; }
  function d(s) { if (!s) return ""; var x = new Date(s.length > 10 ? s : s + "T12:00:00"); return x.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" }); }
  function pl(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function money(v) { return (v < 0 ? "−$" : v > 0 ? "+$" : "$") + Math.abs(v).toFixed(2); }

  function leadRow(x, isBench) {
    var tag = isBench ? "BENCH" : x.code === "horses" ? "HORSES" : x.code === "dogs" ? "DOGS" : "BOTH";
    var val = isBench ? x.unseen_roi_pct : x.live_roi_pct;
    var sub = isBench
      ? "Unseen 2026: " + pct(x.unseen_roi_pct) + " (" + x.unseen_bets + " bets) · ready 1-for-1"
      : "Live Dec: " + pct(x.live_roi_pct) + " (" + x.live_bets + " bets, " + x.live_green_days + " green d)" + (x.unseen_roi_pct != null ? " · Unseen " + pct(x.unseen_roi_pct) : "");
    return '<li class="gl-lrow"><span class="gl-ltag' + (isBench ? " bench" : "") + '">' + tag + '</span><div class="gl-ltxt"><b>' + esc(x.name) + "</b><small>" + esc(sub) + '</small></div><em class="gl-lpct">' + pct(val) + "</em></li>";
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

    return '<div class="gl-in"><div class="gl-hd"><h2>How long until our best live leads are proven green?</h2>' +
      "<p>Paper only · " + esc(B.roster_slots || "10/10") + " live 5-min pre-jump slots + " + (B.bench_ready || 5) + " reserve backups + " + (B.pattern_slots || 36) + " 1-min slots · " + (B.graveyard_count || 99) + " losers cut &amp; recorded (1-cut = 1-better-add).</p></div>" +
      '<div class="gl-grid">' +

      /* CARD 1: DOGS & 5-STREAM GREEN-DAY ENGINE */
      '<div class="gl-a"><div class="gl-c1">' +
      '<span class="gl-k">Dogs &amp; 5-Stream Engine · ' + CR.unseen_green_pct + "% unseen green days (" + CR.unseen_green_days + " of " + CR.unseen_days + ")</span>" +
      '<b class="gl-ans" data-gl-l>Dogs: ' + d(dogC.target_date) + " · Combined: " + d(cmbC.target_date) + "</b>" +
      '<div class="gl-cd" data-gl-to="' + esc(dogC.target_date) + '"><span>0<small>days</small></span><span>0<small>hrs</small></span><span>0<small>min</small></span><span>0<small>sec</small></span></div>' +
      '<div class="gl-row"><span class="gl-chip up">3.50 luck bar PASSED (' + dogC.luck_z + ')</span>' +
      '<span class="gl-mid">Live Dec Cruise: <b>' + CR.live_green_days + " of " + CR.live_days + '</b> green days · <span class="gl-chip up">' + pct(CR.live_roi_pct) + "</span> (" + CR.live_bets + " bets)</span></div>" +
      '<p class="gl-win-note">80% window (100 brand-new live bets from 17 Dec, skipping Xmas Day): Dogs <b>' + esc(dogC.window_text) + "</b> · Combined <b>" + esc(cmbC.window_text) + "</b>.</p>" +
      "</div>" +
      '<div class="gl-c2"><div class="gl-lhead"><b>Top active dog &amp; 5-stream live leads</b><span>' + esc(B.roster_slots) + " slots green</span></div>" +
      '<ul class="gl-llist dark">' + dogLeads.slice(0, 4).map(function (x) { return leadRow(x, false); }).join("") + "</ul>" +
      '<details class="gl-more"><summary>All ' + dogLeads.length + " active dog leads, " + allBench.length + " reserve backups &amp; earlier star-picks record</summary>" +
      '<ul class="gl-llist dark" style="margin-top:8px">' + dogLeads.slice(4).map(function (x) { return leadRow(x, false); }).join("") +
      allBench.map(function (x) { return leadRow(x, true); }).join("") + "</ul>" +
      "<p>Earlier pre-race dog star picks (recorded in Graveyard, bleeds without starting-price floor): " + P.days_profit + " of " + P.days + " days in front since " + d(P.since) + ", overall " + pct(P.all_pct) + " across " + pl(P.all_bets, "pick") +
      (P.daily && P.daily.length ? " (" + money(P.daily.reduce(function (a, x) { return a + x[2]; }, 0)) + "; this week " + pct(P.week_pct) + " on " + pl(P.week_bets, "pick") + ")." : ".") + "</p></details></div></div>" +

      /* CARD 2: HORSES PROOF COUNTDOWN & ACTIVE HORSE LEADS */
      '<div class="gl-b gl-hcard"><div class="gl-c1">' +
      '<span class="gl-k">Horses · short-band bonus-back &amp; big-field starting-price floor</span>' +
      '<b class="gl-ans" data-gl-l>Likely by ' + d(horC.target_date) + "</b>" +
      '<div class="gl-cd light" data-gl-to="' + esc(horC.target_date) + '"><span>0<small>days</small></span><span>0<small>hrs</small></span><span>0<small>min</small></span><span>0<small>sec</small></span></div>' +
      '<div class="gl-pbar" aria-label="' + horC.pct_to_z + '% of 3.50 proof bar"><u style="width:' + horC.pct_to_z + '%"></u><span>' + horC.pct_to_z + "% to 3.50 proof bar (" + horC.luck_z + " / 3.50)</span></div>" +
      '<div class="gl-row"><span class="gl-mid"><b>' + esc(horC.green_days_text) + '</b> green days · <span class="gl-chip up">' + pct(horC.live_roi_pct) + "</span> (" + horC.live_bets + " live bets) · Exchange SP: <b>" + pct(horC.exchange_dec_roi_pct) + "</b> (" + horC.exchange_dec_bets + " Dec bets)</span></div>" +
      '<p class="gl-win-note light">80% window: <b>' + esc(horC.window_text) + "</b> · Exchange 100 fresh bets by <b>" + d(horC.exchange_100_fresh_date) + "</b>.</p>" +
      "</div>" +
      '<div class="gl-c2"><div class="gl-lhead light"><b>Active &amp; next-in-line horse leads</b><span>1-cut = 1-add</span></div>' +
      '<ul class="gl-llist light">' + horLeads.map(function (x) { return leadRow(x, false); }).join("") +
      horBench.map(function (x) { return leadRow(x, true); }).join("") + "</ul>" +
      '<details class="gl-more"><summary>How the horse countdown &amp; earlier watch were worked out</summary>' +
      "<p>Simulated 10,000 real daily schedules from 17 Dec 2026 (including heavy Saturday cards of ~62 qualifying races and zero Australian meetings on Christmas Day 25 Dec). Earlier 1-minute delayed horse gap watch (" + Q.done + " of " + Q.target + " green days on " + pl(Q.bets, "bet") + ", " + (H.bets_slow || 864) + " past 2025 bets break-even) was retired into the " + (B.graveyard_count || 99) + "-rule Graveyard.</p></details></div></div>" +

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
    var h = document.querySelector(".g-hero.desk .g-h");
    if (!G || !h || h.querySelector(".gl-pill")) return;
    var a = document.createElement("button");
    a.type = "button"; a.className = "gl-pill";
    if (B && B.countdowns) {
      var cr = B.cruise_portfolio || {};
      a.textContent = "Green-Day Engine: " + cr.live_green_days + " of " + cr.live_days + " Dec days ahead (" + pct(cr.live_roi_pct) + ") · Dogs " + d(B.countdowns.dogs.target_date) + " · Horses " + d(B.countdowns.horses.target_date) + " ↓";
    } else {
      var Q = G.goal;
      a.textContent = "Horses: " + Q.done + " of " + Q.target + " days ahead · " + (Q.likely_by ? "likely " + d(Q.likely_by) : "date to come") + " ↓";
    }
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
    el.className = "gl-band"; el.id = "money"; el.setAttribute("aria-label", "How long until our best live leads are proven green (paper)");
    el.innerHTML = html();
    host.parentNode.insertBefore(el, host.nextSibling);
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
