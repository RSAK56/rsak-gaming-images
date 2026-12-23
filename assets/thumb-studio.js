// RSAK Thumbnail Studio: a layered thumbnail editor for the admin app (everything is drawn in the browser).
// Usage: ThumbStudio.mount(element, {toast}); ThumbStudio.open({issue, title, texts, game}).
// Layers: text (with *highlighted* words), cut-out photos, library or uploaded images, arrows, circles, boxes,
// underline markers, badges and emoji, over a background with zoom, pan and colour controls.
(function () {
  "use strict";
  const W0 = 1280, H0 = 720;
  const FONTS = [["Anton", "Anton"], ["Bebas Neue", "Bebas"], ["Oswald", "Oswald"], ["Montserrat", "Montserrat Black"],
    ["Bangers", "Bangers"], ["Permanent Marker", "Marker"], ["Unbounded", "Unbounded"],
    ["Sedgwick Ave Display", "Graffiti"], ["Rubik Wet Paint", "Graffiti drips"], ["Rubik Spray Paint", "Spray paint"]];
  // Graffiti: a street-piece look (thick 3D drop, double outline, slight letter tilt), like the overlays big GTA channels use
  const GRAFFITI = {fx: "graffiti", font: "Sedgwick Ave Display", upper: true, stroke: 14, strokeColor: "#14001F", outer: "#FFFFFF",
    depth: 12, extrude: "#2A0040", color2: "#FF4FA3", shadow: 18, spacing: 2, rot: -6};
  const WEIGHT = {Oswald: 700, Montserrat: 900, Unbounded: 900};
  const PALETTES = {
    punch: {name: "Yellow punch", text: "#FFD400", alt: "#FFFFFF", hi: "#FF3B3B", stroke: "#000000", glow: "#FF7A1A"},
    neon: {name: "Neon", text: "#FF4FA3", alt: "#FFFFFF", hi: "#00F0FF", stroke: "#12001f", glow: "#B44CFF"},
    vice: {name: "Vice City", text: "#FF7AC6", alt: "#FFE36E", hi: "#3EF0FF", stroke: "#2a0838", glow: "#FF5CA8"},
    breaking: {name: "Breaking red", text: "#FFFFFF", alt: "#FFD400", hi: "#FF2D2D", stroke: "#000000", glow: "#FF2D2D"},
    clean: {name: "Clean", text: "#FFFFFF", alt: "#FFFFFF", hi: "#FFD400", stroke: "#000000", glow: "#FFFFFF"},
  };
  const CATS = ["All", "Online", "Characters", "Locations", "Vehicles", "Action", "Key art", "Screenshots", "Web"];
  const EMOJI = ["🔥", "😱", "💰", "🚨", "👀", "💀", "🤯", "✅", "❌", "⭐", "🏆", "💥"];
  const $ = (root, sel) => root.querySelector(sel);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const store = {get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }};
  const proxied = u => /^(blob:|data:|\/api\/)/.test(u) ? u : "/api/admin?action=img&u=" + encodeURIComponent(u);
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const uid = () => Math.random().toString(36).slice(2, 9);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const CSS = `
  .ts { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 18px; align-items: start; }
  @media (max-width: 1180px) { .ts { grid-template-columns: minmax(0, 1fr); } }
  .ts-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
  .ts-bar .sp { flex: 1; }
  .ts-stage { position: relative; }
  .ts-stage canvas { width: 100%; height: auto; display: block; border-radius: 14px; background: #000; touch-action: none;
    box-shadow: 0 0 0 1px var(--line2), 0 20px 60px rgba(0,0,0,.5); cursor: default; }
  .ts-stage.v canvas { max-width: 420px; margin: 0 auto; }
  .ts-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .ts-chip { font: 600 12.5px var(--body); color: var(--dim); background: rgba(255,255,255,.04); border: 1px solid var(--line);
    border-radius: 999px; padding: 6px 11px; cursor: pointer; }
  .ts-chip[aria-pressed=true] { color: var(--bone); border-color: var(--fire); background: rgba(255,122,26,.12); }
  .ts-panel { display: grid; gap: 12px; }
  .ts-card { border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px 14px; background: rgba(13,16,32,.8); display: grid; gap: 9px; }
  .ts-card h3 { margin: 0; font: 700 14px var(--display); display: flex; align-items: center; gap: 8px; }
  .ts-card h3 .n { font: 500 12px var(--body); color: var(--dim); margin-left: auto; }
  .ts-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .ts-row > * { min-width: 0; }
  .ts label.f { display: grid; grid-template-columns: 92px 1fr auto; gap: 8px; align-items: center; color: var(--dim); font-size: 12.5px; }
  .ts label.f output { font: 500 12px var(--body); color: var(--bone); min-width: 34px; text-align: right; font-variant-numeric: tabular-nums; }
  .ts input[type=range] { accent-color: var(--fire); width: 100%; }
  .ts input[type=text], .ts input[type=search], .ts textarea, .ts select { width: 100%; background: var(--void); color: var(--bone);
    border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; font: 500 14px var(--body); }
  .ts textarea { resize: vertical; min-height: 64px; font-weight: 600; }
  .ts input[type=color] { width: 34px; height: 30px; border: 1px solid var(--line2); border-radius: 8px; background: none; padding: 2px; cursor: pointer; }
  .ts .cl { display: flex; gap: 6px; align-items: center; color: var(--dim); font-size: 12.5px; }
  .ts-layers { display: grid; gap: 4px; max-height: 230px; overflow: auto; }
  .ts-layer { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 10px; border: 1px solid transparent; cursor: pointer; font-size: 13px; }
  .ts-layer:hover { background: rgba(255,255,255,.04); }
  .ts-layer[aria-selected=true] { border-color: var(--fire); background: rgba(255,122,26,.08); }
  .ts-layer .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ts-layer .k { font-size: 11px; color: var(--dim); border: 1px solid var(--line2); border-radius: 6px; padding: 0 5px; }
  .ts-ib { background: none; border: 0; color: var(--dim); cursor: pointer; padding: 2px 4px; border-radius: 6px; font-size: 13px; }
  .ts-ib:hover { color: var(--bone); background: rgba(255,255,255,.06); }
  .ts-lib { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; max-height: 300px; overflow: auto; }
  .ts-lib.ph { grid-template-columns: repeat(4, 1fr); }
  .ts-lib { align-content: start; }
  .ts-lib button { padding: 0 0 56.25%; height: 0; border: 2px solid transparent; border-radius: 10px; overflow: hidden; background: var(--deck2); cursor: pointer; position: relative; }
  .ts-lib.ph button { padding-bottom: 100%; }
  .ts-lib button:hover, .ts-lib button:focus-visible { border-color: var(--fire); }
  .ts-lib img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
  .ts-lib.ph img { object-fit: contain; }
  .ts-tabs { display: inline-flex; padding: 3px; border-radius: 999px; border: 1px solid var(--line); background: var(--void); }
  .ts-tabs button { font: 600 12.5px var(--body); color: var(--dim); background: none; border: 0; border-radius: 999px; padding: 6px 12px; cursor: pointer; }
  .ts-tabs button[aria-selected=true] { color: #1a0710; background: linear-gradient(100deg, var(--fire), var(--ember)); }
  .ts-emoji { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
  .ts-emoji button { font-size: 20px; background: rgba(255,255,255,.04); border: 1px solid var(--line); border-radius: 8px; cursor: pointer; padding: 4px; }
  .ts-hint { color: var(--dim); font-size: 12.5px; margin: 0; }
  .ts-empty { color: var(--dim); font-size: 13px; grid-column: 1 / -1; padding: 10px 2px; }
  .ts-size { font: 600 12px var(--body); color: var(--dim); }
  .ts-size.big { color: var(--warn); }
  .ts-tools { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 10px; margin-bottom: 10px; border: 1px solid var(--line);
    border-radius: 14px; background: rgba(13,16,32,.8); }
  .ts-tools .grp { display: inline-flex; border: 1px solid var(--line2); border-radius: 10px; overflow: hidden; }
  .ts-tools .grp button { background: none; border: 0; border-right: 1px solid var(--line); color: var(--bone); width: 34px; height: 32px; cursor: pointer;
    display: grid; place-items: center; }
  .ts-tools .grp button:last-child { border-right: 0; }
  .ts-tools .grp button:hover:not(:disabled) { background: rgba(0,240,255,.12); }
  .ts-tools .grp button:disabled { opacity: .35; cursor: default; }
  .ts-tools .grp button svg { width: 18px; height: 18px; }
  .ts-tools .lab { font: 600 11.5px var(--body); color: var(--dim); margin: 0 2px 0 6px; }
  .ts-tools .sp { flex: 1; }
  .ts-tools label { display: inline-flex; gap: 6px; align-items: center; font: 600 12px var(--body); color: var(--dim); cursor: pointer; }
  .ts-mini { display: flex; gap: 14px; align-items: flex-end; margin-top: 10px; flex-wrap: wrap; }
  .ts-mini figure { margin: 0; display: grid; gap: 4px; }
  .ts-mini canvas { border-radius: 8px; box-shadow: 0 0 0 1px var(--line2); display: block; }
  .ts-mini figcaption { font: 500 11.5px var(--body); color: var(--dim); }
  `;

  // ---------- state ----------
  const S = {
    fmt: "16:9", palette: "punch", sel: null, assets: {}, layers: [], guides: true, grid: false, safe: false, snap: true, snapLines: [],
    bg: {kind: "gradient", src: "", c1: "#1a0b2e", c2: "#4a1550", zoom: 100, x: 0, y: 0, blur: 0, dark: 30, bright: 100, contrast: 105, sat: 110, tint: "#000000", tintA: 0, vignette: 35, flip: false},
    ctx: {issue: null, title: "", game: "GTA 6"}, lib: {tab: "official", cat: "All", q: "", items: [], photos: [], mode: "bg", game: ""},
    undo: [], redo: [],
  };
  let root, cv, g, opts = {toast: () => {}};
  const W = () => S.fmt === "16:9" ? W0 : 1080, H = () => S.fmt === "16:9" ? H0 : 1920;
  const toast = m => opts.toast(m);

  // ---------- images ----------
  async function asset(src) {  // load once, keep by source
    if (!src) return null;
    if (S.assets[src] && S.assets[src].img) return S.assets[src].img;
    const img = await loadImg(proxied(src)); S.assets[src] = {img}; return img;
  }

  // ---------- layers ----------
  const P = () => PALETTES[S.palette];
  function textLayer(t, o = {}) {
    const p = P();
    return Object.assign({id: uid(), type: "text", name: "", text: t, font: "Anton", size: 150, color: p.text, color2: "", hi: p.hi,
      stroke: 12, strokeColor: p.stroke, glow: 0, glowColor: p.glow, shadow: 10, bgOn: false, bgColor: "#000000", bgA: 70, pad: 18,
      upper: true, spacing: 0, align: "center", ab: true, fx: "none", depth: 0, extrude: "#1A0030", outer: "#FFFFFF", rot: 0, x: W() * .72, y: H() * .5, scale: 1, opacity: 100, hidden: false, maxW: .52}, o);
  }
  function imageLayer(src, o = {}) {
    return Object.assign({id: uid(), type: "image", name: "", src, x: W() * .25, y: H() * .55, scale: 1, rot: 0, flip: false, glow: 30,
      glowColor: P().glow, outline: 0, outlineColor: "#FFFFFF", opacity: 100, bright: 100, hidden: false, h: .95}, o);
  }
  function shapeLayer(shape, o = {}) {
    const base = {arrow: {w: 260, h: 90}, circle: {w: 260, h: 260}, box: {w: 360, h: 220}, marker: {w: 420, h: 40}, badge: {w: 300, h: 92}, emoji: {w: 150, h: 150}}[shape];
    return Object.assign({id: uid(), type: "shape", shape, name: "", x: W() / 2, y: H() / 2, w: base.w, h: base.h, rot: shape === "arrow" ? -18 : 0,
      color: shape === "badge" ? "#FF2D2D" : shape === "marker" ? "#FFD400" : "#FF2D2D", thick: 14, fill: shape === "badge" || shape === "marker",
      text: shape === "badge" ? "NEW" : shape === "emoji" ? "🔥" : "", textColor: "#FFFFFF", glow: 18, scale: 1, opacity: 100, hidden: false}, o);
  }
  const label = L => L.name || (L.type === "text" ? (L.text.split("\n")[0] || "Text") : L.type === "image" ? (L.cut ? "Me" : "Image") : ({arrow: "Arrow", circle: "Circle", box: "Box", marker: "Underline", badge: "Badge: " + L.text, emoji: "Emoji " + L.text})[L.shape]);
  const selected = () => S.layers.find(l => l.id === S.sel) || null;

  // ---------- history ----------
  const snap = () => JSON.stringify({layers: S.layers, bg: S.bg, fmt: S.fmt, palette: S.palette});
  function commit() { S.undo.push(snap()); if (S.undo.length > 60) S.undo.shift(); S.redo = []; persistDraft(); }
  function migrate(layers) {  // 14 Dec: left/right text used to hang off the layer's point; keep old designs in place
    (layers || []).forEach(L => { if (L.type !== "text" || L.ab) return; L.ab = true;
      if ((L.align === "left" || L.align === "right") && g) { const w = measureText(L, g).w; L.x += L.align === "left" ? w / 2 : -w / 2; } });
    return layers; }
  function restore(json) { const d = JSON.parse(json); S.layers = migrate(d.layers); S.bg = d.bg; S.fmt = d.fmt; S.palette = d.palette;
    Promise.all(S.layers.filter(l => l.type === "image").map(l => asset(l.src).catch(() => null)).concat([S.bg.src ? asset(S.bg.src).catch(() => null) : null]))
      .then(() => { syncFmt(); renderAll(); }); }
  function undo() { if (S.undo.length < 2) return; S.redo.push(S.undo.pop()); restore(S.undo[S.undo.length - 1]); }
  function redo() { if (!S.redo.length) return; const s = S.redo.pop(); S.undo.push(s); restore(s); }
  const draftKey = () => "rsakThumb:" + (S.ctx.issue || "free");
  function persistDraft() { const d = JSON.parse(snap()); d.layers = d.layers.filter(l => l.type !== "image" || !/^blob:/.test(l.src));
    if (/^blob:/.test(d.bg.src)) { d.bg.kind = "gradient"; d.bg.src = ""; } store.set(draftKey(), d); }

  // ---------- drawing ----------
  function rich(t) {  // "GTA 6 IS *HERE*" -> [{t, hi}]
    const out = []; String(t).split(/(\*[^*]+\*)/).forEach(p => { if (!p) return; const hi = /^\*.*\*$/.test(p); out.push({t: hi ? p.slice(1, -1) : p, hi}); }); return out;
  }
  const fontStr = (L, size) => `${WEIGHT[L.font] || 400} ${size}px "${L.font}", Anton, Impact, sans-serif`;
  function measureText(L, x) {
    const lines = String(L.upper ? L.text.toUpperCase() : L.text).split("\n");
    let size = L.size * L.scale; const maxW = W() * (L.maxW || .9);
    const widthAt = s => { x.font = fontStr(L, s); if ("letterSpacing" in x) x.letterSpacing = `${L.spacing * s / 100}px`;
      return Math.max(...lines.map(l => rich(l).reduce((a, r) => a + x.measureText(r.t).width, 0))); };
    while (size > 20 && widthAt(size) > maxW) size -= 3;
    const w = widthAt(size), lh = size * 1.0;
    return {lines, size, w, h: lh * lines.length, lh};
  }
  function bounds(L, x) {
    if (L.type === "text") { const m = measureText(L, x); const pad = L.bgOn ? L.pad : 0; return {w: m.w + pad * 2 + L.stroke, h: m.h + pad * 2}; }
    if (L.type === "image") { const a = S.assets[L.src]; if (!a) return {w: 200, h: 200}; const h = H() * L.h * L.scale, w = a.img.width * h / a.img.height; return {w, h}; }
    return {w: L.w * L.scale, h: L.h * L.scale};
  }
  function drawBg(x) {
    const w = W(), h = H(), b = S.bg;
    x.save();
    const f = [`brightness(${b.bright}%)`, `contrast(${b.contrast}%)`, `saturate(${b.sat}%)`, b.blur ? `blur(${b.blur}px)` : ""].join(" ");
    if (b.kind === "image" && S.assets[b.src]) {
      const im = S.assets[b.src].img, z = b.zoom / 100, sc = Math.max(w / im.width, h / im.height) * z, bw = im.width * sc, bh = im.height * sc;
      if ("filter" in x) x.filter = f;
      x.translate(w / 2 + b.x * w / 100, h / 2 + b.y * h / 100); if (b.flip) x.scale(-1, 1);
      x.drawImage(im, -bw / 2, -bh / 2, bw, bh);
    } else {
      const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, b.c1); gr.addColorStop(1, b.c2); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    }
    x.restore();
    x.fillStyle = `rgba(0,0,0,${b.dark / 100})`; x.fillRect(0, 0, w, h);
    if (b.tintA) { x.globalAlpha = b.tintA / 100; x.fillStyle = b.tint; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
    if (b.vignette) { const r = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .75);
      r.addColorStop(0, "rgba(0,0,0,0)"); r.addColorStop(1, `rgba(0,0,0,${b.vignette / 100})`); x.fillStyle = r; x.fillRect(0, 0, w, h); }
  }
  function tinted(im, w, h, color) {  // silhouette of a cut-out in one colour (for outlines)
    const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); const t = c.getContext("2d");
    t.drawImage(im, 0, 0, w, h); t.globalCompositeOperation = "source-in"; t.fillStyle = color; t.fillRect(0, 0, w, h); return c;
  }
  function drawLayer(x, L) {
    if (L.hidden) return;
    x.save(); x.globalAlpha = (L.opacity ?? 100) / 100; x.translate(L.x, L.y); x.rotate((L.rot || 0) * Math.PI / 180);
    if (L.type === "image") {
      const a = S.assets[L.src]; if (!a) { x.restore(); return; }
      const {w, h} = bounds(L, x); if (L.flip) x.scale(-1, 1);
      if (L.outline) { const s = tinted(a.img, w, h, L.outlineColor), o = L.outline;
        for (let k = 0; k < 16; k++) { const an = k / 16 * Math.PI * 2; x.drawImage(s, -w / 2 + Math.cos(an) * o, -h / 2 + Math.sin(an) * o, w, h); } }
      if (L.glow) { x.shadowColor = L.glowColor; x.shadowBlur = L.glow; x.drawImage(a.img, -w / 2, -h / 2, w, h); x.shadowBlur = 0; x.shadowColor = "transparent"; }
      if ("filter" in x && L.bright !== 100) x.filter = `brightness(${L.bright}%)`;
      x.drawImage(a.img, -w / 2, -h / 2, w, h); x.filter = "none";
    } else if (L.type === "text") {
      const m = measureText(L, x); x.font = fontStr(L, m.size); if ("letterSpacing" in x) x.letterSpacing = `${L.spacing * m.size / 100}px`;
      x.textBaseline = "middle"; x.lineJoin = "round";
      if (L.bgOn) { const pad = L.pad, bw = m.w + pad * 2, bh = m.h + pad * 2; x.fillStyle = L.bgColor; x.globalAlpha *= L.bgA / 100;
        const bx = -bw / 2;  // 14 Dec: the box is always centred on the layer, lines align inside it roundRect(x, bx, -bh / 2, bw, bh, Math.min(16, pad)); x.fill();
        x.globalAlpha = (L.opacity ?? 100) / 100; }
      m.lines.forEach((line, i) => {
        const parts = rich(line), lw = parts.reduce((a, r) => a + x.measureText(r.t).width, 0);
        let cx = L.align === "left" ? -m.w / 2 : L.align === "right" ? m.w / 2 - lw : -lw / 2; const cy = -m.h / 2 + m.lh * (i + .5) + m.size * .04;
        parts.forEach(r => {
          const tw = x.measureText(r.t).width; let fill = r.hi ? L.hi : L.color;
          if (!r.hi && L.color2) { const gr = x.createLinearGradient(0, cy - m.size / 2, 0, cy + m.size / 2); gr.addColorStop(0, L.color); gr.addColorStop(1, L.color2); fill = gr; }
          if (L.fx === "graffiti") {  // 3D drop, white outer outline, dark inner outline, then the fill
            const sw = (L.stroke || 10) * m.size / 100, d = (L.depth || 0) * m.size / 200;
            if (L.shadow) { x.shadowColor = "rgba(0,0,0,.8)"; x.shadowBlur = L.shadow; x.shadowOffsetY = L.shadow * .4; }
            x.lineWidth = sw * 2.4; x.strokeStyle = L.outer || "#FFFFFF";
            for (let k = Math.ceil(d); k >= 0; k -= Math.max(1, d / 12)) x.strokeText(r.t, cx + k, cy + k);
            x.shadowColor = "transparent"; x.shadowBlur = 0; x.shadowOffsetY = 0;
            x.lineWidth = sw; x.strokeStyle = L.extrude || "#1A0030"; x.fillStyle = L.extrude || "#1A0030";
            for (let k = Math.ceil(d); k > 0; k -= Math.max(1, d / 12)) { x.strokeText(r.t, cx + k, cy + k); x.fillText(r.t, cx + k, cy + k); }
            x.strokeStyle = L.strokeColor; x.strokeText(r.t, cx, cy);
          } else {
          if (L.shadow) { x.shadowColor = "rgba(0,0,0,.75)"; x.shadowBlur = L.shadow; x.shadowOffsetY = L.shadow * .5; }
          if (L.stroke) { x.lineWidth = L.stroke * m.size / 100; x.strokeStyle = L.strokeColor; x.strokeText(r.t, cx, cy); }
          }
          x.shadowColor = "transparent"; x.shadowBlur = 0; x.shadowOffsetY = 0;
          if (L.glow) { x.shadowColor = r.hi ? L.hi : L.glowColor; x.shadowBlur = L.glow; }
          x.textAlign = "left"; x.fillStyle = fill; x.fillText(r.t, cx, cy); x.shadowBlur = 0; x.shadowColor = "transparent";
          cx += tw;
        });
      });
    } else drawShape(x, L);
    x.restore();
  }
  function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function drawShape(x, L) {
    const w = L.w * L.scale, h = L.h * L.scale, t = L.thick * L.scale;
    x.strokeStyle = x.fillStyle = L.color; x.lineWidth = t; x.lineCap = "round"; x.lineJoin = "round";
    if (L.glow) { x.shadowColor = L.color; x.shadowBlur = L.glow; }
    if (L.shape === "arrow") {
      const head = Math.min(h * 1.1, w * .45);
      x.beginPath(); x.moveTo(-w / 2, 0); x.lineTo(w / 2 - head * .6, 0); x.stroke();
      x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2 - head, -head * .6); x.lineTo(w / 2 - head, head * .6); x.closePath(); x.fill();
    } else if (L.shape === "circle") { x.beginPath(); x.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); L.fill ? x.fill() : x.stroke(); }
    else if (L.shape === "box") { roundRect(x, -w / 2, -h / 2, w, h, Math.min(18, w / 6)); L.fill ? x.fill() : x.stroke(); }
    else if (L.shape === "marker") { x.globalAlpha *= .85; roundRect(x, -w / 2, -h / 2, w, h, h / 2); x.fill(); }
    else if (L.shape === "badge") {
      roundRect(x, -w / 2, -h / 2, w, h, h * .22); x.fill(); x.shadowBlur = 0;
      let s = h * .62; x.font = `${s}px Anton, Impact, sans-serif`; while (s > 12 && x.measureText(L.text.toUpperCase()).width > w * .86) { s -= 2; x.font = `${s}px Anton, Impact, sans-serif`; }
      x.fillStyle = L.textColor; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(L.text.toUpperCase(), 0, h * .04);
    } else if (L.shape === "emoji") { x.shadowBlur = 0; x.font = `${h}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(L.text, 0, h * .06); }
  }
  function draw(forExport) {
    const x = g, w = W(), h = H(); x.save(); x.clearRect(0, 0, w, h); drawBg(x);
    S.layers.forEach(L => drawLayer(x, L));
    if (!forExport) {
      if (S.guides && S.fmt === "16:9") { x.strokeStyle = "rgba(255,255,255,.35)"; x.setLineDash([10, 8]); x.lineWidth = 2;
        x.strokeRect(w - 190, h - 78, 170, 58); x.fillStyle = "rgba(255,255,255,.5)"; x.font = "500 18px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("timestamp", w - 105, h - 49); x.setLineDash([]); }
      if (S.grid) { x.strokeStyle = "rgba(255,255,255,.28)"; x.lineWidth = 1.5; x.beginPath();
        for (const f of [1 / 3, 2 / 3]) { x.moveTo(w * f, 0); x.lineTo(w * f, h); x.moveTo(0, h * f); x.lineTo(w, h * f); } x.stroke(); }
      if (S.safe) { const m = safeM(); x.strokeStyle = "rgba(255,214,0,.55)"; x.setLineDash([6, 6]); x.lineWidth = 2; x.strokeRect(m, m, w - 2 * m, h - 2 * m); x.setLineDash([]); }
      if (S.snapLines.length) { x.strokeStyle = "#FF2DAA"; x.lineWidth = 2; x.beginPath();
        S.snapLines.forEach(([k, v]) => { if (k === "x") { x.moveTo(v, 0); x.lineTo(v, h); } else { x.moveTo(0, v); x.lineTo(w, v); } }); x.stroke(); }
      const L = selected(); if (L && !L.hidden) {
        const b = bounds(L, x); x.save(); x.translate(L.x, L.y); x.rotate((L.rot || 0) * Math.PI / 180);
        x.strokeStyle = "#00F0FF"; x.lineWidth = 3; x.setLineDash([12, 8]); x.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); x.setLineDash([]);
        x.fillStyle = "#00F0FF"; x.fillRect(b.w / 2 - 12, b.h / 2 - 12, 24, 24); x.restore(); }
    }
    x.restore();
    if (!forExport && !draw.skipMini) mini();
  }
  // how the thumbnail looks small: YouTube home on a phone (about 360 px wide) and search on desktop (246 px)
  let miniT = 0;
  function mini() { clearTimeout(miniT); miniT = setTimeout(() => { if (!root) return;
    root.querySelectorAll("[data-mini]").forEach(c => { const mw = S.fmt === "16:9" ? +c.dataset.mini : Math.round(+c.dataset.mini * .45), mh = Math.round(mw * H() / W());
      if (c.width !== mw || c.height !== mh) { c.width = mw; c.height = mh; }
      const prev = S.sel; S.sel = null; const keep = S.snapLines; S.snapLines = [];
      draw(true); const cx = c.getContext("2d"); cx.imageSmoothingQuality = "high"; cx.drawImage(cv, 0, 0, mw, mh);
      S.sel = prev; S.snapLines = keep; });
    drawNoMini(); }, 120); }
  function drawNoMini() { draw.skipMini = true; try { draw(); } finally { draw.skipMini = false; } }
  const safeM = () => Math.round(W() * 0.04);

  // ---------- align and snap ----------
  function box(L) { const b = bounds(L, g), a = (L.rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s2 = Math.abs(Math.sin(a));
    return {w: b.w * c + b.h * s2, h: b.w * s2 + b.h * c}; }  // the turned layer's outer box
  function align(L, how) { const b = box(L), m = S.safe ? safeM() : 0, w = W(), h = H();
    if (how === "l") L.x = m + b.w / 2; else if (how === "c") L.x = w / 2; else if (how === "r") L.x = w - m - b.w / 2;
    else if (how === "t") L.y = m + b.h / 2; else if (how === "m") L.y = h / 2; else if (how === "b") L.y = h - m - b.h / 2; }
  function snapMove(L, nx, ny) {  // centre and edges stick to the canvas middle, thirds, safe margin and other layers
    const b = box(L), w = W(), h = H(), m = safeM(), tol = 10 * w / 1280, lines = [];
    const xs = [w / 2, w / 3, 2 * w / 3, m, w - m, 0, w], ys = [h / 2, h / 3, 2 * h / 3, m, h - m, 0, h];
    S.layers.forEach(o => { if (o === L || o.hidden) return; const ob = box(o); xs.push(o.x, o.x - ob.w / 2, o.x + ob.w / 2); ys.push(o.y, o.y - ob.h / 2, o.y + ob.h / 2); });
    const best = (val, offs, cands) => { let r = null; offs.forEach(off => cands.forEach(c => { const d = Math.abs(val + off - c); if (d <= tol && (!r || d < r.d)) r = {d, v: c - off, line: c}; })); return r; };
    const bx = best(nx, [0, -b.w / 2, b.w / 2], xs), by = best(ny, [0, -b.h / 2, b.h / 2], ys);
    if (bx) { nx = bx.v; lines.push(["x", bx.line]); } if (by) { ny = by.v; lines.push(["y", by.line]); }
    return {x: nx, y: ny, lines};
  }

  // ---------- canvas interaction ----------
  function pt(e) { const r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) * W() / r.width, y: (e.clientY - r.top) * H() / r.height}; }
  function local(L, p) { const a = -(L.rot || 0) * Math.PI / 180, dx = p.x - L.x, dy = p.y - L.y; return {x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a)}; }
  function hit(p) { for (let i = S.layers.length - 1; i >= 0; i--) { const L = S.layers[i]; if (L.hidden || L.locked) continue; const b = bounds(L, g), q = local(L, p);
    if (Math.abs(q.x) <= b.w / 2 && Math.abs(q.y) <= b.h / 2) return {L, corner: q.x > b.w / 2 - 30 && q.y > b.h / 2 - 30}; } return null; }
  let drag = null;
  function onDown(e) {
    const p = pt(e), sel = selected();
    if (sel) { const b = bounds(sel, g), q = local(sel, p); if (q.x > b.w / 2 - 30 && q.y > b.h / 2 - 30 && Math.abs(q.x) <= b.w / 2 + 8 && Math.abs(q.y) <= b.h / 2 + 8) {
      drag = {L: sel, mode: "scale", d0: Math.hypot(p.x - sel.x, p.y - sel.y), s0: sel.scale}; cv.setPointerCapture(e.pointerId); return; } }
    const h = hit(p);
    if (h) { S.sel = h.L.id; drag = {L: h.L, mode: h.corner ? "scale" : "move", ox: p.x - h.L.x, oy: p.y - h.L.y, x0: h.L.x, y0: h.L.y, d0: Math.hypot(p.x - h.L.x, p.y - h.L.y), s0: h.L.scale}; cv.setPointerCapture(e.pointerId); }
    else { S.sel = null; if (S.bg.kind === "image") drag = {mode: "bg", sx: p.x, sy: p.y, bx: S.bg.x, by: S.bg.y}; }
    renderPanel(); draw();
  }
  function onMove(e) {
    const p = pt(e);
    if (!drag) { const h = hit(p); cv.style.cursor = h ? (h.corner && h.L.id === S.sel ? "nwse-resize" : "move") : S.bg.kind === "image" ? "grab" : "default"; return; }
    if (drag.mode === "move") { let nx = p.x - drag.ox, ny = p.y - drag.oy;
      if (e.shiftKey) { if (Math.abs(nx - drag.x0) > Math.abs(ny - drag.y0)) ny = drag.y0; else nx = drag.x0; }  // Shift: straight lines
      if (S.snap && !e.altKey) { const s2 = snapMove(drag.L, nx, ny); nx = s2.x; ny = s2.y; S.snapLines = s2.lines; } else S.snapLines = [];
      drag.L.x = nx; drag.L.y = ny; }
    else if (drag.mode === "scale") drag.L.scale = clamp(drag.s0 * Math.hypot(p.x - drag.L.x, p.y - drag.L.y) / Math.max(10, drag.d0), .15, 6);
    else if (drag.mode === "bg") { S.bg.x = clamp(drag.bx + (p.x - drag.sx) / W() * 100, -60, 60); S.bg.y = clamp(drag.by + (p.y - drag.sy) / H() * 100, -60, 60); }
    draw(); drag.moved = true;
  }
  function onUp() { S.snapLines = []; if (drag && drag.moved) { commit(); renderPanel(); } drag = null; draw(); }

  // ---------- library ----------
  function catOf(i) {
    if (i.cat) return i.cat;
    const t = ((i.tags || []).join(" ") + " " + (i.scene || "")).toLowerCase();
    if (/\b(car|boat|plane|motorbike|motorcycle|vehicle|truck|bike|helicopter|airboat)\b/.test(t)) return "Vehicles";
    if (/\b(gun|police|heist|robbery|shoot|fight|chase|vault|weapon)\b/.test(t)) return "Action";
    if (i.person && i.person !== "none" || /\b(jason|lucia|man|woman|portrait|couple)\b/.test(t)) return "Characters";
    if (/\b(city|beach|sunset|skyline|swamp|landscape|street|vice city|port gellhorn|grassrivers|mount kalaga|ambrosia|harbor|ocean)\b/.test(t)) return "Locations";
    return "Screenshots";
  }
  async function loadLibrary(game) {
    S.lib.game = game; const box = $(root, "#tsLib"); box.className = "ts-lib"; box.innerHTML = `<p class="ts-empty">Loading pictures for ${esc(game)}…</p>`;
    try { const j = await (await fetch("/api/admin?action=shots&game=" + encodeURIComponent(game), {credentials: "same-origin"})).json(); S.lib.items = (j.shots || []).map(i => ({...i, cat: catOf(i)})); }
    catch { S.lib.items = []; }
    const recent = store.get("rsakThumbGames", []); store.set("rsakThumbGames", [game].concat(recent.filter(x => x.toLowerCase() !== game.toLowerCase())).slice(0, 8));
    renderGames(); renderLib();
  }
  async function loadPhotos() {
    try { const j = await (await fetch("/api/admin?action=photos", {credentials: "same-origin"})).json(); S.lib.photos = j.photos || []; } catch { S.lib.photos = []; }
    if (S.lib.tab === "me") renderLib();
  }
  function renderGames() { $(root, "#tsGames").innerHTML = ["GTA 6"].concat(store.get("rsakThumbGames", [])).filter((v, i, a) => a.findIndex(z => z.toLowerCase() === v.toLowerCase()) === i)
    .map(v => `<option value="${esc(v)}">`).join(""); }
  function renderLib() {
    const box = $(root, "#tsLib"); root.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === S.lib.tab));
    $(root, "#tsOfficial").hidden = S.lib.tab !== "official";
    if (S.lib.tab === "me") {
      box.className = "ts-lib ph";
      box.innerHTML = S.lib.photos.length ? S.lib.photos.map(p => `<button type="button" data-ph="${esc(p.id)}" title="${esc(p.name)}"><img src="/api/admin?action=photo&id=${esc(p.id)}" alt="${esc(p.name)}" loading="lazy"></button>`).join("")
        : `<p class="ts-empty">No cut-outs yet. Put 5 to 10 photos of you in Drive: RSAK GAMING &gt; Photos, then press Refresh my photos.</p>`;
      return;
    }
    box.className = "ts-lib";
    const counts = {}; S.lib.items.forEach(i => { counts[i.cat] = (counts[i.cat] || 0) + 1; });
    $(root, "#tsCats").innerHTML = CATS.filter(c => c === "All" || counts[c]).map(c => `<button type="button" class="ts-chip" data-cat="${c}" aria-pressed="${S.lib.cat === c}">${c}${c === "All" ? ` ${S.lib.items.length}` : ` ${counts[c]}`}</button>`).join("");
    const q = S.lib.q.toLowerCase();
    const list = S.lib.items.filter(i => (S.lib.cat === "All" || i.cat === S.lib.cat) && (!q || ((i.tags || []).join(" ") + " " + (i.scene || "") + " " + (i.src || "")).toLowerCase().includes(q)));
    box.innerHTML = list.length ? list.slice(0, 120).map(i => `<button type="button" data-url="${esc(i.url)}" title="${esc([i.scene, i.src].filter(Boolean).join(" · "))}"><img src="${esc(proxied(i.url))}" alt="${esc(i.scene || "")}" loading="lazy" onerror="this.parentElement.remove()"></button>`).join("")
      : `<p class="ts-empty">${S.lib.items.length ? "Nothing matches. Try another category or word." : "No pictures found. Try other words (for example the game's name, a person or a place), or upload your own."}</p>`;
  }
  async function useImage(src, cut) {
    try { await asset(src); } catch { return toast("Could not load that picture"); }
    if (S.lib.mode === "bg" && !cut) { Object.assign(S.bg, {kind: "image", src, zoom: 100, x: 0, y: 0}); }
    else { const L = imageLayer(src, cut ? {cut: true, name: "Me"} : {h: .5, glow: 0, name: "Image", x: W() / 2, y: H() / 2});
      const me = S.layers.findIndex(l => l.cut); if (cut && me >= 0) { L.x = S.layers[me].x; L.y = S.layers[me].y; L.scale = S.layers[me].scale; S.layers[me] = L; } else S.layers.push(L); S.sel = L.id; }
    commit(); renderAll();
  }

  // ---------- templates ----------
  function template(name, texts) {
    const w = W(), h = H(), p = P(), [a = "", b = "", c = ""] = texts || [];
    const me = S.layers.find(l => l.cut), keep = me ? [Object.assign(me, {id: me.id})] : [];
    if (name === "left" || name === "right") {
      const left = name === "left";
      if (me) Object.assign(me, {x: left ? w * .24 : w * .76, y: h * .56, scale: 1, rot: 0});
      S.layers = keep.concat([
        textLayer(a || "BIG WORDS", {x: left ? w * .7 : w * .3, y: h * .36, size: 170, color: p.text, maxW: .5}),
        textLayer(b || "SECOND LINE", {x: left ? w * .7 : w * .3, y: h * .6, size: 120, color: p.alt, maxW: .5}),
      ]).concat(c ? [textLayer(c, {x: left ? w * .7 : w * .3, y: h * .8, size: 70, color: p.hi, maxW: .5})] : []);
    } else if (name === "news") {
      if (me) Object.assign(me, {x: w * .8, y: h * .58, scale: .95});
      S.layers = keep.concat([
        shapeLayer("badge", {x: w * .2, y: h * .16, w: 300, h: 80, text: "BREAKING", color: "#FF2D2D"}),
        textLayer(a || "HEADLINE HERE", {x: w * .36, y: h * .52, size: 140, maxW: .62, color: "#FFFFFF", hi: p.hi}),
        textLayer(b || "", {x: w * .36, y: h * .78, size: 64, maxW: .62, color: "#FFFFFF", bgOn: true, bgColor: "#FF2D2D", bgA: 100, stroke: 0, pad: 14}),
      ]);
    } else if (name === "number") {
      if (me) Object.assign(me, {x: w * .78, y: h * .56});
      S.layers = keep.concat([textLayer(a || "#1", {x: w * .3, y: h * .42, size: 330, maxW: .5, color: p.text, glow: 30}),
        textLayer(b || "THING YOU MISSED", {x: w * .3, y: h * .78, size: 90, maxW: .55, color: "#FFFFFF"})]);
    } else if (name === "detail") {
      if (me) Object.assign(me, {x: w * .18, y: h * .6, scale: .9});
      S.layers = keep.concat([shapeLayer("circle", {x: w * .62, y: h * .45, w: 300, h: 300, color: "#FF2D2D", thick: 16}),
        shapeLayer("arrow", {x: w * .4, y: h * .62, w: 260, h: 90, rot: -25, color: "#FF2D2D"}),
        textLayer(a || "DID YOU SEE THIS?", {x: w * .6, y: h * .86, size: 110, maxW: .7, color: p.text})]);
    } else if (name === "graffiti") {
      if (document.fonts) document.fonts.load(`100px "${GRAFFITI.font}"`).then(() => draw()).catch(() => {});
      if (me) Object.assign(me, {x: w * .76, y: h * .56});
      S.layers = keep.concat([textLayer(a || "VICE CITY", Object.assign({}, GRAFFITI, {x: w * .34, y: h * .42, size: 190, maxW: .6, color: p.text})),
        textLayer(b || "IS INSANE", Object.assign({}, GRAFFITI, {x: w * .36, y: h * .72, size: 120, maxW: .6, color: p.alt, color2: p.hi, rot: -4}))]);
    } else if (name === "versus") {
      S.layers = [shapeLayer("box", {x: w / 2, y: h / 2, w: 14, h: h * 1.05, fill: true, color: "#FFFFFF", glow: 20, thick: 0}),
        textLayer("VS", {x: w / 2, y: h / 2, size: 200, color: p.hi, maxW: .3, glow: 30}),
        textLayer(a || "THIS", {x: w * .25, y: h * .82, size: 110, maxW: .45}), textLayer(b || "THAT", {x: w * .75, y: h * .82, size: 110, maxW: .45, color: p.alt})];
      S.lib.mode = "layer"; syncMode(); toast("Versus: pick two pictures (Add as layer), drag one to each side");
    }
    S.sel = null; commit(); renderAll();
  }
  function applyPalette(k) {
    S.palette = k; const p = P(); let i = 0;
    S.layers.forEach(L => { if (L.type === "text") { L.color = i++ % 2 ? p.alt : p.text; L.hi = p.hi; L.strokeColor = p.stroke; L.glowColor = p.glow; L.color2 = ""; }
      if (L.type === "image") L.glowColor = p.glow; });
    commit(); renderAll();
  }

  // ---------- panel ----------
  const rng = (k, lab, min, max, val, unit = "") => `<label class="f">${lab}<input type="range" data-k="${k}" min="${min}" max="${max}" value="${val}"><output>${Math.round(val)}${unit}</output></label>`;
  const col = (k, lab, val) => `<span class="cl"><input type="color" data-k="${k}" value="${val}" aria-label="${lab}">${lab}</span>`;
  const chk = (k, lab, on) => `<label class="cl"><input type="checkbox" data-k="${k}" ${on ? "checked" : ""}>${lab}</label>`;
  function renderPanel() {
    // layers list
    $(root, "#tsLayers").innerHTML = S.layers.length ? S.layers.slice().reverse().map(L => `<div class="ts-layer" role="option" tabindex="0" data-lid="${L.id}" aria-selected="${L.id === S.sel}">
      <span class="k">${L.type === "text" ? "T" : L.type === "image" ? "IMG" : "▲"}</span><span class="nm">${esc(label(L))}</span>
      <button type="button" class="ts-ib" data-act="up" data-id="${L.id}" title="Bring forward" aria-label="Bring forward">▲</button>
      <button type="button" class="ts-ib" data-act="down" data-id="${L.id}" title="Send back" aria-label="Send back">▼</button>
      <button type="button" class="ts-ib" data-act="hide" data-id="${L.id}" title="${L.hidden ? "Show" : "Hide"}" aria-label="${L.hidden ? "Show" : "Hide"}">${L.hidden ? "◌" : "●"}</button>
      <button type="button" class="ts-ib" data-act="lock" data-id="${L.id}" title="${L.locked ? "Unlock" : "Lock (can't be moved on the picture)"}" aria-label="${L.locked ? "Unlock" : "Lock"}" aria-pressed="${!!L.locked}">${L.locked ? "🔒" : "🔓"}</button>
      <button type="button" class="ts-ib" data-act="dup" data-id="${L.id}" title="Duplicate" aria-label="Duplicate">⧉</button>
      <button type="button" class="ts-ib" data-act="del" data-id="${L.id}" title="Delete" aria-label="Delete">✕</button></div>`).join("")
      : `<p class="ts-hint">No layers yet. Add text, your photo or a highlight.</p>`;
    $(root, "#tsLayerN").textContent = S.layers.length ? S.layers.length + " layers" : "";
    // properties
    const L = selected(), box = $(root, "#tsProps");
    if (!L) { box.innerHTML = `<h3>Background</h3>
      <div class="ts-row">${col("bg.c1", "Colour 1", S.bg.c1)}${col("bg.c2", "Colour 2", S.bg.c2)}${S.bg.kind === "image" ? `<button type="button" class="btn btn-ghost btn-sm" data-act="bgplain">Use colours instead</button>` : ""}</div>
      ${S.bg.kind === "image" ? rng("bg.zoom", "Zoom", 100, 300, S.bg.zoom, "%") + `<p class="ts-hint">Drag the picture to move it.</p>` : ""}
      ${rng("bg.dark", "Darken", 0, 85, S.bg.dark, "%")}${rng("bg.blur", "Blur", 0, 24, S.bg.blur)}${rng("bg.bright", "Brightness", 50, 160, S.bg.bright, "%")}
      ${rng("bg.contrast", "Contrast", 50, 170, S.bg.contrast, "%")}${rng("bg.sat", "Colour", 0, 200, S.bg.sat, "%")}${rng("bg.vignette", "Vignette", 0, 90, S.bg.vignette, "%")}
      <div class="ts-row">${col("bg.tint", "Tint", S.bg.tint)}</div>${rng("bg.tintA", "Tint strength", 0, 70, S.bg.tintA, "%")}
      ${S.bg.kind === "image" ? `<div class="ts-row">${chk("bg.flip", "Flip", S.bg.flip)}</div>` : ""}
      <p class="ts-hint">Click any layer on the picture to edit it. Drag to move, drag the blue corner to resize. Arrow keys nudge (Shift = bigger steps), Delete removes, Ctrl+Z undoes, Ctrl+] / Ctrl+[ bring to front or back. While dragging, layers snap to the middle, thirds and other layers (hold Alt to move freely, Shift to move in a straight line).</p>`; return; }
    let h = `<h3>${esc(label(L))}<span class="n">${L.type}</span></h3>`;
    if (L.type === "text") h += `<textarea data-k="text" rows="2" aria-label="Text">${esc(L.text)}</textarea>
      <p class="ts-hint">New line = new row. Put *stars* around words to highlight them.</p>
      <div class="ts-row"><select data-k="font" aria-label="Font" style="flex:1">${FONTS.map(([f, n]) => `<option value="${f}" ${f === L.font ? "selected" : ""}>${n}</option>`).join("")}</select>
        <select data-k="align" aria-label="Align" style="width:110px">${["left", "center", "right"].map(a => `<option ${a === L.align ? "selected" : ""}>${a}</option>`).join("")}</select></div>
      <div class="ts-row"><select data-k="fx" aria-label="Style" style="flex:1"><option value="none" ${L.fx !== "graffiti" ? "selected" : ""}>Style: normal</option><option value="graffiti" ${L.fx === "graffiti" ? "selected" : ""}>Style: graffiti</option></select></div>
      ${L.fx === "graffiti" ? `<div class="ts-row">${col("outer", "Outer line", L.outer || "#FFFFFF")}${col("extrude", "3D", L.extrude || "#1A0030")}</div>${rng("depth", "3D depth", 0, 30, L.depth || 0)}` : ""}
      ${rng("size", "Size", 30, 400, L.size)}${rng("maxW", "Max width", 15, 100, L.maxW * 100, "%")}${rng("spacing", "Spacing", -5, 30, L.spacing)}${rng("rot", "Rotate", -45, 45, L.rot, "°")}
      <div class="ts-row">${col("color", "Colour", L.color)}${col("hi", "Highlight", L.hi)}${chk("grad", "Gradient", !!L.color2)}${L.color2 ? col("color2", "To", L.color2) : ""}</div>
      <div class="ts-row">${col("strokeColor", "Outline", L.strokeColor)}${chk("upper", "CAPS", L.upper)}</div>${rng("stroke", "Outline", 0, 30, L.stroke)}
      <div class="ts-row">${col("glowColor", "Glow", L.glowColor)}</div>${rng("glow", "Glow", 0, 80, L.glow)}${rng("shadow", "Shadow", 0, 40, L.shadow)}
      <div class="ts-row">${chk("bgOn", "Box behind", L.bgOn)}${L.bgOn ? col("bgColor", "Box", L.bgColor) : ""}</div>${L.bgOn ? rng("bgA", "Box opacity", 10, 100, L.bgA, "%") + rng("pad", "Box padding", 4, 60, L.pad) : ""}
      ${rng("opacity", "Opacity", 10, 100, L.opacity, "%")}`;
    else if (L.type === "image") h += `${rng("scale", "Size", 15, 300, L.scale * 100, "%")}${rng("rot", "Rotate", -45, 45, L.rot, "°")}
      <div class="ts-row">${chk("flip", "Flip", L.flip)}${col("glowColor", "Glow", L.glowColor)}${col("outlineColor", "Outline", L.outlineColor)}</div>
      ${rng("glow", "Glow", 0, 90, L.glow)}${rng("outline", "Outline", 0, 16, L.outline)}${rng("bright", "Brightness", 50, 160, L.bright, "%")}${rng("opacity", "Opacity", 10, 100, L.opacity, "%")}`;
    else h += `${L.shape === "badge" ? `<input type="text" data-k="text" value="${esc(L.text)}" maxlength="18" aria-label="Badge text">` : ""}
      ${L.shape === "emoji" ? `<div class="ts-emoji">${EMOJI.map(e => `<button type="button" data-emo="${e}">${e}</button>`).join("")}</div>` : ""}
      ${rng("scale", "Size", 15, 400, L.scale * 100, "%")}${rng("rot", "Rotate", -180, 180, L.rot, "°")}
      ${["arrow", "circle", "box", "marker", "badge"].includes(L.shape) ? `<div class="ts-row">${col("color", "Colour", L.color)}${L.shape === "badge" ? col("textColor", "Text", L.textColor) : ""}${["circle", "box"].includes(L.shape) ? chk("fill", "Filled", L.fill) : ""}</div>` : ""}
      ${["arrow", "circle", "box"].includes(L.shape) ? rng("thick", "Thickness", 4, 40, L.thick) : ""}
      ${["circle", "box", "marker", "badge"].includes(L.shape) ? rng("w", "Width", 20, 1400, L.w) + rng("h", "Height", 10, 900, L.h) : ""}
      ${L.shape !== "emoji" ? rng("glow", "Glow", 0, 60, L.glow) : ""}${rng("opacity", "Opacity", 10, 100, L.opacity, "%")}`;
    h += `<div class="ts-row"><button type="button" class="btn btn-ghost btn-sm" data-act="center">Centre</button><button type="button" class="btn btn-ghost btn-sm" data-act="dupsel">Duplicate</button>
      <button type="button" class="btn btn-ghost btn-sm" data-act="delsel">Delete</button><button type="button" class="btn btn-ghost btn-sm" data-act="deselect">Done</button></div>`;
    box.innerHTML = h;
  }
  function setProp(k, v, live) {
    if (k.startsWith("bg.")) { const kk = k.slice(3); S.bg[kk] = typeof S.bg[kk] === "number" ? +v : v; }
    else { const L = selected(); if (!L) return;
      if (k === "grad") L.color2 = v ? (L.color2 || "#FF7A1A") : "";
      else if (k === "scale") L.scale = +v / 100; else if (k === "maxW") L.maxW = +v / 100;
      else if (k === "fx") { L.fx = v; if (v === "graffiti") Object.assign(L, GRAFFITI, {color: L.color, rot: L.rot || GRAFFITI.rot}); }
      else if (k === "depth") L.depth = +v;
      else if (k === "size") { L.size = +v;  // 14 Dec: a bigger size widens the text box too (Max width used to cap it, so it flickered)
        if (L.type === "text" && g) { const m = measureText(L, g); if (m.size < L.size * L.scale - 2) L.maxW = Math.min(1, Math.max(L.maxW || .5, (m.w / W()) * (L.size * L.scale) / Math.max(1, m.size) + .02)); } }
      else L[k] = typeof L[k] === "number" ? +v : v; }
    { const L = selected(); if (L && L.font && document.fonts) document.fonts.load(`100px "${L.font}"`).then(() => draw()).catch(() => {}); }
    draw(); if (!live) { commit(); if (["grad", "bgOn", "fill", "text", "font", "fx"].includes(k) || k.startsWith("bg.")) renderPanel(); }
  }
  function renderAll() { renderPanel(); draw(); root.querySelectorAll("[data-pal]").forEach(b => b.setAttribute("aria-pressed", b.dataset.pal === S.palette)); }
  function syncFmt() { cv.width = W(); cv.height = H(); $(root, ".ts-stage").classList.toggle("v", S.fmt !== "16:9");
    root.querySelectorAll("[data-fmt]").forEach(b => b.setAttribute("aria-pressed", b.dataset.fmt === S.fmt)); }
  function syncMode() { root.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === S.lib.mode)); }

  // ---------- export ----------
  function exportImg(type) {
    const prev = S.sel; S.sel = null; draw(true);
    const go = q => cv.toBlob(b => {
      if (!b) { toast("Export failed: try another background"); return; }
      if (type === "image/jpeg" && b.size > 2e6 && q > .6) return go(q - .1);
      const a = document.createElement("a"); a.href = URL.createObjectURL(b);
      a.download = `thumbnail-${S.ctx.issue || "rsak"}${S.fmt === "16:9" ? "" : "-vertical"}.${type === "image/png" ? "png" : "jpg"}`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      $(root, "#tsSize").textContent = (b.size / 1e6).toFixed(2) + " MB"; $(root, "#tsSize").classList.toggle("big", b.size > 2e6);
      toast(b.size > 2e6 ? "Downloaded, but over YouTube's 2 MB: lower Blur or use JPG" : "Thumbnail downloaded");
      S.sel = prev; draw();
    }, type, q);
    go(.92);
  }

  // ---------- saved designs ----------
  function designs() { return store.get("rsakThumbDesigns", []); }
  function renderDesigns() { const d = designs(); $(root, "#tsDesigns").innerHTML = `<option value="">Saved designs (${d.length})</option>` + d.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join(""); }

  // ---------- mount ----------
  function mount(el, o) {
    root = el; opts = Object.assign(opts, o || {});
    if (document.fonts && !mount.fontHook) { mount.fontHook = 1; document.fonts.addEventListener("loadingdone", () => { try { draw(); } catch {} }); }
    if (!document.getElementById("tsCss")) { const st = document.createElement("style"); st.id = "tsCss"; st.textContent = CSS; document.head.append(st); }
    if (!document.getElementById("tsFonts")) { const l = document.createElement("link"); l.id = "tsFonts"; l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Oswald:wght@700&family=Montserrat:wght@900&family=Bangers&family=Permanent+Marker&family=Unbounded:wght@900&family=Sedgwick+Ave+Display&family=Rubik+Wet+Paint&family=Rubik+Spray+Paint&display=swap"; document.head.append(l); }
    el.innerHTML = `
    <div class="ts-bar">
      <span class="note" id="tsFor">Free design</span><span class="sp"></span>
      <button type="button" class="ts-chip" data-fmt="16:9" aria-pressed="true">YouTube 1280×720</button>
      <button type="button" class="ts-chip" data-fmt="9:16" aria-pressed="false">Shorts cover 1080×1920</button>
      <button type="button" class="btn btn-ghost btn-sm" id="tsUndo" title="Ctrl+Z">Undo</button><button type="button" class="btn btn-ghost btn-sm" id="tsRedo" title="Ctrl+Shift+Z">Redo</button>
      <button type="button" class="btn btn-fire btn-sm" id="tsJpg">Download JPG</button><button type="button" class="btn btn-ghost btn-sm" id="tsPng">PNG</button><span class="ts-size" id="tsSize"></span>
    </div>
    <div class="ts">
      <div>
        <div class="ts-tools" role="toolbar" aria-label="Arrange">
          <span class="lab">Align</span><span class="grp"><button type="button" data-act="al-l" title="Align left" aria-label="Align left"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 3v18"/><rect x="7" y="6" width="12" height="4" rx="1"/><rect x="7" y="14" width="8" height="4" rx="1"/></svg></button><button type="button" data-act="al-c" title="Centre left to right" aria-label="Centre horizontally"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="7" y="14" width="10" height="4" rx="1"/></svg></button><button type="button" data-act="al-r" title="Align right" aria-label="Align right"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 3v18"/><rect x="5" y="6" width="12" height="4" rx="1"/><rect x="9" y="14" width="8" height="4" rx="1"/></svg></button></span><span class="grp"><button type="button" data-act="al-t" title="Align top" aria-label="Align top"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 4h18"/><rect x="6" y="7" width="4" height="12" rx="1"/><rect x="14" y="7" width="4" height="8" rx="1"/></svg></button><button type="button" data-act="al-m" title="Centre top to bottom" aria-label="Centre vertically"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="7" width="4" height="10" rx="1"/></svg></button><button type="button" data-act="al-b" title="Align bottom" aria-label="Align bottom"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 20h18"/><rect x="6" y="5" width="4" height="12" rx="1"/><rect x="14" y="9" width="4" height="8" rx="1"/></svg></button></span><span class="grp"><button type="button" data-act="al-both" title="Centre on the picture" aria-label="Centre on the picture"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button></span><span class="lab">Text</span><span class="grp"><button type="button" data-talign="left" title="Text lines left" aria-label="Text lines left"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg></button><button type="button" data-talign="center" title="Text lines centred" aria-label="Text lines centred"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg></button><button type="button" data-talign="right" title="Text lines right" aria-label="Text lines right"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg></button></span><span class="lab">Order</span><span class="grp"><button type="button" data-act="front" title="Bring to front (Ctrl+])" aria-label="Bring to front"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="8" y="8" width="12" height="12" rx="2" fill="currentColor"/><rect x="4" y="4" width="12" height="12" rx="2"/></svg></button><button type="button" data-act="back" title="Send to back (Ctrl+[)" aria-label="Send to back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="8" y="8" width="12" height="12" rx="2"/><rect x="4" y="4" width="12" height="12" rx="2" fill="currentColor"/></svg></button></span><span class="sp"></span>
          <label><input type="checkbox" id="tsSnap" checked> Snap</label><label><input type="checkbox" id="tsGrid"> Thirds grid</label><label><input type="checkbox" id="tsSafe"> Safe area</label>
        </div>
        <div class="ts-stage"><canvas width="1280" height="720" aria-label="Thumbnail preview, click a layer to edit"></canvas></div>
        <div class="ts-mini"><figure><canvas data-mini="360"></canvas><figcaption>Phone (YouTube home)</figcaption></figure>
          <figure><canvas data-mini="168"></canvas><figcaption>Up next / search, small</figcaption></figure>
          <p class="ts-hint" style="max-width:260px">If the words are hard to read in the small one, make them bigger or use fewer words.</p></div>
        <div class="ts-row" style="margin-top:12px"><span class="note">Layout</span>
          <button type="button" class="ts-chip" data-tpl="left">Me left</button><button type="button" class="ts-chip" data-tpl="right">Me right</button>
          <button type="button" class="ts-chip" data-tpl="news">Breaking news</button><button type="button" class="ts-chip" data-tpl="number">Big number</button>
          <button type="button" class="ts-chip" data-tpl="detail">Circle the detail</button><button type="button" class="ts-chip" data-tpl="versus">Versus</button>
          <button type="button" class="ts-chip" data-tpl="graffiti">Graffiti</button></div>
        <div class="ts-row" style="margin-top:8px"><span class="note">Colours</span>${Object.entries(PALETTES).map(([k, p]) => `<button type="button" class="ts-chip" data-pal="${k}" aria-pressed="${k === S.palette}"><span style="color:${p.text}">●</span> ${p.name}</button>`).join("")}</div>
        <div class="ts-row" style="margin-top:8px"><span class="note">Add</span>
          <button type="button" class="ts-chip" data-add="text">+ Text</button><button type="button" class="ts-chip" data-add="arrow">+ Arrow</button>
          <button type="button" class="ts-chip" data-add="circle">+ Circle</button><button type="button" class="ts-chip" data-add="box">+ Box</button>
          <button type="button" class="ts-chip" data-add="marker">+ Underline</button><button type="button" class="ts-chip" data-add="badge">+ Badge</button>
          <button type="button" class="ts-chip" data-add="emoji">+ Emoji</button>
          <button type="button" class="ts-chip" data-add="graffiti">+ Graffiti text</button><button type="button" class="ts-chip" data-act="allgraf">All text to graffiti</button>
          <label class="ts-chip" style="display:inline-flex;gap:6px;align-items:center">${'<input type="checkbox" id="tsGuides" checked>'} Timestamp guide</label></div>
        <div class="ts-card" style="margin-top:14px">
          <h3>Pictures <span class="n" id="tsLibN"></span></h3>
          <div class="ts-row"><div class="ts-tabs" role="tablist"><button type="button" role="tab" data-tab="official" aria-selected="true">Game pictures</button><button type="button" role="tab" data-tab="me" aria-selected="false">Me</button></div>
            <span class="sp" style="flex:1"></span><span class="note">Click puts it in as</span>
            <button type="button" class="ts-chip" data-mode="bg" aria-pressed="true">Background</button><button type="button" class="ts-chip" data-mode="layer" aria-pressed="false">Layer</button></div>
          <div id="tsOfficial" class="ts-panel">
            <form class="ts-row" id="tsGameF"><input type="search" id="tsGame" list="tsGames" placeholder="Search anything: GTA 6, Game Awards, Lady Gaga, Miami, Lamborghini…" aria-label="Search pictures" style="flex:1 1 200px"><datalist id="tsGames"></datalist>
              <button class="btn btn-ghost btn-sm" type="submit">Find pictures</button></form>
            <div class="ts-chips" id="tsCats"></div>
            <input type="search" id="tsQ" placeholder="Filter: jason, car, beach, police…" aria-label="Filter pictures">
          </div>
          <div class="ts-lib" id="tsLib"></div>
          <div class="ts-row"><label class="btn btn-ghost btn-sm" style="cursor:pointer">Upload a picture<input type="file" id="tsUp" accept="image/*" hidden></label>
            <label class="btn btn-ghost btn-sm" style="cursor:pointer">Upload a photo of me<input type="file" id="tsUpMe" accept="image/*" hidden></label>
            <button type="button" class="btn btn-ghost btn-sm" id="tsRefresh">Refresh my photos</button></div>
          <p class="ts-hint">Game pictures come from official screenshots and Steam. "Web" pictures are free-to-use images from Openverse and Wikimedia Commons (hover one to see its licence; some ask for a credit in your description). Never leaked images or other creators' thumbnails.</p>
        </div>
      </div>
      <div class="ts-panel">
        <div class="ts-card"><h3>Layers <span class="n" id="tsLayerN"></span></h3><div class="ts-layers" role="listbox" id="tsLayers"></div></div>
        <div class="ts-card" id="tsProps"></div>
        <div class="ts-card"><h3>Designs</h3>
          <div class="ts-row"><select id="tsDesigns" aria-label="Saved designs" style="flex:1"></select><button type="button" class="btn btn-ghost btn-sm" id="tsLoadD">Open</button><button type="button" class="btn btn-ghost btn-sm" id="tsDelD">Delete</button></div>
          <div class="ts-row"><input type="text" id="tsName" placeholder="Name this design" aria-label="Design name" style="flex:1"><button type="button" class="btn btn-ghost btn-sm" id="tsSaveD">Save</button></div>
          <div class="ts-row"><button type="button" class="btn btn-ghost btn-sm" id="tsReset">Start over</button></div>
          <p class="ts-hint">Saved in this browser. Uploaded pictures aren't kept: library pictures and your cut-outs are.</p></div>
      </div>
    </div>`;
    cv = $(el, "canvas"); g = cv.getContext("2d");
    cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp);
    cv.addEventListener("wheel", e => { const L = selected(); if (!L) return; e.preventDefault(); L.scale = clamp(L.scale * (e.deltaY < 0 ? 1.05 : .95), .15, 6); draw(); clearTimeout(cv._w); cv._w = setTimeout(() => { commit(); renderPanel(); }, 300); }, {passive: false});
    // panel inputs
    el.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.k; if (!k) return;
      if (e.target.type === "range") { const o = e.target.parentElement.querySelector("output"); if (o) o.textContent = Math.round(e.target.value) + (o.textContent.replace(/[-\d.]/g, "")); }
      setProp(k, e.target.type === "checkbox" ? e.target.checked : e.target.value, e.target.type !== "checkbox" && e.target.tagName !== "SELECT"); });
    el.addEventListener("change", e => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; setProp(k, e.target.type === "checkbox" ? e.target.checked : e.target.value, false); });
    el.addEventListener("click", async e => {
      const b = e.target.closest("button,[data-lid]"); if (!b) return;
      if (b.dataset.fmt) { if (S.fmt !== b.dataset.fmt) { const sx = (b.dataset.fmt === "16:9" ? W0 : 1080) / W(), sy = (b.dataset.fmt === "16:9" ? H0 : 1920) / H();
        S.layers.forEach(L => { L.x *= sx; L.y *= sy; }); S.fmt = b.dataset.fmt; syncFmt(); commit(); renderAll(); } return; }
      if (b.dataset.tpl) return template(b.dataset.tpl, [S.ctx.texts && S.ctx.texts[0], S.ctx.texts && S.ctx.texts[1], S.ctx.texts && S.ctx.texts[2]]);
      if (b.dataset.pal) return applyPalette(b.dataset.pal);
      if (b.dataset.add === "graffiti") { if (document.fonts) document.fonts.load(`100px "${GRAFFITI.font}"`).then(() => draw()).catch(() => {});
        const L = textLayer("YOUR TEXT", Object.assign({}, GRAFFITI, {x: W() / 2, y: H() / 2, size: 150}));
        S.layers.push(L); S.sel = L.id; commit(); return renderAll(); }
      if (b.dataset.act === "allgraf") { if (document.fonts) document.fonts.load(`100px "${GRAFFITI.font}"`).then(() => draw()).catch(() => {});
        const t = S.layers.filter(L => L.type === "text"); if (!t.length) { toast("Add some text first"); return; }
        t.forEach(L => Object.assign(L, GRAFFITI, {color: L.color, rot: L.rot || GRAFFITI.rot}));
        commit(); toast("All text is graffiti now: switch back per layer with Style: normal"); return renderAll(); }
      if (b.dataset.add) { const L = b.dataset.add === "text" ? textLayer("NEW TEXT", {x: W() / 2, y: H() / 2, size: 120}) : shapeLayer(b.dataset.add);
        S.layers.push(L); S.sel = L.id; commit(); return renderAll(); }
      if (b.dataset.mode) { S.lib.mode = b.dataset.mode; return syncMode(); }
      if (b.dataset.tab) { S.lib.tab = b.dataset.tab; if (b.dataset.tab === "me" && !S.lib.photos.length) await loadPhotos(); return renderLib(); }
      if (b.dataset.cat) { S.lib.cat = b.dataset.cat; return renderLib(); }
      if (b.dataset.url) return useImage(b.dataset.url, false);
      if (b.dataset.ph) return useImage("/api/admin?action=photo&id=" + b.dataset.ph, true);
      if (b.dataset.talign) { const L = selected(); if (!L || L.type !== "text") { toast("Select a text layer first"); return; } L.align = b.dataset.talign; commit(); return renderAll(); }
      if (b.dataset.act === "front" || b.dataset.act === "back") { const L = selected(); if (!L) { toast("Select a layer first"); return; }
        S.layers = S.layers.filter(l => l !== L); if (b.dataset.act === "front") S.layers.push(L); else S.layers.unshift(L); commit(); return renderAll(); }
      if (b.dataset.act && b.dataset.act.startsWith("al-") && !selected()) { toast("Select a layer first"); return; }
      if (b.dataset.emo) { const L = selected(); if (L) { L.text = b.dataset.emo; commit(); renderAll(); } return; }
      if (b.dataset.lid && !b.dataset.act) { S.sel = b.dataset.lid; return renderAll(); }
      const act = b.dataset.act; if (!act) return;
      const id = b.dataset.id || S.sel, i = S.layers.findIndex(l => l.id === id), L = S.layers[i];
      if (act === "bgplain") { S.bg.kind = "gradient"; S.bg.src = ""; }
      else if (act === "deselect") S.sel = null;
      else if (!L) return;
      else if (act === "up" && i < S.layers.length - 1) S.layers.splice(i + 1, 0, S.layers.splice(i, 1)[0]);
      else if (act === "down" && i > 0) S.layers.splice(i - 1, 0, S.layers.splice(i, 1)[0]);
      else if (act === "hide") L.hidden = !L.hidden;
      else if (act === "lock") L.locked = !L.locked;
      else if (act === "al-both") { align(L, "c"); align(L, "m"); }
      else if (act.startsWith("al-")) align(L, act.slice(3));
      else if (act === "dup" || act === "dupsel") { const c = JSON.parse(JSON.stringify(L)); c.id = uid(); c.x += 30; c.y += 30; S.layers.splice(i + 1, 0, c); S.sel = c.id; }
      else if (act === "del" || act === "delsel") { S.layers.splice(i, 1); if (S.sel === id) S.sel = null; }
      else if (act === "center") { L.x = W() / 2; L.y = H() / 2; }
      commit(); renderAll();
    });
    el.addEventListener("keydown", e => { if (e.target.closest("[data-lid]") && e.key === "Enter") { S.sel = e.target.closest("[data-lid]").dataset.lid; renderAll(); } });
    document.addEventListener("keydown", e => {
      if (!el.offsetParent) return;  // studio not on screen
      const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || "");
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
      const L = selected(); if (!L || typing) return;
      const step = e.shiftKey ? 20 : 4;
      if (e.key === "ArrowLeft") L.x -= step; else if (e.key === "ArrowRight") L.x += step; else if (e.key === "ArrowUp") L.y -= step; else if (e.key === "ArrowDown") L.y += step;
      else if (e.key === "Delete" || e.key === "Backspace") { S.layers = S.layers.filter(l => l !== L); S.sel = null; commit(); return renderAll(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") { e.preventDefault(); const c = JSON.parse(JSON.stringify(L)); c.id = uid(); c.x += 30; c.y += 30; S.layers.push(c); S.sel = c.id; commit(); return renderAll(); }
      else if (e.key === "Escape") { S.sel = null; return renderAll(); }
      else if ((e.ctrlKey || e.metaKey) && (e.key === "]" || e.key === "[")) { e.preventDefault(); S.layers = S.layers.filter(l => l !== L);
        if (e.key === "]") S.layers.push(L); else S.layers.unshift(L); commit(); return renderAll(); }
      else return;
      e.preventDefault(); draw(); clearTimeout(el._k); el._k = setTimeout(commit, 400);
    });
    $(el, "#tsGameF").onsubmit = e => { e.preventDefault(); const v = $(el, "#tsGame").value.trim(); if (v) { S.lib.tab = "official"; S.lib.cat = "All"; loadLibrary(v); } };
    $(el, "#tsQ").oninput = e => { S.lib.q = e.target.value; renderLib(); };
    $(el, "#tsGuides").onchange = e => { S.guides = e.target.checked; draw(); };
    $(el, "#tsSnap").onchange = e => { S.snap = e.target.checked; };
    $(el, "#tsGrid").onchange = e => { S.grid = e.target.checked; draw(); };
    $(el, "#tsSafe").onchange = e => { S.safe = e.target.checked; draw(); };
    const upload = (input, cut) => input.addEventListener("change", async () => { const f = input.files[0]; if (!f) return; const u = URL.createObjectURL(f);
      try { S.assets[u] = {img: await loadImg(u)}; } catch { input.value = ""; return toast("That file isn't a picture the browser can read"); }
      input.value = ""; if (cut) { const mode = S.lib.mode; S.lib.mode = "layer"; await useImage(u, true); S.lib.mode = mode; } else useImage(u, false); });
    upload($(el, "#tsUp"), false); upload($(el, "#tsUpMe"), true);
    $(el, "#tsRefresh").onclick = async e => { e.target.disabled = true;
      try { const r = await fetch("/api/admin?action=photos-refresh", {method: "POST", credentials: "same-origin"}); toast(r.ok ? "Cutting out your Drive photos (2 to 4 minutes)." : "Could not start it"); } catch { toast("No connection"); }
      setTimeout(() => { e.target.disabled = false; loadPhotos(); }, 180000); };
    $(el, "#tsUndo").onclick = undo; $(el, "#tsRedo").onclick = redo;
    $(el, "#tsJpg").onclick = () => exportImg("image/jpeg"); $(el, "#tsPng").onclick = () => exportImg("image/png");
    $(el, "#tsSaveD").onclick = () => { const name = $(el, "#tsName").value.trim() || ("Design " + new Date().toLocaleString()); const d = designs(); const cur = JSON.parse(snap());
      cur.layers = cur.layers.filter(l => l.type !== "image" || !/^blob:/.test(l.src)); if (/^blob:/.test(cur.bg.src)) { cur.bg.kind = "gradient"; cur.bg.src = ""; }
      d.unshift({name, at: Date.now(), ...cur}); if (!store.set("rsakThumbDesigns", d.slice(0, 30))) return toast("Browser storage is full or blocked");
      $(el, "#tsName").value = ""; renderDesigns(); toast("Design saved"); };
    $(el, "#tsLoadD").onclick = () => { const i = $(el, "#tsDesigns").value; if (i === "") return; const d = designs()[+i]; if (d) { restore(JSON.stringify(d)); commit(); toast("Opened " + d.name); } };
    $(el, "#tsDelD").onclick = () => { const i = $(el, "#tsDesigns").value; if (i === "") return; const d = designs(); d.splice(+i, 1); store.set("rsakThumbDesigns", d); renderDesigns(); };
    $(el, "#tsReset").onclick = () => { S.layers = []; S.sel = null; Object.assign(S.bg, {kind: "gradient", src: "", zoom: 100, x: 0, y: 0}); start(); };
    renderDesigns(); renderGames();
  }
  async function start() {
    const t = S.ctx.texts || [];
    try { await Promise.all(["Anton", "Bebas Neue", "Oswald", "Bangers", "Sedgwick Ave Display", "Rubik Wet Paint", "Rubik Spray Paint"].map(f => document.fonts.load(`100px "${f}"`))); } catch {}
    template("left", [t[0] || (S.ctx.issue ? "" : "YOUR TITLE"), t[1] || "", t[2] || ""]);
    if (S.lib.photos[0]) { const keep = S.lib.mode; S.lib.mode = "layer"; await useImage("/api/admin?action=photo&id=" + S.lib.photos[0].id, true); S.lib.mode = keep; template("left", [t[0], t[1], t[2]]); }
  }
  async function open(ctx) {
    ctx = ctx || {}; const texts = (ctx.texts || []).flatMap(s => String(s).split(/\s*\|\s*/)).filter(Boolean);
    const first = (texts[0] || "").split(/\s+/);
    const lines = texts.length > 1 ? texts.slice(0, 3) : first.length > 2 ? [first.slice(0, Math.ceil(first.length / 2)).join(" "), first.slice(Math.ceil(first.length / 2)).join(" ")] : texts;
    const same = S.ctx.issue === (ctx.issue || null) && S.layers.length;
    S.ctx = {issue: ctx.issue || null, title: ctx.title || "", game: ctx.game || "GTA 6", texts: lines};
    $(root, "#tsFor").textContent = ctx.issue ? `#${ctx.issue} · ${ctx.title || ""}` : "Free design (not linked to a script)";
    $(root, "#tsGame").value = S.ctx.game;
    syncFmt(); if (S.lib.game !== S.ctx.game) loadLibrary(S.ctx.game); await loadPhotos();
    if (same) return renderAll();
    const saved = store.get(draftKey(), null);
    if (saved && saved.layers && saved.layers.length) { restore(JSON.stringify(saved)); S.undo = [JSON.stringify(saved)]; return; }
    S.undo = []; await start();
  }
  window.ThumbStudio = {mount, open, _state: S};
})();
