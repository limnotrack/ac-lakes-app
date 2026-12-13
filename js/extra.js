// All-lakes page, scenarios (mock-up), region locator and land-use layer. main.js calls Extra.init() once and Extra.open(lake).
window.Extra = (() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const { CLASSES, cls, scale } = Lakes;
  const LU = { "Pasture": "#c9a646", "Rough grassland": "#f2e8a4", "Exotic forest": "#4f8a3a", "Indigenous forest": "#1f6d3b", "Scrub": "#a3a25a", "Wetland": "#76c4b0", "Urban": "#c2655d", "Crops": "#e08a3c", "Bare sand": "#efe3c2" };
  const GROUP = { "High-producing pasture": "Pasture", "Low-producing grassland": "Rough grassland", "Exotic forest": "Exotic forest", "Indigenous forest": "Indigenous forest", "Scrub & shrubland": "Scrub", "Wetland": "Wetland", "Urban / built": "Urban", "Cropping & horticulture": "Crops", "Bare / sand": "Bare sand" };
  let lakes = [], go, getMap, lake = null;

  // ---- all lakes
  let order = "tli", ac = 0;   // ac: load cut shown on the all-lakes page
  const f1 = x => x >= 100 ? Math.round(x).toLocaleString("en-NZ") : x >= 10 ? x.toFixed(0) : x.toFixed(1);
  const PART = { n: ["N", "Nitrogen"], p: ["P", "Phosphorus"], chl: ["A", "Algae"], c: ["C", "Clarity"] };
  // where an attribute sits on the trophic scale in 2060 under load cut ac: [low, high]
  const SL = { n: ["tn", 3.01], p: ["tp", 2.92], chl: ["chl", 2.54] };
  function ahead(l, k) {
    if (!ac || k === "c") return null;
    const f = (n, p, tau) => k in SL ? l.parts[k] + SL[k][1] * Math.log10(value(SL[k][0], n, p, tau, Y1, l, ac) / l.med[SL[k][0]]) : value("tli", n, p, tau, Y1, l, ac);
    return [f(1, 1, 5), f(l.eN, l.eP, 15)];
  }
  // letters that would touch go on a second line; a third in the same spot is nudged sideways
  function letters(l, x) {
    const gap = 1500 / Math.max(300, $("#rank").clientWidth - 300), placed = [];
    return Object.entries(PART).map(([k, [t]]) => [k, t, x(l.parts[k])]).sort((a, b) => a[2] - b[2]).map(([k, t, p]) => {
      const free = (q, r) => placed.every(o => o.r !== r || Math.abs(o.q - q) >= gap - .01); let q = p, r = 0;
      find: for (const d of [0, .5, 1, 1.5, 2]) for (const s of [1, -1]) for (r of [0, 1]) { q = p + d * gap * s; if (q <= 98.5 && q >= 1.5 && free(q, r)) break find; }
      placed.push({ q, r }); return `<i class="${k === order ? "on" : ""}" style="left:${q}%;top:${1 + r * 13}px">${t}</i>`;
    }).join("");
  }
  function all() {
    $("#allscn").innerHTML = SC.map(([n, r]) => `<button type="button" data-ac="${r}" aria-pressed="${r === ac}">${n}</button>`).join("");
    $$("[data-ac]").forEach(b => { b.onclick = () => { ac = +b.dataset.ac; all(); $(`[data-ac="${ac}"]`).focus(); }; });
    $("#allmock").style.visibility = ac ? "visible" : "hidden";
    const key = { tli: l => l.tli, depth: l => -l.depth, area: l => -l.area }[order] || (l => l.parts[order]), key0 = l => { const a = order === "depth" || order === "area" ? null : ahead(l, order); return a ? (a[0] + a[1]) / 2 : key(l); }, L = lakes.slice().sort((a, b) => key0(a) - key0(b));
    const x = t => Math.min(98.5, Math.max(1.5, (t - 1) / 6 * 100)), part = PART[order], show = l => part ? l.parts[order] : l.tli;
    const col = { depth: ["Depth", l => f1(l.depth) + " m"], area: ["Size", l => f1(l.area) + " ha"] }[order] || [part ? part[1] : "TLI", l => { const a = ahead(l, order), s = show(l).toFixed(1); if (!a) return s; const u = a[0].toFixed(1), w = a[1].toFixed(1); return `${s} → ${u === w ? u : u + "–" + w}`; }];
    const was = {}; $$("#rank [data-go]").forEach(b => { was[b.dataset.go] = b.getBoundingClientRect().top; });
    $("#rank").innerHTML = `<div class="rk head"><span></span><div class="ticks">${CLASSES.map((c, i) => `<span style="left:${(i + .5) / 6 * 100}%">${c[0]}</span>`).join("")}</div><span>${col[0]}</span></div>` + L.map(l =>
      `<button type="button" class="rk" data-go="${l.lid}" aria-label="Lake ${l.name}, ${col[0]} ${col[1](l)}"><span>${l.name}</span><div class="track">${CLASSES.map((c, i) => `<s style="left:${i / 6 * 100}%;background:${c[1]}"></s>`).join("")}${letters(l, x)}${(a => a ? `<em style="left:${x(a[0])}%;width:${Math.max(1.2, x(a[1]) - x(a[0]))}%"></em>` : "")(ahead(l, order))}<b style="left:${x(show(l))}%;background:${CLASSES[cls(show(l))][1]}"></b></div><span>${col[1](l)}</span></button>`).join("");
    $("#rnote").textContent = part ? `The dot is ${part[1].toLowerCase()} on the trophic scale.` : "The dot is the TLI."; if (ac) $("#rnote").textContent += order === "c" ? " Clarity isn’t projected." : ` The bar is ${Y1}.`;
    $("#alltab").innerHTML = `<thead><tr><th>Lake</th><th>Depth<small>m</small></th><th>Nitrogen<small>mg/m³</small></th><th>Phosphorus<small>mg/m³</small></th><th>Chl-a<small>mg/m³</small></th><th>Clarity<small>m</small></th></tr></thead><tbody>${L.map(l => `<tr><th>${l.name}</th><td>${f1(l.depth)}</td><td>${f1(l.med.tn)}</td><td>${f1(l.med.tp)}</td><td>${f1(l.med.chl)}</td><td>${f1(l.med.secchi)}</td></tr>`).join("")}</tbody>`;
    fits(L);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    $$("#rank [data-go]").forEach(b => { b.onclick = () => go(+b.dataset.go); const dy = was[b.dataset.go] - b.getBoundingClientRect().top; if (dy && !still) b.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 450, easing: "ease-out" }); });
    $$("[data-o]").forEach(b => b.setAttribute("aria-pressed", b.dataset.o === order));
  }

  // ---- model fit by variable: [label, short label, unit, close below, moderate below]
  const FIT = { temp: ["Temperature", "Temp", "± °C", 2, 3], oxy: ["Oxygen", "Oxygen", "± mg/L", 2, 3], tn: ["Nitrogen", "N", "%", 25, 50], tp: ["Phosphorus", "P", "%", 25, 50], chl: ["Algae", "Algae", "%", 25, 50] }, WORD = ["", "being refined", "moderate match", "close match"];
  function fits(L) {
    const R = L.filter(l => l.fit), g = (k, v) => Math.abs(v) <= FIT[k][3] ? 3 : Math.abs(v) <= FIT[k][4] ? 2 : 1, n = k => R.filter(l => g(k, l.fit[k]) === 3).length;
    $("#fitsum").textContent = `Out of ${R.length} lakes, the model is a close match for temperature in ${n("temp")}, oxygen in ${n("oxy")}, nitrogen in ${n("tn")}, phosphorus in ${n("tp")} and algae in ${n("chl")}.`;
    $("#fittab").innerHTML = `<thead><tr><th scope="col">Lake</th>${Object.values(FIT).map(f => `<th scope="col"><span class="lg">${f[0]}</span><span class="sm" aria-hidden="true">${f[1]}</span><small>${f[2]}</small></th>`).join("")}</tr></thead><tbody>${R.map(l => `<tr><th scope="row">${l.name}</th>${Object.entries(FIT).map(([k, f]) => { const v = l.fit[k], q = g(k, v); return `<td><span class="f${q}" aria-label="${WORD[q]}, ${f[2] === "%" ? `${Math.abs(Math.round(v))} percent ${v < 0 ? "below" : "above"}` : `${v.toFixed(1)} ${f[2].slice(2)} error`}">${f[2] === "%" ? (v < 0 ? "−" : "+") + Math.abs(Math.round(v)) : v.toFixed(1)}</span></td>`; }).join("")}</tr>`).join("")}</tbody>`;
  }

  // ---- scenarios: placeholders until the model scenarios are run
  // Lake response to a load cut r: NZ relationships (Abell et al. 2019, 2020) to proportional. Timing (5 to 15 years) is assumed.
  const SC = [["Current loads", 0], ["Mitigation 1", 10], ["Mitigation 2", 20], ["Mitigation 3", 35]], Y0 = 2025, Y1 = 2060;
  const VARS = { chl: ["Chlorophyll-a", "mg/m³"], tn: ["Total nitrogen", "mg/m³"], tp: ["Total phosphorus", "mg/m³"], tli: ["Trophic level index", ""] };
  let cut = 20, sv = "chl";
  function value(v, n, p, tau, yr, l = lake, r = cut) {
    const lg = Math.log10(1 - r / 100) * (1 - Math.exp(-(yr - Y0) / tau)), c = .55 * p + .7 * n;
    return v === "tli" ? l.tli + (3.01 * n + 2.92 * p + 2.54 * c) / 3 * lg : l.med[v] * 10 ** ((v === "tn" ? n : v === "tp" ? p : c) * lg);
  }
  const hi = (v, y) => value(v, lake.eN, lake.eP, 15, y), lo = (v, y) => value(v, 1, 1, 5, y);
  function scen() {
    const sc = SC.find(s => s[1] === cut);
    $("#scn").innerHTML = [...SC.map(s => [s[0], s[1]]), ["Custom", null]].map(([n, r]) => `<button type="button" data-r="${r ?? ""}" aria-pressed="${sc ? sc[0] === n : n === "Custom"}">${n}</button>`).join("");
    $$("#scn button").forEach(b => { b.onclick = () => { if (b.dataset.r === "") { $("#cut").focus(); if (sc) { cut = 50; } } else cut = +b.dataset.r; $("#cut").value = cut; scen(); $$("#scn button").find(x => x.textContent === b.textContent)?.focus(); }; });
    $("#cutout").textContent = cut + "%"; $("#cut").setAttribute("aria-valuetext", cut + " percent less");
    const rng = v => { const a = f1(lo(v, Y1)), b = f1(hi(v, Y1)); return !cut ? f1(v === "tli" ? lake.tli : lake.med[v]) : a === b ? a : `${a}–${b}`; };
    $("#tiles").innerHTML = Object.entries(VARS).map(([k, [n, u]]) => `<button type="button" data-sv="${k}" aria-pressed="${k === sv}"><span>${n} in ${Y1}</span><b>${rng(k)}</b><small>now ${f1(k === "tli" ? lake.tli : lake.med[k])} ${u}</small></button>`).join("");
    $$("[data-sv]").forEach(b => { b.onclick = () => { sv = b.dataset.sv; scen(); $(`[data-sv=${sv}]`).focus(); }; });
    $("#wscale").innerHTML = scale(lake.tli, "Now", cut ? [lo("tli", Y1), hi("tli", Y1)] : null); fan();
  }
  function fan() {
    const el = $("#fan"), W = el.clientWidth, H = el.clientHeight; if (!lake || !W) return;
    const now = sv === "tli" ? lake.tli : lake.med[sv], L = 48, R = 14, T = 34, B = 30, top = now * 1.25, base = sv === "tli" ? Math.max(0, Math.floor(now - 2)) : 0, ymax = sv === "tli" ? now + .5 : top;
    const X = y => L + (y - Y0) / (Y1 - Y0) * (W - L - R), Y = v => H - B - (v - base) / (ymax - base) * (H - T - B), st = [.1, .2, .5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(s => (ymax - base) / s <= 5);
    let s = ""; for (let v = base; v <= ymax + 1e-9; v += st) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ffffff1f"/><text x="${L - 8}" y="${Y(v) + 5}" text-anchor="end">${+v.toFixed(1)}</text>`;
    for (let y = Y0; y <= Y1; y += W < 520 ? 10 : 5) s += `<text x="${X(y)}" y="${H - 8}" text-anchor="${y === Y1 ? "end" : "middle"}">${y}</text>`;
    const ys = Array.from({ length: Y1 - Y0 + 1 }, (_, i) => Y0 + i);
    if (cut) s += `<path d="M${ys.map(y => `${X(y)} ${Y(hi(sv, y))}`).join("L")}L${[...ys].reverse().map(y => `${X(y)} ${Y(lo(sv, y))}`).join("L")}Z" fill="#7fe0cd" fill-opacity=".45" stroke="#7fe0cd" stroke-width="2"/>`;
    s += `<line x1="${X(Y0)}" x2="${X(Y1)}" y1="${Y(now)}" y2="${Y(now)}" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/><text x="${W - R}" y="${Y(now) - 8}" text-anchor="end" style="fill:#fff">Current loads</text>`;
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Mock-up: ${VARS[sv][0]} to ${Y1} with ${cut}% lower nutrient loads"><text x="0" y="16" style="fill:#fff;font-weight:600">${VARS[sv][0]}${VARS[sv][1] ? ", " + VARS[sv][1] : ""}</text>${s}</svg>`;
  }

  // ---- locator: the region's outline, with a dot for this lake
  let outline = null;
  async function locator() {
    if (!outline) outline = await (await fetch("data/outline.json")).json();
    if (!lake) return;
    const k = Math.cos(36.7 * Math.PI / 180), pts = outline.flat(), xs = pts.map(p => p[0] * k), ys = pts.map(p => -p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, z = 120 / Math.max(w, h), P = p => `${((p[0] * k - x0) * z).toFixed(1)} ${((-p[1] - y0) * z).toFixed(1)}`, [cx, cy] = P(lake.centroid).split(" ");
    const d = outline.map(q => "M" + q.map(P).join("L") + "Z").join("");
    $$(".inset").forEach(b => { b.innerHTML = `<svg viewBox="-8 -8 ${(w * z + 16).toFixed(0)} ${(h * z + 16).toFixed(0)}" width="${(w * z + 16).toFixed(0)}" height="${(h * z + 16).toFixed(0)}" aria-hidden="true"><path d="${d}" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="11" fill="#fff" fill-opacity=".3"/><circle cx="${cx}" cy="${cy}" r="5" fill="${CLASSES[cls(lake.tli)][1]}" stroke="#fff" stroke-width="2"/></svg><span>You are here</span>`; });
  }

  // ---- land use on the map
  function landuse(on) {
    const map = getMap(), lu = on;
    if (!map || (!lu && !map.getLayer("lu"))) return;
    if (!map.getSource("lu")) {
      map.addSource("lu", { type: "geojson", data: "data/landuse.geojson" });
      map.addLayer({ id: "lu", type: "fill", source: "lu", filter: ["!=", ["get", "group"], "Open water"], paint: { "fill-opacity": .5, "fill-antialias": false, "fill-color": ["match", ["get", "group"], ...Object.entries(GROUP).flatMap(([g, n]) => [g, LU[n]]), "#cccccc"] } }, "bathy");
    }
    map.setLayoutProperty("lu", "visibility", lu ? "visible" : "none");
  }

  function init(o) {
    ({ lakes, go, getMap } = o);
    $("#cut").oninput = e => { cut = +e.target.value; scen(); };
    $$("[data-o]").forEach(b => { b.onclick = () => { order = b.dataset.o; all(); }; });
    $$(".inset").forEach(b => { b.onclick = () => go(); });
    const ro = new ResizeObserver(fan); ro.observe($("#fan"));
  }
  function open(l) { lake = l; landuse(false); if (!l) return; $("#cut").value = cut; scen(); locator().catch(e => console.error(e)); }
  return { init, open, all, landuse, LU };
})();
