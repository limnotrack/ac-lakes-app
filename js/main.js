(async () => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { CLASSES, cls, tname, tband, period, scale, iBtn, steady } = Lakes, LU = Extra.LU;
  const [meta, ti, bi] = await Promise.all([json("data/lakes.json"), json("terrain/index.json").catch(() => ({ tiles: [] })), json("bathy/index.json").catch(() => ({ tiles: [] }))]);
  const lakes = meta.lakes.slice().sort((a, b) => a.tli - b.tli);
  let lake = null, data = null;

  // ---- map (a backdrop: the story works without it)
  let map = null, mapReady = false, flight = 0, view = "hero";
  const patched = new Set(ti.tiles), bathy = new Set(bi.tiles), HOME = [[174.15, -37.32], [174.85, -36.12]];
  const CLEAR = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQImWNgAAIAAAUAAWJVMogAAAAASUVORK5CYII="), c => c.charCodeAt(0)).buffer;
  const homePad = () => innerWidth < 700 ? { top: ($("#home header").offsetHeight || 260) - 60, bottom: ($("#shelf").offsetHeight || 260) - 20, left: 30, right: 30 } : { top: 95, bottom: Math.max(($("#shelf").offsetHeight || 280) - 20, 150), left: innerWidth * .45, right: 60 };
  try {
    const get = (u, c) => fetch(u, { signal: c.signal }).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer(); });
    // terrain: local tiles where the lake beds are spliced in (to z16 around the lakes), else AWS (to z15). A z16 tile that
    // isn't local is the z15 parent's quadrant scaled up 2x without smoothing (Terrarium values must not be interpolated).
    const tsrc = k => patched.has(k) ? `terrain/${k}.png` : `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`;
    const upQuad = async (buf, qx, qy) => {
      const bmp = await createImageBitmap(new Blob([buf]), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
      const cv = new OffscreenCanvas(256, 256), cx = cv.getContext("2d"); cx.imageSmoothingEnabled = false;
      cx.drawImage(bmp, qx * 128, qy * 128, 128, 128, 0, 0, 256, 256); return (await cv.convertToBlob({ type: "image/png" })).arrayBuffer();
    };
    maplibregl.addProtocol("acterrain", async (p, c) => {
      const k = p.url.replace("acterrain://", ""), [z, x, y] = k.split("/").map(Number);
      if (z <= 15 || patched.has(k)) return { data: await get(tsrc(k), c) };
      return { data: await upQuad(await get(tsrc(`15/${x >> 1}/${y >> 1}`), c), x & 1, y & 1) };
    });
    maplibregl.addProtocol("acbathy", async (p, c) => { const k = p.url.replace("acbathy://", ""); return { data: bathy.has(k) ? await get(`bathy/${k}.png`, c) : CLEAR.slice(0) }; });
    map = new maplibregl.Map({ container: "map", bounds: HOME, fitBoundsOptions: { padding: homePad() }, maxPitch: 75, interactive: false, attributionControl: { compact: true },
      style: { version: 8,
        sources: {
          img: { type: "raster", tileSize: 256, maxzoom: 18, tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
          dem: { type: "raster-dem", tiles: ["acterrain://{z}/{x}/{y}"], encoding: "terrarium", tileSize: 256, maxzoom: 16 },
          bathy: { type: "raster", tiles: ["acbathy://{z}/{x}/{y}"], tileSize: 256, minzoom: 11, maxzoom: 17, bounds: [174.15, -37.32, 174.85, -36.12] },
          demhs: { type: "raster-dem", tiles: ["acterrain://{z}/{x}/{y}"], encoding: "terrarium", tileSize: 256, maxzoom: 16 },
          contours: { type: "geojson", data: "data/contours.geojson" },
          lakes: { type: "geojson", data: "data/lakes.geojson" }, region: { type: "geojson", data: "data/boundary.geojson" }, catch: { type: "geojson", data: "data/catchments.geojson" } },
        layers: [{ id: "bg", type: "background", paint: { "background-color": "#04242b" } }, { id: "img", type: "raster", source: "img" }, { id: "bathy", type: "raster", source: "bathy" },
          // light hillshade (above the depth colours so the lake beds show their relief), fading in as you zoom to a lake
          { id: "hs", type: "hillshade", source: "demhs", minzoom: 11.5, paint: { "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 11.5, 0, 13, .3],
            "hillshade-shadow-color": "rgba(6,22,30,0.55)", "hillshade-highlight-color": "rgba(255,255,255,0.18)", "hillshade-accent-color": "rgba(6,22,30,0.25)" } },
          { id: "contours", type: "line", source: "contours", minzoom: 12.5, paint: { "line-color": "#e3f5f0",
            "line-opacity": ["interpolate", ["linear"], ["zoom"], 12.5, 0, 13.5, ["case", ["get", "major"], .75, .45]], "line-width": ["case", ["get", "major"], 1.3, .7] } },
          { id: "region", type: "line", source: "region", maxzoom: 11, paint: { "line-color": "#d5dad8", "line-width": .8, "line-opacity": .28 } },
          { id: "catch", type: "fill", source: "catch", paint: { "fill-color": "#fff", "fill-opacity": .1 }, filter: ["==", "lid", -1] },
          { id: "catchl", type: "line", source: "catch", paint: { "line-color": "#fff", "line-width": 2.5 }, filter: ["==", "lid", -1] },
          { id: "lakef", type: "fill", source: "lakes", minzoom: 9.5, maxzoom: 11, paint: { "fill-color": ["match", ["get", "lid"], ...lakes.flatMap(l => [l.lid, CLASSES[cls(l.tli)][1]]), "#8fd0ff"] } },
          { id: "lakel", type: "line", source: "lakes", minzoom: 9.5, paint: { "line-color": "#e3f5f0", "line-width": ["interpolate", ["linear"], ["zoom"], 10, .8, 12, 1.5] } },
          { id: "linkl", type: "line", source: "lakes", paint: { "line-color": "#ffb38a", "line-width": 4 }, filter: ["==", "lid", -1] }],
        sky: { "sky-color": "#9cc9d6", "horizon-color": "#e3f5f0", "fog-color": "#cfe6e4", "sky-horizon-blend": .6, "horizon-fog-blend": .6, "fog-ground-blend": .8 } } });
    map.once("load", () => { mapReady = true; camera(view); });
    // home: each lake's own outline, enlarged 2.5 times, or a dot where it would still be too small; close neighbours are nudged apart
    const pins = [], shape = {}, ENLARGE = 2.5, KX = Math.cos(36.7 * Math.PI / 180);
    json("data/lakes.geojson").then(g => { g.features.forEach(f => {
      const c = f.geometry.coordinates, rings = f.geometry.type === "MultiPolygon" ? c.map(p => p[0]) : [c[0]], q = rings.sort((a, b) => b.length - a.length)[0].map(p => [p[0] * KX * 111320, -p[1] * 111320]);
      const xs = q.map(p => p[0]), ys = q.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
      shape[f.properties.lid] = { w, h, d: "M" + q.map(p => `${((p[0] - x0) / w * 100).toFixed(1)} ${((p[1] - y0) / h * 100).toFixed(1)}`).join("L") + "Z" };
    }); place(); }).catch(e => console.error(e));
    const place = () => {
      const mpp = 78271.5 * KX / 2 ** map.getZoom(), P = pins.map(([l]) => { const p = map.project(l.centroid), s = shape[l.lid], w = s ? s.w / mpp * ENLARGE : 0, h = s ? s.h / mpp * ENLARGE : 0, big = Math.max(w, h) >= 11; return { x: p.x, y: p.y, x0: p.x, y0: p.y, w, h, big, r: big ? Math.max(w, h) * .5 : 6 }; });
      for (let k = 0; k < 40; k++) for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) {
        const a = P[i], b = P[j]; let dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d < .01) { dx = 0; dy = 1; d = 1; }
        const m = a.r + b.r + 1 - d; if (m > 0) { a.x += dx / d * m / 2; a.y += dy / d * m / 2; b.x -= dx / d * m / 2; b.y -= dy / d * m / 2; }
      }
      pins.forEach(([l, e, mk], i) => { const a = P[i]; mk.setOffset([a.x - a.x0, a.y - a.y0]); e.classList.toggle("dot", !a.big);
        e.querySelector("i").innerHTML = a.big ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:${a.w}px;height:${a.h}px"><path d="${shape[l.lid].d}" fill="${CLASSES[cls(l.tli)][1]}" stroke="${CLASSES[cls(l.tli)][1]}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>` : ""; });
    };
    map.on("moveend", () => { if (!lake) place(); });
    lakes.forEach(l => {
      const e = document.createElement("button"); e.className = "pin"; e.dataset.pin = l.lid; e.innerHTML = `<i style="--c:${CLASSES[cls(l.tli)][1]}"></i>`; e.title = l.name; e.setAttribute("aria-label", l.name); e.onclick = () => go(l.lid);
      pins.push([l, e, new maplibregl.Marker({ element: e, opacityWhenCovered: "1" }).setLngLat(l.centroid).addTo(map)]);
    });
  } catch (e) { console.warn("Map unavailable", e); }

  const linked = [], links = l => lakes.flatMap(x => x.name === l.upstream ? [{ l: x, up: true, stream: l.stream }] : x.upstream === l.name ? [{ l: x, up: false, stream: x.stream }] : []);
  function camera(v) {
    if (!map || !mapReady) return;   // easing over terrain before the map has loaded breaks MapLibre's render loop
    const id = lake ? lake.lid : -1, set = () => ["catch", "catchl"].forEach(k => map.getLayer(k) && map.setFilter(k, ["==", "lid", id]));
    set(); Extra.landuse(!!lake && v === "land");
    linked.splice(0).forEach(m => m.remove()); const ln = lake ? links(lake) : [];
    map.setFilter("linkl", ["in", "lid", ...ln.map(x => x.l.lid)]);
    ln.forEach(x => { const el = document.createElement("div"); el.className = "linklab"; el.textContent = `${x.l.name}, ${x.up ? "upstream" : "downstream"}`; linked.push(new maplibregl.Marker({ element: el, anchor: "bottom", opacityWhenCovered: "1" }).setLngLat(x.l.centroid).addTo(map)); });
    // fly flat, then raise the hills on arrival: MapLibre's eases over terrain drift off target and can throw
    const turn = ++flight; map.stop(); map.setTerrain(null); map.setPadding({ top: 0, left: 0, right: 0, bottom: 0 });
    map.once("moveend", () => { if (turn === flight && lake) map.setTerrain({ source: "dem", exaggeration: 1.5 }); });
    if (!lake) return map.fitBounds(HOME, { padding: homePad(), pitch: 0, bearing: 0, duration: calm ? 0 : 1800 });
    const [w, s, e, n] = ln.reduce((b, { l: { centroid: [x, y] } }) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], lake.bbox);
    if (v === "land") map.fitBounds([[w, s], [e, n]], { padding: innerWidth >= 900 ? { left: Math.min(680, innerWidth * .55), right: 70, top: 70, bottom: 70 } : { left: 20, right: 20, top: 60, bottom: innerHeight * .5 }, pitch: 25, bearing: 0, duration: calm ? 0 : 2200 });
    else map.flyTo({ center: lake.centroid, zoom: Math.min(15.2, map.cameraForBounds([lake.bbox.slice(0, 2), lake.bbox.slice(2)], { padding: 40 }).zoom + .3), pitch: 55, bearing: -25, offset: [0, -innerHeight * .18], duration: calm ? 0 : 3200 });
  }

  // ---- shapes: width at depth follows each lake's own mean:maximum depth ratio
  const half = (l, f) => Math.pow(Math.max(0, 1 - f), Math.max(.25, l.depth / l.mean_depth - 1) / 2);
  function bowl(l, w, h) {
    let a = "", b = "";
    for (let i = 0; i <= 40; i++) { const f = Math.sin(i / 40 * Math.PI / 2), x = half(l, f) * w / 2, y = (f * h).toFixed(1); a += `${i ? "L" : "M"}${(w / 2 - x).toFixed(1)} ${y}`; b = `L${(w / 2 + x).toFixed(1)} ${y}` + b; }
    return a + b + "Z";
  }

  // ---- home
  $("#finding").textContent = `${lakes.length} lakes, from coastal dunes to a volcanic crater. Choose one to dive in.`;
  $("#bowls").innerHTML = lakes.map(l => {
    const w = Math.sqrt(l.area) * 14, h = l.depth * 2, c = CLASSES[cls(l.tli)];
    return `<button type="button" class="bowl" data-lid="${l.lid}"><b>${l.name}</b><span><i style="background:${c[1]}"></i>${tname(l)}</span><svg width="${w}" height="${h}" aria-hidden="true"><path d="${bowl(l, w, h)}" fill="${c[1]}"/></svg></button>`;
  }).join("");
  $$(".bowl").forEach(b => { b.onclick = () => go(+b.dataset.lid); });
  // pointing at a lake on the shelf picks it out on the map, and the other way round
  const light = (id, on) => { $(`.pin[data-pin="${id}"]`)?.classList.toggle("lit", on); $(`.bowl[data-lid="${id}"]`)?.classList.toggle("lit", on); };
  [...$$(".bowl"), ...$$(".pin")].forEach(b => { const id = b.dataset.lid || b.dataset.pin; [["mouseenter", true], ["focus", true], ["mouseleave", false], ["blur", false], ["click", false]].forEach(([t, on]) => b.addEventListener(t, () => light(id, on))); });

  // ---- a year in the lake
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f);
  // colours: limnoviz / wqprofiler (thermal, Limnotrack DO, chloro); nitrogen and phosphorus have none there: limnoviz haline and dense
  const V = {
    temp: { lo: 10, hi: 26, unit: "°C", name: "Temperature (°C)", d: 0, key: ["10", "26"], ramp: ["#042333", "#0f326b", "#40349f", "#684396", "#8b538d", "#b05f82", "#d66c6b", "#f2814d", "#fca63c", "#f7cf45", "#e8fa5b"].map(rgb) },
    oxy: { lo: 0, hi: 11, unit: " mg/L", name: "Dissolved oxygen (mg/L)", d: 1, key: ["0", "11"], ramp: ["#5c1a1a", "#8b3a2a", "#c46a3a", "#f2c572", "#e8e09a", "#8dcbaa", "#5aafb0", "#2e8eae", "#0066a9"].map(rgb) },
    chl: { lo: 0, name: "Chlorophyll-a (mg/m³)", unit: " mg/m³", d: 1, ramp: ["#3d4389", "#427ab7", "#6ab0cb", "#65c2a4", "#6bbe88", "#71ba6b", "#94d35d", "#7ad151", "#7fff00", "#ffe000", "#ffa500"].map(rgb) },
    tn: { lo: 0, name: "Total nitrogen (mg/m³)", unit: " mg/m³", d: 0, ramp: ["#2a186c", "#2828a2", "#0d4e96", "#18668c", "#2d7c89", "#3b9287", "#4aaa81", "#64c072", "#94d35d", "#cfe06c", "#fdef9a"].map(rgb) },
    tp: { lo: 0, name: "Total phosphorus (mg/m³)", unit: " mg/m³", d: 0, ramp: ["#e6f1f1", "#bbdbe5", "#96c5e2", "#7bace4", "#7390e3", "#7771d5", "#7953ba", "#743a98", "#682471", "#531547", "#360e24"].map(rgb) } };
  let span = "year", vr = "temp", pos = 0, playing = false, seen = false, last = 0;
  const colour = (v, x) => { const f = Math.min(.9999, Math.max(0, (x - v.lo) / (v.hi - v.lo))) * (v.ramp.length - 1), i = Math.floor(f); return mix(v.ramp[i], v.ramp[i + 1], f - i); };
  // value at time step i, depth z; below the deepest modelled layer, the deepest value
  function at(v, i, z) {
    const r = data[v][i], k = z / data.dz; let j = Math.min(Math.floor(k), r.length - 1);
    while (j > 0 && r[j] == null) j--;
    const a = r[j], b = j === Math.floor(k) && r[j + 1] != null ? r[j + 1] : a;
    return (a + (b - a) * (k - Math.floor(k))) / data.sc[v];
  }
  const val = z => { const i = Math.floor(pos), j = Math.min(data.days.length - 1, i + 1), a = at(vr, i, z); return a + (at(vr, j, z) - a) * (pos - i); };

  function frame() {
    const c = $("#lake"), W = c.clientWidth, H = c.clientHeight; if (!data || !W) return;
    const dpr = Math.min(2, devicePixelRatio || 1), g = c.getContext("2d");
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const y0 = 44, hh = H - y0 - 26, v = V[vr];
    const sky = g.createLinearGradient(0, 0, 0, y0); sky.addColorStop(0, "#6ea9b4"); sky.addColorStop(1, "#cfe6e0"); g.fillStyle = sky; g.fillRect(0, 0, W, y0 + 1);
    g.fillStyle = "#2a2119"; g.beginPath(); g.moveTo(0, H); g.lineTo(0, y0 - 16); g.quadraticCurveTo(W * .03, y0 - 14, W * .05, y0); g.lineTo(W * .95, y0); g.quadraticCurveTo(W * .97, y0 - 14, W, y0 - 16); g.lineTo(W, H); g.fill();
    for (let y = 0; y < hh; y++) { const f = y / hh, w = half(lake, f) * W * .45; g.fillStyle = `rgb(${colour(v, val(f * lake.depth)).map(Math.round)})`; g.fillRect(W / 2 - w, y0 + y, 2 * w, 1.6); }
    g.strokeStyle = "#ffffffcc"; g.lineWidth = 2; g.beginPath();
    for (let x = W * .05, k = 0; x <= W * .95; x += 4, k++) { const y = y0 + Math.sin(x / 22 + pos * .35) * 1.4; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    const step = [1, 2, 5, 10, 20].find(s => lake.depth / s <= 6) || 20; g.font = "600 13px Figtree,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    for (let m = step; m < lake.depth * .96; m += step) { const y = y0 + m / lake.depth * hh; g.fillStyle = "#ffffff55"; g.fillRect(W / 2 - 14, y, 28, 1); g.lineWidth = 3; g.strokeStyle = "#0007"; g.strokeText(m + " m", W / 2, y - 9); g.fillStyle = "#fff"; g.fillText(m + " m", W / 2, y - 9); }
    const d = new Date(data.days[Math.round(pos)] + "T12:00"), fmt = x => x.toFixed(v.d) + v.unit, top = fmt(val(.5)), bot = fmt(val(lake.depth));
    $("#month").textContent = d.toLocaleDateString("en-NZ", span === "long" ? { month: "short", year: "numeric" } : { month: "long" }); $("#top").textContent = top; $("#bot").textContent = bot;
    $("#day").value = pos; $("#day").setAttribute("aria-valuetext", `${d.toLocaleDateString("en-NZ", { day: "numeric", month: "long" })}: top ${top}, bottom ${bot}`);
  }
  function strip() {
    const c = $("#strip"), n = data.days.length, m = 72, v = V[vr]; c.width = n; c.height = m;
    const g = c.getContext("2d"), im = g.createImageData(n, m);
    for (let x = 0; x < n; x++) for (let y = 0; y < m; y++) { const q = colour(v, at(vr, x, y / m * lake.depth)), o = 4 * (y * n + x); im.data.set([q[0], q[1], q[2], 255], o); }
    g.putImageData(im, 0, 0);
    const h = $("#ramp").getContext("2d");
    for (let x = 0; x < 120; x++) { h.fillStyle = `rgb(${colour(v, v.lo + (v.hi - v.lo) * x / 120).map(Math.round)})`; h.fillRect(x, 0, 1, 10); }
    $("#kn").textContent = v.name; $("#sd1").textContent = lake.depth.toFixed(lake.depth < 10 ? 1 : 0) + " m"; $("#k0").textContent = v.key[0]; $("#k1").textContent = v.key[1];
  }
  const setPlay = p => { playing = p; const b = $("#play"); b.setAttribute("aria-label", p ? "Pause" : "Play"); b.title = p ? "Pause" : "Play"; b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${p ? '<rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/>' : '<path d="M7 4.2v15.6a.8.8 0 0 0 1.2.7l12.4-7.8a.8.8 0 0 0 0-1.4L8.2 3.5a.8.8 0 0 0-1.2.7z"/>'}</svg>`; };
  requestAnimationFrame(function tick(t) {
    const dt = Math.min(60, t - last); last = t;
    if (data && seen && playing) { pos = (pos + dt / 1000 * data.days.length / (span === "long" ? 72 : 24)) % (data.days.length - 1); frame(); }
    requestAnimationFrame(tick);
  });
  $("#play").onclick = () => setPlay(!playing);
  $("#day").oninput = e => { setPlay(false); pos = +e.target.value; if (data) frame(); };
  $("#day").onkeydown = e => { const k = { ArrowRight: 3, ArrowLeft: -3 }[e.key]; if (k && data) { e.preventDefault(); setPlay(false); pos = Math.min(data.days.length - 1, Math.max(0, pos + k)); frame(); } };
  function showVar(v) { vr = v; $$("[data-v]").forEach(x => x.setAttribute("aria-pressed", x.dataset.v === v)); if (data) { yearText(); strip(); frame(); } }
  $$("[data-v]").forEach(b => { b.onclick = () => showVar(b.dataset.v); });
  function yearText(q = vr) {
    const deep = lake.depth > 8, mo = Math.max(1, Math.round(lake.anoxic / 30.4)), low = lake.anoxic >= 30, fit = lake.sure[{ tn: "nut", tp: "nut" }[q] || q];
    const T = {
      temp: ["Stratification and mixing", deep ? "From spring, solar heating builds a warm surface layer over cooler bottom water. The layers hold until autumn cooling lets the lake mix again." : "At this depth, wind mixes the water column for most of the year, so surface and bottom temperatures stay close."],
      oxy: ["Dissolved oxygen", low ? `While the lake is stratified, bottom water is cut off from the atmosphere and decomposition draws down its oxygen. In this model year the bottom is hypoxic (below 2 mg/L) for about ${mo} month${mo === 1 ? "" : "s"}. Under low oxygen, the sediment releases phosphorus and ammonium. It can also stress native ${[50270, 50151, 49294].includes(lake.lid) ? "fish and fishery species such as trout" : "and other fish"}, crowding them into the warmer water above.${[50270, 21871].includes(lake.lid) ? " Kākahi (freshwater mussels) can’t easily move away." : ""}` : "In this model year, bottom oxygen stays above 2 mg/L most of the time, which limits nutrient release from the sediment."],
      chl: ["Chlorophyll-a", "Chlorophyll-a is a measure of algal biomass. Growth follows light, temperature and nutrient supply through the year."],
      tn: ["Total nitrogen", "Total nitrogen includes dissolved forms, algae and other particles. In stratified lakes, ammonium from the sediment can build up in the bottom water."],
      tp: ["Total phosphorus", "Total phosphorus includes dissolved phosphate, algae and sediment particles. It can build up in the bottom water when oxygen is low."] }[q];
    $("#year-title").textContent = T[0]; $("#year-text").textContent = T[1] + (fit === "poor" ? " The model is still being refined for this." : "");
  }

  const hold = () => { if (!lake) return; if (lake.model) steady([$("#year-title"), $("#year-text")], Object.keys(V), yearText, vr); steady([$("#land-text"), $("#bars")], ["n", "p"], bars, nut); };
  addEventListener("resize", hold); document.fonts.ready.then(hold);

  // ---- land
  let nut = "n";
  function bars(q = nut) {
    const nut = q;
    const name = nut === "n" ? "nitrogen" : "phosphorus", d = lake.land.filter(x => x.ha >= 1 || x[nut] >= 1).sort((a, b) => b[nut] - a[nut]), mx = Math.max(...d.flatMap(x => [x.ha, x[nut]])), t = d[0];
    $("#bars").innerHTML = d.slice(0, 5).map(x => `<div class="bar"><span><q style="background:${LU[x.g]}"></q>${x.g}</span><div><u style="width:${x[nut] / mx * 100}%;background:#ffb38a"></u><small>${Math.round(x[nut])}% of the ${name}</small><u style="width:${x.ha / mx * 100}%;background:#8fb8b4"></u><small>${Math.round(x.ha)}% of the land</small></div></div>`).join("");
    $("#land-title").textContent = "Where the lake’s nutrients come from";
    $("#land-text").textContent = `${t.g} covers ${Math.round(t.ha)}% of the land draining to the lake and supplies about ${Math.round(t[nut])}% of the land’s ${name}, the largest share.` + (lake.stream ? ` Water also arrives from ${lake.upstream}, upstream.` : "") + links(lake).filter(x => !x.up && x.stream).map(x => ` Outflow from here feeds ${x.l.name}.`).join("");
  }
  function showNut(v) { nut = v; $$("[data-l]").forEach(x => x.setAttribute("aria-pressed", x.dataset.l === v)); bars(); }
  $$("[data-l]").forEach(b => { b.onclick = () => showNut(b.dataset.l); });

  // closing lines of the lake's introduction, from its own data
  function summary(l) {
    const c = CLASSES[cls(l.tli)][0].toLowerCase(), m = l.mon, yr = t => t.slice(0, 4), big = l.land.filter(x => x.ha >= 10).slice(0, 4).map(x => `${x.g.toLowerCase()} (${Math.round(x.ha - .01)}%)`), N = m.n.toLocaleString("en-NZ");
    const list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
    const land = l.land[0].ha >= 99.5 ? `almost entirely ${l.land[0].g.toLowerCase()}` : `mostly ${list(big)}`;
    const mon = m.monthly ? `Water samples have been taken on ${N} days since ${yr(m.from)}, and Auckland Council now visits about once a month.` : `Water samples were taken on ${N} days between ${yr(m.from)} and ${yr(m.to)}. It isn\u2019t in the current monthly programme.`;
    const low = m.nlow >= 5 && l.depth > 3 ? (m.low >= .5 ? " In summer, its bottom water usually has little oxygen (under 2 mg/L)." : m.low <= .15 ? " Its bottom water usually stays oxygenated through summer." : "") : "";
    const ts = l.border ? `on the border between ${CLASSES[l.border - 2][0].toLowerCase()} and ${CLASSES[l.border - 1][0].toLowerCase()}` : c;
    return `The lake is ${ts}, with a trophic level index of ${l.tli.toFixed(1)} (${period(l)}). Its catchment is ${land}.${low} ${mon}`;
  }

  // ---- open a lake
  const GRADE = { good: ["Close match", 3], fair: ["Moderate match", 2], poor: ["Being refined", 1] };
  async function open(l) {
    lake = l; data = null; view = "hero"; setPlay(false); document.body.className = ""; $("#home").hidden = $("#all").hidden = $("#project").hidden = true; $("#story").hidden = false; scrollTo(0, 0); document.title = l.name;
    const rank = lakes.indexOf(l) + 1, n = lakes.length, nf = x => Math.round(x).toLocaleString("en-NZ");
    $("#name").textContent = l.name; $("#scale").innerHTML = scale(l.tli, `${tname(l)}, ${l.tli.toFixed(1)}`, tband(l));
    const c = CLASSES[cls(l.tli)], b = l.border && [CLASSES[l.border - 2], CLASSES[l.border - 1]]; $("#verdict").innerHTML = `${b ? `On the ${b[0][0].toLowerCase()}–${b[1][0].toLowerCase()} border, with ${b[0][2]} to ${b[1][2]} nutrients` : `${/^Olig/.test(c[0]) ? "An" : "A"} ${c[0].toLowerCase()} lake, with ${c[2]} nutrients`} ${iBtn("trophic", "trophic state")}`;
    $("#facts").innerHTML = `<li>${nf(l.depth)} m deep</li><li>${nf(l.area)} hectares</li><li>${l.type === "volcanic" ? "In a volcanic crater" : "A dune lake"}</li>`;
    $$(".links").forEach(b => { b.innerHTML = links(l).map(x => `<button type="button" data-link="${x.l.lid}">${x.stream ? (x.up ? "Fed by" : "Feeds") : x.up ? "Downstream of" : "Upstream of"} ${x.l.name} →</button>`).join(""); }); $$("[data-link]").forEach(b => { b.onclick = () => go(b.dataset.link); });
    $("#pinned span").textContent = l.name; $("#eco2").textContent = summary(l);
    $("#about").hidden = !l.eco; if (l.eco) { $("#eco").textContent = l.eco.text; $("#about details").open = false; $("#eco-src").innerHTML = l.eco.src.map(([t, u]) => `<li>${u ? `<a href="${u}" target="_blank" rel="noopener">${t}</a>` : t}</li>`).join(""); }
    $("#year").hidden = !l.model; span = "year"; showVar("temp"); showNut("n"); Extra.open(l);
    $("#sure-text").textContent = l.model ? "We compare the model with years of measurements from the lake. The match is closer for some things than others, and it will improve as we refine it." : "This lake is too shallow for our model, so what we show comes from measurements.";
    $("#grades").innerHTML = !l.model ? "" : [["temp", "Temperature"], ["oxy", "Oxygen"], ["nut", "Nutrients"], ["chl", "Algae"]].filter(([k]) => GRADE[l.sure[k]]).map(([k, t]) => {
      const [w, q] = GRADE[l.sure[k]];
      return `<div><svg viewBox="0 0 120 40" aria-hidden="true">${[0, 1, 2].map(i => `<circle cx="${18 + i * 40}" cy="20" r="14" fill="${i < q ? "#7fe0cd" : "#ffffff24"}"/>`).join("")}</svg><b>${t}</b>${w}</div>`;
    }).join("");
    const nx = lakes[rank % n], pv = lakes[(rank - 2 + n) % n]; $("#next").textContent = "Next: Lake " + nx.name; $("#next").onclick = () => go(nx.lid);
    $$(".step").forEach(b => { const t = +b.dataset.step > 0 ? nx : pv; b.onclick = () => go(t.lid); b.title = (+b.dataset.step > 0 ? "Next lake: " : "Previous lake: ") + t.name;
      b.setAttribute("aria-label", b.title); const s = b.querySelector("span"); if (s) s.textContent = t.name; });
    camera("hero"); gauge(); hint();
    Lakes.show(l).catch(e => console.error(e));
    if (!l.model) return;
    await load("year"); gauge();
  }
  // "year": one model year; "long": weekly since the end of spin-up, fetched only when asked for
  async function load(s) {
    const l = lake, d = await json(`data/${l.lid}${s === "long" ? "_long" : ""}.json`); if (lake !== l) return;
    const at = data && data.days[Math.round(pos)], n = d.days.length; span = s; data = d;
    ["chl", "tn", "tp"].forEach(k => { V[k].hi = d.hi[k]; V[k].key = ["0", d.hi[k]]; }); $("#day").max = n - 1;
    const keep = at ? d.days.findIndex(x => x >= at) : -1; pos = s === "long" ? 0 : keep > 0 ? keep : calm ? n * .6 : 0;
    $$("[data-span]").forEach(b => b.setAttribute("aria-pressed", b.dataset.span === s));
    const mon = t => new Date(t + "T12:00").toLocaleDateString("en-NZ", { month: "long", year: "numeric" }); $("#yr").textContent = `${mon(d.days[0])} to ${mon(d.days[n - 1])}`;
    const t0 = +new Date(d.days[0]), t1 = +new Date(d.days[n - 1]), yrs = [...new Set(d.days.map(x => +x.slice(0, 4)))].slice(1);
    $("#months").className = s; $("#months").innerHTML = s === "long" ? yrs.map(y => `<span style="left:${(Date.UTC(y, 0, 1) - t0) / (t1 - t0) * 100}%">${y}</span>`).join("") : ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"].map(m => `<span>${m}</span>`).join("");
    yearText(); strip(); frame(); hold(); setPlay(!calm);
  }
  $$("[data-span]").forEach(b => { b.onclick = () => load(b.dataset.span).catch(e => console.error(e)); });
  function home() { lake = data = null; Lakes.show(null); Extra.open(null); document.body.className = "home"; $("#home").hidden = false; $("#story").hidden = $("#all").hidden = $("#project").hidden = true; document.title = "Tāmaki Makaurau Lakes"; scrollTo(0, 0); camera(); }
  function allLakes() { home(); $("#home").hidden = true; $("#all").hidden = false; document.title = "All lakes"; Extra.all(); }
  function project() { home(); $("#home").hidden = true; $("#project").hidden = false; document.title = "About the project"; }
  function go(lid) { location.hash = lid ? "/" + lid : "/"; }
  // left/right arrow keys step between lakes on a lake page (not while a slider, field or button group has focus)
  addEventListener("keydown", e => { if (!lake || $("#story").hidden || e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    if (e.target.closest?.("input, select, textarea, [role=group], [contenteditable]")) return; $(`.step[data-step="${e.key === "ArrowRight" ? 1 : -1}"]`)?.click(); });
  function route() { const l = lakes.find(x => "#/" + x.lid === location.hash); if (location.hash === "#/all") allLakes(); else if (location.hash === "#/about") project(); else if (l) open(l).catch(e => console.error(e)); else home(); }
  function gauge() {
    if (!lake) return;
    const f = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * 100;
    const t = $("#name").getBoundingClientRect(), p = Math.min(1, Math.max(0, (70 - t.top) / Math.max(60, t.height))); $("#pinned").classList.toggle("on", t.top < 70); $("#pinned span").style.fontSize = innerWidth < 700 ? 34 - 12 * p + "px" : 64 - 28 * p + "px"; $("#name").style.visibility = t.top < 24 ? "hidden" : "";
    $("#gauge i").style.height = f + "%"; $("#gauge b").style.top = f + "%"; $("#gauge b").textContent = (f / 100 * lake.depth).toFixed(lake.depth < 10 ? 1 : 0) + " m";
  }
  const look = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting || !lake) return; const v = e.target.id === "land" ? "land" : "hero"; if (v !== view) { view = v; camera(v); } }), { threshold: .3 });
  look.observe($("#land")); look.observe($(".hero"));
  const watch = new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) frame(); }, { threshold: .1 }); watch.observe($("#year"));
  // a nudge to scroll: a bouncing arrow if the reader is still at the top of a lake page after three seconds
  let nudge = 0;
  function hint() { clearTimeout(nudge); $("#dive").classList.remove("on"); if (lake && scrollY < 40) nudge = setTimeout(() => $("#dive").classList.add("on"), 3000); }
  $("#dive").onclick = () => $(lake.eco ? "#about" : "#measured").scrollIntoView({ behavior: calm ? "auto" : "smooth" }); addEventListener("scroll", hint, { passive: true });
  $("#back").onclick = () => go(); addEventListener("hashchange", route); addEventListener("scroll", gauge, { passive: true }); addEventListener("resize", () => { frame(); gauge(); });
  $("#allback").onclick = $("#projback").onclick = () => go(); $("#projbtn").onclick = () => go("about"); $("#projall").onclick = () => go("all"); $("#allbtn").onclick = $("#cmp").onclick = () => go("all");
  Extra.init({ lakes, go, getMap: () => mapReady ? map : null });
  route();
})();
