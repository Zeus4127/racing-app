/* Design options for Track Edge: colours per section, backdrop, layout and saved looks. Kept on this device only. */
(function () {
  var G = [
    ["bar", "Top bar and menu", [["", "Racing green", "#0b2a21"], ["navy", "Navy", "#0b1a33"], ["charcoal", "Charcoal", "#15181c"], ["teal", "Deep teal", "#06313a"], ["bronze", "Bronze", "#3a2816"]]],
    ["hero", "First screen", [["", "Racing green", "#0f3a2d"], ["navy", "Navy", "#10264a"], ["charcoal", "Charcoal", "#1c2126"], ["teal", "Deep teal", "#0a4350"], ["bronze", "Bronze", "#3a2816"]]],
    ["pat", "First screen backdrop", [["", "Track rings"], ["lanes", "Lane lines"], ["grid", "Fine grid"], ["spot", "Spotlight"], ["plain", "Plain"]]],
    ["acc", "Highlight colour", [["", "Brass", "#d9a738"], ["orange", "Orange", "#e58a3c"], ["lime", "Lime", "#9cc34a"], ["sky", "Sky blue", "#56b4e4"], ["silver", "Silver", "#c3ccd3"]]],
    ["tk", "Pick tickets", [["", "Cream", "#f4ecd8"], ["sand", "Sand", "#ecdcae"], ["sage", "Sage", "#dde8d6"], ["ice", "Ice", "#dfe7ee"], ["stone", "Stone", "#e3e1da"]]],
    ["body", "Page under the first screen", [["", "Cream", "#f1ede3"], ["sand", "Sand", "#eadfc4"], ["sage", "Sage", "#dfe7da"], ["stone", "Stone", "#e2e4e6"], ["ice", "Ice", "#dbe5ec"]]],
    ["lay", "Layout", [["", "Next pick on the right"], ["left", "Next pick on the left"], ["under", "Best picks under the headline"], ["leftunder", "Left, best picks under"]]]
  ];
  var R = document.documentElement, mem = {};
  function get(k) { try { var v = localStorage.getItem(k); if (v != null) return v; } catch (e) {} return mem[k] || null; }
  function put(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} }
  function rd(k, d) { try { return JSON.parse(get(k)) || d; } catch (e) { return d; } }
  var S = rd("te_design", {}), L = rd("te_looks", []);
  function apply() { G.forEach(function (g) { if (S[g[0]]) R.setAttribute("data-td-" + g[0], S[g[0]]); else R.removeAttribute("data-td-" + g[0]); }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  apply();
  var P;
  function draw() {
    var h = '<div class="tdh"><h2>Design options</h2><button type="button" class="tdx" data-td-x>Close</button></div><p>Tap to change the look. It is kept on this device. Today\'s look is the standard.</p>' +
      '<div class="tds"><h3>My saved looks</h3>' + (L.length ? L.map(function (l, i) { return '<div class="tdk"><button type="button" class="tdc" data-td-l="' + i + '">' + esc(l.n) + '</button><button type="button" class="tdd" data-td-d="' + i + '" aria-label="Delete ' + esc(l.n) + '">✕</button></div>'; }).join("") : "<p>None yet. Set it up how you like, then tap Save this look.</p>") +
      '<div class="tdsv">' + (L.length < 6 ? '<button type="button" class="tdc on" data-td-s>Save this look</button>' : "") + '<button type="button" class="tdc" data-td-r>Back to standard</button></div></div>';
    G.forEach(function (g) {
      h += "<h3>" + g[1] + '</h3><div class="tdr">' + g[2].map(function (o) { return '<button type="button" class="tdc' + ((S[g[0]] || "") === o[0] ? " on" : "") + '" data-td-g="' + g[0] + '" data-td-v="' + o[0] + '">' + (o[2] ? '<i style="background:' + o[2] + '"></i>' : "") + o[1] + "</button>"; }).join("") + "</div>";
    });
    P.innerHTML = h;
  }
  function open(on) { if (!P) { P = document.createElement("div"); P.id = "tdp"; P.setAttribute("role", "dialog"); P.setAttribute("aria-label", "Design options"); document.body.appendChild(P); } if (on) draw(); P.classList.toggle("on", on); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-td-open],[data-td-x],[data-td-g],[data-td-s],[data-td-r],[data-td-l],[data-td-d]") : null;
    if (!t) { if (P && P.classList.contains("on") && !P.contains(e.target)) open(false); return; }
    var a = function (n) { return t.getAttribute(n); };
    if (t.hasAttribute("data-td-open")) { e.preventDefault(); open(!(P && P.classList.contains("on"))); return; }
    if (t.hasAttribute("data-td-x")) { open(false); return; }
    if (t.hasAttribute("data-td-g")) { if (a("data-td-v")) S[a("data-td-g")] = a("data-td-v"); else delete S[a("data-td-g")]; }
    else if (t.hasAttribute("data-td-s")) { if (L.length < 6) L.push({ n: "Look " + (L.length + 1), s: JSON.parse(JSON.stringify(S)) }); L.forEach(function (l, i) { l.n = "Look " + (i + 1); }); }
    else if (t.hasAttribute("data-td-r")) S = {};
    else if (t.hasAttribute("data-td-l")) S = JSON.parse(JSON.stringify(L[+a("data-td-l")].s));
    else if (t.hasAttribute("data-td-d")) { L.splice(+a("data-td-d"), 1); L.forEach(function (l, i) { l.n = "Look " + (i + 1); }); }
    put("te_design", JSON.stringify(S)); put("te_looks", JSON.stringify(L)); apply(); draw();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && P) open(false); });
  function mk(cls, inner) { var x = document.createElement("button"); x.type = "button"; x.className = cls; x.setAttribute("data-td-open", "1"); x.setAttribute("aria-label", "Design options"); x.innerHTML = inner; return x; }
  var IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
  function btn() {
    var b = document.querySelector(".pvbar .pvb");
    if (b && !b.querySelector("[data-td-open]")) b.insertBefore(mk("td-wide", "Design"), b.firstChild);
    var m = document.querySelector(".mast .sp");
    if (m && !m.querySelector("[data-td-open]")) m.insertBefore(mk("td-ph", IC), m.firstChild);
  }
  btn(); document.addEventListener("DOMContentLoaded", btn); setInterval(btn, 2000);
})();
