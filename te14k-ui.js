/* Wave 14K Track Edge Paper-Only UI Polish (pure presentation over published JSON).
   1. First Screen C Visual Confidence & Sample-Size (N) Gauge : the displayed rule's OWN sealed record or none
   2. Recent sealed vs older history toggle; the timeframe name is computed from the dates in the feeds.
      One row = one published record, so N, metric and ROI can never come from different tests.
   3. <=760px Mobile Fold-Away Drawers + HOT/luck_z N<30 DOM guard.
   LAW 2 IRON LOCK: 18+ paper testing only. Zero edits to Python/engine/live JSON feeds. */
(function () {
  "use strict";
  var D = document, W = window;
  var STATE = {
    leads: null,
    goal: null,
    liveRec: null,
    racing: null,
    sports: null,
    appData: null,
    view: "recent", // 'recent' | 'yearly'
    foldedOnce: false
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function clean(s) {
    return (W.TE90 && W.TE90.sanitizeText) ? W.TE90.sanitizeText(String(s == null ? "" : s)) : String(s == null ? "" : s);
  }

  function csvSafe(v) {
    var s = String(v == null ? "" : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function fmtPct(v) {
    if (v == null || !isFinite(Number(v))) return "—";
    var n = Number(v);
    return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(1) + "%";
  }

  function normName(s) {
    return String(s == null ? "" : s).toLowerCase().replace(/\s+/g, " ").trim();
  }

  function num(v) {
    return v == null || v === "" || !isFinite(Number(v)) ? null : Number(v);
  }

  /* Plain verdict for ONE record: n and roi must always come from that same record. */
  function plainVerdict(n, roi) {
    var count = num(n), r = num(roi);
    if (count == null || count < 30) return { cls: "early", text: count == null ? "Too early to tell (N < 30)" : "Too early to tell (N=" + count + ")" };
    if (r == null) return { cls: "early", text: "No profit figure published" };
    if (r > 0) return { cls: "profit", text: "In profit (paper)" };
    return { cls: "down", text: r === 0 ? "Break-even (paper)" : "Down — paper tracking" };
  }

  function gateText(n, roi) {
    var count = num(n), r = num(roi);
    if (count == null || count < 30) return "Too early (N<30)";
    if (count < 50) return "Track only (N<50)";
    return r != null && r <= 0 ? "Not in profit, not promoted" : "Enough bets to track, not proven";
  }

  /* <1 KB Pure inline SVG sample-size (N) & confidence gauge for First Screen C */
  function sampleGaugeSVG(n, roi) {
    var count = Math.max(0, Number(n) || 0);
    var fill = Math.min(180, (count / 100) * 180).toFixed(1);
    var x30 = (8 + (30 / 100) * 180).toFixed(1);
    var x50 = (8 + (50 / 100) * 180).toFixed(1);
    var col = count < 30 ? "#cdf1de" : (Number(roi) > 0 ? "#8bffd0" : "#9ec6b4");
    var aria = (n == null ? "No sealed record for this rule yet" : "Sealed sample N=" + count) + " (N=30 minimum, N=50 promotion threshold)";
    return '<svg class="te14-c-svg" viewBox="0 0 196 36" width="196" height="36" role="img" aria-label="' + esc(aria) + '">' +
      '<rect x="8" y="10" width="180" height="8" rx="4" fill="rgba(255,255,255,.16)"/>' +
      (count > 0 ? '<rect x="8" y="10" width="' + fill + '" height="8" rx="4" fill="' + col + '"/>' : '') +
      '<line x1="' + x30 + '" y1="6" x2="' + x30 + '" y2="22" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="2,1"/>' +
      '<line x1="' + x50 + '" y1="6" x2="' + x50 + '" y2="22" stroke="#8bffd0" stroke-width="1.8"/>' +
      '<text x="' + x30 + '" y="33" text-anchor="middle" fill="#dcefe5" font-size="9" font-family="Inter,sans-serif">N=30</text>' +
      '<text x="' + x50 + '" y="33" text-anchor="middle" fill="#8bffd0" font-size="9" font-family="Inter,sans-serif">N=50</text>' +
      '<text x="188" y="33" text-anchor="end" fill="#a5cbb8" font-size="9" font-family="Inter,sans-serif">100+</text>' +
      '</svg>';
  }

  /* <1 KB inline SVG bar for one row's own ROI; nothing is drawn when no ROI is published */
  function roiBarSVG(roi) {
    var r = num(roi);
    if (r == null) return "";
    var clamped = Math.max(-40, Math.min(40, r));
    var w = Math.abs(clamped) / 40 * 44;
    var x = clamped >= 0 ? 50 : (50 - w);
    var fill = clamped >= 0 ? "#8bffd0" : "#9ec6b4";
    return '<svg class="te14-bar-svg" viewBox="0 0 100 14" width="100" height="14" aria-hidden="true">' +
      '<rect x="4" y="5" width="92" height="4" rx="2" fill="rgba(255,255,255,.12)"/>' +
      '<line x1="50" y1="2" x2="50" y2="12" stroke="rgba(255,255,255,.45)" stroke-width="1"/>' +
      '<rect x="' + x.toFixed(1) + '" y="3" width="' + Math.max(2, w).toFixed(1) + '" height="8" rx="2" fill="' + fill + '"/>' +
      '</svg>';
  }

  /* The ticket that np.js is showing right now, read back from the page so the two can never disagree. */
  function displayedTicket(npMain) {
    var top = npMain.querySelector(".np-top"), h1 = npMain.querySelector(".np-name h1"), cd = npMain.querySelector("[data-np-to]");
    if (!top || !h1 || !cd || !/^\s*Next pick:/i.test(top.textContent)) return null;
    var tk = (STATE.leads && STATE.leads.tickets_today) || {};
    var start = Number(cd.getAttribute("data-np-to"));
    var name = normName(clean(h1.textContent));
    return [].concat(tk.upcoming_dogs || [], tk.upcoming_horses || []).filter(function (t) {
      return t && Number(t.start) === start && normName(clean(t.runner)) === name;
    })[0] || null;
  }

  /* The displayed rule's OWN sealed record: exact name + same code, exactly one match. Never a fallback to another rule. */
  function recordForTicket(t) {
    var want = normName(t.lead);
    if (!want) return null;
    var hits = ((STATE.leads && STATE.leads.leads) || []).filter(function (l) {
      return l && l.code === t.code && normName(l.name) === want && num(l.live_bets) != null;
    });
    return hits.length === 1 ? hits[0] : null;
  }

  /* 1. Render First Screen C Confidence & Sample-Size (N) Gauge inside .np-main */
  function renderFirstScreenGauge() {
    var npMain = D.querySelector(".np-main");
    if (!npMain || !STATE.leads) return;
    var box = D.getElementById("te14FirstScreenGauge");
    var t = displayedTicket(npMain);
    if (!t) { // watch-only race, no races, or our copy of the feed is behind the page
      if (box) box.remove();
      if (npMain.querySelector("[data-np-to]") && /^\s*Next pick:/i.test((npMain.querySelector(".np-top") || {}).textContent || "")) refreshSoon();
      return;
    }
    if (!box) {
      box = D.createElement("div");
      box.id = "te14FirstScreenGauge";
      box.className = "te14-c-gauge";
      var act = npMain.querySelector(".np-act");
      if (act && act.parentNode === npMain) npMain.insertBefore(box, act);
      else npMain.appendChild(box);
    }
    var rec = recordForTicket(t);
    var n = rec ? num(rec.live_bets) : null, roi = rec ? num(rec.live_roi_pct) : null;
    var v = plainVerdict(n, roi);
    var z = rec && n >= 30 ? num(rec.luck_z) : null;
    var count = !rec ? "No sealed record yet"
      : "Sealed N=" + n.toLocaleString("en-AU") + (n >= 30 && roi != null ? " · " + fmtPct(roi) : "");
    var meta = clean(t.lead || "Unnamed rule") + " (" + (t.code === "horses" ? "Horses" : "Dogs") +
      (rec && rec.live_green_days ? ", " + rec.live_green_days + " green days" : "") + (z != null ? " · luck z " + z.toFixed(2) : "") + ")";
    var note = !rec ? "No separate sealed record is published for this rule yet, so no profit is shown."
      : n < 30 ? "Fewer than 30 sealed bets. Profit, HOT and luck score stay hidden until N=30."
      : n < 50 ? "Below the N=50 bar: paper tracking only."
      : "Enough bets to track. Still not proven.";
    var html =
      '<div>' +
      '  <div class="te14-c-head">' +
      '    <span class="te14-verdict ' + v.cls + '">' + esc(v.text) + '</span>' +
      '    <span class="te14-c-n">' + esc(count) + '</span>' +
      '  </div>' +
      '  <p class="te14-c-meta">' + esc(meta) + '</p>' +
      '</div>' +
      sampleGaugeSVG(n, roi) +
      '<div class="te14-c-sub"><span>' + esc(note) + '</span></div>';
    if (box.dataset.h !== html) {
      box.dataset.h = html;
      box.innerHTML = html;
    }
  }

  function dayLabel(iso, withYear) {
    var p = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    return p ? Number(p[3]) + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(p[2]) - 1] + (withYear ? " " + p[1] : "") : "";
  }

  /* First date, last date and inclusive day count actually present in a list of dates */
  function spanOf(dates) {
    var ds = dates.filter(function (x) { return /^\d{4}-\d{2}-\d{2}/.test(String(x || "")); }).map(function (x) { return String(x).slice(0, 10); }).sort();
    if (!ds.length) return null;
    var a = ds[0], b = ds[ds.length - 1];
    var days = Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5) + 1;
    return { from: a, to: b, days: days, text: dayLabel(a, a.slice(0, 4) !== b.slice(0, 4)) + " to " + dayLabel(b, true) };
  }

  /* The timeframe name comes from the dated sealed rows in the feeds, never from a fixed label */
  function recentSpan() {
    var P = (STATE.goal && STATE.goal.picks) || {}, dates = [];
    (Array.isArray(P.daily) ? P.daily : []).forEach(function (d) { dates.push(d && d[0]); });
    ((STATE.liveRec && Array.isArray(STATE.liveRec.rows)) ? STATE.liveRec.rows : []).forEach(function (r) { dates.push(r && r.date); });
    return spanOf(dates);
  }
  function recentName(sp) { return sp ? "Recent sealed (" + sp.days + " day" + (sp.days === 1 ? "" : "s") + ")" : "Recent sealed"; }

  /* 2. One row = one published record. n, metric and roi are only ever read from that same record. */
  function buildSplitModel() {
    var L = STATE.leads || {}, G = STATE.goal || {}, LR = STATE.liveRec || {}, A = STATE.appData || W.APP_DATA || {};
    var cd = L.countdowns || {}, P = G.picks || {}, H = G.history || null;
    var leads = (Array.isArray(L.leads) ? L.leads : []).filter(Boolean).slice(0, 7);
    var recent = [], older = [];

    function betDays(txt) { // "13 of 26" or "6/12" -> 26 / 12 betting days
      var m = /(\d+)\s*(?:of|\/)\s*(\d+)/.exec(String(txt || ""));
      return m ? { period: m[2] + " betting days", metric: m[1] + " of " + m[2] + " days up" } : { period: "Dates not published", metric: "—" };
    }
    function push(list, name, period, n, metric, roi, note) {
      n = num(n); roi = num(roi);
      if (n == null) return;
      list.push({ name: name, period: period, n: n, metric: metric || "—", roi: roi,
        verdict: roi == null && n >= 30 ? "Profit not published" : plainVerdict(n, roi).text, note: note || gateText(n, roi) });
    }

    [["combined", "All paper picks together"], ["dogs", "Dogs, all rules"], ["horses", "Horses, all rules"]].forEach(function (k) {
      var c = cd[k[0]];
      if (!c) return;
      var g = betDays(c.green_days_text);
      push(recent, k[1], g.period, c.live_bets, g.metric, c.live_roi_pct);
      push(recent, k[1] + ": newest bets only", "Newest part of the row above", c.fresh_bets, "—", c.fresh_roi_pct);
    });
    var ps = spanOf((Array.isArray(P.daily) ? P.daily : []).map(function (d) { return d && d[0]; }));
    push(recent, "Daily picks", ps ? ps.text : "Dates not published", P.all_bets,
      num(P.days_profit) != null && num(P.days) ? P.days_profit + " of " + P.days + " days up" : "—", P.all_pct);
    if (num(LR.races)) {
      push(recent, "Picks written down before the jump", "Updated " + String(LR.updated || "").slice(0, 10), LR.races,
        num(LR.won) != null ? (100 * LR.won / LR.races).toFixed(1) + "% won (" + LR.won + "/" + LR.races + ")" : "—", null, "Win record only");
    }
    leads.forEach(function (ld) {
      var g = betDays(ld.live_green_days);
      push(recent, clean(ld.name), g.period, ld.live_bets, g.metric, ld.live_roi_pct);
    });

    if (H) {
      push(older, "Older test, fixed on 2024", "Scored on 2025", H.bets_slow,
        H.n_slow && H.n_slow["100"] != null ? H.n_slow["100"] + "% chance of being ahead after 100 bets" : "—", null, "Win chance only");
      push(older, "Older test, unseen races", (H.calendar_days || "?") + " calendar days", H.bets,
        num(H.pct_bet_days_in_profit) != null ? H.pct_bet_days_in_profit + "% of " + H.bet_days + " betting days up" : "—", null, "Win days only");
    }
    var byYear = {};
    (Array.isArray(A.record) ? A.record : []).forEach(function (r) {
      if (!r || !r.date) return;
      var y = String(r.date).slice(0, 4);
      (byYear[y] = byYear[y] || { races: 0, wins: 0, dates: [] }).dates.push(r.date);
      byYear[y].races += Number(r.races) || 0;
      byYear[y].wins += Number(r.wins) || 0;
    });
    Object.keys(byYear).sort().forEach(function (y) {
      var b = byYear[y], s = spanOf(b.dates);
      if (b.races) push(older, "Model test " + y, s ? s.text : y, b.races, (100 * b.wins / b.races).toFixed(1) + "% won (" + b.wins + "/" + b.races + ")", null, "Win record only");
    });
    leads.forEach(function (ld) {
      push(older, clean(ld.name), "Older unseen races", ld.unseen_bets, "—", ld.unseen_roi_pct, "Older races only, not the live result");
    });
    return { recentRows: recent, yearlyRows: older, cd: cd, lr: LR, goal: G, span: recentSpan() };
  }

  function exportSummaryCSV() {
    var model = buildSplitModel();
    var lines = [
      "# Track Edge Paper Summary: recent sealed vs older history (18+ Paper Testing Only - No Real Money)",
      "section,record,time_covered,n,key_metric,roi_pct,plain_verdict,note"
    ];
    [[recentName(model.span), model.recentRows], ["Older history", model.yearlyRows]].forEach(function (s) {
      s[1].forEach(function (r) {
        lines.push([s[0], r.name, r.period, r.n, r.metric, r.roi != null ? r.roi : "", r.verdict, r.note].map(csvSafe).join(","));
      });
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = D.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "track_edge_sealed_paper_summary_" + new Date().toISOString().slice(0, 10) + ".csv";
    D.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function renderSplitCard() {
    var deckWrap = D.getElementById("te90DeckWrap");
    if (!deckWrap || (!STATE.leads && !STATE.goal)) return;
    var fold = D.getElementById("te14SplitFold");
    if (!fold) {
      fold = D.createElement("details");
      fold.id = "te14SplitFold";
      fold.className = "te14-fold";
      fold.open = W.innerWidth > 760;
      fold.innerHTML = '<summary></summary><div class="te14-fold-in"><section class="te14-split-card" id="te14SplitCard"></section></div>';
      var deck = deckWrap.querySelector(".te90-deck");
      if (deck && deck.parentNode === deckWrap) deckWrap.insertBefore(fold, deck);
      else deckWrap.appendChild(fold);
    }
    var card = D.getElementById("te14SplitCard");
    if (!card) return;
    var m = buildSplitModel();
    var isRecent = STATE.view === "recent";
    var title = recentName(m.span) + " vs older history";
    var sum = fold.querySelector("summary");
    if (sum.textContent !== title) sum.textContent = title;
    var comb = m.cd.combined || {}, H = m.goal.history || {};

    function kpi(label, big, small, cls) {
      return '<div class="te14-kpi"><span>' + esc(label) + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(big) + '</b><small>' + esc(small) + '</small></div>';
    }
    function roiKpi(label, n, roi) {
      n = num(n); roi = num(roi);
      if (n == null) return kpi(label, "—", "Not published yet");
      return kpi(label, fmtPct(roi), "N=" + n.toLocaleString("en-AU") + " · " + plainVerdict(n, roi).text, roi > 0 ? "up" : "neg");
    }
    var kpis = '<div class="te14-kpi-strip">' +
      roiKpi("All paper picks, live", comb.live_bets, comb.live_roi_pct) +
      roiKpi("Newest bets only", comb.fresh_bets, comb.fresh_roi_pct) +
      (num(m.lr.races) ? kpi("Written down before the jump", Number(m.lr.races).toLocaleString("en-AU") + " races", (num(m.lr.won) != null ? m.lr.won : "—") + " winners") : kpi("Written down before the jump", "—", "Not published yet")) +
      (num(H.bets_slow) != null ? kpi("Older test, scored on 2025", H.bets_slow + " bets", "Kept separate from live") : kpi("Older test", "—", "Not published yet")) +
      '</div>';

    var rows = isRecent ? m.recentRows : m.yearlyRows;
    var bodyHtml = kpis +
      '<div class="te14-tbl-wrap"><table class="te14-tbl"><thead><tr>' +
      '<th>Paper record</th><th class="num">Bets or races (N)</th><th>Key metric</th><th class="num">Profit (ROI)</th><th>Verdict</th><th>Status</th>' +
      '</tr></thead><tbody>' +
      (rows.length ? rows.map(function (r) {
        return '<tr>' +
          '<td class="strat">' + esc(r.name) + '<small>' + esc(r.period) + '</small></td>' +
          '<td class="num" data-l="N">' + r.n.toLocaleString("en-AU") + '</td>' +
          '<td data-l="Key metric">' + esc(r.metric) + '</td>' +
          '<td class="num" data-l="Profit (ROI)">' + roiBarSVG(r.roi) + ' ' + esc(fmtPct(r.roi)) + '</td>' +
          '<td data-l="Verdict">' + esc(r.verdict) + '</td>' +
          '<td data-l="Status">' + esc(r.note) + '</td>' +
          '</tr>';
      }).join("") : '<tr><td class="strat">No records published yet</td></tr>') +
      '</tbody></table></div>';

    var full =
      '<div class="te14-split-head">' +
      '  <div><h3>Live results kept apart from older history</h3><p>' +
      (m.span ? 'Dated live results run from ' + esc(m.span.text) + '. ' : '') +
      'Each row is one record: its own N and its own profit. A dash means that record has no profit figure.</p></div>' +
      '  <div class="te14-seg" role="group" aria-label="Recent or older results">' +
      '    <button type="button" data-te14-view="recent" aria-pressed="' + String(isRecent) + '">' + esc(recentName(m.span)) + '</button>' +
      '    <button type="button" data-te14-view="yearly" aria-pressed="' + String(!isRecent) + '">Older history</button>' +
      '  </div>' +
      '</div>' +
      '<div class="te14-split-body">' + bodyHtml + '</div>' +
      '<div class="te14-split-foot">' +
      '  <span>Under 30 bets is too early to tell. Under 50 is never promoted. Paper testing only (18+).</span>' +
      '  <button type="button" class="te14-btn green" data-te14-csv-summary="1">Export Summary CSV</button>' +
      '</div>';

    if (card.dataset.h !== full) {
      card.dataset.h = full;
      card.innerHTML = full;
    }
  }

  /* 3. Wrap secondary desktop cards in <=760px mobile fold-away drawers + ensure Law 2 bar */
  function syncMobileFoldsAndLaw2() {
    var deckWrap = D.getElementById("te90DeckWrap");
    if (!deckWrap) return;
    var isMobile = W.innerWidth <= 760;

    // Wrap Commission-Drag card in clean fold-away drawer (open on desktop, folded on <=760px phone)
    var comm = D.getElementById("te90CommCard");
    if (comm && (!comm.parentNode || !comm.parentNode.classList || !comm.parentNode.classList.contains("te14-fold-in"))) {
      var cf = D.createElement("details");
      cf.id = "te14CommFold";
      cf.className = "te14-fold";
      cf.style.gridColumn = "1 / -1";
      cf.open = !isMobile;
      cf.innerHTML = '<summary>Betfair AU Commission-Drag Estimator (5% / 8% / 10%)</summary><div class="te14-fold-in"></div>';
      comm.parentNode.insertBefore(cf, comm);
      cf.querySelector(".te14-fold-in").appendChild(comm);
    }

    // Ensure visible Law 2 mandatory notice with exact required copy
    if (!D.getElementById("te14Law2Notice")) {
      var bar = D.createElement("div");
      bar.id = "te14Law2Notice";
      bar.className = "te14-law2";
      bar.innerHTML =
        '<b>18+ Paper Testing Only — Log paper test (no real money).</b> ' +
        "Paper testing only. Chances are you're about to lose. " +
        'For free and confidential support call <b>Gambling Help 1800 858 858</b> or visit gamblinghelponline.org.au.';
      deckWrap.appendChild(bar);
    }
  }

  /* 4. Strictly suppress HOT badges & luck_z below N=30 anywhere in Racing Tests / Sports Lab DOM */
  function enforceSmallNSuppression() {
    D.querySelectorAll(".np-lab li, .sl-card, .sl-row, .pt-card").forEach(function (el) {
      if (el.dataset && el.dataset.te14Checked === "1") return;
      var txt = el.textContent || "";
      var m = /\bN\s*=\s*(\d+)\b/i.exec(txt) || /\b(\d+)\s+bets\b/i.exec(txt);
      if (!m) return;
      var n = parseInt(m[1], 10);
      if (isFinite(n) && n > 0 && n < 30) {
        el.querySelectorAll(".pt-form, .sl-hot, .badge, span, em").forEach(function (tag) {
          var t = (tag.textContent || "").trim();
          if (/^HOT$/i.test(t)) {
            tag.textContent = "Too early (N<30)";
            tag.classList.add("te90-early");
          } else if (/\bz\s*[=:]?\s*[+-]?\d/i.test(t) && t.length < 28) {
            tag.textContent = "z hidden (N<30)";
          }
        });
      }
      if (el.dataset) el.dataset.te14Checked = "1";
    });
  }

  function renderAll() {
    renderFirstScreenGauge();
    renderSplitCard();
    syncMobileFoldsAndLaw2();
    enforceSmallNSuppression();
  }

  function getJson(u) {
    return fetch(u + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* np.js reloads the feed on its own timer; catch up when its pick is newer than our copy (max once a minute) */
  var lastLoad = 0;
  function refreshSoon() {
    if (Date.now() - lastLoad > 60000) loadData();
  }

  function loadData() {
    lastLoad = Date.now();
    if (W.APP_DATA) STATE.appData = W.APP_DATA;
    Promise.all([
      getJson("best_leads.json"),
      getJson("goal.json"),
      getJson("live_record.json"),
      getJson("racing_lab.json"),
      getJson("sports_lab.json")
    ]).then(function (res) {
      if (res[0]) STATE.leads = res[0];
      if (res[1]) STATE.goal = res[1];
      if (res[2]) STATE.liveRec = res[2];
      if (res[3]) STATE.racing = res[3];
      if (res[4]) STATE.sports = res[4];
      renderAll();
    });
  }

  D.addEventListener("click", function (e) {
    var vb = e.target.closest && e.target.closest("[data-te14-view]");
    if (vb) {
      STATE.view = vb.getAttribute("data-te14-view") === "yearly" ? "yearly" : "recent";
      renderSplitCard();
      return;
    }
    var cb = e.target.closest && e.target.closest("[data-te14-csv-summary]");
    if (cb) {
      exportSummaryCSV();
    }
  });

  if (typeof MutationObserver !== "undefined") {
    var tmr = null;
    new MutationObserver(function () {
      if (tmr) return;
      tmr = setTimeout(function () {
        tmr = null;
        renderAll();
      }, 60);
    }).observe(D.documentElement, { childList: true, subtree: true });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", loadData);
  else loadData();

  W.TE14K = {
    plainVerdict: plainVerdict,
    buildSplitModel: buildSplitModel,
    exportSummaryCSV: exportSummaryCSV,
    setView: function (v) { STATE.view = v === "yearly" ? "yearly" : "recent"; renderSplitCard(); }
  };
})();
