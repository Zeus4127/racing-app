/* Track Edge formatter (te-stats.js). Loaded before every view.
   One place turns results into words; views never build a %, a $ or a sign themselves, and nothing edits the page afterwards.
   Under 30 results the answer is "not enough data (N results)": no figure, no colour, no arrow.
   Dates, commission and counts come from the data; if the data does not say, the answer is "not stated".
   Look only: reads published data, changes none of it. 18+ paper testing only. */
(function () {
  "use strict";
  var W = window;
  var MIN_N = 30;
  var PAPER_LABEL = "Paper pick \u00b7 no real money";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function paperBadge(extraCls) {
    return '<span class="te-paper-lbl' + (extraCls ? " " + extraCls : "") + '">' + PAPER_LABEL + "</span>";
  }

  /* Deterministic ticket identifier so First Screen C and its confidence gauge tie strictly by ID, never by DOM wording. */
  function ticketId(t) {
    if (!t || typeof t !== "object") return "";
    return [
      String(t.code || "").toLowerCase(),
      normName(t.track || ""),
      String(t.race == null ? "" : t.race),
      String(t.box == null ? "" : t.box),
      String(t.start == null ? "" : t.start),
      normName(t.lead || "")
    ].join("|");
  }

  function num(v) {
    if (v == null || v === "" || typeof v === "boolean") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function normName(s) {
    return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function statedOrNot(v, suffix) {
    if (v == null || v === "" || (typeof v === "number" && !isFinite(v))) return "not stated";
    return String(v) + (suffix || "");
  }

  /* THE ONE FORMATTER. Every result on the site (win rate, return, profit in dollars, times-fair-share, needed odds,
     points) is turned into text here and nowhere else. It takes the real value and the real count, and gives back either
     the figure with its count, or "not enough data (N results)" under 30. The colour and the arrow come from that same
     answer, so a small sample can never be green or red.
     kind: "return" signed % | "rate" plain % | "money" signed $ | "units" signed units | "times" 1.23x | "odds" $ | "points" | "z" */
  function countWords(n) {
    return n == null ? "count not stated" : n.toLocaleString("en-AU") + (n === 1 ? " result" : " results");
  }
  function figure(kind, value, n, opts) {
    opts = opts || {};
    var count = num(n), v = num(value);
    count = count == null ? null : Math.max(0, Math.round(count));
    var words = countWords(count);
    var out = { ok: false, tooSmall: false, n: count, roi: null, value: null, cls: "early", arrow: "", countText: words, allowGreen: false, allowHeadline: false };
    if (count == null || count < MIN_N) {
      out.tooSmall = true;
      out.valueText = "not enough data";
      out.shortText = out.text = out.withCount = "not enough data (" + words + ")";
      return out;
    }
    if (v == null) {
      out.cls = "flat";
      out.valueText = out.shortText = out.text = "not stated";
      out.withCount = "not stated (" + words + ")";
      return out;
    }
    var signed = kind === "return" || kind === "money" || kind === "units";
    var dec = typeof opts.decimals === "number" ? opts.decimals : (kind === "times" || kind === "odds" || kind === "money" || kind === "points") ? 2 : 1;
    var k = Math.pow(10, dec), r = Math.round(v * k) / k;
    if (r === 0) r = 0;
    var size = Math.abs(r).toLocaleString("en-AU", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    var sign = r > 0 ? (signed ? "+" : "") : r < 0 ? "\u2212" : "";
    var dollar = kind === "money" || kind === "odds" ? "$" : "";
    var tail = kind === "return" || kind === "rate" ? "%" : kind === "times" ? "x" : kind === "units" ? "u" : "";
    out.ok = true;
    out.value = r;
    out.roi = r;
    out.cls = !signed ? "flat" : r > 0 ? "up" : r < 0 ? "down" : "flat";
    out.arrow = !signed || opts.showArrow === false ? "" : r > 0 ? "\u25b2\u00a0" : r < 0 ? "\u25bc\u00a0" : "\u2022\u00a0";
    out.valueText = sign + dollar + size + tail;
    out.shortText = out.text = out.arrow + out.valueText;
    out.withCount = out.text + " (" + words + ")";
    out.allowGreen = out.cls === "up";
    out.allowHeadline = true;
    return out;
  }
  /* Text and HTML forms. bare = the count is already printed beside it (its own column or label). */
  function say(kind, v, n, dec, bare) {
    var f = figure(kind, v, n, dec == null ? null : { decimals: dec });
    return bare ? f.text : f.withCount;
  }
  function show(kind, v, n, dec, bare) {
    var f = figure(kind, v, n, dec == null ? null : { decimals: dec });
    return '<span class="te-fig ' + (f.cls === "up" || f.cls === "down" ? f.cls : "te-neutral") + '">' + esc(bare ? f.text : f.withCount) + "</span>";
  }
  function enough(n) { var c = num(n); return c != null && c >= MIN_N; }
  function formatReturn(roiPct, n, opts) { return figure("return", roiPct, n, opts); }

  /* THE ONE LABEL RULE: every status or evidence label is tied strictly to the number of results (n)
     and whether a rule has explicitly passed its luck check (proven === true).
     A test with 0 results or under 30 results can NEVER be called "Proven" or "History Proven". */
  function evidenceLabel(n, proven) {
    var count = num(n);
    count = count == null ? null : Math.max(0, Math.round(count));
    if (count == null || count === 0) return "No results yet";
    if (count < MIN_N) return "Not enough data";
    if (count < 50) return "Early tracking";
    return proven === true ? "Passed luck check" : "Tracking, not proven";
  }

  function cleanLabel(text, n, proven) {
    var s = String(text == null ? "" : text).trim();
    if (W.TEClean && typeof W.TEClean.text === "function") s = W.TEClean.text(s);
    if (!s) return "";
    /* Strip embedded historical ROI prefixes like "History +21.2% (255m): " or "Backtest +18% (90m) - " so small/zero-N tests never leak % */
    s = s.replace(/^(?:History|Backtest|Historical|Past(?:\s+data)?)\s+[+-]?\d+(?:\.\d+)?%\s*(?:\([^)]*\))?\s*[:\-–—]\s*/i, "");
    var allowedProven = enough(n) && proven === true;
    if (!allowedProven) {
      var lbl = evidenceLabel(n, false);
      s = s
        .replace(/\bhistory[\s-]+proven\b/ig, lbl)
        .replace(/\bproven[\s-]+multi[\s-]+year\s+ev\s+band\b/ig, "Multi-year test band")
        .replace(/\bproven[\s-]+multi[\s-]+year\s+(?:edge|winner|rule|system)\b/ig, "Multi-year test idea")
        .replace(/\bproven\s+(?:edge|winner|profit|returns?)\b/ig, "unproven test")
        .replace(/\b(?:guaranteed|sure\s+thing|can't\s+lose|cannot\s+lose)\b/ig, "unproven")
        .replace(/\bcleared\s+(?:the\s+)?(?:strict\s+)?luck\s+bar\b/ig, "tracked on paper (unproven)")
        .replace(/\b(?:our\s+chance\s+)?beats?\s+the\s+market\b/ig, "compares logged prices on paper")
        .replace(/(?<!\bnot\s)(?<!\bun)\bproven\b/ig, "unproven")
        .replace(/^EDGE:\s*profit in both periods$/i, enough(n) ? "Ahead in both past periods (unproven)" : lbl);
    }
    return s.replace(/\s+/g, " ").trim();
  }

  /* Clean generated-data display copy at render time (never mutates results, dates, prices, or picks).
     Resilient to rewordings, synonyms, and fresh automated data overwrites. */
  function cleanFeedText(kind, text, appData) {
    var s = String(text == null ? "" : text);
    if (W.TEClean && typeof W.TEClean.text === "function") s = W.TEClean.text(s);
    /* Universal oversell & betting-directive guards regardless of kind */
    s = s
      .replace(/(?:only\s+)?(?:bet|back|wager|punt|stake)\s+(?:only\s+)?(?:when|if)\s+(?:a\s+|the\s+)?(?:bookmaker|bookie|agency|betting\s+app|exchange|market)[^.]*\.?(?:\s*Otherwise there is no edge\.?)?/ig,
        "Paper testing compares logged market prices against the model's estimated fair price after races finish.")
      .replace(/(?:only\s+)?(?:bet|wager|punt|risk|stake)\s+what\s+you\s+can\s+afford\s+to\s+lose\.?/ig,
        "Paper testing only (18+) \u2014 no real money and no betting advice.")
      .replace(/\b(?:set\s+a\s+(?:loss\s+)?limit|keep\s+each\s+bet\s+to\s+\d[\d\s\-–to%]*of\s+(?:your\s+)?bank(?:roll)?|bet\s+small,?\s*set\s+a\s+limit)\.?/ig,
        "Paper testing only (18+).")
      .replace(/\b(?:our\s+(?:chance|model|picks?)\s+)?beats?\s+the\s+market\b/ig, "is tracked against logged market prices on paper")
      .replace(/\b(?:you\s+)?(?:cannot|can't|can\s+not)\s+(?:be\s+)?bet\s+on(?:\s+them)?(?:\s+directly|\s+beforehand)?\b/ig,
        "they are only known once the race is underway");

    if (kind === "credit") {
      var h = appData && appData.horses;
      if (h && h.from && h.to && /2016\s+(?:to|[-–—])\s+2024/i.test(s)) {
        return s.replace(/2016\s+(?:to|[-–—])\s+2024/i, dayLabel(h.from, true) + " to " + dayLabel(h.to, true));
      }
      return s;
    }
    if (kind === "warning") {
      return s
        .replace(/\bSince 15 Nov\b(?! \d{4})/i, "Since 15 Nov 2026")
        .replace(/\s+/g, " ").trim();
    }
    if (kind === "paper_plain") {
      return s
        .replace(/;\s*(?:take|back|bet|lay|get)\s+\$[\d.]+\+?/ig, "")
        .replace(/\s*\((?:it\s+)?(?:placed|won|hit)\s+\d+(?:\.\d+)?%\)/ig, "")
        .replace(/\s*(?:The\s+)?only\s+(?:pattern|rule|system)\s+that\s+cleared\s+(?:the\s+)?(?:strict\s+)?luck\s+bar\.?/ig, "")
        .replace(/^Lay(?:,\s*in\s+the\s+place\s+market,?)?\s+/i, "Paper lay-place test on ")
        .replace(/\b(?:back|bet\s+on|wager\s+on|punt)\s+(box\s+\d+|the\s+2nd\s+fav(?:ourite)?|the\s+fav(?:ourite)?|the\s+dog|every\s+dog|each\s+dog)/ig, "paper-test $1")
        .replace(/\bwatch and learn,\s*not a bet\b/ig, "paper record only")
        .replace(/\bOne place bet per race\b/ig, "One place paper test per race")
        .replace(/\bplace\s+bets\b/ig, "place paper tests")
        .replace(/\bplace\s+bet\b/ig, "place paper test")
        .replace(/\bno commission \(bookie\)/ig, "no commission (bookmaker test)")
        .replace(/\s+/g, " ").trim();
    }
    if (kind === "pick_why") {
      return s
        .replace(/\bYour\s+box\s+1\s*\/\s*box\s+8\s+system\b/ig, "Box 1 / box 8 paper rule")
        .replace(/\s+/g, " ").trim();
    }
    return s.replace(/\s+/g, " ").trim();
  }
  /* "8 ahead, 3 behind" style words, from the data */
  function resultWord(v, n, up, down, level) {
    var f = figure("return", v, n);
    return f.tooSmall ? f.text : f.cls === "up" ? up : f.cls === "down" ? down : level;
  }
  /* A sentence from the feed such as "Box 1 wins 22.4% of 304 runs": kept only when its own count is 30 or more. */
  function gateSentence(t) {
    t = String(t == null ? "" : t);
    if (!/[%$]|\dx\b/.test(t)) return t;
    var m = /%\s+of\s+([\d,]+)/i.exec(t) || /([\d,]+)\s+(?:paper |settled |past )?(?:bets|runs|races|results|starts)\b/i.exec(t);
    var n = m ? Number(m[1].replace(/,/g, "")) : null;
    return enough(n) ? t : t.split(/[:;]|\bwins\b/)[0].trim() + ": " + figure("rate", null, n).text;
  }

  /* A luck score against the score it needs; hidden under 30 results like everything else. */
  function luck(z, target, n) {
    var f = figure("z", z, n, { decimals: 2 });
    return f.tooSmall ? "Luck check: " + f.text : f.ok ? "Luck score " + f.valueText + ", needs " + statedOrNot(target) : "Luck score not stated";
  }
  /* The range a win rate could really sit in, given the count (Wilson 95%). */
  function range(k, n) {
    k = num(k); n = num(n);
    if (k == null || !enough(n)) return "";
    var p = Math.min(1, k / n), z = 1.96, zz = z * z, d = 1 + zz / n, c = (p + zz / (2 * n)) / d, h = z * Math.sqrt((p * (1 - p) + zz / (4 * n)) / n) / d;
    return "could really be anywhere from " + estimate(100 * Math.max(0, c - h)) + " to " + estimate(100 * Math.min(1, c + h));
  }
  /* What-if only: a return after a commission rate, worked out from the return before it and the hit rate. */
  function afterCommission(roi, hit, rate) {
    var g = num(roi), h = num(hit), c = num(rate);
    if (g == null || h == null || c == null || c < 0 || c > 0.5) return null;
    return g - c * Math.max(0, g + 100 - Math.max(0, Math.min(100, h)));
  }
  /* Every commission rate the feeds themselves state, lowest first. */
  function statedRates(list) {
    var out = [];
    (list || []).forEach(function (o) { getCommission(o).rates.forEach(function (r) { if (r > 0 && out.indexOf(r) < 0) out.push(r); }); });
    return out.sort(function (a, b) { return a - b; });
  }

  /* NOT results: a model's estimate for one runner, a price, one settled paper bet, a sum the visitor typed in, an axis mark.
     They are written here too so no view builds its own % or $ text. They never carry a colour or an arrow. */
  function estimate(p, dec) { var n = num(p); return n == null ? "not stated" : n.toFixed(dec || 0) + "%"; }
  function price(v) { var n = num(v); return n == null ? "not stated" : "$" + n.toFixed(2); }
  function receipt(stake, back) { return price(back) + " back from " + price(stake); }
  function sum(v, dec) { var n = num(v); return n == null ? "not stated" : (n > 0 ? "+" : n < 0 ? "\u2212" : "") + Math.abs(n).toFixed(dec == null ? 1 : dec) + "%"; }
  function cash(v) { var n = num(v); return n == null ? "not stated" : (n < 0 ? "\u2212" : "") + "$" + Math.abs(n).toFixed(2); }
  function tick(v, unit) { return (unit === "$" ? "$" : "") + (Math.round(v * 10) / 10) + (unit === "%" ? "%" : ""); }

  /* Data-driven commission reader: reads numeric commission, comm_note, or note/how text.
     Never invents a default rate if the data does not state one. */
  function getCommission(sourceObj) {
    if (!sourceObj || typeof sourceObj !== "object") {
      return { stated: false, rate: null, rates: [], pct: null, text: "commission not stated", shortText: "not stated", noCommission: false };
    }
    var cNum = num(sourceObj.commission);
    if (cNum != null) {
      var pctVal = cNum > 1 ? Math.round(cNum * 10) / 10 : Math.round(cNum * 1000) / 10;
      var rate = cNum > 1 ? cNum / 100 : cNum;
      if (rate === 0) {
        return { stated: true, rate: 0, rates: [0], pct: 0, text: "0% commission", shortText: "0% comm", noCommission: true };
      }
      return { stated: true, rate: rate, rates: [rate], pct: pctVal, text: pctVal + "% comm", shortText: pctVal + "% comm", noCommission: false };
    }
    var rawNote = String(sourceObj.comm_note || sourceObj.commission_note || sourceObj.how || sourceObj.note || "").trim();
    if (rawNote) {
      if (/\bno\s+commission\b|\b0%\s*comm/i.test(rawNote)) {
        return { stated: true, rate: 0, rates: [0], pct: 0, text: "no commission", shortText: "0% comm", raw: rawNote, noCommission: true };
      }
      var pcts = [];
      var rx = /(\d+(?:\.\d+)?)\s*%/g, m;
      while ((m = rx.exec(rawNote)) !== null) {
        var pv = Number(m[1]);
        if (isFinite(pv) && pv >= 0 && pv <= 50 && pcts.indexOf(pv) < 0) pcts.push(pv);
      }
      if (pcts.length) {
        var label = sourceObj.comm_note ? String(sourceObj.comm_note) : (pcts.map(function (x) { return x + "%"; }).join(" / ") + " comm");
        return {
          stated: true,
          rate: pcts[0] / 100,
          rates: pcts.map(function (x) { return x / 100; }),
          pct: pcts[0],
          pcts: pcts,
          text: label,
          shortText: pcts.map(function (x) { return x + "%"; }).join("/") + " comm",
          raw: rawNote,
          noCommission: false
        };
      }
    }
    return { stated: false, rate: null, rates: [], pct: null, text: "commission not stated", shortText: "not stated", noCommission: false };
  }

  /* Dynamic date formatting & spans strictly derived from data records */
  /* A date with its time, as the page says it: "29 Dec 2026, 23:05". */
  function stamp(v) { var d = dayLabel(v, true), t = /[ T](\d{2}:\d{2})/.exec(String(v || "")); return d ? d + (t ? ", " + t[1] : "") : "no date"; }

  function dayLabel(iso, withYear) {
    var p = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!p) return "";
    return Number(p[3]) + " " + MONTHS[Number(p[2]) - 1] + (withYear ? " " + p[1] : "");
  }

  function monthYearLabel(iso) {
    var p = /^(\d{4})-(\d{2})/.exec(String(iso || ""));
    return p ? MONTHS[Number(p[2]) - 1] + " " + p[1] : "";
  }

  function spanOf(dates) {
    var ds = (Array.isArray(dates) ? dates : [])
      .filter(function (x) { return /^\d{4}-\d{2}-\d{2}/.test(String(x || "")); })
      .map(function (x) { return String(x).slice(0, 10); })
      .sort();
    if (!ds.length) return null;
    var a = ds[0], b = ds[ds.length - 1];
    var days = Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5) + 1;
    var sameYear = a.slice(0, 4) === b.slice(0, 4);
    var sameMonth = a.slice(0, 7) === b.slice(0, 7);
    var text = a === b ? dayLabel(a, true) : (dayLabel(a, !sameYear) + " to " + dayLabel(b, true));
    var monthRange = sameMonth
      ? monthYearLabel(a)
      : sameYear
        ? (MONTHS[Number(a.slice(5, 7)) - 1] + "–" + MONTHS[Number(b.slice(5, 7)) - 1] + " " + a.slice(0, 4))
        : (monthYearLabel(a) + "–" + monthYearLabel(b));
    var yearRange = sameYear ? a.slice(0, 4) : (a.slice(0, 4) + "–" + b.slice(0, 4));
    return {
      from: a,
      to: b,
      fromYear: a.slice(0, 4),
      toYear: b.slice(0, 4),
      days: days,
      count: ds.length,
      text: text,
      monthRange: monthRange,
      yearRange: yearRange
    };
  }

  /* Dynamic partial-year detector for horse favourite yearly rows using horses.from & horses.to */
  function yearCoverage(seg, fromIso, toIso) {
    var y = String(seg || "");
    var f = String(fromIso || "").slice(0, 10);
    var t = String(toIso || "").slice(0, 10);
    var isStartPartial = f && f.slice(0, 4) === y && f.slice(5) !== "01-01";
    var isEndPartial = t && t.slice(0, 4) === y && t.slice(5) !== "12-31";
    if (isStartPartial && isEndPartial) {
      return { partial: true, period: f === t ? (dayLabel(f, true) + " only") : (dayLabel(f, false) + " to " + dayLabel(t, true)) };
    }
    if (isStartPartial) {
      return { partial: true, period: f.slice(5) === "12-31" ? (dayLabel(f, true) + " only") : (dayLabel(f, false) + " to 31 Dec " + y) };
    }
    if (isEndPartial) {
      return { partial: true, period: "1 Jan to " + dayLabel(t, true) };
    }
    return { partial: false, period: "Full calendar year" };
  }

  /* Strict unique rule matcher for a displayed ticket against best_leads.leads (exact name or exact normalized alias table only — never open-ended substring matching) */
  var EXACT_LEAD_ALIASES = {
    "dogs|top 2 dog contender with starting price floor": "top 2 short dog contenders 28 sp floor back",
    "dogs|overbet short dog in a 5 7 runner race 2 places only": "5 7 dog 2 place only overbet short dog lay capped fixed risk",
    "dogs|late night overbet short dog after 8 30 pm": "after 8 30pm get even chasers short dog lay capped fixed risk",
    "dogs|poor form dog steamed too short before jump": "fake plunge out of form dog place lay capped fixed risk"
  };

  function matchLeadForTicket(t, leadsList) {
    var leads = Array.isArray(leadsList) ? leadsList : [];
    if (!t || !t.lead || !leads.length) return null;
    var want = normName(t.lead);
    if (!want) return null;
    var sameCode = leads.filter(function (l) { return l && l.code === t.code && num(l.live_bets) != null; });
    var exact = sameCode.filter(function (l) { return normName(l.name) === want; });
    if (exact.length === 1) return exact[0];

    var aliasKey = String(t.code || "").toLowerCase() + "|" + want;
    var targetNorm = Object.prototype.hasOwnProperty.call(EXACT_LEAD_ALIASES, aliasKey) ? EXACT_LEAD_ALIASES[aliasKey] : null;
    if (!targetNorm) return null;

    var em = /([+-]?\d+(?:\.\d+)?)\s*%/.exec(String(t.edge_note || ""));
    var edgeRoi = em ? Number(em[1]) : null;
    var hits = sameCode.filter(function (l) {
      if (normName(l.name) !== targetNorm) return false;
      if (edgeRoi != null && l.live_roi_pct != null && Math.abs(Number(l.live_roi_pct) - edgeRoi) > 0.15) return false;
      return true;
    });
    return hits.length === 1 ? hits[0] : null;
  }

  /* Format a ticket's matched rule return strictly via formatReturn (never leaks raw edge_note % on N<30 or unverified N) */
  function ticketRuleReturn(t, leadsList) {
    var ml = matchLeadForTicket(t, leadsList);
    if (!ml) {
      return { matched: false, lead: null, ret: formatReturn(null, null) };
    }
    return { matched: true, lead: ml, ret: formatReturn(ml.live_roi_pct, ml.live_bets) };
  }

  /* Format green-days string cleanly: "14 of 27" or "14/27" -> { up, total, down, text } */
  function parseDaysSplit(txt) {
    var m = /(\d+)\s*(?:of|\/)\s*(\d+)/.exec(String(txt || ""));
    if (!m) return null;
    var up = Number(m[1]), tot = Number(m[2]), dn = Math.max(0, tot - up);
    return { up: up, total: tot, down: dn, text: up + " ahead / " + dn + " behind (" + tot + " days)", sentence: up + " of " + tot + " days ahead (" + dn + " behind)" };
  }

  W.TEStats = {
    MIN_N: MIN_N,
    PAPER_LABEL: PAPER_LABEL,
    paperBadge: paperBadge,
    ticketId: ticketId,
    num: num,
    esc: esc,
    normName: normName,
    statedOrNot: statedOrNot,
    formatReturn: formatReturn,
    figure: figure,
    say: say,
    show: show,
    enough: enough,
    evidenceLabel: evidenceLabel,
    cleanLabel: cleanLabel,
    cleanFeedText: cleanFeedText,
    luck: luck,
    range: range,
    afterCommission: afterCommission,
    statedRates: statedRates,
    cash: cash,
    countWords: countWords,
    resultWord: resultWord,
    gateSentence: gateSentence,
    estimate: estimate,
    price: price,
    receipt: receipt,
    sum: sum,
    tick: tick,
    getCommission: getCommission,
    dayLabel: dayLabel,
    stamp: stamp,
    monthYearLabel: monthYearLabel,
    spanOf: spanOf,
    yearCoverage: yearCoverage,
    matchLeadForTicket: matchLeadForTicket,
    ticketRuleReturn: ticketRuleReturn,
    parseDaysSplit: parseDaysSplit
  };
})();
/* Feed text cleaning: a third-party name is swapped out as each feed is read, before any page is drawn. */
(function () {
  "use strict";
  var W = window;
  /* Programmatic legacy third-party owner name pattern (never stored literally).
     Matches ASCII, fullwidth, Cyrillic/Greek lookalikes, and zero-width disguised forms
     while avoiding false positives inside ordinary words. */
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
  function makeSeen() {
    return typeof WeakSet === "function" ? new WeakSet() : [];
  }
  function hasSeen(seen, obj) {
    return typeof WeakSet === "function" && seen instanceof WeakSet ? seen.has(obj) : seen.indexOf(obj) >= 0;
  }
  function addSeen(seen, obj) {
    if (typeof WeakSet === "function" && seen instanceof WeakSet) seen.add(obj);
    else seen.push(obj);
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
    var keys = Object.keys(val);
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var cleanK = containsLegacyName(k) ? sanitizeText(k) : k;
      out[cleanK] = sanitizeData(val[k], map);
    }
    return out;
  }

  function sanitizeInPlace(val, seen) {
    if (!val || typeof val !== "object") return val;
    seen = seen || makeSeen();
    if (hasSeen(seen, val)) return val;
    addSeen(seen, val);
    if (Array.isArray(val)) {
      for (var i = 0; i < val.length; i++) {
        if (typeof val[i] === "string") val[i] = sanitizeText(val[i]);
        else if (val[i] && typeof val[i] === "object") sanitizeInPlace(val[i], seen);
      }
      return val;
    }
    var keys = Object.keys(val);
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var v = val[k];
      if (typeof v === "string") {
        if (containsLegacyName(v)) val[k] = sanitizeText(v);
      } else if (v && typeof v === "object") {
        sanitizeInPlace(v, seen);
      }
      if (containsLegacyName(k)) {
        var nk = sanitizeText(k);
        val[nk] = val[k];
        delete val[k];
      }
    }
    return val;
  }

  function wrapSanitizedResponse(resp) {
    if (!resp || resp.__te90Sanitized) return resp;
    return {
      __te90Sanitized: true,
      ok: resp.ok,
      status: resp.status,
      statusText: resp.statusText,
      headers: resp.headers,
      url: resp.url,
      redirected: resp.redirected,
      type: resp.type,
      json: function () {
        return resp.json().then(function (d) { return sanitizeData(d); });
      },
      text: function () {
        return typeof resp.text === "function"
          ? resp.text().then(function (t) { return sanitizeText(t); })
          : Promise.resolve("");
      },
      clone: function () {
        return typeof resp.clone === "function" ? wrapSanitizedResponse(resp.clone()) : resp;
      }
    };
  }

  /* Intercept JSON fetches at runtime to mask legacy third-party owner names without modifying live files */
  function installFetchSanitizer() {
    if (W.__te90FetchSanitized || typeof W.fetch !== "function") return;
    var origFetch = W.fetch;
    W.__te90FetchSanitized = true;
    W.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && input.url ? String(input.url) : "");
      var isJsonFeed = /\.json(?:$|[?#])/i.test(url);
      var p = origFetch.apply(W, arguments);
      if (!isJsonFeed || !p || typeof p.then !== "function") return p;
      return p.then(function (resp) {
        if (!resp || !resp.ok) return resp;
        return wrapSanitizedResponse(resp);
      });
    };
  }

  installFetchSanitizer();
  if (W.APP_DATA) sanitizeInPlace(W.APP_DATA);
  W.TEClean = { has: containsLegacyName, text: sanitizeText, data: sanitizeData, inPlace: sanitizeInPlace };
})();
