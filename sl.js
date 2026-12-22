(function () {
  var DATA = null;
  var curSport = "all";
  var showAll = false;
  var isOpen = false;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pct(v) { return (v > 0 ? "+" : "") + Number(v || 0).toFixed(1) + "%"; }
  function fmtTime(iso) {
    if (!iso) return "Soon";
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "Soon";
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch (e) { return "Soon"; }
  }
  function badge(st, r30) {
    var cls = st === "HOT" ? "hot" : st === "STEADY" ? "steady" : st === "COOLING" ? "cool" : "wait";
    var lbl = st === "WAITING" ? "TRACKING" : st;
    if (st === "HOT" || st === "STEADY" || st === "COOLING") {
      lbl += " · L30 " + pct(r30);
    }
    return '<span class="sl-form ' + cls + '">' + esc(lbl) + '</span>';
  }

  function ensureContainer() {
    var el = document.getElementById("sportsLabPage");
    if (!el) {
      el = document.createElement("section");
      el.id = "sportsLabPage";
      el.setAttribute("aria-label", "Sports Lab Paper Testing");
      var host = document.querySelector("main") || document.body;
      host.parentNode.insertBefore(el, host.nextSibling);
    }
    return el;
  }

  function setOpen(flag) {
    isOpen = !!flag;
    var el = ensureContainer();
    el.classList.toggle("is-open", isOpen);
    document.body.classList.toggle("sl-open", isOpen);
    document.querySelectorAll(".sl-nav-btn").forEach(function (b) {
      b.classList.toggle("on", isOpen);
      b.classList.toggle("active", isOpen);
      b.setAttribute("aria-current", isOpen ? "page" : "false");
    });
    if (isOpen) {
      document.querySelectorAll("#pgrow button:not(.sl-nav-btn), #tabbar button:not(.sl-nav-btn)").forEach(function (b) {
        b.classList.remove("on", "active");
      });
      render();
      window.scrollTo(0, 0);
    }
  }

  function render() {
    var el = ensureContainer();
    if (!DATA) {
      el.innerHTML = '<div class="sl-hd"><div><span class="sl-eye">Paper Testing · 7 Sports</span><h1>Sports Lab</h1><p>Loading live 7-sport paper tracker...</p></div></div>';
      return;
    }
    var D = DATA;
    var sports = D.sports || [];
    var tests = (D.tests || []).filter(function (t) { return curSport === "all" || t.sport === curSport; });
    var upcoming = (D.upcoming || []).filter(function (u) { return curSport === "all" || u.sport === curSport; });
    var visibleTests = showAll ? tests : tests.slice(0, 14);

    var stripHtml = sports.map(function (s) {
      var act = curSport === s.key ? " on" : "";
      return '<button type="button" class="sl-sp' + act + '" data-sp="' + esc(s.key) + '">' +
        '<b>' + esc(s.label) + '</b>' +
        '<span>' + s.active_markets + ' live · ' + s.test_count + ' tests</span>' +
        '<small>' + (s.settled_markets ? (s.settled_markets + ' settled') : 'Logging tonight') + '</small>' +
        '</button>';
    }).join("");

    var pillsHtml = '<button type="button" class="sl-pill' + (curSport === "all" ? " on" : "") + '" data-sp="all">All 7 Sports (' + D.total_tests + ')</button>' +
      sports.map(function (s) {
        return '<button type="button" class="sl-pill' + (curSport === s.key ? " on" : "") + '" data-sp="' + esc(s.key) + '">' + esc(s.short) + ' (' + s.test_count + ')</button>';
      }).join("");

    var boardHtml = "";
    if (D.best_test && D.best_test.tiles && D.best_test.tiles.length) {
      var bt = D.best_test;
      boardHtml = '<div class="sl-banner"><b>#1 Best Sports Lab Test:</b> ' + esc(bt.name) + ' · <b>' + pct(bt.roi_pct) + '</b> across ' + bt.bets + ' settled paper bets ' + badge(bt.form_state, bt.recent30_roi) + '</div>';
    } else {
      boardHtml = '<div class="sl-banner"><b>Live paper logging active:</b> ' + D.total_active_markets + ' markets across Harness, Basketball, Soccer, Cricket, Darts, Tennis &amp; UFC are logging pre-match price moves every 10 minutes. As tonight\'s matches finish, the #1 red-and-green squares board and HOT / STEADY / COOLING form guards light up automatically.</div>';
    }

    var testRows = visibleTests.map(function (t) {
      var roiHtml = t.bets > 0
        ? '<em class="sl-roi">' + pct(t.roi_pct) + '</em>'
        : '<em class="sl-roi wait">Tracking</em>';
      var metaLine = t.bets > 0
        ? esc(t.rule_short) + ' · ' + t.bets + ' bets · ' + t.green_days + '/' + t.total_days + ' green days'
        : esc(t.angle + ' · ' + t.rule_short);
      return '<li class="sl-row">' +
        '<span class="sl-stag ' + esc(t.sport) + '">' + esc(t.sport) + '</span>' +
        '<div class="sl-info"><div class="sl-info-top"><b>' + esc(t.name) + '</b>' + badge(t.form_state, t.recent30_roi) + '</div><small>' + metaLine + '</small></div>' +
        roiHtml + '</li>';
    }).join("");

    var moreBtn = (!showAll && tests.length > visibleTests.length)
      ? '<button type="button" class="sl-more" id="slShowAll">Show all ' + tests.length + ' paper tests</button>'
      : '';

    var upRows = upcoming.slice(0, 12).map(function (u) {
      return '<li class="sl-up-row">' +
        '<span class="sl-stag ' + esc(u.sport) + '">' + esc(u.sport) + '</span>' +
        '<div class="sl-info"><b>' + esc(u.event) + '</b><small>' + esc((u.comp ? u.comp + " · " : "") + u.market) + '</small></div>' +
        '<span class="sl-up-t">' + esc(fmtTime(u.start)) + '</span></li>';
    }).join("") || '<li class="sl-up-row"><div class="sl-info"><small>Watching for next live markets in this sport.</small></div></li>';

    el.innerHTML = '<div class="sl-hd">' +
      '<div><span class="sl-eye">7-Sport Always-On Paper Lab · Separate From Horses &amp; Dogs</span>' +
      '<h1>Sports Lab (' + D.total_tests + ' Live Paper Tests)</h1>' +
      '<p>Running the exact same late-move, heavy-fav lay, underdog, and recent-form guards across Harness, Basketball, Soccer, Cricket, Darts, Tennis, and UFC. Strictly paper-only.</p></div>' +
      '<div class="sl-kpis"><div><b>' + D.total_active_markets + '</b><small>live markets</small></div><div><b>' + D.total_tests + '</b><small>paper tests</small></div><div><b>' + D.total_settled_markets + '</b><small>settled</small></div></div>' +
      '</div>' +
      '<div class="sl-strip">' + stripHtml + '</div>' +
      '<div class="sl-pills">' + pillsHtml + '</div>' +
      boardHtml +
      '<div class="sl-cols">' +
        '<div><div class="sl-sec-h"><h2>Active Paper Tests (' + tests.length + ')</h2><small>Updated ' + esc(D.updated) + '</small></div><ul class="sl-list">' + testRows + '</ul>' + moreBtn + '</div>' +
        '<div><div class="sl-sec-h"><h2>Next Live Markets Tracked</h2><small>Pre-match velocity logging</small></div><ul class="sl-list">' + upRows + '</ul></div>' +
      '</div>';

    el.querySelectorAll("[data-sp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        curSport = btn.getAttribute("data-sp") || "all";
        showAll = false;
        render();
      });
    });
    var more = el.querySelector("#slShowAll");
    if (more) more.addEventListener("click", function () { showAll = true; render(); });
  }

  function injectNav() {
    var pg = document.getElementById("pgrow");
    var tb = document.getElementById("tabbar");
    if (pg && !pg.querySelector(".sl-nav-btn")) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "sl-nav-btn";
      b.textContent = "Sports Lab";
      b.addEventListener("click", function () { setOpen(true); });
      var toolsBtn = Array.from(pg.querySelectorAll("button")).find(function (x) { return /tools/i.test(x.textContent || ""); });
      if (toolsBtn && toolsBtn.nextSibling) pg.insertBefore(b, toolsBtn.nextSibling);
      else pg.appendChild(b);
      pg.addEventListener("click", function (e) {
        if (e.target.closest("button") && !e.target.closest(".sl-nav-btn")) setOpen(false);
      });
    }
    if (tb && !tb.querySelector(".sl-nav-btn")) {
      var m = document.createElement("button");
      m.type = "button";
      m.className = "sl-nav-btn";
      m.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M5.6 5.6c4.2 3.2 4.2 9.6 0 12.8M18.4 5.6c-4.2 3.2-4.2 9.6 0 12.8"></path></svg><span>Sports</span>';
      m.addEventListener("click", function () { setOpen(true); });
      tb.appendChild(m);
      tb.addEventListener("click", function (e) {
        if (e.target.closest("button") && !e.target.closest(".sl-nav-btn")) setOpen(false);
      });
    }
  }

  function loadData() {
    fetch("./sports_lab.json?t=" + Date.now()).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j) { DATA = j; if (isOpen) render(); }
    }).catch(function () {});
  }

  function boot() {
    injectNav();
    loadData();
    setTimeout(injectNav, 600);
    if (location.hash === "#sports" || location.search.indexOf("p=sports") >= 0) {
      setTimeout(function () { setOpen(true); }, 300);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
