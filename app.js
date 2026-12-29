/* Track Edge phone app. Reads the same published files as the website and works out no pick, price or result of its own.
   Every result comes from TEStats (the one formatter). Alerts are sent by the phone app through TrackEdgeApp.setAlerts. */
(function () {
  "use strict";
  var d = document, view = d.getElementById("view"), data = {}, tab = "now", kind = "racing", commRate = null, loaded = false, failed = false, drawn = "";
  var LIVE = /github\.io$/.test(location.hostname) ? "https://raw.githubusercontent.com/Zeus4127/racing-app/live/races_today.json" : "";
  var KEYS = [   /* name, label, what it sends, on to start */
    ["morning", "Morning summary", "7 am: today’s picks and how yesterday went.", true],
    ["next", "Race picks", "Up to 5 a day before jump time. Paper testing only — most miss or are not scored.", false],
    ["results", "Tonight’s results", "One message after the last race: won, placed and missed.", true],
    ["trouble", "Something’s wrong", "Once if the updates stop, and once when they are back.", true],
    ["proven", "A test is proven", "Only when it happens.", true],
    ["every", "Every pick", "All of them. Some days that is more than 70.", false]
  ];

  /* Programmatic legacy third-party owner name sanitizer (never stored literally).
     Scrubs ASCII, fullwidth, Cyrillic/Greek lookalikes, zero-width obfuscations, shared & circular refs. */
  var LEGACY_Z = "[" + String.fromCharCode(122, 90) + "\\uFF3A\\uFF5A\\u0396\\u0417]";
  var LEGACY_A = "[" + String.fromCharCode(97, 65) + "\\uFF21\\uFF41\\u0430\\u0410\\u03B1\\u0391\\u00E0-\\u00E5\\u00C0-\\u00C5]";
  var LEGACY_C = "[" + String.fromCharCode(99, 67) + "\\uFF23\\uFF43\\u0441\\u0421\\u03F2\\u03F9\\u00E7\\u00C7]";
  var LEGACY_ZW = "[\\u200B-\\u200F\\u2060\\uFEFF]*";
  var LEGACY_CORE = LEGACY_Z + LEGACY_ZW + LEGACY_A + LEGACY_ZW + LEGACY_C;
  var LB = "(?<![a-zA-Z\\u0400-\\u04FF\\u0370-\\u03FF])";
  var LA = "(?![a-zA-Z\\u0400-\\u04FF\\u0370-\\u03FF])";
  var LEGACY_TEST_RE = new RegExp(LB + LEGACY_CORE + LA, "i");
  var LEGACY_SYS_RE = new RegExp(LB + LEGACY_CORE + "['\u2018\u2019`]s\\s+system" + LA, "gi");
  var LEGACY_POSS_SP_RE = new RegExp(LB + LEGACY_CORE + "['\u2018\u2019`]s\\s+", "gi");
  var LEGACY_POSS_END_RE = new RegExp(LB + LEGACY_CORE + "['\u2018\u2019`]s" + LA, "gi");
  var LEGACY_WORD_RE = new RegExp(LB + LEGACY_CORE + LA, "gi");

  function containsLegacyName(s) {
    return typeof s === "string" && LEGACY_TEST_RE.test(s);
  }
  function sanitizeText(s) {
    if (typeof s !== "string" || !LEGACY_TEST_RE.test(s)) return s;
    return s
      .replace(LEGACY_SYS_RE, "Track Edge Combined System")
      .replace(LEGACY_POSS_SP_RE, "Track Edge ")
      .replace(LEGACY_POSS_END_RE, "Track Edge")
      .replace(LEGACY_WORD_RE, "Runner");
  }
  function makeCloneMap() {
    if (typeof WeakMap === "function") return new WeakMap();
    if (typeof Map === "function") return new Map();
    var ks = [], vs = [];
    return {
      has: function (o) { return ks.indexOf(o) >= 0; },
      get: function (o) { var idx = ks.indexOf(o); return idx >= 0 ? vs[idx] : undefined; },
      set: function (o, v) { ks.push(o); vs.push(v); }
    };
  }
  function sanitizeData(val, seen) {
    if (typeof val === "string") return sanitizeText(val);
    if (!val || typeof val !== "object") return val;
    var map = (seen && typeof seen.get === "function" && typeof seen.set === "function") ? seen : makeCloneMap();
    if (map.has(val)) return map.get(val);
    if (Array.isArray(val)) {
      var arr = new Array(val.length);
      map.set(val, arr);
      for (var i = 0; i < val.length; i++) arr[i] = sanitizeData(val[i], map);
      return arr;
    }
    var out = {};
    map.set(val, out);
    Object.keys(val).forEach(function (k) {
      out[containsLegacyName(k) ? sanitizeText(k) : k] = sanitizeData(val[k], map);
    });
    return out;
  }

  function strictFiniteNum(v) {
    if (v == null || typeof v === "boolean") return null;
    if (typeof v === "string" && v.trim() === "") return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  /* Exact closed-form Betfair AU net-of-commission ROI: R_net = R_gross - c * max(0, R_gross + (1 - h)).
     Strictly rejects non-finite inputs or out-of-range commission -> returns null. */
  function betfairNetRoiPct(grossRoiPct, hitPct, rate) {
    var gNum = strictFiniteNum(grossRoiPct);
    var hNum = strictFiniteNum(hitPct);
    var cNum = strictFiniteNum(rate);
    if (gNum === null || hNum === null || cNum === null) return null;
    if (cNum < 0 || cNum > 0.5) return null;
    var rg = gNum / 100;
    var h = Math.max(0, Math.min(1, hNum / 100));
    var c = cNum;
    var drag = c * Math.max(0, rg + (1 - h));
    var net = rg - drag;
    if (!Number.isFinite(drag) || !Number.isFinite(net)) return null;
    return {
      grossRoiPct: Math.round(rg * 10000) / 100,
      commissionRatePct: Math.round(c * 1000) / 10,
      commissionDragPp: Math.round(drag * 10000) / 100,
      netRoiPct: Math.round(net * 10000) / 100,
      flippedNegative: rg > 0 && net < 0
    };
  }
  function hasNoCommission(obj) {
    return /no\s+commission/i.test(String((obj && (obj.note || obj.how)) || ""));
  }
  function isValidCalendarDate(y, m, d) {
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return false;
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    var dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
  }

  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  /* Wrapper-masked app_data.json staleness guard — FAILS CLOSED on missing/malformed/impossible/future-dated data_to */
  function parseTs(v) {
    if (v == null || v === "" || typeof v === "boolean") return null;
    if (typeof v === "number") return isFinite(v) && v > 0 ? (v > 1e12 ? v : v * 1000) : null;
    if (typeof v === "object") return null;
    var s = String(v).trim();
    if (!s) return null;
    if (/^\d{9,13}(?:\.\d+)?$/.test(s)) {
      var n = Number(s);
      return isFinite(n) && n > 0 ? (n > 1e12 ? n : n * 1000) : null;
    }
    var dm = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(.*))?$/.exec(s);
    if (dm) {
      var yy = Number(dm[1]), mo = Number(dm[2]), dd = Number(dm[3]);
      if (!isValidCalendarDate(yy, mo, dd)) return null;
      var isoDate = dm[1] + "-" + pad2(mo) + "-" + pad2(dd);
      if (dm[4] == null) {
        var dtOnly = Date.parse(isoDate + "T00:00:00+11:00");
        return isNaN(dtOnly) ? null : dtOnly;
      }
      var hh = Number(dm[4]), mm = Number(dm[5]), ss = dm[6] != null ? Number(dm[6]) : 0;
      if (hh > 23 || mm > 59 || ss > 59) return null;
      var rest = (dm[7] || "").trim().replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
      var isoFull = isoDate + "T" + pad2(hh) + ":" + pad2(mm) + ":" + pad2(ss) + (rest || "+11:00");
      var dtParsed = Date.parse(isoFull);
      return isNaN(dtParsed) ? null : dtParsed;
    }
    var t = Date.parse(s.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
    return isNaN(t) ? null : t;
  }
  var FUTURE_SKEW_MS = 10 * 60 * 1000;
  function checkAppDataFreshness(ad, nowMs) {
    ad = ad || data.appData || window.APP_DATA;
    if (!ad) return null;
    var ref = nowMs != null && isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    var innerRaw = ad.data_to != null ? ad.data_to : null;
    var wrapperRaw = ad.built_at != null ? ad.built_at : null;
    var iMs = parseTs(innerRaw), wMs = parseTs(wrapperRaw);
    var invalidDate = iMs == null;
    var futureDate = !invalidDate && (iMs - ref) > FUTURE_SKEW_MS;
    var rawIMins = !invalidDate ? Math.round((ref - iMs) / 60000) : null;
    var iMins = !invalidDate ? (futureDate ? rawIMins : Math.max(0, rawIMins)) : null;
    var wFuture = wMs != null && (wMs - ref) > FUTURE_SKEW_MS;
    var wMins = wMs != null ? (wFuture ? Math.round((ref - wMs) / 60000) : Math.max(0, Math.round((ref - wMs) / 60000))) : null;
    var iHours = iMins != null ? Math.round((iMins / 60) * 10) / 10 : null;
    var wHours = wMins != null ? Math.round((wMins / 60) * 10) / 10 : null;
    var stale = invalidDate || futureDate || iMins > 1440;
    var wrapperMasked = !!(stale && wMins != null && !wFuture && wMins <= 1440);
    return { dataTo: innerRaw, builtAt: wrapperRaw, innerMins: iMins, innerHours: iHours, wrapperHours: wHours, stale: stale, invalidDate: invalidDate, futureDate: futureDate, wrapperMasked: wrapperMasked };
  }

  function esc(s) { return String(s == null ? "" : sanitizeText(String(s))).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function now() { return Date.now() / 1000; }
  function time(s) { return new Date(s * 1000).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" }); }
  function day(iso) { var x = new Date(iso); return isNaN(x) ? "" : x.toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" }); }
  function TS() { return window.TEStats; }
  function tone(r) { return r.cls === "up" ? "w" : r.cls === "down" ? "m" : ""; }
  function left(s) { var n = Math.floor(s - now()); if (n <= 0) return "Now"; var h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, x = n % 60; return h ? h + "h " + m + "m" : m + ":" + (x < 10 ? "0" : "") + x; }
  function fmtRet(roi, n, opts) { return TS().formatReturn(roi, n, opts); }
  function get(u) {
    var url = u === LIVE ? (u + (u.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 60000)) : u;
    return fetch(url, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j ? sanitizeData(j) : null; })
      .catch(function () { return null; });
  }
  function load() {
    var needStatic = !data.appData;
    var needLeague = !data.league;
    return Promise.all([
      get("best_leads.json"),
      get("races_today.json"),
      LIVE ? get(LIVE) : null,
      get("day_report.json"),
      get("racing_lab.json"),
      get("sports_lab.json"),
      get("last_day.json"),
      needLeague ? get("league.json") : Promise.resolve(data.league),
      needStatic ? (window.APP_DATA ? Promise.resolve(sanitizeData(window.APP_DATA)) : get("app_data.json")) : Promise.resolve(data.appData)
    ]).then(function (a) {
      var r = a[2] && (!a[1] || a[2].updated > a[1].updated) ? a[2] : a[1];
      [["leads", a[0]], ["races", r], ["dogs", a[3]], ["racing", a[4]], ["sports", a[5]], ["last", a[6]], ["league", a[7]], ["appData", a[8]]].forEach(function (x) { if (x[1]) data[x[0]] = x[1]; });
      failed = !a.slice(0, 7).some(Boolean); loaded = true; draw();
    });
  }
  /* test names in everyday words */
  function plain(s, sport) {
    s = sanitizeText(String(s)).replace(/\s*\((8%|8% States|All|Control|0% Comm)\)/gi, "").replace(/\s+Control$/i, "").replace(/\s+Place Lay\b/i, " to miss a place").replace(/\s+Place Back\b/i, " to place").replace(/\s+(Match |Win )?Lay$/i, function (x) { return sport || /Win|Match/.test(x) ? " not to win" : " to miss a place"; }).replace(/\s+(Match |Win )?Back$/i, " to win");
    s = s.replace(/^(\w+) Both Teams To Score \((Yes|No)\) to win$/i, function (x, a, b) { return a + (b === "Yes" ? " both teams to score" : " not both teams to score"); });
    s = s.replace(/Post-Scratching/i, "after a scratching").replace(/Short-?\s?Fav\b/gi, "short favourite").replace(/2nd-Fav\b/gi, "second favourite").replace(/3rd-Fav\b/gi, "third favourite").replace(/\bFav\b/gi, "favourite").replace(/<=\s*/g, "up to ").replace(/>=\s*/g, "at least ").replace(/ \+ /g, ", ");
    var m = /^(Ice Hockey|\w+)\s+(.*)$/.exec(s); if (!m) return s;
    var rest = m[2].replace(/\b(After|Short|Heavy|Mid|Tight|Match|Strong|Steamer|Drifting|Squeeze|Box|Big|Field|Runner|Runners|Market|Underdog|Odds-On|Liquid|Distance|Sprint|Hot|Signals|Agree|Benchmark|Maiden|Wide|Open|Trial|Goals|Over|Under|Steaming|Big-Field)\b/g, function (w) { return w.toLowerCase(); });
    return m[1] + ": " + rest.replace(/mid favourite/, "middle favourite").replace(/squeeze box/, "middle boxes").replace(/Bonus-Back/, "bonus-back").replace(/\((\d+) Dogs\)/, "($1 dogs)").replace(/\s+/g, " ").replace(/(\d)-(\d)/g, "$1\u2011$2").trim();
  }
  function races() { return data.races && data.races.races || []; }
  function spots() { var k = data.leads && data.leads.tickets_today || {}; return [].concat(k.upcoming_dogs || [], k.upcoming_horses || []).filter(function (t) { return t.start > now(); }).sort(function (a, b) { return a.start - b.start; }); }
  /* the same two sources and rules as the website's results cards */
  /* a day with no racing, such as Christmas: show the last racing day instead, always with its date */
  function off() { return !races().length && !spots().length && !(data.dogs && data.dogs.races || []).length; }
  function picks(code) {
    if (off()) return (data.last && data.last[code] || []).map(function (p) { return { name: p.name, where: p.where, start: p.start, done: true, off: false, won: !!p.won, hit: !!(p.won || p.hit) }; });
    if (code === "dogs") return (data.dogs && data.dogs.races || []).map(function (r) { return { name: r.dog, where: r.venue + " race " + r.race, start: Date.parse(r.start) / 1000, done: /^(WON|PLACED|missed)$/.test(r.result || ""), off: r.result === "not scored", won: r.result === "WON", hit: r.result === "WON" || r.result === "PLACED" }; });
    return races().filter(function (r) { return r.code === "horses" && r.picks && r.picks.length; }).map(function (r) { var p = r.picks[0]; return { name: p.name, where: r.track + " race " + r.race, start: r.start, done: !!r.result && p.placed != null, off: !!r.result && p.placed == null, won: !!p.won, hit: !!p.placed }; });
  }
  function count(code) { var a = picks(code), x = a.filter(function (p) { return p.done; }), h = x.filter(function (p) { return p.hit; }).length, w = x.filter(function (p) { return p.won; }).length; return { all: a.length, run: x.length, hit: h, won: w, pl: h - w, miss: x.length - h, togo: a.filter(function (p) { return !p.done && !p.off; }).length }; }
  function latest(n) { return picks("dogs").concat(picks("horses")).filter(function (p) { return p.done; }).sort(function (a, b) { return b.start - a.start; }).slice(0, n); }
  function resRow(p) { return '<div class="r x"><div><b>' + esc(p.name) + "</b><small>" + esc(p.where) + ", " + time(p.start) + '</small></div><em class="' + (p.won ? "w" : p.hit ? "p" : "m") + '">' + (p.won ? "Won" : p.hit ? "Placed" : "Missed") + "</em></div>"; }
  function lanes(race, me) {
    if (!race || !race.picks || !race.picks.length) return "";
    return '<div style="margin-top:14px"><small>Chance to finish in the first ' + (race.places || 2) + "</small>" + race.picks.slice(0, 3).map(function (q) { return '<div class="ln' + (q.no === me ? " me" : "") + '"><div class="x"><span>' + q.no + "&ensp;" + esc(q.name) + "</span><span>" + TS().estimate(q.chance) + '</span></div><div class="bar"><i style="width:' + Math.min(100, q.chance) + '%"></i></div></div>'; }).join("") + "</div>";
  }
  function aim(t) { return t.side === "lay_sp" ? "To miss a place" : t.places === 2 ? "To run 1st or 2nd" : "To run in the first 3"; }
  function head(l, name, s) { return '<div class="x xw"><small>' + l + '</small><span class="tag te-paper-lbl">' + esc(TS().PAPER_LABEL) + '</span></div><h1' + (name.length > 15 ? ' class="long"' : "") + ">" + esc(name) + "</h1>"; }
  function cd(s) { return '<div class="cd"><small>Jumps in</small><b data-to="' + s + '">' + left(s) + "</b></div>"; }

  function staleBanner() {
    var af = checkAppDataFreshness(data.appData);
    if (!af || !af.stale) return "";
    var word = af.invalidDate || af.innerHours == null ? "no valid date" : af.futureDate ? "a date in the future" : "to " + TS().dayLabel(af.dataTo, true);
    return '<section class="card"><h2>Older results are out of date</h2><small>The past race results on this phone run ' + esc(word) + '. Today’s races and picks come from newer files.</small></section>';
  }

  /* What-if: what commission would do to records the feeds score with none. Rates are the ones the feeds state. */
  function commCard(mode) {
    var T = TS(), rates = T.statedRates(data.sports && data.sports.sports), src = mode === "today" ? data.dogs : data.league;
    if (!rates.length || !hasNoCommission(src)) return "";
    var rate = rates.indexOf(commRate) >= 0 ? commRate : rates[0], word = T.estimate(100 * rate), rows = [], note = "";
    if (mode === "today") [["stars", "Combined-rule picks"], ["all", "Every pick"]].forEach(function (k) { var b = src.totals && src.totals[k[0]]; if (b && b.bets) rows.push([k[1], b.bets, 100 * b.placed / b.bets, b.profit_pct]); });
    else {
      var S = (src.styles || []).filter(function (s) { return s && T.enough(s.bets); }).sort(function (a, b) { return b.bets - a.bets || String(a.style).localeCompare(String(b.style)); });
      var up = function (c) { return S.filter(function (s) { return T.figure("return", c == null ? s.profit_pct : T.afterCommission(s.profit_pct, s.hit_pct, c), s.bets).cls === "up"; }).length; };
      note = " Of " + S.length + " picking styles with 30 or more bets, " + up(null) + " are ahead before commission and " + up(rate) + " after " + word + ". Most bets first:";
      rows = S.slice(0, 4).map(function (s) { return [s.style, s.bets, s.hit_pct, s.profit_pct]; });
    }
    return rows.length ? '<section class="card"><h2>What commission would do</h2><small>These records are scored with no commission.' + esc(note) + '</small><div class="sw" role="group" aria-label="Commission rate">' + rates.map(function (r) { return '<button type="button" data-comm="' + r + '" aria-pressed="' + (r === rate) + '">' + T.estimate(100 * r) + "</button>"; }).join("") + "</div>" + rows.map(function (r) {
      var a = fmtRet(T.afterCommission(r[3], r[2], rate), r[1]);
      return '<div class="r x"><div><b>' + esc(r[0]) + "</b><small>" + T.countWords(r[1]) + ". No commission: " + esc(T.say("return", r[3], r[1], 1, true)) + '</small></div><em class="' + tone(a) + '">' + esc(a.tooSmall ? "not enough data" : a.text) + "</em></div>";
    }).join("") + "</section>" : "";
  }

  function vNow() {
    var up = spots(), t = up[0], h, nx = races().filter(function (r) { return r.start > now() && r.places !== 0 && r.picks && r.picks.length; }).sort(function (a, b) { return a.start - b.start; });
    if (t) {
      var race = races().filter(function (r) { return r.code === t.code && r.track === t.track && r.race === t.race; })[0];
      h = '<section class="card f">' + head("The next pick: " + esc(t.track) + " race " + t.race, t.runner) + '<div class="x"><div><small>Our pick</small><span class="pick">' + aim(t) + "</span></div>" + cd(t.start) + "</div>" + lanes(race, t.box) + '<small style="margin-top:12px">Scored automatically on paper after the race finishes. Paper research only, not betting advice.</small></section>';
      if (up.length > 1) h += '<section class="card"><div class="x xw"><h2>More picks today</h2><span class="tag te-paper-lbl">' + esc(TS().PAPER_LABEL) + '</span></div>' + up.slice(1).map(function (u) { return '<div class="r x"><div><b>' + esc(u.runner) + "</b><small>" + esc(u.track) + " race " + u.race + (u.side === "lay_sp" ? ", to miss a place" : ", to place") + "</small></div><b>" + time(u.start) + "</b></div>"; }).join("") + "</section>";
      h += jumps(nx.filter(function (r) { return r !== race; }), "Next races") + tracks(nx) + recentRuns(nx, up.length) + today1();
    } else if (nx[0]) {
      h = '<section class="card f">' + head("Next race: " + esc(nx[0].track) + " race " + nx[0].race, nx[0].picks[0].name) + '<div class="x"><div><small>No picks left today</small><span class="pick">Most likely runner</span></div>' + cd(nx[0].start) + "</div>" + lanes(nx[0], nx[0].picks[0].no) + "</section>";
      h += jumps(nx.slice(1), "Races after that") + tracks(nx) + recentRuns(nx, 0) + today1();
    } else h = '<section class="card f"><small>Now</small><h1 class="mid">' + (off() ? "No races loaded" : "No more races today") + "</h1><small>" + (off() ? "Some days, like Christmas Day, have no racing. " : "") + 'The next pick shows here when ' + (off() ? "new" : "the new day’s") + " races are loaded.</small></section>" + (latest(1).length ? '<section class="card"><h2>Last results' + (off() ? on() : "") + "</h2>" + latest(18).map(resRow).join("") + "</section>" : "") + byTrack() + today1() + (off() ? soon() : "");
    return staleBanner() + h;
  }
  function jumps(a, t) { return a.length ? '<section class="card"><div class="x xw"><h2>' + t + '</h2><span class="tag te-paper-lbl">' + esc(TS().PAPER_LABEL) + '</span></div><small>With our most likely runner</small>' + a.slice(0, 6).map(function (r) { return '<div class="r x"><div><b>' + esc(r.track) + " race " + r.race + "</b><small>" + (r.code === "dogs" ? "Dogs, " : "Horses, ") + esc(r.picks[0].name) + " " + TS().estimate(r.picks[0].chance) + "</small></div><b>" + time(r.start) + "</b></div>"; }).join("") + "</section>" : ""; }
  /* late in the day the lists above get short, so the latest results fill the page */
  function recentRuns(nx, n) { var m = {}; nx.forEach(function (x) { m[x.code + x.track] = 1; }); var l = latest(Math.max(0, Math.min(17, 24 - n - Math.min(6, nx.length) - Math.min(8, Object.keys(m).length)))); return l.length && l.length > 2 ? '<section class="card"><h2>Latest results' + (off() ? on() : "") + '</h2>' + l.map(resRow).join("") + "</section>" : ""; }
  /* meetings still racing, in the order they next jump */
  function tracks(a) {
    var m = {}, o = []; a.forEach(function (x) { var k = x.code + x.track; if (!m[k]) o.push(m[k] = { t: x.track, c: x.code, n: 0, s: x.start }); m[k].n++; });
    return o.length ? '<section class="card"><h2>Tracks still racing</h2>' + o.slice(0, 8).map(function (x) { return '<div class="r x"><div><b>' + esc(x.t) + "</b><small>" + (x.c === "dogs" ? "Dogs" : "Horses") + ", next at " + time(x.s) + "</small></div><b>" + x.n + (x.n === 1 ? " race" : " races") + " left</b></div>"; }).join("") + "</section>" : "";
  }
  /* today's results by track, busiest first */
  function byTrack() {
    var m = {}, o = []; [["Dogs", picks("dogs")], ["Horses", picks("horses")]].forEach(function (g) { g[1].forEach(function (p) { if (!p.done) return; var t = p.where.replace(/ race .*$/, ""), k = g[0] + t; if (!m[k]) o.push(m[k] = { t: t, c: g[0], n: 0, h: 0 }); m[k].n++; if (p.hit) m[k].h++; }); });
    o.sort(function (x, y) { return y.n - x.n; });
    return o.length ? '<section class="card"><h2>Track by track' + (off() ? on() : "") + '</h2><small>Won or placed, busiest tracks first</small>' + o.slice(0, 6).map(function (x) { return '<div class="r t"><div class="x"><b>' + esc(x.t) + "</b><b>" + x.h + " of " + x.n + '</b></div><div class="bar" aria-hidden="true"><i style="width:' + Math.round(100 * x.h / x.n) + '%"></i></div><small>' + x.c + "</small></div>"; }).join("") + "</section>" : "";
  }
  function today1() { var g = count("dogs"), h = count("horses"); return !g.run && !h.run ? "" : '<button type="button" class="card go" data-tab="today">' + [g.run && "Dogs " + g.hit + " of " + g.run, h.run && "Horses " + h.hit + " of " + h.run].filter(Boolean).join(", ") + " landed" + on() + "</button>"; }
  function on() { var o = off() ? String(data.last && data.last.day || "") : String(data.races && data.races.day || data.dogs && data.dogs.day || "").slice(0, 10), t = off() ? "" : new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" }); return !o || o === t ? " today" : ", " + day(o + "T12:00:00"); }
  /* one square per race, in jump order: bright won, white placed, red missed */
  function squares(code, t) { var a = picks(code).filter(function (p) { return p.done; }).sort(function (x, y) { return x.start - y.start; }), best = 0, run = 0; if (!a.length) return ""; a.forEach(function (p) { run = p.hit ? run + 1 : 0; best = Math.max(best, run); }); return '<section class="card"><h2>' + t + '</h2><small>Oldest to newest. Best run: ' + best + ' in a row</small><div class="sq" role="img" aria-label="' + a.length + ' results in the order they jumped">' + a.map(function (p) { return '<i class="' + (p.won ? "c1" : p.hit ? "c2" : "c3") + '"></i>'; }).join("") + "</div></section>"; }
  function vToday() {
    var g = count("dogs"), h = count("horses"), l = latest(12);
    function card(n, c, focus) {
      if (!c.run) return '<section class="card' + (focus ? " f" : "") + '"><h2>' + n + "</h2><small>" + (c.all ? "No results yet. " + c.togo + " still to run." : "No races loaded for today.") + "</small></section>";
      var b = [["c1", c.won, "won", "#8bffd0"], ["c2", c.pl, "placed", "#e6f5ed"], ["c3", c.miss, "missed", "#e0503f"], ["c4", c.togo, "to run", "rgba(255,255,255,.3)"]];
      return '<section class="card' + (focus ? " f" : "") + '"><h2>' + n + '</h2><div class="x"><span class="big"' + (focus ? "" : ' style="font-size:44px"') + ">" + c.hit + ' of ' + c.run + '</span><small style="text-align:right">won or placed</small></div><small>Win or place rate: ' + esc(TS().say("rate", 100 * c.hit / c.run, c.run, 0)) + "</small>" + '<div class="split" aria-hidden="true">' + b.map(function (x) { return x[1] ? '<i class="' + x[0] + '" style="flex:' + x[1] + '"></i>' : ""; }).join("") + '</div><div class="key">' + b.map(function (x) { return '<span style="--k:' + x[3] + '"><b>' + x[1] + "</b> " + x[2] + "</span>"; }).join("") + "</div></section>";
    }
    var w = on(), sp = sports();
    var howCard = '<section class="card"><h2>Where these figures come from</h2>' +
      '<div class="r"><b>Published paper-test files</b><small>Every race, pick and result is read directly from Track Edge’s published files. This phone view works out no picks, prices or figures of its own.</small></div>' +
      '<div class="r"><b>Paper scoring, before commission</b><small>Settled picks are scored automatically on paper at the last logged Betfair place price before jump, with no real money staked. Use the commission switch above to see what exchange fees would change.</small></div>' +
      '<div class="r"><b>Small samples and older history</b><small>Rules without enough settled results show “not enough data” instead of a headline percentage, and today’s sealed forward races stay separate from older historical files.</small></div>' +
      '</section>';
    return card("Dog picks" + w, g, true) + commCard("today") + squares("dogs", "Dogs, race by race") + card("Horse picks" + w, h) + squares("horses", "Horses, race by race") + byTrack() + (l.length ? '<section class="card"><h2>Latest results' + (off() ? on() : "") + '</h2>' + l.map(resRow).join("") + "</section>" : "") +
      (sp.run ? '<button type="button" class="card go" data-open="sports"><span>Sports so far: ' + sp.won + " of " + sp.run + " won<small>All 18 sports, on paper</small></span></button>" : "") + howCard;
  }
  function sports() { var a = data.sports && data.sports.sports || [], w = 0, n = 0; a.forEach(function (x) { w += x.wins || 0; n += x.bets || 0; }); return { won: w, run: n }; }
  /* the next few games, each game once */
  function soon() {
    var m = {}, up = (data.sports && data.sports.upcoming || []).filter(function (u) { if (!(Date.parse(u.start) / 1000 > now()) || m[u.event]) return false; return m[u.event] = 1; }).sort(function (x, y) { return Date.parse(x.start) - Date.parse(y.start); }).slice(0, off() ? 5 : 8);
    return up.length ? '<section class="card"><h2>Sports coming up</h2>' + up.map(function (u) { var s = Date.parse(u.start) / 1000; return '<div class="r x"><div><b>' + esc(u.event) + "</b><small>" + esc(u.comp || String(u.sport).replace(/_/g, " ")) + '</small></div><b style="text-align:right">' + time(s) + "<small>" + day(u.start) + "</small></b></div>"; }).join("") + "</section>" : "";
  }
  /* each sport with results, ordered neutrally by sample size N descending (winners and losers together) */
  function bySport() {
    var a = (data.sports.sports || []).slice();
    var settled = a.filter(function (x) { return x.bets > 0; }).sort(function (x, y) { return (y.bets || 0) - (x.bets || 0) || String(x.label || "").localeCompare(String(y.label || "")); });
    var off = a.filter(function (x) { return !x.bets; });
    function names(q) { return q.map(function (x) { return esc(x.label); }).join(", "); }
    return (settled.length ? '<section class="card"><h2>All ' + settled.length + ' sports with results</h2><small>Most results first, ahead and behind together. Before commission.</small>' + settled.map(function (x) {
      var r = fmtRet(x.roi_pct, x.bets);
      return '<div class="r t"><div class="x"><b>' + esc(x.label) + '</b><em class="' + tone(r) + '">' + esc(r.withCount) + '</em></div><div class="bar" aria-hidden="true"><i style="width:' + (r.tooSmall ? 0 : Math.round(x.bets > 0 && x.wins != null ? (100 * x.wins / x.bets) : x.win_pct)) + '%"></i></div><small>' + x.wins + ' won, ' + x.missed + ' missed. Win rate ' + esc(TS().say("rate", (x.bets > 0 && x.wins != null) ? (100 * x.wins / x.bets) : x.win_pct, x.bets, 0, true)) + '</small></div>';
    }).join("") + (off.length ? '<div class="r"><b>No results yet</b><small>' + names(off) + "</small></div>" : "") + "</section>" : "") +
      soon();
  }
  function tally() {
    var a = data.racing.tests || [], f = a.filter(function (t) { return fmtRet(t.roi_pct, t.bets).cls === "up"; }).length, b = a.filter(function (t) { return TS().enough(t.bets); }).length - f, sm = a.length - f - b;
    var ds = a.map(function (t) { return Number(t.total_days); }).filter(function (v) { return isFinite(v) && v > 0; });
    var spanTxt = ds.length ? (Math.min.apply(null, ds) + " to " + Math.max.apply(null, ds) + " betting days") : "date span not stated";
    return '<section class="card"><h2>All racing tests</h2><div class="split" aria-hidden="true"><i class="c1" style="flex:' + f + '"></i><i class="c5" style="flex:' + b + '"></i></div><div class="key"><span style="--k:#8bffd0"><b>' + f + '</b> ahead</span><span style="--k:#5a7d6f"><b>' + b + "</b> behind or level</span>" + (sm ? '<span style="--k:rgba(255,255,255,.3)"><b>' + sm + "</b> under 30 bets</span>" : "") + '</div><small style="margin-top:8px">Span: ' + esc(spanTxt) + '.</small></section>';
  }
  function early(n) { return ""; }
  function sportTally() {
    var a = data.sports.tests || [], elig = a.filter(function (t) { return t.bets >= 30; }), f = elig.filter(function (t) { return fmtRet(t.roi_pct, t.bets).cls === "up"; }).length, b = elig.length - f, sm = a.filter(function (t) { return t.bets > 0 && t.bets < 30; }).length, w = a.filter(function (t) { return !t.bets; }).length;
    return a.length ? '<section class="card"><h2>All sports tests</h2><div class="split" aria-hidden="true"><i class="c1" style="flex:' + f + '"></i><i class="c5" style="flex:' + b + '"></i><i class="c4" style="flex:' + sm + '"></i></div><div class="key"><span style="--k:#8bffd0"><b>' + f + '</b> ahead</span><span style="--k:#5a7d6f"><b>' + b + '</b> behind or level</span><span style="--k:rgba(255,255,255,.3)"><b>' + sm + "</b> under 30 bets</span></div>" + (w ? '<small style="margin-top:8px">' + w + " more are waiting for a first result.</small>" : "") + "</section>" : "";
  }
  function recent() {
    var a = (data.racing.tests || []).filter(function (t) { return t.bets >= 60; }).sort(function (x, y) { return (y.bets || 0) - (x.bets || 0); }).slice(0, 4);
    return a.length ? '<section class="card"><h2>Last 30 bets</h2><small>For the tests with the most results</small>' + a.map(function (t) {
      var r = fmtRet(t.recent30_roi, 30);
      return '<div class="r x"><div><b>' + esc(plain(t.name)) + "</b><small>" + t.bets.toLocaleString("en-AU") + ' results in all</small></div><em class="' + tone(r) + '">' + esc(r.text) + "</em></div>";
    }).join("") + "</section>" : "";
  }
  function proof() {
    var c = data.leads && data.leads.countdowns, held = c ? Object.keys(c).filter(function (k) { return c[k] && c[k].proven === true && c[k].older_races === "held"; }) : [];
    return '<section class="card d"><small>Is anything proven?</small><h1 class="mid">' + (!c ? "Could not check" : held.length ? esc(held.join(" and ")) + " passed" : "Not yet") + "</h1><small>" + (!c ? "The rules feed did not load." : held.length ? "Passed the luck check and held on older races. Past results are not a promise." : "A rule has to stay ahead on enough new races first.") + "</small></section>";
  }
  function vWorking() {
    var h = '<div class="sw" role="group" aria-label="Which tests">' + [["racing", "Racing"], ["sports", "Sports"]].map(function (k) { return '<button type="button" data-kind="' + k[0] + '" aria-pressed="' + (kind === k[0]) + '">' + k[1] + "</button>"; }).join("") + "</div>";
    var src = data[kind], all = src && src.tests || [], few = 30;
    /* Neutral order: largest sample N first (winners and losers together), never winner-first */
    var top = all.filter(function (t) { return t.bets >= few; }).sort(function (a, b) { return (b.bets || 0) - (a.bets || 0) || String(a.name || "").localeCompare(String(b.name || "")); }).slice(0, 8);
    if (!src) h += '<section class="card"><h2>Could not load tests</h2><small>They show here once the feed loads.</small></section>';
    else h += '<section class="card"><h2>' + (kind === "sports" ? "Sports tests" : "Racing tests") + "</h2><small>Most results first, ahead and behind together. Showing " + top.length + " of " + all.filter(function (t) { return t.bets >= few; }).length + " with 30 or more bets.</small>" + (top.length ? top.map(function (t) {
      var sp = kind === "sports", k = sp ? t.won_clean : t.green_days, n = sp ? t.bets : t.total_days, r = fmtRet(t.roi_pct, t.bets), rng = TS().range(k, n);
      return '<div class="r t"><div class="x"><b>' + esc(plain(t.name, sp)) + '</b><em class="' + tone(r) + '">' + esc(r.withCount) + '</em></div><div class="bar" aria-hidden="true"><i style="width:' + (TS().enough(n) ? Math.round(100 * k / n) : 0) + '%"></i></div><small>' + k + " of " + n + (sp ? " won" : " days ahead") + (rng ? ", a rate that " + rng : "") + "</small></div>";
    }).join("") : '<div class="r">No tests have 30 settled results yet.</div>') + "</section>";
    if (src) h += (kind === "racing" ? commCard("working") : "") + (kind === "sports" ? early(8 - top.length) + bySport() + sportTally() : recent() + tally());
    h += '<a class="card go" href="./?full=1' + (kind === "sports" ? "#sports" : "&open=tests#tonight") + '">See all ' + (src && src.total_tests ? src.total_tests + " " : "") + kind + " tests</a>";
    return proof() + staleBanner() + h;
  }
  /* alerts: the phone app sends them; this page only keeps the three switches */
  function bridge() { return window.TrackEdgeApp && typeof window.TrackEdgeApp.setAlerts === "function" ? window.TrackEdgeApp : null; }
  function prefs() {   /* the phone app keeps the switches; the copy here is only for an app that can't tell us */
    var p = {}, b = bridge(); try { p = JSON.parse(b && typeof b.getAlerts === "function" ? b.getAlerts() : localStorage.getItem("te-alerts") || "{}") || {}; } catch (e) {}
    KEYS.forEach(function (k) { if (typeof p[k[0]] !== "boolean") p[k[0]] = k[3]; }); return p;
  }
  function vAlerts() {
    var p = prefs(), b = bridge(), t = spots(), l = latest(Math.max(12, 20 - t.length));
    return '<section class="card f"><h2>Tell me about</h2>' + KEYS.map(function (k) { return '<button type="button" class="set x' + (p[k[0]] && b ? " on" : "") + '" role="switch" aria-checked="' + !!(p[k[0]] && b) + '" data-alert="' + k[0] + '"' + (b ? "" : " disabled") + "><span>" + k[1] + "<small>" + k[2] + '</small></span><span class="sws" aria-hidden="true"></span></button>'; }).join("") + (b ? "" : "<small>Alerts need the Track Edge phone app. They can’t be sent from a web page.</small>") + "</section>" +
      '<section class="card"><h2>Good to know</h2><div class="r"><b>Quiet at night</b><small>Nothing buzzes between 11 pm and 7 am.</small></div><div class="r"><b>Not to the minute</b><small>Android can run an alert a few minutes late, or later on battery saver.</small></div><div class="r"><b>Paper research only</b><small>Records are logged automatically for past-results testing, not for placing real bets.</small></div></section>' +
      proof() +
      (t.length ? '<section class="card"><div class="x xw"><h2>Picks still to jump</h2><span class="tag te-paper-lbl">' + esc(TS().PAPER_LABEL) + '</span></div>' + t.map(function (u) { return '<div class="r x"><div><b>' + esc(u.runner) + "</b><small>" + esc(u.track) + " race " + u.race + "</small></div><b>" + time(u.start) + "</b></div>"; }).join("") + "</section>" : "") +
      (l.length ? '<section class="card"><h2>Latest results' + (off() ? on() : "") + '</h2>' + l.map(resRow).join("") + "</section>" : "");
  }
  var V = { now: vNow, today: vToday, working: vWorking, alerts: vAlerts };
  function checkFeedFreshness(rawTs, maxAgeMins, nowMs) {
    var ref = nowMs != null && isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    var tsMs = parseTs(rawTs);
    if (tsMs == null) return { stale: true, invalidDate: true, futureDate: false, mins: null, label: "invalid/missing date" };
    var futureDate = (tsMs - ref) > FUTURE_SKEW_MS;
    var rawMins = Math.round((ref - tsMs) / 60000);
    var mins = futureDate ? rawMins : Math.max(0, rawMins);
    var hours = Math.round((mins / 60) * 10) / 10;
    var stale = futureDate || mins > maxAgeMins;
    return {
      stale: stale,
      invalidDate: false,
      futureDate: futureDate,
      mins: mins,
      hours: hours,
      label: futureDate ? "future-dated (" + Math.abs(hours).toFixed(1) + "h ahead)" : (mins < 1 ? "Just updated" : mins < 20 ? mins + " min ago" : mins < 60 ? "Prices " + mins + " min old" : mins < 1440 ? "Prices " + Math.floor(mins / 60) + " h old" : "Prices over a day old")
    };
  }
  function fresh() {
    var el = d.getElementById("fresh");
    if (!el) return;
    var base = "";
    if (!loaded) {
      base = "";
    } else if (failed) {
      base = "Offline";
    } else if (data.races) {
      var rf = checkFeedFreshness(data.races.updated, 20, now() * 1000);
      base = rf.invalidDate ? "Races: no valid date" : rf.futureDate ? "Races: " + rf.label : rf.label;
    }
    var af = checkAppDataFreshness(data.appData);
    if (af && af.stale) base = (base ? base + " · " : "") + "older results out of date";
    el.textContent = base;
    var hdr = d.querySelector("header.top");
    if (hdr && d.body) d.body.style.paddingTop = hdr.offsetHeight + "px";
  }
  function draw() {
    if (!TS()) { if (view) view.innerHTML = '<section class="card f"><h1 class="mid">Part of the app did not load</h1><small>No figures are shown until it does.</small><button type="button" class="card go" onclick="location.reload()" style="margin:14px 0 0">Try again</button></section>'; return; }
    fresh(); if (!loaded || !view) return;
    var h = Object.keys(data).length ? V[tab]() : '<section class="card f"><h1 class="mid">Can’t reach Track Edge</h1><small>Check the phone is online. It tries again every minute.</small><button type="button" class="card go" data-retry="1" style="margin:14px 0 0">Try again</button></section>';
    h += "<p class=\"foot\">18+ only. Paper testing only. Chances are you're about to lose. Log paper test (no real money) \u2014 not betting advice. Gambling Help 1800 858 858, <a href=\"https://www.gamblinghelponline.org.au\" target=\"_blank\" rel=\"noopener\">gamblinghelponline.org.au</a></p>";
    if (h !== drawn) { drawn = h; view.innerHTML = h; }
    [].forEach.call(d.querySelectorAll(".tabs [data-tab]"), function (b) { b.dataset.tab === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  }
  function open(t, push) { if (!V[t]) t = "now"; var same = t === tab; tab = t; draw(); if (typeof window.scrollTo === "function") window.scrollTo(0, 0); if (push && !same) history.pushState(null, "", "#" + t); }
  d.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-tab],[data-open],[data-kind],[data-comm],[data-alert],[data-retry]"); if (!b) return;
    if (b.dataset.tab) open(b.dataset.tab, true);
    else if (b.dataset.open) { kind = "sports"; open("working", true); }
    else if (b.dataset.kind) { kind = b.dataset.kind; draw(); var k = view && view.querySelector('[data-kind="' + kind + '"]'); if (k && k.focus) k.focus({ preventScroll: true }); }
    else if (b.dataset.comm) { var c = Number(b.dataset.comm); if (isFinite(c) && c >= 0 && c <= 0.25) { commRate = c; draw(); } }
    else if (b.dataset.retry) load();
    else { var p = prefs(), br = bridge(); if (!br) return; p[b.dataset.alert] = !p[b.dataset.alert]; try { localStorage.setItem("te-alerts", JSON.stringify(p)); } catch (x) {} br.setAlerts(JSON.stringify(p)); draw(); }
  });
  window.addEventListener("popstate", function () { open(location.hash.slice(1), false); });
  setInterval(function () { if (d.hidden || !view) return; var n = 0; [].forEach.call(view.querySelectorAll("[data-to]"), function (x) { var s = left(+x.dataset.to); if (s === "Now") n = 1; x.textContent = s; }); if (n) { drawn = ""; draw(); } fresh(); }, 1000);
  setInterval(function () { if (!d.hidden) load(); }, 60000);
  d.addEventListener("visibilitychange", function () { if (!d.hidden) load(); });

  window.TEAppGuard = {
    containsLegacyName: containsLegacyName,
    sanitizeText: sanitizeText,
    sanitizeData: sanitizeData,
    betfairNetRoiPct: betfairNetRoiPct,
    checkAppDataFreshness: checkAppDataFreshness,
    renderTab: function (tName, kName) {
      if (kName) kind = kName;
      tab = V[tName] ? tName : "now";
      drawn = "";
      draw();
      return view ? view.innerHTML : "";
    }
  };

  if (V[location.hash.slice(1)]) tab = location.hash.slice(1);
  draw(); load();
})();
