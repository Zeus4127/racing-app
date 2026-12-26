/* Track Edge phone app. Reads the same published files as the website and works out no pick, price or result of its own.
   Tabs: Now, Today, Working, Alerts. Alerts are sent by the phone app itself through TrackEdgeApp.setAlerts. */
(function () {
  "use strict";
  var d = document, view = d.getElementById("view"), data = {}, tab = "now", kind = "racing", loaded = false, failed = false, drawn = "";
  var LIVE = /github\.io$/.test(location.hostname) ? "https://raw.githubusercontent.com/Zeus4127/racing-app/live/races_today.json" : "";
  var KEYS = [   /* name, label, what it sends, on to start */
    ["morning", "Morning summary", "7 am: today’s picks and how yesterday went.", true],
    ["next", "Race picks", "Up to 5 a day, about 20 minutes before the jump. Still being tested: most don’t count or miss.", false],
    ["results", "Tonight’s results", "One message after the last race: won, placed and missed.", true],
    ["trouble", "Something’s wrong", "Once if the updates stop, and once when they are back.", true],
    ["proven", "A test is proven", "Only when it happens. None has yet.", true],
    ["every", "Every pick", "All of them. Some days that is more than 70.", false]
  ];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function now() { return Date.now() / 1000; }
  function time(s) { return new Date(s * 1000).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" }); }
  function day(iso) { var x = new Date(iso); return isNaN(x) ? "" : x.toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" }); }
  function pct(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(1) + "%"; }
  function left(s) { var n = Math.floor(s - now()); if (n <= 0) return "Now"; var h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, x = n % 60; return h ? h + "h " + m + "m" : m + ":" + (x < 10 ? "0" : "") + x; }
  function get(u) { return fetch(u + (u.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 60000), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function load() {
    return Promise.all([get("best_leads.json"), get("races_today.json"), LIVE ? get(LIVE) : null, get("day_report.json"), get("racing_lab.json"), get("sports_lab.json"), get("last_day.json")]).then(function (a) {
      var r = a[2] && (!a[1] || a[2].updated > a[1].updated) ? a[2] : a[1];
      [["leads", a[0]], ["races", r], ["dogs", a[3]], ["racing", a[4]], ["sports", a[5]], ["last", a[6]]].forEach(function (x) { if (x[1]) data[x[0]] = x[1]; });
      failed = !a.some(Boolean); loaded = true; draw();
    });
  }
  /* test names in everyday words */
  function plain(s, sport) {
    s = String(s).replace(/\s*\((8%|8% States|All|Control|0% Comm)\)/gi, "").replace(/\s+Control$/i, "").replace(/\s+Place Lay\b/i, " to miss a place").replace(/\s+Place Back\b/i, " to place").replace(/\s+(Match |Win )?Lay$/i, function (x) { return sport || /Win|Match/.test(x) ? " not to win" : " to miss a place"; }).replace(/\s+(Match |Win )?Back$/i, " to win");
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
  function count(code) { var a = picks(code), x = a.filter(function (p) { return p.done; }), h = x.filter(function (p) { return p.hit; }).length, w = x.filter(function (p) { return p.won; }).length; return { all: a.length, run: x.length, hit: h, won: w, pl: h - w, miss: x.length - h, togo: a.filter(function (p) { return !p.done && !p.off; }).length, pct: x.length ? Math.round(100 * h / x.length) : null }; }
  function latest(n) { return picks("dogs").concat(picks("horses")).filter(function (p) { return p.done; }).sort(function (a, b) { return b.start - a.start; }).slice(0, n); }
  function resRow(p) { return '<div class="r x"><div><b>' + esc(p.name) + "</b><small>" + esc(p.where) + ", " + time(p.start) + '</small></div><em class="' + (p.won ? "w" : p.hit ? "p" : "m") + '">' + (p.won ? "Won" : p.hit ? "Placed" : "Missed") + "</em></div>"; }
  function lanes(race, me) {
    if (!race || !race.picks || !race.picks.length) return "";
    return '<div style="margin-top:14px"><small>Chance to finish in the first ' + (race.places || 2) + "</small>" + race.picks.slice(0, 3).map(function (q) { return '<div class="ln' + (q.no === me ? " me" : "") + '"><div class="x"><span>' + q.no + "&ensp;" + esc(q.name) + "</span><span>" + q.chance + '%</span></div><div class="bar"><i style="width:' + Math.min(100, q.chance) + '%"></i></div></div>'; }).join("") + "</div>";
  }
  function aim(t) { return t.side === "lay_sp" ? "To miss a place" : t.places === 2 ? "To run 1st or 2nd" : "To run in the first 3"; }
  function head(l, name, s) { return '<div class="x"><small>' + l + '</small><span class="tag">Paper only</span></div><h1' + (name.length > 15 ? ' class="long"' : "") + ">" + esc(name) + "</h1>"; }
  function cd(s) { return '<div class="cd"><small>Jumps in</small><b data-to="' + s + '">' + left(s) + "</b></div>"; }

  function vNow() {
    var up = spots(), t = up[0], h, nx = races().filter(function (r) { return r.start > now() && r.places !== 0 && r.picks && r.picks.length; }).sort(function (a, b) { return a.start - b.start; });
    if (t) {
      var race = races().filter(function (r) { return r.code === t.code && r.track === t.track && r.race === t.race; })[0];
      h = '<section class="card f">' + head("Next pick: " + esc(t.track) + " race " + t.race, t.runner) + '<div class="x"><div><small>Our pick</small><span class="pick">' + aim(t) + "</span></div>" + cd(t.start) + "</div>" + lanes(race, t.box) + '<small style="margin-top:12px">Counts only if the price is $' + Number(t.limit_num).toFixed(2) + (t.side === "lay_sp" ? " or less" : " or more") + "</small></section>";
      if (up.length > 1) h += '<section class="card"><h2>More picks today</h2>' + up.slice(1).map(function (u) { return '<div class="r x"><div><b>' + esc(u.runner) + "</b><small>" + esc(u.track) + " race " + u.race + (u.side === "lay_sp" ? ", to miss a place" : "") + "</small></div><b>" + time(u.start) + "</b></div>"; }).join("") + "</section>";
      h += jumps(nx.filter(function (r) { return r !== race; }), "Next races") + tracks(nx) + recentRuns(nx, up.length) + today1();
    } else if (nx[0]) {
      h = '<section class="card f">' + head("Next race: " + esc(nx[0].track) + " race " + nx[0].race, nx[0].picks[0].name) + '<div class="x"><div><small>No picks left today</small><span class="pick">Most likely runner</span></div>' + cd(nx[0].start) + "</div>" + lanes(nx[0], nx[0].picks[0].no) + "</section>";
      h += jumps(nx.slice(1), "Races after that") + tracks(nx) + recentRuns(nx, 0) + today1();
    } else h = '<section class="card f"><small>Now</small><h1 class="mid">' + (off() ? "No races loaded" : "No more races today") + "</h1><small>" + (off() ? "Some days, like Christmas Day, have no racing. " : "") + 'The next pick shows here when ' + (off() ? "new" : "the new day’s") + " races are loaded.</small></section>" + (latest(1).length ? '<section class="card"><h2>Last results' + (off() ? on() : "") + "</h2>" + latest(18).map(resRow).join("") + "</section>" : "") + byTrack() + today1() + (off() ? soon() : "");
    return h;
  }
  function jumps(a, t) { return a.length ? '<section class="card"><h2>' + t + '</h2><small>With our most likely runner</small>' + a.slice(0, 6).map(function (r) { return '<div class="r x"><div><b>' + esc(r.track) + " race " + r.race + "</b><small>" + (r.code === "dogs" ? "Dogs, " : "Horses, ") + esc(r.picks[0].name) + " " + r.picks[0].chance + "%</small></div><b>" + time(r.start) + "</b></div>"; }).join("") + "</section>" : ""; }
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
  function today1() { var g = count("dogs"), h = count("horses"); return g.pct == null && h.pct == null ? "" : '<button type="button" class="card go" data-tab="today">' + [g.pct != null && "Dogs " + g.pct + "%", h.pct != null && "Horses " + h.pct + "%"].filter(Boolean).join(", ") + " landed" + on() + "</button>"; }
  function on() { var o = off() ? String(data.last && data.last.day || "") : String(data.races && data.races.day || data.dogs && data.dogs.day || "").slice(0, 10), t = off() ? "" : new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" }); return !o || o === t ? " today" : ", " + day(o + "T12:00:00"); }
  /* one square per race, in jump order: bright won, white placed, red missed */
  function squares(code, t) { var a = picks(code).filter(function (p) { return p.done; }).sort(function (x, y) { return x.start - y.start; }), best = 0, run = 0; if (!a.length) return ""; a.forEach(function (p) { run = p.hit ? run + 1 : 0; best = Math.max(best, run); }); return '<section class="card"><h2>' + t + '</h2><small>Oldest to newest. Best run: ' + best + ' in a row</small><div class="sq" role="img" aria-label="' + a.length + ' results in the order they jumped">' + a.map(function (p) { return '<i class="' + (p.won ? "c1" : p.hit ? "c2" : "c3") + '"></i>'; }).join("") + "</div></section>"; }
  function vToday() {
    var g = count("dogs"), h = count("horses"), l = latest(12);
    function card(n, c, focus) {
      if (c.pct == null) return '<section class="card' + (focus ? " f" : "") + '"><h2>' + n + "</h2><small>" + (c.all ? "No results yet. " + c.togo + " still to run." : "No races loaded for today.") + "</small></section>";
      var b = [["c1", c.won, "won", "#8bffd0"], ["c2", c.pl, "placed", "#e6f5ed"], ["c3", c.miss, "missed", "#e0503f"], ["c4", c.togo, "to run", "rgba(255,255,255,.3)"]];
      return '<section class="card' + (focus ? " f" : "") + '"><h2>' + n + '</h2><div class="x"><span class="big"' + (focus ? "" : ' style="font-size:44px"') + ">" + c.pct + '%</span><small style="text-align:right">' + c.hit + " of " + c.run + "<br>won or placed</small></div>" + '<div class="split" aria-hidden="true">' + b.map(function (x) { return x[1] ? '<i class="' + x[0] + '" style="flex:' + x[1] + '"></i>' : ""; }).join("") + '</div><div class="key">' + b.map(function (x) { return '<span style="--k:' + x[3] + '"><b>' + x[1] + "</b> " + x[2] + "</span>"; }).join("") + "</div></section>";
    }
    var w = on(), sp = sports();
    return card("Dog picks" + w, g, true) + squares("dogs", "Dogs, race by race") + card("Horse picks" + w, h) + squares("horses", "Horses, race by race") + byTrack() + (l.length ? '<section class="card"><h2>Latest results' + (off() ? on() : "") + '</h2>' + l.map(resRow).join("") + "</section>" : "") +
      (sp.run ? '<button type="button" class="card go" data-open="sports"><span>Sports so far: ' + sp.won + " of " + sp.run + " won<small>All 18 sports, on paper</small></span></button>" : "");
  }
  function sports() { var a = data.sports && data.sports.sports || [], w = 0, n = 0; a.forEach(function (x) { w += x.wins || 0; n += x.bets || 0; }); return { won: w, run: n }; }
  /* the next few games, each game once */
  function soon() {
    var m = {}, up = (data.sports && data.sports.upcoming || []).filter(function (u) { if (!(Date.parse(u.start) / 1000 > now()) || m[u.event]) return false; return m[u.event] = 1; }).sort(function (x, y) { return Date.parse(x.start) - Date.parse(y.start); }).slice(0, off() ? 5 : 8);
    return up.length ? '<section class="card"><h2>Sports coming up</h2>' + up.map(function (u) { var s = Date.parse(u.start) / 1000; return '<div class="r x"><div><b>' + esc(u.event) + "</b><small>" + esc(u.comp || String(u.sport).replace(/_/g, " ")) + '</small></div><b style="text-align:right">' + time(s) + "<small>" + day(u.start) + "</small></b></div>"; }).join("") + "</section>" : "";
  }
  /* each sport with results, then what is still to start */
  function bySport() {
    var a = (data.sports.sports || []).slice(), all = a.filter(function (x) { return x.bets > 0; }).sort(function (x, y) { return y.roi_pct - x.roi_pct; }), on = all.filter(function (x) { return x.roi_pct > 0; }), dn = all.filter(function (x) { return !(x.roi_pct > 0); }), off = a.filter(function (x) { return !x.bets; });
    function names(q) { return q.map(function (x) { return esc(x.label); }).join(", "); }
    return (all.length ? '<section class="card"><h2>Sports in front so far</h2><small>' + on.length + " of the " + all.length + " with results. Paper return, and how many won</small>" + on.map(function (x) { return '<div class="r t"><div class="x"><b>' + esc(x.label) + '</b><em class="w">' + pct(x.roi_pct) + '</em></div><div class="bar" aria-hidden="true"><i style="width:' + Math.round(x.win_pct) + '%"></i></div><small>' + x.wins + " of " + x.bets + " won</small></div>"; }).join("") + (dn.length ? '<div class="r"><b>Behind so far</b><small>' + names(dn) + "</small></div>" : "") + (off.length ? '<div class="r"><b>No results yet</b><small>' + names(off) + "</small></div>" : "") + "</section>" : "") +
      soon();
  }
  function tally() { var a = data.racing.tests || [], f = a.filter(function (t) { return t.roi_pct > 0; }).length, hot = a.filter(function (t) { return t.form_state === "HOT"; }).length; return '<section class="card"><h2>All racing tests</h2><div class="split" aria-hidden="true"><i class="c1" style="flex:' + f + '"></i><i class="c4" style="flex:' + (a.length - f) + '"></i></div><div class="key"><span style="--k:#8bffd0"><b>' + f + '</b> in front</span><span style="--k:rgba(255,255,255,.3)"><b>' + (a.length - f) + "</b> behind</span></div><small style=\"margin-top:8px\">" + hot + " are running hot lately. Worked out from about 38 days of races.</small></section>"; }
  /* fills the list while few sports tests have 10 results */
  function early(n) { var a = (data.sports.tests || []).filter(function (t) { return t.bets >= 3 && t.bets < 10 && t.roi_pct > 0; }).sort(function (x, y) { return y.bets - x.bets || y.roi_pct - x.roi_pct; }).slice(0, Math.max(0, n)); return a.length ? '<section class="card"><h2>Also in front, very early</h2><small>Under 10 results each, too few to mean much</small>' + a.map(function (t) { return '<div class="r x"><div><b>' + esc(plain(t.name, true)) + "</b><small>" + t.won_clean + " of " + t.bets + " won</small></div></div>"; }).join("") + "</section>" : ""; }
  function sportTally() {
    var a = data.sports.tests || [], n = a.filter(function (t) { return t.bets > 0; }), f = n.filter(function (t) { return t.roi_pct > 0; }).length, w = a.length - n.length;
    return n.length ? '<section class="card"><h2>All sports tests</h2><div class="split" aria-hidden="true"><i class="c1" style="flex:' + f + '"></i><i class="c4" style="flex:' + (n.length - f) + '"></i></div><div class="key"><span style="--k:#8bffd0"><b>' + f + '</b> in front</span><span style="--k:rgba(255,255,255,.3)"><b>' + (n.length - f) + "</b> behind</span></div>" + (w ? '<small style="margin-top:8px">' + w + " more are waiting for a first result.</small>" : "") + "</section>" : "";
  }
  /* same tests, last 30 results only */
  function recent() { var a = (data.racing.tests || []).filter(function (t) { return t.bets >= 60 && t.recent30_roi > 0; }).sort(function (x, y) { return y.recent30_roi - x.recent30_roi; }).slice(0, 4); return a.length ? '<section class="card"><h2>Best lately</h2><small>Last 30 results only, so it can change fast</small>' + a.map(function (t) { return '<div class="r x"><div><b>' + esc(plain(t.name)) + "</b><small>" + t.bets.toLocaleString("en-AU") + ' results in all</small></div><em class="w">' + pct(t.recent30_roi) + "</em></div>"; }).join("") + "</section>" : ""; }
  function proof() {
    return '<section class="card d"><small>Proven to make money?</small><h1 class="mid">Not yet</h1><small>No date yet. A rule has to stay ahead on enough new races first.</small></section>';
  }
  function vWorking() {
    var h = '<div class="sw" role="group" aria-label="Which tests">' + [["racing", "Racing"], ["sports", "Sports"]].map(function (k) { return '<button type="button" data-kind="' + k[0] + '" aria-pressed="' + (kind === k[0]) + '">' + k[1] + "</button>"; }).join("") + "</div>";
    var src = data[kind], all = src && src.tests || [], few = kind === "sports" ? 10 : 30;
    var top = all.filter(function (t) { return t.roi_pct > 0 && t.bets >= few; }).sort(function (a, b) { return b.roi_pct - a.roi_pct; }).slice(0, 8);
    if (!src) h += '<section class="card"><h2>Tests are not loaded</h2><small>They show here once the phone is back online.</small></section>';
    else h += '<section class="card"><h2>' + (kind === "sports" ? "Top on sports so far" : "Top on racing so far") + "</h2><small>With at least " + few + " results</small>" + (top.length ? top.map(function (t) {
      var sp = kind === "sports", w = Math.round(sp ? t.strike_pct : 100 * t.green_days / t.total_days);
      return '<div class="r t"><div class="x"><b>' + esc(plain(t.name, sp)) + '</b><em class="w">' + pct(t.roi_pct) + '</em></div><div class="bar" aria-hidden="true"><i style="width:' + w + '%"></i></div><small>' + (sp ? w + "% won, " : t.green_days + " of " + t.total_days + " days ahead, ") + t.bets.toLocaleString("en-AU") + " results</small><small>Not proven yet</small></div>";
    }).join("") : '<div class="r">None are in front yet.</div>') + "</section>";
    if (src) h += kind === "sports" ? early(8 - top.length) + bySport() + sportTally() : recent() + tally();
    h += '<a class="card go" href="./?full=1' + (kind === "sports" ? "#sports" : "&open=tests#tonight") + '">See all ' + (src ? src.total_tests + " " : "") + kind + " tests</a>";
    return proof() + h;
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
      '<section class="card"><h2>Good to know</h2><div class="r"><b>Quiet at night</b><small>Nothing buzzes between 11 pm and 7 am.</small></div><div class="r"><b>Not to the minute</b><small>Android can run an alert a few minutes late, or later on battery saver.</small></div><div class="r"><b>Watch the price</b><small>Many picks are cancelled at the jump because the price moves past our limit.</small></div></section>' +
      proof() +
      (t.length ? '<section class="card"><h2>Picks still to jump</h2>' + t.map(function (u) { return '<div class="r x"><div><b>' + esc(u.runner) + "</b><small>" + esc(u.track) + " race " + u.race + "</small></div><b>" + time(u.start) + "</b></div>"; }).join("") + "</section>" : "") +
      (l.length ? '<section class="card"><h2>Latest results' + (off() ? on() : "") + '</h2>' + l.map(resRow).join("") + "</section>" : "");
  }
  var V = { now: vNow, today: vToday, working: vWorking, alerts: vAlerts };
  function fresh() {
    var u = data.races && data.races.updated, m = u ? Math.floor((now() - u) / 60) : null;
    d.getElementById("fresh").textContent = !loaded ? "" : failed ? "Offline" : m == null ? "" : m < 1 ? "Just updated" : m < 60 ? m + " min ago" : m < 1440 ? Math.floor(m / 60) + "h old" : "Old data";
  }
  function draw() {
    fresh(); if (!loaded) return;
    var h = Object.keys(data).length ? V[tab]() : '<section class="card f"><h1 class="mid">Can’t reach Track Edge</h1><small>Check the phone is online. It tries again every minute.</small><button type="button" class="card go" data-retry="1" style="margin:14px 0 0">Try again</button></section>';
    h += '<p class="foot">18+ only. Paper testing only, not betting advice. Chances are you’re about to lose. Gambling Help 1800 858 858, <a href="https://www.gamblinghelponline.org.au" target="_blank" rel="noopener">gamblinghelponline.org.au</a></p>';
    if (h !== drawn) { drawn = h; view.innerHTML = h; }
    [].forEach.call(d.querySelectorAll(".tabs [data-tab]"), function (b) { b.dataset.tab === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  }
  function open(t, push) { if (!V[t]) t = "now"; var same = t === tab; tab = t; draw(); window.scrollTo(0, 0); if (push && !same) history.pushState(null, "", "#" + t); }
  d.addEventListener("click", function (e) {
    var b = e.target.closest("[data-tab],[data-open],[data-kind],[data-alert],[data-retry]"); if (!b) return;
    if (b.dataset.tab) open(b.dataset.tab, true);
    else if (b.dataset.open) { kind = "sports"; open("working", true); }
    else if (b.dataset.kind) { kind = b.dataset.kind; draw(); var k = view.querySelector('[data-kind="' + kind + '"]'); if (k) k.focus({ preventScroll: true }); }
    else if (b.dataset.retry) load();
    else { var p = prefs(), br = bridge(); if (!br) return; p[b.dataset.alert] = !p[b.dataset.alert]; try { localStorage.setItem("te-alerts", JSON.stringify(p)); } catch (x) {} br.setAlerts(JSON.stringify(p)); draw(); }
  });
  window.addEventListener("popstate", function () { open(location.hash.slice(1), false); });
  setInterval(function () { if (d.hidden) return; var n = 0; [].forEach.call(view.querySelectorAll("[data-to]"), function (x) { var s = left(+x.dataset.to); if (s === "Now") n = 1; x.textContent = s; }); if (n) { drawn = ""; draw(); } fresh(); }, 1000);
  setInterval(function () { if (!d.hidden) load(); }, 60000);
  d.addEventListener("visibilitychange", function () { if (!d.hidden) load(); });
  if (V[location.hash.slice(1)]) tab = location.hash.slice(1);
  draw(); load();
})();
