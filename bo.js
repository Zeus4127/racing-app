/* Best option ticket for the Today page. Draws only from one object, the system's "bo" (see the Track Edge note, part C).
   Feed it by calling teBestOption({ t, at, bo, next }) or by setting TE_BO before load. No bo = no ticket. Prices never arrive here. */
(function () {
  "use strict";
  var F = window.TE_BO || null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nice(s) { return String(s || "").toLowerCase().replace(/(^|[\s'-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/'S\b/g, "'s"); }
  function hm(s) { var d = new Date(s * 1000); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function day(s) { var d = new Date(s + "T00:00:00"); return !s || isNaN(d) ? esc(s || "") : d.toLocaleDateString("en-AU", { day: "numeric", month: "short" }); }
  function old(L) {   /* an old feed must not look live */
    var now = Date.now() / 1000, B = L.bo;
    if (new Date(L.t * 1000).toDateString() !== new Date().toDateString() || now - L.t > 1200) return true;
    return !!(B.race && (B.state === "pick" || B.state === "next") && now - B.race.s >= 120);
  }
  function jumps(s, st) { var d = Math.round(s - Date.now() / 1000); if (d <= 0) return st === "pick" ? "now" : "started"; var m = Math.ceil(d / 60); return m < 60 ? "in " + m + " min" : "in " + Math.floor(m / 60) + " h " + (m % 60) + " min"; }
  function html(L) {
    var B = L && L.bo; if (!B || !B.state) return "";
    var st = String(B.state), R = B.race && (st === "pick" || st === "next") ? B.race : null, o = old(L);
    var T = window.TEStats, fl = isFinite(B.floor) && B.floor > 0 ? T.price(B.floor) : "", rc = B.rec || {};
    var pill = o ? '<span class="bo-pill idle">Prices over 20 minutes old</span>' : st === "pick" ? '<span class="bo-pill pick"><i></i>Paper test</span>' : st === "next" ? '<span class="bo-pill next">Pending test</span>' : '<span class="bo-pill idle">' + (st === "done" ? "Done for today" : "Waiting") + "</span>";
    var rec = rc.bets == null ? "" : " Paper record: " + Number(rc.bets).toLocaleString("en-AU") + " results, " + Number(rc.placed).toLocaleString("en-AU") + " landed. Return " + T.show("return", rc.per100, rc.bets, 1, true) + " (" + day(rc.from) + " to " + day(rc.to) + ").";
    var foot = '<div class="tk-foot"><span>Paper research only, not betting advice. No live prices shown.</span><span>' + (o ? "Last updated " : "Updated ") + esc(L.at || "") + "</span></div>";
    var top = '<div class="tk-top"><span class="when">The next pick · Dogs</span>' + (R && !o ? T.paperBadge() : "") + pill + "</div>";
    function why(note) { return '<div class="why"><b>Note:</b> ' + (note || "") + esc(B.words || "") + "." + (B.why ? " " + esc(String(B.why).replace(/[.\s]+$/, "")) + "." : "") + rec + "</div>"; }
    if (!R) return '<div class="g-next paper bo none">' + top + '<div class="tk-main"><div class="who">' + (o ? "No tracked dog race at the last update" : st === "done" ? "No tracked dog race left today" : "No tracked dog race right now") + "<small>" + (o ? "No newer update has reached this phone." : st === "done" ? "Today's dog races have run." : "Checked every few minutes.") + "</small></div></div>" + why("") + foot + "</div>";
    var box = parseInt(R.b, 10) || 0, row = (L.next || []).filter(function (r) { return r.v === R.v && r.r === R.r; })[0];
    var bet = o ? "Past update" : st === "pick" ? "Paper test" : "Pending";
    var note = o ? "No newer update has reached this phone, so this race may be over. " : st === "next" ? "Scored automatically on paper only if rule conditions hold at race time. " : "";
    if (!o && row && row.src === "model") note += "Dog from market ranking, not the model's top three. ";
    return '<div class="g-next paper bo">' + top +
      '<div class="tk-main"><span class="bx b' + box + ' lg" title="Box ' + box + '">' + (box || "?") + '</span><div><div class="who">' + esc(nice(R.d)) + "<small>" + esc(R.v) + " · race " + esc(R.r) + "</small></div></div></div>" +
      '<div class="cd"><span>Status<b' + (!o && st === "pick" ? ' class="go"' : "") + ">" + bet + "</b></span><span>Race time<b>" + hm(R.s) + "</b></span><span>" + (o ? "Started" : "Starts") + "<b>" + (o ? hm(R.s) : jumps(R.s, st)) + "</b></span></div>" +
      why(note) + foot + "</div>";
  }
  /* Horses: the same ticket at the same size. There is no tested horse rule yet, so it never names a horse to bet:
     it says so, shows the next horse race from the feed, and the app's own horse history line. */
  function horses(L) {
    var o = old(L), now = Date.now() / 1000, H = (window.APP_DATA || {}).horses || {}, f = H.favourite || {};
    var nx = o ? null : (L.next || []).filter(function (r) { return r.c === "H" && r.s > now + 60; })[0];
    var fav = nx && nx.src === "market" && nx.top && nx.top[0] ? nx.top[0].n : "";
    var T = window.TEStats;
    var hComm = window.TEStats ? window.TEStats.getCommission(H).text : "commission not stated";
    var hist = f.bets ? "Backing every favourite, " + String(H.from || "").slice(0, 4) + " to " + String(H.to || "").slice(0, 4) + ": won " + T.say("rate", f.win_rate * 100, f.bets, 1, true) + " of " + Number(f.bets).toLocaleString("en-AU") + ' races, return ' + T.show("return", f.roi * 100, f.bets, 1, true) + " (" + esc(hComm) + ")." : "";
    return '<div class="g-next paper bo' + (nx ? "" : " none") + '"><div class="tk-top"><span class="when">The next pick · Horses</span>' + (nx ? T.paperBadge() : '<span class="bo-pill idle">Paper only</span>') + '</div>' +
      (nx ? '<div class="tk-main"><span class="bx lg bo-h" title="Horse race">H</span><div><div class="who">' + esc(nx.v) + " · race " + esc(nx.r) + "<small>Next horse race" + (fav ? " · market fav " + esc(fav) : "") + "</small></div></div></div>" +
        '<div class="cd"><span>Status<b>Paper only</b></span><span>Race time<b>' + hm(nx.s) + "</b></span><span>Jumps<b>" + jumps(nx.s, "next") + "</b></span></div>"
        : '<div class="tk-main"><div class="who">No horse pick yet<small>' + (o ? "No newer update has reached this phone." : "No horse race coming up in the feed.") + "</small></div></div>") +
      '<div class="why"><b>History:</b> No horse rule has passed the full luck check yet. ' + hist + "</div>" +
      '<div class="tk-foot"><span>Horse paper tests are still running. Paper research only.</span><span>' + (o ? "Last updated " : "Updated ") + esc(L.at || "") + "</span></div></div>";
  }
  function pair(L) { var d = html(L); return d ? '<div class="bo-pair' + (/ bo none"/.test(d) ? " none" : "") + '" data-bo="1">' + d + horses(L) + "</div>" : ""; }
  function draw() {
    var host = document.querySelector(".g-hero.desk .g-in"); if (!host) return;
    var cur = host.querySelector("[data-bo]"), h = F ? pair(F) : "";
    if (cur && cur.dataset.h === h) return;
    if (cur) cur.remove(); host.classList.remove("has-bo", "bo-low"); if (!h) return;
    var t = document.createElement("div"); t.innerHTML = h; var el = t.firstChild; el.dataset.h = h;
    /* Its own grid row, so the app's layout stays as it was. A race to show sits above the app's own next-pick ticket
       (a slim band across the top on wide screens); "nothing right now" sits under it, so the first screen is never worse. */
    host.classList.add("has-bo"); if (el.classList.contains("none")) host.classList.add("bo-low");
    host.appendChild(el);
  }
  window.teBestOption = function (L) { F = L || null; draw(); };
  new MutationObserver(function () { var host = document.querySelector(".g-hero.desk .g-in"); if (host && !host.querySelector("[data-bo]")) draw(); }).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(draw, 15000); draw();
})();
