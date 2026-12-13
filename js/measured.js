// Shared by main.js: trophic classes, the "i" explainers, and the measured-data charts.
window.Lakes = (() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  // Trophic level index (Burns et al. 2000), one unit per class from 1 to 7
  const CLASSES = [["Microtrophic", "#8fd0ff", "very low"], ["Oligotrophic", "#5cbce0", "low"], ["Mesotrophic", "#4dbda6", "moderate"],
                   ["Eutrophic", "#6fbf73", "high"], ["Supertrophic", "#a3c455", "very high"], ["Hypertrophic", "#d0cb52", "extremely high"]];
  const cls = t => Math.min(5, Math.max(0, Math.ceil(t) - 2));
  // a lake whose index is within its year-to-year spread of a class boundary is "on the border" (lake.border = that boundary)
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const period = l => { const f = d => `${MONTHS[+d.slice(5) - 1]} ${d.slice(0, 4)}`; return `${f(l.tli_years.from)} to ${f(l.tli_years.to)}`; };
  const tname = l => l.border ? `${CLASSES[l.border - 2][0]}–${CLASSES[l.border - 1][0].toLowerCase()}` : CLASSES[cls(l.tli)][0];
  const tband = l => [l.tli - l.tli_se, l.tli + l.tli_se];
  const spot = t => Math.min(99, Math.max(1, (t - 1) / 6 * 100));
  function scale(t, label, band) {
    return `<div class="tli">${band ? `<div class="band" style="left:${spot(band[0])}%;width:${Math.max(2, spot(band[1]) - spot(band[0]))}%"></div>` : ""}<em style="left:${spot(t)}%;transform:translateX(-${spot(t)}%)">${label}</em><i style="left:${spot(t)}%"></i><div class="segs">${CLASSES.map(c => `<div style="background:${c[1]}" title="${c[0]}"></div>`).join("")}</div><div class="ends"><span>Fewer nutrients</span><span>More nutrients</span></div></div>`;
  }

  // Hold elements at the height of their tallest state, so switching tabs doesn't move the page
  function steady(els, states, apply, now) {
    els.forEach(e => { e.style.minHeight = ""; }); const h = els.map(() => 0);
    states.forEach(s => { apply(s); els.forEach((e, i) => { h[i] = Math.max(h[i], e.offsetHeight); }); });
    apply(now); els.forEach((e, i) => { e.style.minHeight = h[i] + "px"; });
  }

  // ---- explainers
  let current = null;
  const INFO = {
    trophic: ["Trophic state", () => `<p>Trophic state describes how much plant and algal growth a lake supports. It depends mostly on nutrients.</p>
      <table>${CLASSES.map((c, i) => `<tr class="${current && (current.border ? i === current.border - 2 || i === current.border - 1 : cls(current.tli) === i) ? "here" : ""}"><td><u style="background:${c[1]}"></u></td><th>${c[0]}</th><td>${i === 5 ? "6 and over" : i === 0 ? "under 2" : `${i + 1}–${i + 2}`}</td><td>${c[2]} nutrients</td></tr>`).join("")}</table>
      <p>The number is the <b>trophic level index</b> (TLI). New Zealand uses it to compare lakes. Ours uses three measurements from surface samples: nitrogen, phosphorus and chlorophyll-a. We work it out for each year from July to June, then average the latest five years to June 2025.${current ? ` For Lake ${current.name} that is <b>${current.tli.toFixed(1)}</b>, from ${period(current)}${current.tli_years.n < 5 ? `, the only years with enough samples` : ""}.` : ""}</p>
      <p>The index moves from year to year. When that spread puts a lake close to the line between two classes, we say it’s on the border between them.</p>
      <p>Some lakes are naturally richer than others. Shallow lakes and lakes with large catchments tend to sit further up the scale.</p>`],
    chl: ["Chlorophyll-a", () => "<p>The main pigment in algae, used as a measure of algal biomass. It’s reported in milligrams per cubic metre (mg/m³).</p><p>Algae vary through the year with light, warmth and nutrients, so single samples jump around. The line shows the median of each year’s surface samples.</p>"],
    tn: ["Total nitrogen", () => "<p>All the nitrogen in the water: dissolved forms such as nitrate and ammonium, plus nitrogen held in algae and other particles. Plants and algae need it to grow.</p><p>It reaches lakes from soils, animal waste, fertiliser, rain and the lakebed.</p>"],
    tp: ["Total phosphorus", () => "<p>All the phosphorus in the water, dissolved and in particles. It often travels with eroded soil. The lakebed can also release it when the bottom water is low in oxygen.</p>"],
    secchi: ["Water clarity", () => "<p>Measured with a Secchi disk: a black-and-white disk lowered until it can’t be seen. The deeper it goes, the clearer the water.</p><p>Each line on the chart is one lowering, hanging down from the lake’s surface.</p>"],
    temp: ["Temperature by depth", () => "<p>Profiles taken with a probe lowered from the surface. Each column is one visit.</p><p>In summer, deeper lakes <b>stratify</b>: warm, lighter water sits over cold, denser water.</p>"],
    oxy: ["Oxygen by depth", () => "<p>Dissolved oxygen profiles, taken with a probe lowered from the surface. Each column is one visit.</p><p>While a lake is stratified, its bottom water isn’t resupplied from the atmosphere, so oxygen declines. Below 2 mg/L it’s <b>hypoxic</b>.</p>"],
    model: ["The lake model", () => "<p>We simulate each lake with GLM-AED, a computer model of its temperature, mixing and chemistry. It runs on weather records and estimates of the water and nutrients coming off the land.</p><p>Models fill the gaps between measurements. They are estimates, and we check them against the measurements.</p>"] };
  const dlg = document.createElement("dialog"); dlg.id = "info"; dlg.setAttribute("aria-labelledby", "info-t");
  dlg.innerHTML = `<h2 id="info-t"></h2><div id="info-b"></div><button type="button" id="info-x">Close</button>`; document.body.append(dlg);
  dlg.onclick = e => { if (e.target === dlg || e.target.id === "info-x") dlg.close(); };
  function info(k) { $("#info-t").textContent = INFO[k][0]; $("#info-b").innerHTML = INFO[k][1](); dlg.showModal(); }
  document.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) info(b.dataset.i); });
  const iBtn = (k, what) => `<button type="button" class="i" data-i="${k}" aria-label="About ${what}">i</button>`;

  // ---- measured data
  const M = { chl: ["Chlorophyll-a", "Chlorophyll-a", "mg/m³"], tn: ["Nitrogen", "Total nitrogen", "mg/m³"], tp: ["Phosphorus", "Total phosphorus", "mg/m³"],
              secchi: ["Clarity", "Water clarity", "m"], temp: ["Temperature", "Temperature by depth", "°C"], oxy: ["Oxygen", "Oxygen by depth", "mg/L"] };
  const PROF = { temp: [10, 26, ["#042333", "#0f326b", "#40349f", "#684396", "#8b538d", "#b05f82", "#d66c6b", "#f2814d", "#fca63c", "#f7cf45", "#e8fa5b"]], oxy: [0, 11, ["#5c1a1a", "#8b3a2a", "#c46a3a", "#f2c572", "#e8e09a", "#8dcbaa", "#5aafb0", "#2e8eae", "#0066a9"]] };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const shade = (k, x) => { const [lo, hi, r] = PROF[k], f = Math.min(.9999, Math.max(0, (x - lo) / (hi - lo))) * (r.length - 1), i = Math.floor(f), a = rgb(r[i]), b = rgb(r[i + 1]); return `rgb(${a.map((q, j) => Math.round(q + (b[j] - q) * (f - i)))})`; };
  const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const num = x => x >= 100 ? Math.round(x).toLocaleString("en-NZ") : x >= 10 ? x.toFixed(0) : x.toFixed(1);
  const when = t => new Date(t + "T12:00").toLocaleDateString("en-NZ", { day: "numeric", month: "long", year: "numeric" });
  let obs = null, key = "chl", hits = [];

  const LAYER = [["Surface", "#8fd0ff"], ["Mid-depth", "#f5cf6b"], ["Bottom", "#ff7d93"]];
  const surf = d => d.c ? d.v.filter((_, i) => d.c[i] === 0) : d.v;

  function draw() {
    const el = $("#obs"); if (!obs || !obs[key] || !el.clientWidth) return;
    const d = obs[key], prof = key in PROF, W = el.clientWidth, H = el.clientHeight, L = 66, R = 12, T = 14, B = 30;
    const ms = d.t.map(t => +new Date(t + "T12:00")), t0 = Math.min(...ms), t1 = Math.max(...ms), span = Math.max(t1 - t0, 3e10);
    const down = prof || key === "secchi", q98 = prof ? 0 : quart(d.v, .98), clip = !prof && key !== "secchi" && Math.max(...d.v) > 1.8 * q98, top = prof ? Math.max(...d.z) : clip ? q98 * 1.1 : Math.max(...d.v);
    const steps = [.1, .2, .5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000], st = steps.find(s => top / s <= 5) || 10000, ymax = prof ? top + .5 : Math.ceil(top * 1.02 / st) * st;
    const X = t => L + (t - t0) / span * (W - L - R - 8) + 4, Y = v => down ? T + v / ymax * (H - T - B) : H - B - v / ymax * (H - T - B);
    let s = "";
    for (let v = 0; v <= ymax + 1e-9; v += st) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? "#ffffff88" : "#ffffff1f"}"/><text x="${L - 8}" y="${Y(v) + 5}" text-anchor="end">${+v.toFixed(2)}</text>`;
    const y0 = new Date(t0).getFullYear(), y1 = new Date(t0 + span).getFullYear(), gap = Math.ceil((y1 - y0 + 1) / Math.max(2, W / 80));
    for (let y = y0 + 1; y <= y1; y += gap) { const x = X(+new Date(y, 0, 1)); if (x > L && x < W - 24) s += `<line x1="${x}" x2="${x}" y1="${H - B}" y2="${H - B + 5}" stroke="#ffffff66"/><text x="${x}" y="${H - 8}" text-anchor="middle">${y}</text>`; }
    s += `<text transform="translate(14 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">${down ? "Depth (m)" : `${M[key][1]} (${M[key][2]})`}</text>`;
    hits = [];
    if (prof) {
      const w = Math.max(3, Math.min(7, (W - L) / 160)), h = Math.max(2, Y(.5) - Y(0) + .6);
      d.t.forEach((t, i) => { const x = X(ms[i]), y = Y(d.z[i]); s += `<rect x="${(x - w / 2).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${shade(key, d.v[i])}"/>`; hits.push([x, y, `${when(t)}, ${d.z[i]} m deep: ${num(d.v[i])} ${M[key][2]}`]); });
    } else {
      d.t.forEach((t, i) => { const x = X(ms[i]), off = d.v[i] > ymax, y = off ? T + 6 : Y(d.v[i]), col = LAYER[d.c ? d.c[i] : 0][1]; if (key === "secchi") s += `<line x1="${x}" x2="${x}" y1="${Y(0)}" y2="${y}" stroke="#8fd0ff" stroke-opacity=".35"/>`; s += off ? `<path d="M${x - 6} ${y + 5}L${x + 6} ${y + 5}L${x} ${y - 6}Z" fill="${col}"/>` : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${col}" fill-opacity=".85" stroke="#04242b"/>`; hits.push([x, y, `${when(t)}${d.c ? `, ${LAYER[d.c[i]][0].toLowerCase()}${d.z[i] ? ` (${+d.z[i].toFixed(1)} m)` : ""}` : ""}: ${num(d.v[i])} ${M[key][2]}`]); });
      const by = {}; d.t.forEach((t, i) => { if (d.c && d.c[i]) return; const y = +t.slice(0, 4) + (+t.slice(5, 7) >= 7 ? 1 : 0); (by[y] ||= []).push(d.v[i]); });
      const seg = Object.entries(by).filter(([, a]) => a.length >= 4).map(([y, a]) => [Math.max(L, X(+new Date(y - 1, 6, 1))), Math.min(W - R, X(+new Date(y, 5, 30))), Y(median(a))]);
      seg.forEach(q => { s += `<line x1="${q[0]}" x2="${q[1]}" y1="${q[2]}" y2="${q[2]}" stroke="#fff" stroke-width="3"/>`; });
    }
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${M[key][1]}, ${d.t.length} measurements">${s}<circle id="dot" r="7" fill="none" stroke="#fff" stroke-width="2" visibility="hidden"/></svg><div id="tip" hidden></div>`;
    $("#obs-key").innerHTML = prof ? `<span>${key === "oxy" ? "Dissolved oxygen" : "Temperature"} (${M[key][2]})</span><span>${PROF[key][0]}</span><u style="background:linear-gradient(90deg,${PROF[key][2].join(",")})"></u><span>${PROF[key][1]}</span>` : `${d.c ? LAYER.map(([n, q], i) => d.c.includes(i) ? `<span><b class="o" style="background:${q}"></b>${n}</span>` : "").join("") : '<span><b class="o"></b>One sample</span>'}${d.t.length > 3 ? `<span><b class="l"></b>${d.c && d.c.some(q => q) ? "Surface median" : "Median"} for each year, July to June</span>` : ""}${clip ? '<span><svg width="14" height="12"><path d="M1 11L13 11L7 1Z" fill="#e3f5f0"/></svg>Above the scale</span>' : ""}`;
  }
  function words(k) {
    $$("[data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === k));
    const d = obs[k], prof = k in PROF, visits = new Set(d.t).size, y = d.t.map(t => t.slice(0, 4)).sort(), yrs = y[0] === y[y.length - 1] ? `in ${y[0]}` : `from ${y[0]} to ${y[y.length - 1]}`;
    $("#obs-name").innerHTML = `${M[k][1]}${k in { chl: 1, tn: 1, tp: 1 } ? `, ${M[k][2]}` : k === "secchi" ? ", metres" : ""} ${iBtn(k, M[k][1])}`;
    const n = prof ? `${visits.toLocaleString("en-NZ")} days of readings ${yrs}` : `${d.t.length.toLocaleString("en-NZ")} ${d.c ? "samples" : "measurements"} ${yrs}`;
    $("#obs-text").textContent = prof ? `${n}.` : `${n}. Half of ${d.c && d.c.some(q => q) ? "the surface samples" : "them"} fell between ${num(quart(surf(d), .25))} and ${num(quart(surf(d), .75))} ${M[k][2]}.`;
  }
  function pick(k) { key = k; words(k); draw(); }
  function hold() { if (obs && $("#obs-text").clientWidth) steady([$("#obs-name"), $("#obs-text")], Object.keys(M).filter(k => obs[k] && obs[k].t.length), words, key); }
  addEventListener("resize", hold);
  const quart = (a, q) => { const s = [...a].sort((x, y) => x - y), p = q * (s.length - 1), i = Math.floor(p); return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (p - i); };
  async function show(l) {
    current = l; if (!l) { obs = null; return; }
    obs = null; $("#obs").innerHTML = ""; const r = await fetch(`data/obs_${l.lid}.json`); if (!r.ok) throw new Error("No measurements file"); const o = await r.json(); if (current !== l) return;
    obs = o; const ks = Object.keys(M).filter(k => o[k] && o[k].t.length);
    $("#obs-tabs").innerHTML = ks.map(k => `<button type="button" data-m="${k}">${M[k][0]}</button>`).join(""); $$("[data-m]").forEach(b => { b.onclick = () => pick(b.dataset.m); });
    pick(ks[0]); hold(); document.fonts.ready.then(hold);
  }
  const box = $("#obs"), hide = () => { if ($("#tip")) { $("#tip").hidden = true; $("#dot").setAttribute("visibility", "hidden"); } };
  box.onpointermove = e => {
    if (!hits.length || !$("#tip")) return; const b = box.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; let m = null, md = 900;
    for (const h of hits) { const q = (h[0] - px) ** 2 + (h[1] - py) ** 2; if (q < md) { md = q; m = h; } }
    if (!m) return hide();
    const tip = $("#tip"); tip.hidden = false; tip.textContent = m[2]; tip.style.left = Math.min(Math.max(0, m[0] - 100), Math.max(0, b.width - 220)) + "px"; tip.style.top = (m[1] > 70 ? m[1] - 62 : m[1] + 14) + "px";
    $("#dot").setAttribute("cx", m[0]); $("#dot").setAttribute("cy", m[1]); $("#dot").setAttribute("visibility", "visible");
  };
  box.onpointerleave = hide;
  const ro = new ResizeObserver(draw); ro.observe(box);
  return { CLASSES, cls, tname, tband, period, scale, show, iBtn, steady };
})();
