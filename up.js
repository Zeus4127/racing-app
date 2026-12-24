/* Track Edge page views and readable text (24 Dec 2026). Look only: sorts the page's own sections into tabs and lifts small text.
   It never reads a data file or changes a number, pick or price. Remove up.js and up.css to go back. */
(function () {
  "use strict";
  var d = document, W = window, pg = d.getElementById("page"); if (!pg) return;
  /* each page: tab name, then the sections that live in it. Anything not listed stays in the first tab, so nothing can vanish. */
  var MAP = {
    tonight: [
      ["Now", []],
      ["Racing tests", ["#tePositiveTrials"]],
      ["Next up", [".rv.rv-home", ".g-body>.lv4-rail", ".g-body>.now"]],
      ["Spots", ["#teSelectiveDesk", ".g-body>.g-kpis"]],
      ["Proof dates", ["#money .gl-hd", "#money .gl-grid"]],
      ["Find race", [".g-body>.fnd"]],
      ["My bets", [".g-body>.g-sec", ".g-body>.pk-board", "#mybets", ".g-body>.g-steps", ".g-body>.g-note"]],
      ["Systems", ["#deep"], /systems we|separate test/i],
      ["Report", ["#deep"], /race report|ways of picking/i],
      ["Styles", ["#deep"], /coming up/i],
      ["Next to jump", ["#deep"], /next to jump/i],
      ["Older", ["#deep"], /what's new/i]
    ],
    records: [["Summary", []], ["Full data", ["#deep"]]],
    dogs: [["Summary", []], ["Every dog", ["#deep"]]],
    tools: [
      ["Stake & price", []],
      ["Returns & bank test", [".g-two>.lv4-ret", ".g-two>.lv3-sim"]],
      ["My bets & guide", ["#mybets", ".g-body>.g-sec", ".g-body>.g-steps"]],
      ["The sums", ["#deep"]]
    ],
    races: [["Next & winners", []], ["Every race", [".rv-tk", ".rv-list"]]],
    "dog-picks": [["Picks", []], ["Proof dates", [".dh-leads"]], ["Money & records", [".dh-wrap>.dh-card:not(.dh-sel-lead):not(.dh-mv):not(.dh-leads)"]]],
    "horse-picks": [["Picks", []], ["Proof dates", [".dh-leads"]], ["Money & records", [".dh-wrap>.dh-card:not(.dh-sel-lead):not(.dh-mv):not(.dh-leads)"]]]
  };
  /* Today has many parts, so they sit under five tabs; a tab with more than one part shows its own small row of choices */
  var GROUPS = { tonight: [["Now", ["Now"]], ["Racing tests", ["Racing tests"]], ["Picks", ["Spots", "Next up", "Find race", "Next to jump"]], ["My bets", ["My bets"]], ["More", ["Proof dates", "Systems", "Report", "Styles", "Older"]]] };
  function groups(p) { return GROUPS[p] || MAP[p].map(function (t) { return [t[0], [t[0]]]; }); }
  function at(p, name) { return MAP[p].findIndex(function (t) { return t[0] === name; }); }
  function row(p) { return [].concat.apply([], groups(p).map(function (g) { return g[1]; })); }   /* reading order, for "Next on this page" */
  function mine(p, n) { return groups(p).findIndex(function (g) { return g[1].indexOf(MAP[p][n][0]) >= 0; }); }
  var sub = null;
  var page = "", cur = 0, bar = null, foot = null, busy = false;
  function which() { var h = location.hash.slice(1) || "tonight"; return MAP[h] ? h : ""; }
  function all(q) { return [].slice.call(pg.querySelectorAll(q)); }
  function title(e) { var h = e.querySelector("h3,summary"); return h ? h.textContent : ""; }

  function views(p) {   /* element -> tab number */
    var M = MAP[p], out = [], deepTabs = [], i;
    M.forEach(function (t, n) { if (t[1][0] === "#deep") deepTabs.push(n); else t[1].forEach(function (q) { all(q).forEach(function (e) { out.push([e, [n]]); }); }); });
    var deep = pg.querySelector("#deep");
    if (deep) {
      out.push([deep, deepTabs]);
      /* "Every model pick" and similar switches replace these boxes: then everything stays under the first data tab */
      if (deepTabs.length > 1) [].forEach.call(deep.children, function (k) {
        var to = deepTabs[0], s = title(k);
        if (k.matches(".tngrid")) to = deepTabs[deepTabs.length - 1];
        else for (i = 0; i < deepTabs.length; i++) if (k.matches(".tbox") && M[deepTabs[i]][2].test(s)) { to = deepTabs[i]; break; }
        out.push([k, [to]]);
      });
    }
    /* the first tab keeps the rest of the page */
    all("section.guide>*,.g-body>*,.g-two>*,.rv-bd>*,.dh-wrap>*,.dh-hero").forEach(function (e) {
      if (e.id === "money" || e.matches(".g-body,.g-two,.g-next-pg,.strip,.lv4-toc,.up-tabs,.rv-ft")) return;
      if (!out.some(function (o) { return o[0] === e; })) out.push([e, [0]]);
    });
    /* a wrapper shows only when something inside it does */
    [["#money", 0], [".g-two", 0], [".g-body", 0], ["section.guide", 0]].forEach(function (w) {
      all(w[0]).forEach(function (e) { var on = []; out.forEach(function (o) { if (o[0] !== e && e.contains(o[0])) o[1].forEach(function (n) { if (on.indexOf(n) < 0) on.push(n); }); }); if (on.length) { out = out.filter(function (o) { return o[0] !== e; }); out.push([e, on]); } });
    });
    return out;
  }
  function tabBtn(name, n) { var b = d.createElement("button"); b.type = "button"; b.textContent = b.dataset.n = name; b.addEventListener("click", function () { show(n, true); }); return b; }
  function mark(b, on) { if ((b.getAttribute("aria-current") === "true") !== on) { on ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"); } }
  function build(p) {
    bar = d.createElement("nav"); bar.className = "up-tabs n" + groups(p).length; bar.dataset.p = p; bar.setAttribute("aria-label", "Parts of this page");
    foot = d.createElement("div"); foot.className = "up-foot"; foot.dataset.p = p;
    sub = d.createElement("nav"); sub.className = "up-sub"; sub.setAttribute("aria-label", "More parts of this page");
    groups(p).forEach(function (g) { bar.appendChild(tabBtn(g[0], at(p, g[1][0]))); });
  }
  function apply() {
    var p = which(); if (p !== page) { page = p; cur = 0; bar = null; foot = null; sub = null; }
    all(".up-tabs,.up-foot,.up-sub").forEach(function (e) { if (e !== bar && e !== foot && e !== sub) e.remove(); });
    pg.classList.toggle("up-on", !!p);
    if (!p) { pg.dataset.upName = ""; all(".up-off").forEach(function (e) { e.classList.remove("up-off"); }); if (bar) bar.remove(); if (sub) sub.remove(); return; }
    var g = pg.querySelector(p === "races" ? ".rv-bd" : p.indexOf("-picks") > 0 ? ".dh-hero,.dh-wrap" : "section.guide"); if (!g) return;
    if (!bar) build(p);
    if (sub.nextElementSibling !== g || bar.nextElementSibling !== sub) { g.parentNode.insertBefore(bar, g); g.parentNode.insertBefore(sub, g); sight(); }
    if (foot.parentNode !== pg || foot.nextElementSibling) pg.appendChild(foot);
    views(p).forEach(function (o) { var off = o[1].indexOf(cur) < 0; if (o[0].classList.contains("up-off") !== off) o[0].classList.toggle("up-off", off); });
    var M = MAP[p];
    var G = groups(p), gi = mine(p, cur), parts = G[gi][1], key = G[gi][0];
    [].forEach.call(bar.children, function (b, n) { mark(b, n === gi); });
    if (sub.dataset.g !== key) { sub.dataset.g = key; sub.textContent = ""; if (parts.length > 1) parts.forEach(function (n) { sub.appendChild(tabBtn(n, at(p, n))); }); }
    [].forEach.call(sub.children, function (b) { mark(b, b.dataset.n === M[cur][0]); });
    var R = row(p), nn = at(p, R[R.indexOf(M[cur][0]) + 1]), nx = M[nn], want = String(cur);
    if (foot.dataset.c !== want) {
      foot.dataset.c = want; foot.textContent = "";
      var b = d.createElement("button"); b.type = "button";
      if (nx) { b.innerHTML = "<small>Next on this page</small>"; b.appendChild(d.createTextNode(nx[0] + " →")); b.addEventListener("click", function () { show(nn, true); }); }
      else { b.innerHTML = "<small>Back to the start</small>"; b.appendChild(d.createTextNode(M[0][0] + " ↑")); b.addEventListener("click", function () { show(0, true); }); }
      foot.appendChild(b);
    }
    pg.dataset.up = p + "-" + cur; if (pg.dataset.upName !== M[cur][0]) pg.dataset.upName = M[cur][0];
    lists();
  }
  function show(n, top) {
    /* these tabs need the "Everything for today" view of the data, so go back to it first */
    var t = MAP[page][n], back = pg.querySelector('#deep [data-sub="summary"]:not(.on)');
    if (t[2] && n !== MAP[page].findIndex(function (x) { return x[1][0] === "#deep"; }) && back && page === "tonight") back.click();
    cur = n; apply(); size(); sight();
    if (top) W.scrollTo(0, 0);
    W.dispatchEvent(new Event("resize"));   /* charts drawn while hidden measure themselves again */
  }
  function sight() {   /* phone: the tabs are one swipe row, so bring the chosen one to the middle */
    var b = bar && page && bar.children[mine(page, cur)]; if (b) bar.scrollLeft = b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2;
  }
  /* other parts of the page can open a tab by its name */
  W.teTab = function (name) { var n = (MAP[which()] || []).findIndex(function (t) { return t[0] === name; }); if (n >= 0) { apply(); show(n, true); } };
  /* any button on the page that scrolls to a section opens that section's tab first */
  var into = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function () {
    var p = which();
    if (p && pg.contains(this) && this.closest(".up-off")) {
      var me = this, hit = views(p).filter(function (o) { return o[0] === me || o[0].contains(me); }).sort(function (a, b) { return a[0].contains(b[0]) ? 1 : -1; })[0];
      if (hit) show(hit[1][0], false);
    }
    return into.apply(this, arguments);
  };

  /* long lists: the first rows, then a button for all of them. [page, rows, how many first, what they are called] */
  var LISTS = [
    ["dogs", "#deep .tw>table.tt tr:not(:has(th))", 20, "dogs loaded"],
    ["tonight", "#tePositiveTrials .pt-list>.pt-row", 5, "tests"],
    ["tonight", "#deep>.tbox:nth-of-type(5)>.muted~div", 5, "systems"],
    ["tonight", "#deep>details.tnpk", 12, "picks"],
    ["tonight", "#deep>.tbox:nth-of-type(9) .tw table tr:not(:has(th))", 6, "races"]
  ], open = {};
  function lists() {
    LISTS.forEach(function (L, i) {
      var old = pg.querySelector('.up-more[data-l="' + i + '"]');
      if (page !== L[0]) { if (old) old.remove(); return; }
      var r = all(L[1]).filter(function (e) { return !e.classList.contains("up-more"); }), n = r.length, few = n > L[2] + 1 && !open[i];
      r.forEach(function (e, k) { e.classList.toggle("up-x", few && k >= L[2]); });
      if (n <= L[2] + 1) { if (old) old.remove(); return; }
      var txt = open[i] ? "Show the first " + L[2] : "Show all " + n + " " + L[3], at = r[0].closest(".tw,.pt-list") || r[n - 1];
      if (!old) { old = d.createElement("button"); old.type = "button"; old.className = "up-more l1-more"; old.dataset.l = i; old.addEventListener("click", function () { open[i] = !open[i]; apply(); size(); }); }
      if (old.textContent !== txt) old.textContent = txt;
      old.setAttribute("aria-expanded", String(!!open[i]));
      if (at.nextElementSibling !== old) at.insertAdjacentElement("afterend", old);
    });
  }

  /* readable text: sentences 16px, labels 14px on phones; 15 and 13 on wider screens */
  var q = 0;
  function size() {
    if (q) return; q = requestAnimationFrame(function () {
      q = 0; var small = W.innerWidth < 761, hits = [], els = d.querySelectorAll("main *,.sitefoot *,.dh-row *,#sportsLabPage *");
      for (var i = 0; i < els.length; i++) {
        var e = els[i]; if (e._up || e.closest("svg,.bx,.up-tabs,.up-sub,canvas")) continue;
        var own = ""; for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) own += c.data;
        if (!own.trim()) continue; if (!e.offsetParent) continue;
        var f = parseFloat(getComputedStyle(e).fontSize), long = e.textContent.trim().length > 44, min = small ? (long ? 16 : 14) : (long ? 15 : 13);
        e._up = 1; if (f < min - .1) hits.push([e, min]);
      }
      hits.forEach(function (h) { h[0].classList.add("up-f" + h[1]); });
    });
  }
  new MutationObserver(function () { if (busy) return; busy = true; try { apply(); } finally { busy = false; } size(); }).observe(pg, { childList: true, subtree: true });
  addEventListener("hashchange", function () { apply(); size(); });
  apply(); size(); setInterval(size, 1500);
})();
