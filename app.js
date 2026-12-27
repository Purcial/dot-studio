(() => {
'use strict';
const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e[k] = v;
    else if (k === 'html') e.innerHTML = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(x => x != null && x !== false));
  return e;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hash = (c, r) => { const x = Math.sin(c * 127.1 + r * 311.7) * 43758.5453123; return x - Math.floor(x); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const store = {
  get(k, d) { try { const v = localStorage.getItem('dot.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dot.' + k, JSON.stringify(v)); } catch {} }
};

/* ---------- Icone ---------- */
const IC = {
  grid: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  undo: '<path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>', redo: '<path d="m15 7 5 5-5 5M20 12H10a6 6 0 0 0-6 6"/>',
  expand: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  panel: '<path d="M4 5h16v14H4zM15 5v14"/>',
  brush: '<path d="M14 4l6 6-8 8H6v-6zM12 6l6 6"/>', pixel: '<path d="M5 5h6v6H5z" fill="currentColor"/><path d="M13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z"/>',
  erase: '<path d="M8 19h12M4 15l9-10 7 7-7 7H8z"/>', fill: '<path d="m5 11 7-7 7 7-7 7zM5 11h14M20 16c2 3 1 4 0 4s-2-1 0-4"/>',
  line: '<path d="M5 19 19 5"/>', rect: '<path d="M5 6h14v12H5z"/>', ellipse: '<circle cx="12" cy="12" r="8"/>',
  text: '<path d="M5 6h14M12 6v13"/>', pick: '<path d="m14 6 4 4M16 4a2.8 2.8 0 0 1 4 4l-3 3-4-4zM13 8l-8 8v3h3l8-8"/>',
  select: '<path d="M4 8V4h4M11 4h2M16 4h4v4M20 11v2M20 16v4h-4M13 20h-2M8 20H4v-4M4 13v-2"/>',
  hand: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7s-5-3-7-7c-1-2 1-3 2-1z"/>'
};
const icon = k => `<svg viewBox="0 0 24 24">${IC[k]}</svg>`;
document.querySelectorAll('[data-ic]').forEach(e => e.innerHTML = icon(e.dataset.ic));

/* ---------- Stato ---------- */
const TOOLS = [['brush', 'Pennello', 'b'], ['pixel', 'Pixel', 'p'], ['erase', 'Gomma', 'e'], ['fill', 'Secchiello', 'g'], ['line', 'Linea', 'l'], ['rect', 'Rettangolo', 'r'],
  ['ellipse', 'Ellisse', 'o'], ['text', 'Testo', 't'], ['pick', 'Contagocce', 'i'], ['select', 'Selezione', 's'], ['hand', 'Mano', 'h']];
const BASE_BRUSH = { shape: 'circle', collapse: 0, points: 4, scale: .85, rotation: 0, aspect: 1, gooey: 0, mix: 0, jitter: 0, spin: 0, color: '#141413', svgPath: '', svgBox: null };
const DEFAULT_LIB = [
  { ...BASE_BRUSH, name: 'Punto' }, { ...BASE_BRUSH, name: 'Stella', collapse: -68, scale: 1.15 },
  { ...BASE_BRUSH, name: 'Micro', shape: 'squircle', scale: .42, color: '#E5A93B' }, { ...BASE_BRUSH, name: 'Croce', shape: 'cross', scale: .9 },
  { ...BASE_BRUSH, name: 'Liquido', scale: .8, gooey: 70 }, { ...BASE_BRUSH, name: 'Quarto', shape: 'quarter', scale: 1.05 }
];
const newDoc = () => ({ sheetW: 1200, sheetH: 1200, margin: 48, paper: '#F5F4F0', cols: 32, rows: 32, topology: 'ortho', gapX: 1, gapY: 1, gridAngle: 0, gridScale: 1,
  layers: [{ id: 1, name: 'Livello 1', visible: true, opacity: 1, dots: new Map() }], activeId: 1 });

let doc = newDoc();
let work = { id: uid(), name: 'Senza titolo' };
const ui = {
  tool: 'brush', size: 1.5, scopeAll: false, mirrorX: false, mirrorY: false, shapeFill: false, tab: 'dot',
  brush: { ...BASE_BRUSH }, ...store.get('ui', {})
};
ui.brush = cleanBrush(ui.brush);
const prefs = { guides: true, pressure: true, pencilOnly: false, grain: true, bg: 'dark', bgCustom: '#2b3340', accent: '#E5A93B', ...store.get('prefs', {}) };
let library = store.get('library', DEFAULT_LIB).map(b => ({ ...cleanBrush(b), name: String(b.name || 'Pennello') }));
let recent = store.get('recent', []);
const view = { x: 0, y: 0, zoom: .6, angle: 0 };
let underlay = { img: null, src: '', opacity: .35 };
let history = [], future = [], selection = null, clip = null, hover = null, stamp = null;

function cleanColor(c, d = '#141413') { return /^#[0-9a-f]{6}$/i.test(c) ? c : d; }
function cleanPath(p) { return typeof p === 'string' && /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]*$/.test(p) ? p : ''; }
function cleanBrush(b = {}) {
  const num = (k, a, z) => Number.isFinite(+b[k]) ? clamp(+b[k], a, z) : BASE_BRUSH[k];
  const box = Array.isArray(b.svgBox) && b.svgBox.length === 3 && b.svgBox.every(Number.isFinite) ? b.svgBox : null;
  return { shape: Geo.SHAPES.includes(b.shape) ? b.shape : 'circle', collapse: num('collapse', -100, 100), points: Math.round(num('points', 3, 12)),
    scale: num('scale', .05, 3.3), rotation: num('rotation', -180, 180), aspect: num('aspect', .3, 2), gooey: num('gooey', 0, 100), mix: num('mix', 0, 100),
    jitter: num('jitter', 0, 100), spin: num('spin', 0, 100), color: cleanColor(b.color), svgPath: cleanPath(b.svgPath), svgBox: box };
}

/* ---------- Griglia ---------- */
let G = null; // cache: centri e indice spaziale
const invalidateGrid = () => { G = null; };
const isPixel = () => doc.topology === 'pixel';
function grid() {
  if (G) return G;
  const { sheetW: W, sheetH: H, margin, cols, rows, topology, gapX, gapY, gridAngle } = doc;
  const iw = Math.max(40, W - margin * 2), ih = Math.max(40, H - margin * 2);
  const bx = cols > 1 ? iw / (cols - 1) : iw, by = rows > 1 ? ih / (rows - 1) : ih;
  const k = doc.gridScale, px = topology === 'pixel', side = Math.min(iw / cols, ih / rows) * k;
  const sx = px ? side : bx * gapX * k, sy = px ? side : by * gapY * k, step = px ? side : Math.min(bx, by) * k;
  const a = (px ? 0 : gridAngle) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  const pts = [], cell = Math.max(4, step);
  let hashMap = null;                       // costruito solo quando serve (non mentre si trascina un cursore)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let x = (c - (cols - 1) / 2) * sx, y = (r - (rows - 1) / 2) * sy;
    if ((topology === 'brick' || topology === 'hex') && r % 2) x += sx * .5;
    if (topology === 'brick' || topology === 'hex') x -= sx * .25;
    if (topology === 'hex') y *= .866;
    if (topology === 'radial') {
      const R = Math.min(iw, ih) * .5 * Math.min(gapX, gapY) * k, f = (r + 1) / rows, t = c / cols * Math.PI * 2;
      x = Math.cos(t) * f * R; y = Math.sin(t) * f * R;
    }
    const p = { c, r, lx: x, ly: y, x: x * cos - y * sin, y: x * sin + y * cos };
    pts.push(p);
  }
  const index = () => {
    if (hashMap) return hashMap;
    hashMap = new Map();
    for (const p of pts) { const slot = Math.floor(p.x / cell) + ':' + Math.floor(p.y / cell); (hashMap.get(slot) || hashMap.set(slot, []).get(slot)).push(p); }
    return hashMap;
  };
  return G = { pts, index, cell, step, cos, sin, sx, sy };
}
const at = (c, r) => c >= 0 && r >= 0 && c < doc.cols && r < doc.rows ? grid().pts[r * doc.cols + c] : null;
function near(x, y, radius, fn) {
  const { index, cell } = grid(), hashMap = index();
  for (let i = Math.floor((x - radius) / cell); i <= Math.floor((x + radius) / cell); i++)
    for (let j = Math.floor((y - radius) / cell); j <= Math.floor((y + radius) / cell); j++)
      for (const p of hashMap.get(i + ':' + j) || []) { const d = Math.hypot(p.x - x, p.y - y); if (d <= radius) fn(p, d); }
}
function nearest(x, y, max) {
  let best = null, bd = Infinity;
  near(x, y, max ?? grid().step * 1.2, (p, d) => { if (d < bd) { bd = d; best = p; } });
  return best;
}
// Simmetria geometrica: specchia il punto e prende la cella più vicina (vale anche per esagonale e radiale)
function mirrored(p) {
  const out = [p];
  if (!ui.mirrorX && !ui.mirrorY) return out;
  const { cos, sin, step } = grid();
  const add = (lx, ly) => { const q = nearest(lx * cos - ly * sin, lx * sin + ly * cos, step * .75); if (q && !out.includes(q)) out.push(q); };
  if (ui.mirrorX) add(-p.lx, p.ly);
  if (ui.mirrorY) add(p.lx, -p.ly);
  if (ui.mirrorX && ui.mirrorY) add(-p.lx, -p.ly);
  return out;
}

/* ---------- Disegno dei punti ---------- */
function dotSpec(cfg, p, step) {
  if (isPixel()) { const h = step / 2; return { r: h, px: true, d: `M${-h} ${-h}H${h}V${h}H${-h}Z`, tr: [0, 1, 1, 0, 0] }; }
  let shape = cfg.shape;
  if (cfg.mix > 0 && hash(p.c, p.r) * 100 < cfg.mix) shape = ['ring', 'cross', 'diamond', 'circle'][(p.c + p.r) % 4];
  const scale = cfg.scale * (1 - cfg.jitter / 100 * hash(p.r + 7, p.c + 3) * .75);
  const rot = cfg.rotation + (hash(p.c + 11, p.r + 5) - .5) * cfg.spin * 3.6;
  const r = step * .46 * scale, sq = Math.sqrt(cfg.aspect);
  if (shape === 'svg' && cfg.svgPath) {
    const [cx, cy, half] = cfg.svgBox || [0, 0, 10];
    return { r, d: cfg.svgPath, tr: [rot, sq * r / half, r / half / sq, -cx, -cy] };
  }
  return { r, d: Geo.path(shape, r, cfg.collapse, cfg.points), tr: [rot, sq, 1 / sq, 0, 0] };
}
const pathCache = new Map();
function path2d(d) {
  let p = pathCache.get(d);
  if (!p) { if (pathCache.size > 4000) pathCache.clear(); pathCache.set(d, p = new Path2D(d)); }
  return p;
}
function paintDot(ctx, x, y, s, color) {
  if (s.px) { // quadrati agganciati ai pixel: nessuna fessura tra celle vicine
    const m = ctx.getTransform();
    if (!m.b && !m.c) {
      const x0 = Math.round((x - s.r) * m.a + m.e), y0 = Math.round((y - s.r) * m.d + m.f), x1 = Math.round((x + s.r) * m.a + m.e), y1 = Math.round((y + s.r) * m.d + m.f);
      ctx.fillStyle = color; ctx.fillRect((x0 - m.e) / m.a, (y0 - m.f) / m.d, (x1 - x0) / m.a, (y1 - y0) / m.d); return;
    }
  } else if (s.r <= .2) return;
  const [rot, kx, ky, ox, oy] = s.tr;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180); ctx.scale(kx, ky); ctx.translate(ox, oy);
  ctx.fillStyle = color; ctx.fill(path2d(s.d)); ctx.restore();
}
// Elenco degli elementi di un livello (punti + ponti liquidi), anche solo per una zona
function layerItems(layer, region) {
  const { step } = grid(), out = [], placed = new Map();
  const push = (p, cfg) => { const s = dotSpec(cfg, p, step); out.push({ p, s, cfg }); placed.set(p, { s, cfg }); };
  if (region) for (const p of region) { const cfg = layer.dots.get(p.c + ',' + p.r); if (cfg) push(p, cfg); }
  else layer.dots.forEach((cfg, key) => { const i = key.indexOf(','), p = at(+key.slice(0, i), +key.slice(i + 1)); if (p) push(p, cfg); });
  if (isPixel()) return out;
  for (const { p, s, cfg } of out.slice()) {
    if (!cfg.gooey) continue;
    near(p.x, p.y, Math.max(grid().sx, grid().sy, step) * 1.12, q => {
      const o = placed.get(q);
      if (!o || !o.cfg.gooey || o.cfg.color !== cfg.color || q.r * doc.cols + q.c <= p.r * doc.cols + p.c) return;
      const d = Geo.bridge(p, q, s.r, o.s.r, (cfg.gooey + o.cfg.gooey) / 200, step);
      if (d) out.push({ d, cfg });
    });
  }
  return out;
}
/* Sfondo con effetti: il risultato del Lab sta sotto ai livelli "sopra"; gli altri restano da parte, intatti */
let base = { img: null, src: '', show: false }, labState = null;
const baseOn = () => base.show && !!base.img;
const shown = l => l.visible && (!baseOn() || l.over);
function paintBase(ctx) {                   // in coordinate del foglio, centro in 0,0
  const f = Math.min(doc.sheetW / base.img.width, doc.sheetH / base.img.height), w = base.img.width * f, h = base.img.height * f;
  ctx.drawImage(base.img, -w / 2, -h / 2, w, h);
}
// Mentre si trascina un cursore: un solo timbro per stile, niente fusioni liquide
function paintQuick(ctx) {
  const { step } = grid(), k = artScale, stamps = new Map(), ox = doc.sheetW / 2, oy = doc.sheetH / 2;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const l of doc.layers) {
    if (!shown(l)) continue;
    ctx.globalAlpha = l.opacity;
    l.dots.forEach((cfg, key) => {
      const i = key.indexOf(','), p = at(+key.slice(0, i), +key.slice(i + 1));
      if (!p) return;
      const x = (p.x + ox) * k, y = (p.y + oy) * k;
      if (isPixel()) {
        const h = step * k / 2, x0 = Math.round(x - h), y0 = Math.round(y - h);
        ctx.fillStyle = cfg.color; ctx.fillRect(x0, y0, Math.round(x + h) - x0, Math.round(y + h) - y0); return;
      }
      let t = stamps.get(cfg);
      if (!t) {
        const size = Math.min(256, Math.ceil(step * k * Math.max(.2, cfg.scale) * Math.max(cfg.aspect, 1 / cfg.aspect) * 1.3) + 2);
        t = el('canvas', { width: size, height: size });
        const c = t.getContext('2d'); c.translate(size / 2, size / 2); c.scale(k, k);
        paintDot(c, 0, 0, dotSpec({ ...cfg, jitter: 0, spin: 0, mix: 0 }, p, step), cfg.color);
        stamps.set(cfg, t);
      }
      ctx.drawImage(t, x - t.width / 2, y - t.height / 2);
    });
  }
  ctx.restore(); ctx.globalAlpha = 1;
}
function paintLayers(ctx, region) {
  for (const layer of doc.layers) {
    if (!shown(layer) || !layer.dots.size) continue;
    ctx.globalAlpha = layer.opacity;
    for (const it of layerItems(layer, region)) {
      if (it.d) { ctx.fillStyle = it.cfg.color; ctx.fill(new Path2D(it.d)); }
      else paintDot(ctx, it.p.x, it.p.y, it.s, it.cfg.color);
    }
  }
  ctx.globalAlpha = 1;
}
const isDark = h => { const v = parseInt(h.slice(1), 16); return ((v >> 16) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114) / 1000 < 128; };

/* ---------- Vista ---------- */
const canvas = $('#view'), ctx = canvas.getContext('2d'), stage = $('#stage');
let pending = false, stale = true, vw = 0, vh = 0, accent = '#E5A93B', sharpT = null;
const art = document.createElement('canvas'), actx = art.getContext('2d');
let artKey = '', artScale = 1, shadow = [], live = false, liveT = null;
function setLive(on) {
  clearTimeout(liveT);
  if (on) { live = true; liveT = setTimeout(() => setLive(false), 700); }
  else if (live) { live = false; artKey = ''; render(); }
}
document.addEventListener('input', e => { if (e.target.type === 'range') setLive(true); }, true);
document.addEventListener('change', e => { if (e.target.type === 'range') setLive(false); });
function render() { stale = true; schedule(); }        // il disegno è cambiato
function renderView() { schedule(); }                  // solo zoom, spostamento, cursore
function schedule() { if (!pending) { pending = true; requestAnimationFrame(draw); } }
const wantedScale = () => Math.min(view.zoom * (window.devicePixelRatio || 1), Math.sqrt((live ? 1e6 : 12e6) / (doc.sheetW * doc.sheetH)), 4096 / Math.max(doc.sheetW, doc.sheetH));
const keyOfArt = () => [doc.sheetW, doc.sheetH, doc.margin, doc.cols, doc.rows, doc.topology, doc.gapX, doc.gapY, doc.gridAngle, doc.gridScale, doc.paper,
  prefs.guides, underlay.src.length, underlay.opacity, base.src.length, base.show, ...doc.layers.map(l => `${l.id}:${l.visible}:${l.opacity}:${l.over}`)].join('|');
function paintArt(region, rect) {
  const { sheetW: W, sheetH: H } = doc, g = grid(), k = artScale;
  actx.save(); actx.setTransform(1, 0, 0, 1, 0, 0);
  if (rect) { actx.beginPath(); actx.rect(...rect); actx.clip(); }
  actx.fillStyle = doc.paper; actx.fillRect(0, 0, art.width, art.height);
  actx.setTransform(k, 0, 0, k, W / 2 * k, H / 2 * k);
  if (baseOn()) paintBase(actx);
  else if (underlay.img && underlay.opacity) {
    const f = Math.min(W / underlay.img.width, H / underlay.img.height);
    actx.globalAlpha = underlay.opacity;
    actx.drawImage(underlay.img, -underlay.img.width * f / 2, -underlay.img.height * f / 2, underlay.img.width * f, underlay.img.height * f);
    actx.globalAlpha = 1;
  }
  // griglia dei pixel sotto al colore: le celle piene si toccano senza righe in mezzo
  if (prefs.guides && isPixel() && g.step * k > 5) {
    const w = doc.cols * g.step, h = doc.rows * g.step, t = Math.max(1, Math.round(k / (view.zoom * (window.devicePixelRatio || 1))));
    actx.save(); actx.setTransform(1, 0, 0, 1, 0, 0); actx.fillStyle = 'rgba(128,128,128,.45)';
    const X = x => Math.round((x + W / 2) * k), Y = y => Math.round((y + H / 2) * k);
    for (let c = 0; c <= doc.cols; c++) actx.fillRect(X(-w / 2 + c * g.step) - (c === doc.cols ? t : 0), Y(-h / 2), t, Y(h / 2) - Y(-h / 2));
    for (let r = 0; r <= doc.rows; r++) actx.fillRect(X(-w / 2), Y(-h / 2 + r * g.step) - (r === doc.rows ? t : 0), X(w / 2) - X(-w / 2), t);
    actx.restore();
  }
  if (prefs.guides && !isPixel() && g.step * k > 4) {
    actx.fillStyle = isDark(doc.paper) ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.16)';
    actx.beginPath();
    const r = 1 / k;
    for (const p of region || g.pts) actx.rect(p.x - r, p.y - r, r * 2, r * 2);
    actx.fill();
  }
  if (live && !region) paintQuick(actx); else paintLayers(actx, region);
  actx.restore();
}
function snapshotArt() { shadow = doc.layers.map(l => new Map(l.dots)); }
function rebuildArt() {
  artScale = wantedScale(); artKey = keyOfArt();
  art.width = Math.max(1, Math.round(doc.sheetW * artScale)); art.height = Math.max(1, Math.round(doc.sheetH * artScale));
  paintArt(); snapshotArt();
}
function updateArt() {
  if (keyOfArt() !== artKey) return rebuildArt();
  const changedCells = new Set(); let biggest = 1, gooey = false;
  doc.layers.forEach((l, i) => {
    const old = shadow[i];
    const note = (key, a, b) => { changedCells.add(key); for (const d of [a, b]) if (d) { biggest = Math.max(biggest, d.scale * Math.max(d.aspect, 1 / d.aspect)); gooey ||= d.gooey > 0; } };
    l.dots.forEach((d, key) => { const o = old.get(key); if (o !== d) { note(key, d, o); old.set(key, d); } });
    if (old.size !== l.dots.size) old.forEach((o, key) => { if (!l.dots.has(key)) { note(key, o); old.delete(key); } });
  });
  if (!changedCells.size) return;
  if (changedCells.size > doc.cols * doc.rows * .2) return rebuildArt();
  const g = grid(), tiles = new Map(), size = g.step * 8;
  for (const key of changedCells) {
    const i = key.indexOf(','), p = at(+key.slice(0, i), +key.slice(i + 1));
    if (!p) continue;
    const t = Math.floor(p.x / size) + ':' + Math.floor(p.y / size), box = tiles.get(t);
    if (box) { box[0] = Math.min(box[0], p.x); box[1] = Math.min(box[1], p.y); box[2] = Math.max(box[2], p.x); box[3] = Math.max(box[3], p.y); }
    else tiles.set(t, [p.x, p.y, p.x, p.y]);
  }
  const link = gooey ? Math.max(g.sx, g.sy, g.step) * 1.15 : 0;
  const pad = isPixel() ? g.step * .5 + 1 / artScale : g.step * .7 * biggest + link + 2 / artScale;
  const k = artScale, W = doc.sheetW, H = doc.sheetH;
  for (const [x0, y0, x1, y1] of tiles.values()) {
    const rx = Math.floor((x0 - pad + W / 2) * k), ry = Math.floor((y0 - pad + H / 2) * k);
    const rect = [rx, ry, Math.ceil((x1 + pad + W / 2) * k) - rx, Math.ceil((y1 + pad + H / 2) * k) - ry];
    const more = pad * 2 + link, region = [];
    near((x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + more * 1.5, p => {
      if (p.x >= x0 - more && p.x <= x1 + more && p.y >= y0 - more && p.y <= y1 + more) region.push(p);
    });
    region.sort((a, b) => a.r - b.r || a.c - b.c);
    paintArt(region, rect);
  }
}
function resize() {
  const dpr = window.devicePixelRatio || 1;
  vw = stage.clientWidth; vh = stage.clientHeight;
  canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
  draw();
}
function fit() {
  const side = vw > 600 ? 64 : 48;
  view.zoom = clamp(Math.min((vw - side * 2) / doc.sheetW, (vh - 32) / doc.sheetH), .05, 4);
  view.x = view.y = view.angle = 0; badges(); renderView();
}
function badges() { $('#zoom-label').textContent = Math.round(view.zoom * 100) + '%'; }
function draw() {
  pending = false;
  const dpr = window.devicePixelRatio || 1, { sheetW: W, sheetH: H } = doc, z = view.zoom;
  if (!artKey) rebuildArt(); else if (stale) updateArt();
  stale = false;
  // dopo uno zoom si ridisegna nitido, a dita ferme
  clearTimeout(sharpT);
  const want = wantedScale();
  if (!live && Math.abs(want / artScale - 1) > .2) sharpT = setTimeout(() => { if (busy() || pointers.size) return renderView(); rebuildArt(); renderView(); }, 180);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh);
  ctx.translate(vw / 2 + view.x, vh / 2 + view.y); ctx.rotate(view.angle * Math.PI / 180); ctx.scale(z, z);
  ctx.save(); if (!live) { ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 24 * dpr; ctx.shadowOffsetY = 8 * dpr; }
  ctx.fillStyle = doc.paper; ctx.fillRect(-W / 2, -H / 2, W, H); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W, H); ctx.clip();
  ctx.imageSmoothingEnabled = !(isPixel() && z * dpr > artScale);
  ctx.drawImage(art, -W / 2, -H / 2, W, H);
  const g = grid();
  ctx.strokeStyle = accent; ctx.lineWidth = 1.5 / z;
  if (ui.mirrorX || ui.mirrorY) {
    ctx.save(); ctx.rotate(doc.gridAngle * Math.PI / 180); ctx.globalAlpha = .6; ctx.beginPath();
    const L = Math.max(W, H);
    if (ui.mirrorX) { ctx.moveTo(0, -L); ctx.lineTo(0, L); }
    if (ui.mirrorY) { ctx.moveTo(-L, 0); ctx.lineTo(L, 0); }
    ctx.stroke(); ctx.restore();
  }
  if (stamp && hover) {
    ctx.globalAlpha = .55;
    for (const [dc, dr, cfg] of stamp.cells) { const p = at(hover.c + dc, hover.r + dr); if (p) paintDot(ctx, p.x, p.y, dotSpec(cfg, p, g.step), cfg.color); }
    ctx.globalAlpha = 1;
  } else if (hover && (ui.tool === 'brush' || ui.tool === 'erase' || ui.tool === 'pixel')) {
    if (isPixel()) { const n = pixelN(), o = Math.floor((n - 1) / 2) + .5; ctx.strokeRect(hover.x - o * g.step, hover.y - o * g.step, n * g.step, n * g.step); }
    else { ctx.beginPath(); ctx.arc(hover.x, hover.y, ui.tool === 'pixel' ? g.step * .5 : brushPx(), 0, 7); ctx.stroke(); }
  }
  if (selection) {
    const [c0, r0, c1, r1] = bounds(selection);
    ctx.setLineDash([6 / z, 4 / z]);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (r === r0 || r === r1 || c === c0 || c === c1) { const p = at(c, r); if (p) ctx.strokeRect(p.x - g.step / 2, p.y - g.step / 2, g.step, g.step); }
    ctx.setLineDash([]);
  }
  ctx.restore();
}
function toSheet(e) {
  const b = canvas.getBoundingClientRect();
  const x = (e.clientX - b.left - vw / 2 - view.x) / view.zoom, y = (e.clientY - b.top - vh / 2 - view.y) / view.zoom;
  const a = -view.angle * Math.PI / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
}

/* ---------- Cronologia ---------- */
const snap = () => ({ activeId: doc.activeId, layers: doc.layers.map(l => ({ ...l, dots: new Map(l.dots) })) });
function commit(before) {
  history.push(before);
  const weight = h => h.layers.reduce((n, l) => n + l.dots.size, 0);
  let total = history.reduce((n, h) => n + weight(h), 0);
  while (history.length > 10 && (history.length > 80 || total > 500000)) total -= weight(history.shift());
  future = []; changed();
}
const gridSnap = () => ({ ...snap(), topology: doc.topology, gapX: doc.gapX, gapY: doc.gapY, gridAngle: doc.gridAngle, gridScale: doc.gridScale });
function edit(fn) { const before = snap(); fn(); commit(before); }
function travel(from, to, label) {
  if (!from.length || busy()) return;
  const s = from.pop();
  to.push(s.topology ? gridSnap() : snap()); Object.assign(doc, s); selection = null;
  if (s.topology) invalidateGrid();
  changed(); renderPanel(); toast(label);
}
const undo = () => travel(history, future, 'Annullato');
const redo = () => travel(future, history, 'Ripetuto');
function changed() {
  $('#btn-undo').disabled = !history.length; $('#btn-redo').disabled = !future.length;
  render(); contextBar(); scheduleSave();
}
const layer = () => doc.layers.find(l => l.id === doc.activeId) || doc.layers[0];
function canDraw() {
  if (baseOn() && !layer().over) { toast('Questo livello è sotto gli effetti'); return false; }
  if (layer().visible) return true;
  toast('Livello nascosto'); return false;
}

/* ---------- Strumenti ---------- */
const brushPx = () => Math.max(.55, ui.size) * grid().step;
const pixelN = () => ui.tool === 'pixel' ? 1 : Math.max(1, Math.floor(ui.size));
function setDot(map, p, cfg, erase) {
  for (const q of mirrored(p)) { const k = q.c + ',' + q.r; erase ? map.delete(k) : map.set(k, cfg); }
}
let cfgCache = new Map();
function brushAt(pressure) {
  const k = prefs.pressure ? Math.round((.45 + .55 * pressure) * 20) / 20 : 1;
  let c = cfgCache.get(k);
  if (!c) cfgCache.set(k, c = { ...ui.brush, scale: +(ui.brush.scale * k).toFixed(3) });
  return c;
}
function stroke(a, b, pressure) {
  const dots = layer().dots, g = grid();
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (g.step * .4)));
  for (let i = 0; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
    if (isPixel()) {
      const n = pixelN(), o = Math.floor((n - 1) / 2), c = Math.round(x / g.step + (doc.cols - 1) / 2) - o, r = Math.round(y / g.step + (doc.rows - 1) / 2) - o;
      const cfg = brushAt(1), erase = ui.tool === 'erase' || (ui.tool === 'pixel' && drag.removing);
      for (let dr = 0; dr < n; dr++) for (let dc = 0; dc < n; dc++) { const p = at(c + dc, r + dr); if (p) setDot(dots, p, cfg, erase); }
    } else if (ui.tool === 'pixel') { const p = nearest(x, y); if (p) setDot(dots, p, brushAt(pressure), drag.removing); }
    else near(x, y, brushPx(), p => setDot(dots, p, brushAt(pressure), ui.tool === 'erase'));
  }
}
function shapeCells(tool, a, b) {
  const out = [], seen = new Set(), add = (c, r) => { const p = at(c, r); if (p && !seen.has(p)) { seen.add(p); out.push(p); } };
  if (tool === 'line') {
    const n = Math.max(Math.abs(b.c - a.c), Math.abs(b.r - a.r), 1);
    for (let i = 0; i <= n; i++) add(Math.round(a.c + (b.c - a.c) * i / n), Math.round(a.r + (b.r - a.r) * i / n));
    return out;
  }
  const [c0, r0, c1, r1] = bounds({ c0: a.c, r0: a.r, c1: b.c, r1: b.r });
  const cx = (c0 + c1) / 2, cy = (r0 + r1) / 2, rx = (c1 - c0) / 2 + .4, ry = (r1 - r0) / 2 + .4;
  const inside = (c, r) => c >= c0 && c <= c1 && r >= r0 && r <= r1 && (tool === 'rect' || ((c - cx) / rx) ** 2 + ((r - cy) / ry) ** 2 <= 1);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++)
    if (inside(c, r) && (ui.shapeFill || !inside(c - 1, r) || !inside(c + 1, r) || !inside(c, r - 1) || !inside(c, r + 1))) add(c, r);
  return out;
}
function neighbours(p) {
  const g = grid(), out = [];
  if (isPixel() || doc.topology === 'ortho' || doc.topology === 'radial') {
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dc, dr]) => {
      const q = at(doc.topology === 'radial' ? (p.c + dc + doc.cols) % doc.cols : p.c + dc, p.r + dr); if (q) out.push(q);
    });
  } else near(p.x, p.y, Math.hypot(g.sx * .5, g.sy) * 1.02, q => q !== p && out.push(q));
  return out;
}
function flood(start) {
  const dots = layer().dots, sig = p => { const d = dots.get(p.c + ',' + p.r); return d ? d.color + (isPixel() ? '' : d.shape) : ''; };
  const target = sig(start), seen = new Set([start]), todo = [start], cells = [];
  while (todo.length) {
    const p = todo.pop(); cells.push(p);
    for (const q of neighbours(p)) if (!seen.has(q) && sig(q) === target) { seen.add(q); todo.push(q); }
  }
  const cfg = { ...ui.brush };
  cells.forEach(p => setDot(dots, p, cfg));
}
const bounds = s => [Math.min(s.c0, s.c1), Math.min(s.r0, s.r1), Math.max(s.c0, s.c1), Math.max(s.r0, s.r1)];
const inSel = p => { const [c0, r0, c1, r1] = bounds(selection); return p.c >= c0 && p.c <= c1 && p.r >= r0 && p.r <= r1; };
function selCells() {
  const [c0, r0, c1, r1] = bounds(selection), out = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const d = layer().dots.get(c + ',' + r); if (d) out.push([c - c0, r - r0, d]); }
  return { cells: out, w: c1 - c0, h: r1 - r0 };
}
function clearSel() { const [c0, r0, c1, r1] = bounds(selection); for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) layer().dots.delete(c + ',' + r); }
function put(cells, c, r) { for (const [dc, dr, cfg] of cells) if (at(c + dc, r + dr)) layer().dots.set((c + dc) + ',' + (r + dr), cfg); }
function selAction(name) {
  if (name === 'close') { selection = null; return changed(); }
  const s = selCells(), [c0, r0] = bounds(selection);
  if (name === 'copy') { clip = s; toast('Copiato'); return contextBar(); }
  if (name === 'paste' || name === 'dup') {
    const src = name === 'dup' ? s : clip;
    if (!src?.cells.length) return;
    stamp = { ...src, once: true }; hover = at(c0, r0); selection = null; toast('Tocca dove metterlo'); return changed();
  }
  if (!canDraw()) return;
  edit(() => {
    if (name === 'del') clearSel();
    if (name === 'fill') { const cfg = { ...ui.brush }, [a, b, c, d] = bounds(selection); for (let r = b; r <= d; r++) for (let x = a; x <= c; x++) layer().dots.set(x + ',' + r, cfg); }
    if (name === 'flipx' || name === 'flipy') { clearSel(); put(s.cells.map(([x, y, d]) => [name === 'flipx' ? s.w - x : x, name === 'flipy' ? s.h - y : y, d]), c0, r0); }
  });
  renderPanel();
}
function contextBar() {
  const bar = $('#context'); bar.replaceChildren();
  const b = (label, fn, cls = '') => bar.append(el('button', { class: 'btn ' + cls, onclick: fn }, label));
  if (stamp) b('Fine', () => { stamp = null; hover = null; changed(); });
  else if (selection && !drag) {
    b('Copia', () => selAction('copy')); if (clip) b('Incolla', () => selAction('paste'));
    b('Duplica', () => selAction('dup')); b('Specchia ↔', () => selAction('flipx')); b('Specchia ↕', () => selAction('flipy'));
    b('Riempi', () => selAction('fill')); b('Elimina', () => selAction('del'), 'danger'); b('Chiudi', () => selAction('close'));
  } else if (ui.tool === 'select' && clip && !drag) b('Incolla', () => { stamp = { ...clip, once: true }; hover = at(0, 0); changed(); });
  else if (ui.tool === 'rect' || ui.tool === 'ellipse') {
    b('Contorno', () => { ui.shapeFill = false; saveUI(); contextBar(); }, ui.shapeFill ? '' : 'on');
    b('Pieno', () => { ui.shapeFill = true; saveUI(); contextBar(); }, ui.shapeFill ? 'on' : '');
  }
  bar.hidden = !bar.children.length;
}
function setTool(t) {
  if (t === 'text') return textSheet();
  ui.tool = t; stamp = null; hover = null;
  if (t !== 'select') selection = null;
  document.querySelectorAll('#tools button').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  canvas.style.cursor = t === 'hand' ? 'grab' : 'crosshair';
  contextBar(); render(); saveUI();
}
TOOLS.forEach(([id, label]) => $('#tools').append(el('button', { 'data-tool': id, 'aria-label': label, title: label, html: `<span class="ic">${icon(id)}</span>`, onclick: () => setTool(id) })));

/* ---------- Tocco, Pencil e gesti ---------- */
const pointers = new Map();
let drag = null, gesture = null, penSeen = store.get('penSeen', false), spaceDown = false;
const busy = () => !!drag;
const pressureOf = e => e.pointerType === 'pen' && e.pressure > 0 ? clamp(e.pressure * 1.6, 0, 1) : 1;

function startGesture() {
  const [a, b] = [...pointers.values()];
  gesture.base = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), a: Math.atan2(b.y - a.y, b.x - a.x), v: { ...view }, lastA: 0, turning: false };
}
function cancelDrag() {
  if (!drag) return;
  if (drag.before) Object.assign(doc, drag.before);
  if (drag.mode === 'select') selection = drag.prevSel;
  drag = null; render();
}
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (e.pointerType === 'pen' && !penSeen) {
    penSeen = true; store.set('penSeen', true); prefs.pencilOnly = true; savePrefs(); toast('Pencil: le dita ora muovono il foglio');
  }
  if (e.pointerType === 'touch' && drag?.type === 'pen') return; // palmo appoggiato
  if (e.pointerType === 'pen' && pointers.size) { pointers.clear(); gesture = null; cancelDrag(); }
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, type: e.pointerType });
  if (pointers.size === 1) gesture = { t: performance.now(), max: 1, moved: false, base: null };
  if (pointers.size >= 2) {
    if (drag && performance.now() - gesture.t < 250) cancelDrag(); else if (drag) finishDrag();
    gesture.max = Math.max(gesture.max, pointers.size);
    startGesture(); return;
  }
  const sp = toSheet(e);
  const fingerPans = prefs.pencilOnly && e.pointerType === 'touch';
  if (ui.tool === 'hand' || e.button === 1 || spaceDown || fingerPans) {
    drag = { mode: 'pan', x: e.clientX - view.x, y: e.clientY - view.y }; return;
  }
  const p = nearest(sp.x, sp.y);
  const base = { type: e.pointerType, last: sp, start: p };
  if (stamp) { drag = { ...base, mode: 'stamp' }; hover = p; return render(); }
  if (ui.tool === 'select') {
    if (!p) { selection = null; return changed(); }
    if (selection && inSel(p)) {
      if (!canDraw()) return;
      const [c0, r0] = bounds(selection), s = selCells();
      drag = { ...base, mode: 'move', before: snap(), sel: { ...selection }, cells: s.cells, c0, r0, w: s.w, h: s.h };
    } else { drag = { ...base, mode: 'select', prevSel: selection }; selection = { c0: p.c, r0: p.r, c1: p.c, r1: p.r }; }
    contextBar(); return render();
  }
  if (ui.tool === 'pick') {
    const d = p && [...doc.layers].reverse().filter(l => l.visible).map(l => l.dots.get(p.c + ',' + p.r)).find(Boolean);
    if (d) { ui.brush = { ...d }; brushChanged(); renderPanel(); toast('Punto preso'); }
    return;
  }
  if (!canDraw()) return;
  if (autoAll) { autoAll = false; renderPanel(); }   // si torna a disegnare: la nuova forma vale per i nuovi punti
  drag = { ...base, mode: 'draw', before: snap(), dirty: false };
  cfgCache = new Map();
  if (ui.tool === 'fill') { if (p) { flood(p); drag.dirty = true; } }
  else if (ui.tool === 'line' || ui.tool === 'rect' || ui.tool === 'ellipse') { drag.mode = 'shape'; drag.end = p; previewShape(); }
  else {
    drag.removing = ui.tool === 'pixel' && p && layer().dots.has(p.c + ',' + p.r) && layer().dots.get(p.c + ',' + p.r).color === ui.brush.color && (isPixel() || layer().dots.get(p.c + ',' + p.r).shape === ui.brush.shape);
    stroke(sp, sp, pressureOf(e)); drag.dirty = true; hover = null;
  }
  render();
});
function previewShape() {
  const before = drag.before.layers.find(l => l.id === doc.activeId), l = layer();
  l.dots = new Map(before.dots); drag.dirty = false;
  if (!drag.start || !drag.end) return;
  const cfg = { ...ui.brush };
  shapeCells(ui.tool, drag.start, drag.end).forEach(p => setDot(l.dots, p, cfg));
  drag.dirty = true;
}
canvas.addEventListener('pointermove', e => {
  const me = pointers.get(e.pointerId);
  if (me) { me.x = e.clientX; me.y = e.clientY; if (gesture && Math.hypot(me.x - me.x0, me.y - me.y0) > 12) gesture.moved = true; }
  if (pointers.size >= 2 && gesture?.base) {
    if (!gesture.moved) return;
    const [a, b] = [...pointers.values()], B = gesture.base, box = canvas.getBoundingClientRect();
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    let da = Math.atan2(b.y - a.y, b.x - a.x) - B.a;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > .14) B.turning = true;
    let deg = B.v.angle + (B.turning ? da * 180 / Math.PI : 0);
    const snapTo = Math.round(deg / 90) * 90; if (Math.abs(deg - snapTo) < 5) deg = snapTo;
    const zoom = clamp(B.v.zoom * Math.hypot(b.x - a.x, b.y - a.y) / Math.max(10, B.d), .05, 8);
    // il punto sotto le dita resta sotto le dita
    const k = zoom / B.v.zoom, rot = (deg - B.v.angle) * Math.PI / 180;
    const ox = B.cx - box.left - vw / 2 - B.v.x, oy = B.cy - box.top - vh / 2 - B.v.y;
    view.zoom = zoom; view.angle = deg;
    view.x = cx - box.left - vw / 2 - k * (ox * Math.cos(rot) - oy * Math.sin(rot));
    view.y = cy - box.top - vh / 2 - k * (ox * Math.sin(rot) + oy * Math.cos(rot));
    badges(); return renderView();
  }
  if (drag?.mode === 'pan' && me) { view.x = e.clientX - drag.x; view.y = e.clientY - drag.y; return renderView(); }
  const sp = toSheet(e);
  if (!drag || !me) { if (e.pointerType !== 'touch') { hover = nearest(sp.x, sp.y); renderView(); } return; }
  const p = nearest(sp.x, sp.y);
  if (drag.mode === 'stamp') hover = p;
  else if (drag.mode === 'select' && p) { selection.c1 = p.c; selection.r1 = p.r; }
  else if (drag.mode === 'move' && p && drag.start) {
    const dc = p.c - drag.start.c, dr = p.r - drag.start.r, l = layer();
    l.dots = new Map(drag.before.layers.find(x => x.id === doc.activeId).dots);
    selection = { ...drag.sel }; clearSel(); put(drag.cells, drag.c0 + dc, drag.r0 + dr);
    selection = { c0: drag.c0 + dc, r0: drag.r0 + dr, c1: drag.c0 + dc + drag.w, r1: drag.r0 + dr + drag.h };
    drag.dirty = !!(dc || dr);
  } else if (drag.mode === 'shape') { drag.end = p || drag.end; previewShape(); }
  else if (drag.mode === 'draw' && ui.tool !== 'fill') {
    const list = e.getCoalescedEvents?.();
    for (const ev of list?.length ? list : [e]) { const q = toSheet(ev); stroke(drag.last, q, pressureOf(ev)); drag.last = q; }
  }
  render();
});
function finishDrag() {
  const d = drag; drag = null;
  if (!d) return;
  if (d.mode === 'stamp') {
    if (hover && canDraw()) edit(() => put(stamp.cells, hover.c, hover.r));
    if (stamp?.once) { selection = { c0: hover?.c ?? 0, r0: hover?.r ?? 0, c1: (hover?.c ?? 0) + stamp.w, r1: (hover?.r ?? 0) + stamp.h }; stamp = null; }
    hover = null;
  } else if (d.before && d.dirty) { commit(d.before); if (ui.tab === 'layers') renderPanel(); }
  contextBar(); render();
}
function endPointer(e) {
  if (!pointers.delete(e.pointerId)) return;
  if (e.type === 'pointercancel') { cancelDrag(); if (gesture) gesture.moved = true; }
  else if (!pointers.size) finishDrag();
  if (!pointers.size && gesture) {
    if (!gesture.moved && gesture.max > 1 && performance.now() - gesture.t < 350) {
      if (gesture.max === 2) undo(); else if (gesture.max === 3) redo(); else toggleFocus();
    }
    gesture = null;
  }
  if (e.pointerType === 'touch' && !pointers.size && !stamp) { hover = null; render(); }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => { if (!pointers.size && !stamp) { hover = null; render(); } });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * .005), .05, 8);
  else { view.x -= e.deltaX; view.y -= e.deltaY; }
  badges(); renderView();
}, { passive: false });
['gesturestart', 'gesturechange', 'contextmenu'].forEach(t => document.addEventListener(t, e => e.preventDefault()));

/* ---------- Componenti UI ---------- */
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }
const sec = (title, ...kids) => el('div', { class: 'sec' }, title && el('h3', {}, title), ...kids);
const chips = (options, current, onPick) => el('div', { class: 'chips' }, options.map(([v, label]) =>
  el('button', { class: 'chip' + (v === current ? ' on' : ''), onclick: () => onPick(v) }, label)));
function slider(label, value, min, max, step, fmt, onInput, onEnd, cls) {
  const out = el('b', {}, fmt(value));
  const range = el('input', { type: 'range', min, max, step, value, class: cls, 'aria-label': label,
    oninput: e => { const v = +e.target.value; out.textContent = fmt(v); onInput(v); }, onchange: () => onEnd?.() });
  typeable(out, () => ({ value: +range.value, min, max, step, fmt }), v => { range.value = v; range.dispatchEvent(new Event('input', { bubbles: true })); range.dispatchEvent(new Event('change', { bubbles: true })); });
  return el('div', { class: 'slider' }, el('div', {}, el('span', {}, label), out), range);
}
// Doppio tocco sul numero: lo si scrive com'è mostrato; si sceglie il valore del cursore più vicino
function typeable(out, info, apply) {
  let last = 0;
  out.classList.add('num');
  out.addEventListener('pointerup', e => {
    const t = e.timeStamp; if (t - last > 450) { last = t; return; }
    last = 0;
    const { value, min, max, step, fmt } = info(), read = s => parseFloat(String(s).replace(',', '.').replace('−', '-'));
    const field = el('input', { type: 'text', inputmode: min < 0 ? 'text' : 'decimal', value: String(read(fmt(value))), class: 'numfield', 'aria-label': 'Valore' });
    let done = false;
    const close = ok => {
      if (done) return; done = true;
      const n = read(field.value); field.replaceWith(out);
      if (!ok || Number.isNaN(n) || field.value === field.defaultValue) return;
      let best = value, gap = Infinity;
      for (let i = 0, v = min; v <= max + step / 2; v = min + ++i * step) { const d = Math.abs(read(fmt(+v.toFixed(4))) - n); if (d < gap) { gap = d; best = +v.toFixed(4); } }
      apply(best);
    };
    field.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') close(true); if (e.key === 'Escape') close(false); };
    field.onblur = () => close(true);
    out.replaceWith(field); field.focus(); field.select();
  });
}
const toggle = (label, on, fn) => el('div', { class: 'row' }, el('span', {}, label), el('button', {
  class: 'sw', role: 'switch', 'aria-checked': String(!!on), 'aria-label': label,
  onclick: e => { const v = e.currentTarget.getAttribute('aria-checked') !== 'true'; e.currentTarget.setAttribute('aria-checked', String(v)); fn(v); } }));
const swatches = (colors, current, onPick, custom) => el('div', { class: 'swatches' },
  colors.map(c => el('button', { style: `background:${c}`, class: c.toLowerCase() === current.toLowerCase() ? 'on' : '', 'aria-label': c, onclick: () => onPick(c) })),
  el('button', { class: 'plus', 'aria-label': 'Colore libero', onclick: custom }, '+'));
const actions = (...b) => el('div', { class: 'actions' }, ...b);
const button = (label, fn, cls = '') => el('button', { class: 'btn ' + cls, onclick: fn }, label);
let onClose = null;
function openSheet(title, ...content) {
  $('#sheet').replaceChildren(el('h2', {}, title), ...content.filter(Boolean)); $('#overlay').hidden = false;
}
function closeSheet() { $('#overlay').hidden = true; $('#sheet').replaceChildren(); const f = onClose; onClose = null; f?.(); }
$('#overlay').addEventListener('click', e => { if (e.target.id === 'overlay') closeSheet(); });

/* Colore libero: cursori + #RRGGBB, senza selettore di sistema */
function colorSheet(title, start, done) {
  const toHsl = h => { const v = parseInt(h.slice(1), 16), r = (v >> 16) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
    const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; let hh = 0;
    if (d) hh = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [Math.round(hh * 60), Math.round(d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0), Math.round(l * 100)]; };
  const toHex = ([h, s, l]) => { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l);
    return '#' + [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join(''); };
  let hsl = toHsl(start), hex = start;
  const preview = el('div', { style: `height:64px;border-radius:24px;border:1px solid var(--line);background:${hex}` });
  const field = el('input', { type: 'text', value: hex, maxlength: 7, 'aria-label': 'Codice colore', autocapitalize: 'off', spellcheck: 'false' });
  const box = el('div', { class: 'sec' });
  const set = h => { hex = h; preview.style.background = h; field.value = h; };
  const build = () => box.replaceChildren(...[['Tinta', 360, 'hue'], ['Intensità', 100], ['Luminosità', 100]].map(([label, max, cls], i) =>
    slider(label, hsl[i], 0, max, 1, v => String(v), v => { hsl[i] = v; set(toHex(hsl)); }, null, cls)));
  field.onchange = () => { let v = field.value.trim(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) { hsl = toHsl(v); set(v); build(); } else field.value = hex; };
  build();
  openSheet(title, preview, box, field, actions(button('Annulla', closeSheet), button('Applica', () => { closeSheet(); done(hex); }, 'primary')));
}

/* ---------- Pennello ---------- */
const INKS = ['#141413', '#F5F2EB', '#E5A93B', '#D94E34', '#C2477F', '#2B6CB0', '#2F855A', '#8B5E3C'];
function saveUI() { store.set('ui', ui); }
function brushChanged() { cfgCache = new Map(); syncVsliders(); drawPreview(); saveUI(); render(); }
let globalBefore = null, autoAll = false;    // autoAll: appena cambiata la forma, forma e misure seguono tutto il disegno
/* Quadretti <-> forme: le caselle restano dove sono, cambia solo cosa c'è dentro */
const fitSide = () => Math.min(Math.max(40, doc.sheetW - doc.margin * 2) / doc.cols, Math.max(40, doc.sheetH - doc.margin * 2) / doc.rows);
function squaresToShape(shape) {
  const before = gridSnap(), side = fitSide() * doc.gridScale;
  const bx = Math.max(40, doc.sheetW - doc.margin * 2) / (doc.cols - 1), by = Math.max(40, doc.sheetH - doc.margin * 2) / (doc.rows - 1), min = Math.min(bx, by);
  Object.assign(doc, { topology: 'ortho', gapX: min / bx, gapY: min / by, gridAngle: 0, gridScale: side / min });
  const look = { shape, scale: shape === 'star' ? 1.15 : 1, rotation: 0, aspect: 1, collapse: 0, gooey: 0, mix: 0, jitter: 0, spin: 0 };
  if (shape === 'star') look.points = 5;
  const remap = new Map();
  for (const l of doc.layers) l.dots.forEach((d, key) => { let n = remap.get(d); if (!n) remap.set(d, n = { ...d, ...look }); l.dots.set(key, n); });
  Object.assign(ui.brush, look); ui.size = 1;          // la punta resta di una casella, come coi quadretti
  autoAll = true; invalidateGrid(); commit(before); brushChanged(); renderPanel(); contextBar();
}
// Vale solo se le caselle sono quadrate e dritte: allora tornare ai quadretti non sposta niente
function squareCells() { const g = grid(); return doc.topology === 'ortho' && !doc.gridAngle && Math.abs(g.sx - g.sy) < .01; }
function backToSquares() {
  const before = gridSnap(), k = grid().sx / fitSide();
  Object.assign(doc, { topology: 'pixel', gridScale: k });
  autoAll = false; invalidateGrid(); commit(before); renderPanel(); contextBar();
}
function setParam(k, v) {
  ui.brush[k] = v;
  if (ui.scopeAll || (autoAll && k !== 'color')) {
    globalBefore ||= snap();
    const remap = new Map();
    for (const l of doc.layers) l.dots.forEach((d, key) => {
      let n = remap.get(d); if (!n) remap.set(d, n = { ...d, [k]: v, ...(k === 'svgPath' ? { svgBox: ui.brush.svgBox } : {}) });
      l.dots.set(key, n);
    });
  }
  brushChanged();
}
function endParam() { if (globalBefore) { commit(globalBefore); globalBefore = null; } }
function setColor(c) {
  setParam('color', c); endParam();
  if (!INKS.includes(c)) { recent = [c, ...recent.filter(x => x !== c)].slice(0, 6); store.set('recent', recent); }
  renderPanel();
}
let preview = null;
function drawPreview() {
  if (!preview?.isConnected) return;
  const c = preview.getContext('2d');
  c.clearRect(0, 0, 192, 192); c.fillStyle = doc.paper; c.fillRect(0, 0, 192, 192);
  paintDot(c, 96, 96, dotSpec(ui.brush, { c: 1, r: 1 }, 150), ui.brush.color);
}
function thumb(cfg) {
  const t = el('canvas', { width: 80, height: 80 }), c = t.getContext('2d');
  c.fillStyle = doc.paper; c.fillRect(0, 0, 80, 80);
  paintDot(c, 40, 40, dotSpec({ ...cfg, jitter: 0, mix: 0, spin: 0 }, { c: 0, r: 0 }, 70), cfg.color);
  return t;
}
function shapeIcon(s) {
  if (s === 'svg') return '<span style="font-size:11px;font-weight:600">SVG</span>';
  return `<svg viewBox="-14 -14 28 28"><path d="${Geo.path(s, 10, 0, 5)}"/></svg>`;
}
function paneDot() {
  const b = ui.brush, pct = v => v + '%';
  const p = (label, key, min, max, fmt, mul = 1) => slider(label, Math.round(b[key] * mul), min, max, 1, fmt, v => setParam(key, v / mul), endParam);
  preview = el('canvas', { width: 192, height: 192, style: 'width:96px;height:96px;border-radius:24px;align-self:center;flex:none;border:1px solid var(--line)' });
  const px = isPixel(), current = px ? 'square' : b.shape;
  return [
    !px && preview,
    !px && el('div', { class: 'rows' }, toggle('Cambia tutto il disegno', ui.scopeAll || autoAll, v => { ui.scopeAll = v; autoAll = false; saveUI(); })),
    sec('Forma', el('div', { class: 'shapes' }, Geo.SHAPES.filter(s => !px || s !== 'svg').map(s => el('button', { class: current === s ? 'on' : '', 'aria-label': s, html: shapeIcon(s), onclick: () => {
      if (px) { if (s !== 'square') squaresToShape(s); return; }
      if (s === 'svg') return svgSheet();
      setParam('shape', s); endParam(); renderPanel(); } }))),
      squareCells() && button('Torna ai quadretti', backToSquares, 'full')),
    sec('Colore', swatches([...INKS, ...recent], b.color, setColor, () => colorSheet('Colore punto', ui.brush.color, setColor))),
    px && el('div', { class: 'rows' }, toggle('Cambia tutto il disegno', ui.scopeAll, v => { ui.scopeAll = v; saveUI(); })),
    !isPixel() && sec('Misura', p('Grandezza', 'scale', 10, 180, pct, 100), p('Rotazione', 'rotation', -180, 180, v => v + '°'), p('Allungamento', 'aspect', 30, 200, v => (v / 100).toFixed(2), 100)),
    !isPixel() && sec('Effetti', p('Fusione liquida', 'gooey', 0, 100, pct), p('Stella / poligono', 'collapse', -100, 100, pct), p('Punte', 'points', 3, 12, String),
      p('Mix di forme', 'mix', 0, 100, pct), p('Grandezza casuale', 'jitter', 0, 100, pct), p('Rotazione casuale', 'spin', 0, 100, pct)),
    !isPixel() && sec('Pennelli', el('div', { class: 'list' }, library.map((item, i) => el('div', { class: 'item' }, thumb(item),
      el('button', { class: 'name', onclick: () => { ui.brush = cleanBrush(item); brushChanged(); renderPanel(); } }, item.name),
      el('button', { class: 'mini', 'aria-label': 'Elimina ' + item.name, onclick: () => { library.splice(i, 1); store.set('library', library); renderPanel(); } }, '×')))),
      button('Salva pennello', () => { library.push({ ...ui.brush, name: 'Pennello ' + (library.length + 1) }); store.set('library', library); renderPanel(); toast('Salvato'); }, 'full'))
  ];
}

/* ---------- Griglia e foglio ---------- */
function regrid() { invalidateGrid(); render(); scheduleSave(); }
function paneGrid() {
  const set = (k, v) => { doc[k] = v; regrid(); };
  const px = isPixel(), radial = doc.topology === 'radial';
  const type = v => {
    const before = doc.topology;
    doc.topology = v;
    if (v === 'pixel') { doc.margin = 0; doc.gridScale = 1; proportion(); }
    else if (before === 'pixel' && !doc.margin) doc.margin = 48;
    regrid(); renderPanel(); contextBar();
  };
  return [
    sec('Tipo', chips([['pixel', 'Pixel'], ['ortho', 'Punti'], ['brick', 'Sfalsata'], ['hex', 'Esagonale'], ['radial', 'Radiale']], doc.topology, type)),
    sec('Celle', ...['cols', 'rows'].map(k => slider(k === 'cols' ? 'Colonne' : 'Righe', doc[k], 6, 160, 1, String, v => set(k, v))),
      button(px ? 'Celle su tutto il foglio' : 'Proporziona al foglio', () => { proportion(); regrid(); renderPanel(); }, 'full')),
    sec('Scala', slider('Scala griglia', Math.round(doc.gridScale * 100), 20, 300, 1, v => v + '%', v => set('gridScale', v / 100)),
      button('Ingrandisci fino ai margini', fillSheet, 'full'),
      !px && !radial && button('Aggiungi celle fino ai margini', addCells, 'full'),
      !radial && button('Ritaglia foglio sulla griglia', cropSheet, 'full')),
    !px && !radial && button('Quadretti senza spazi', () => {   // stesse colonne e righe: il disegno resta tutto
      doc.topology = 'pixel'; doc.margin = 0; doc.gridScale = 1; regrid(); renderPanel(); contextBar();
    }, 'full'),
    !px && sec('Distanze', slider('Orizzontale', Math.round(doc.gapX * 100), 50, 200, 1, v => (v / 100).toFixed(2), v => set('gapX', v / 100)),
      slider('Verticale', Math.round(doc.gapY * 100), 50, 200, 1, v => (v / 100).toFixed(2), v => set('gapY', v / 100)),
      slider('Angolo', doc.gridAngle, -45, 45, 1, v => v + '°', v => set('gridAngle', v))),
    el('div', { class: 'rows' },
      toggle('Simmetria sinistra/destra', ui.mirrorX, v => { ui.mirrorX = v; saveUI(); renderView(); }),
      toggle('Simmetria sopra/sotto', ui.mirrorY, v => { ui.mirrorY = v; saveUI(); renderView(); }),
      toggle('Guide', prefs.guides, v => { prefs.guides = v; savePrefs(); render(); }))
  ];
}
// Ingombro della griglia, celle comprese
function extent() {
  const { pts, step } = grid();
  let w = 0, h = 0;
  for (const p of pts) { w = Math.max(w, Math.abs(p.x)); h = Math.max(h, Math.abs(p.y)); }
  return [w * 2 + step, h * 2 + step];
}
function fillSheet() {
  // due passate: la scala ingrandisce insieme celle e distanze, quindi l'aspetto non cambia
  for (let i = 0; i < 2; i++) {
    const [w, h] = extent();
    doc.gridScale = clamp(doc.gridScale * Math.min((doc.sheetW - doc.margin * 2) / w, (doc.sheetH - doc.margin * 2) / h), .1, 10);
    invalidateGrid();
  }
  regrid(); renderPanel();
}
function addCells() {
  const { sx, sy, step } = grid(), ky = doc.topology === 'hex' ? .866 : 1, k = doc.gridScale;
  const iw = doc.sheetW - doc.margin * 2, ih = doc.sheetH - doc.margin * 2;
  const cols = clamp(Math.floor((iw - step) / sx) + 1, 6, 160), rows = clamp(Math.floor((ih - step) / (sy * ky)) + 1, 6, 160);
  // le distanze sono relative al numero di celle: si ricalcolano per tenere lo stesso passo
  const bx = iw / (cols - 1), by = ih / (rows - 1), scale = step / Math.min(bx, by);
  doc.cols = cols; doc.rows = rows; doc.gridScale = scale; doc.gapX = sx / (bx * scale); doc.gapY = sy / (by * scale);
  regrid(); renderPanel();
}
function cropSheet() {
  const [w, h] = extent(), { sx, sy, step } = grid(), m = doc.margin;
  const W = clamp(Math.round(w + m * 2), 200, 4096), H = clamp(Math.round(h + m * 2), 200, 4096);
  const iw = Math.max(40, W - m * 2), ih = Math.max(40, H - m * 2);
  if (isPixel()) doc.gridScale = step / Math.min(iw / doc.cols, ih / doc.rows);
  else {
    const bx = iw / (doc.cols - 1), by = ih / (doc.rows - 1), scale = step / Math.min(bx, by);
    doc.gridScale = scale; doc.gapX = sx / (bx * scale); doc.gapY = sy / (by * scale);
  }
  doc.sheetW = W; doc.sheetH = H; regrid(); fit(); renderPanel();
}
function proportion() {
  const base = Math.max(doc.cols, doc.rows), ratio = doc.sheetH / doc.sheetW;
  if (ratio <= 1) { doc.cols = base; doc.rows = Math.max(6, Math.round(base * ratio)); }
  else { doc.rows = base; doc.cols = Math.max(6, Math.round(base / ratio)); }
}
function setSheetSize(w, h, adjust) {
  doc.sheetW = clamp(Math.round(w) || 1200, 200, 4096); doc.sheetH = clamp(Math.round(h) || 1200, 200, 4096);
  if (adjust) proportion();
  invalidateGrid(); fit(); renderPanel(); scheduleSave();
}
const PRESETS = [[1200, 1200, 'Quadrato'], [1080, 1350, '4:5'], [1080, 1920, 'Storia'], [1240, 1754, 'A4 vert.'], [1754, 1240, 'A4 orizz.'], [2048, 1536, 'iPad'], [1920, 1080, '16:9']];
const PAPERS = ['#F5F4F0', '#EAE5D9', '#FFF3B0', '#141413', '#132238'];
function paneSheet() {
  const paper = c => { doc.paper = c; render(); scheduleSave(); renderPanel(); };
  const field = (label, value, fn) => el('label', { class: 'sec', style: 'flex:1;min-width:0' }, el('h3', {}, label), el('input', { type: 'number', inputmode: 'numeric', value, onchange: e => fn(+e.target.value) }));
  return [
    sec('Formato', chips(PRESETS.map(([w, h, l]) => [w + 'x' + h, l]), doc.sheetW + 'x' + doc.sheetH, v => setSheetSize(...v.split('x').map(Number), true))),
    el('div', { class: 'actions' }, field('Larghezza', doc.sheetW, v => setSheetSize(v, doc.sheetH)), field('Altezza', doc.sheetH, v => setSheetSize(doc.sheetW, v))),
    button('Ruota foglio', () => { [doc.cols, doc.rows] = [doc.rows, doc.cols]; setSheetSize(doc.sheetH, doc.sheetW); }, 'full'),
    slider('Margine', doc.margin, 0, 200, 1, v => v + ' px', v => { doc.margin = v; regrid(); }),
    sec('Carta', swatches(PAPERS, doc.paper, paper, () => colorSheet('Colore carta', doc.paper, paper))),
    sec('Immagine di riferimento',
      button(underlay.img ? 'Cambia immagine' : 'Carica immagine', () => $('#f-img').click(), 'full'),
      underlay.img && slider('Opacità', Math.round(underlay.opacity * 100), 0, 100, 1, v => v + '%', v => { underlay.opacity = v / 100; render(); scheduleSave(); }),
      underlay.img && button('Trasforma in punti', halftoneSheet, 'full'),
      underlay.img && button('Togli immagine', () => { underlay = { img: null, src: '', opacity: .35 }; render(); renderPanel(); scheduleSave(); }, 'full danger'))
  ];
}
function loadUnderlay(src, opacity = .35) {
  return new Promise(res => {
    if (!src) { underlay = { img: null, src: '', opacity }; return res(); }
    const img = new Image();
    img.onload = () => { underlay = { img, src, opacity }; res(); };
    img.onerror = () => res();
    img.src = src;
  });
}
$('#f-img').onchange = e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = async () => {
    const s = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = el('canvas', { width: Math.round(img.width * s), height: Math.round(img.height * s) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    await loadUnderlay(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', .9));
    render(); renderPanel(); scheduleSave();
  };
  img.onerror = () => toast('Immagine non leggibile');
  img.src = url;
};
function halftoneSheet() {
  const o = { contrast: 100, threshold: 8, colors: false, invert: isDark(doc.paper) };
  const before = snap(); let applied = false;
  const off = el('canvas', { width: doc.sheetW, height: doc.sheetH }), c = off.getContext('2d', { willReadFrequently: true });
  const img = underlay.img, s = Math.min(off.width / img.width, off.height / img.height);
  c.drawImage(img, (off.width - img.width * s) / 2, (off.height - img.height * s) / 2, img.width * s, img.height * s);
  const data = c.getImageData(0, 0, off.width, off.height).data;
  const run = () => {
    const l = layer(), cache = new Map(); l.dots = new Map();
    for (const p of grid().pts) {
      const x = Math.round(p.x + off.width / 2), y = Math.round(p.y + off.height / 2);
      if (x < 0 || y < 0 || x >= off.width || y >= off.height) continue;
      const i = (y * off.width + x) * 4;
      if (data[i + 3] < 40) continue;
      let lum = (data[i] * .299 + data[i + 1] * .587 + data[i + 2] * .114) / 255;
      lum = clamp((lum - .5) * o.contrast / 100 + .5, 0, 1);
      const amount = o.invert ? lum : 1 - lum;
      if (amount * 100 < o.threshold) continue;
      const k = Math.round(amount * 20) / 20;
      const color = o.colors ? '#' + [0, 1, 2].map(j => Math.min(255, Math.round(data[i + j] / 32) * 32).toString(16).padStart(2, '0')).join('') : ui.brush.color;
      let cfg = cache.get(k + color);
      if (!cfg) cache.set(k + color, cfg = { ...ui.brush, color, scale: +(k * ui.brush.scale * 1.3).toFixed(3) });
      l.dots.set(p.c + ',' + p.r, cfg);
    }
    render();
  };
  openSheet('Trasforma in punti',
    slider('Contrasto', 100, 50, 250, 1, v => v + '%', v => { o.contrast = v; run(); }),
    slider('Soglia', 8, 0, 90, 1, v => v + '%', v => { o.threshold = v; run(); }),
    el('div', { class: 'rows' }, toggle('Colori dell’immagine', false, v => { o.colors = v; run(); }), toggle('Inverti', o.invert, v => { o.invert = v; run(); })),
    actions(button('Annulla', closeSheet), button('Applica', () => { applied = true; closeSheet(); }, 'primary')));
  onClose = () => { if (applied) commit(before); else { Object.assign(doc, before); render(); } renderPanel(); };
  run();
}

/* ---------- Livelli ---------- */
function paneLayers() {
  const l = layer(), i = doc.layers.indexOf(l);
  const act = fn => { edit(fn); renderPanel(); };
  const nextId = () => Math.max(0, ...doc.layers.map(x => +x.id || 0)) + 1;
  const add = dots => { if (doc.layers.length >= 8) return toast('Massimo 8 livelli'); act(() => { const id = nextId(); doc.layers.splice(i + 1, 0, { id, name: 'Livello ' + id, visible: true, opacity: 1, over: baseOn(), dots }); doc.activeId = id; }); };
  const move = d => { if (doc.layers[i + d]) act(() => { doc.layers.splice(i, 1); doc.layers.splice(i + d, 0, l); }); };
  return [
    base.img && sec('Effetti', el('div', { class: 'rows' },
      toggle('Mostra effetti', base.show, showBase),
      base.show && toggle('Livello sopra gli effetti', !!l.over, v => { layer().over = v; changed(); renderPanel(); })),
      button('Modifica nel Lab', () => lab.open(), 'full'),
      button('Togli effetti', () => { showBase(false); base = { img: null, src: '', show: false }; doc.layers.forEach(x => x.over = false); changed(); renderPanel(); }, 'full danger')),
    el('div', { class: 'list' }, [...doc.layers].reverse().map(x => el('div', { class: 'item' + (x === l ? ' on' : '') },
      el('button', { class: 'sw', role: 'switch', 'aria-checked': String(x.visible), 'aria-label': 'Mostra ' + x.name, onclick: () => { x.visible = !x.visible; changed(); renderPanel(); } }),
      el('button', { class: 'name', onclick: () => { doc.activeId = x.id; selection = null; changed(); renderPanel(); } }, x.name),
      el('span', { class: 'mini' }, baseOn() && !x.over ? 'sotto' : String(x.dots.size))))),
    button('Nuovo livello', () => add(new Map()), 'full'),
    slider('Opacità livello', Math.round(l.opacity * 100), 0, 100, 1, v => v + '%', v => { globalBefore ||= snap(); layer().opacity = v / 100; render(); }, () => { endParam(); renderPanel(); }),
    actions(button('Su', () => move(1)), button('Giù', () => move(-1))),
    actions(button('Duplica', () => add(new Map(l.dots))), button('Unisci sotto', () => { if (i) act(() => { l.dots.forEach((v, k) => doc.layers[i - 1].dots.set(k, v)); doc.layers.splice(i, 1); doc.activeId = doc.layers[i - 1].id; }); })),
    actions(button('Svuota', () => act(() => { layer().dots = new Map(); })), button('Elimina', () => { if (doc.layers.length > 1) act(() => { doc.layers.splice(i, 1); doc.activeId = doc.layers[Math.max(0, i - 1)].id; }); }, 'danger')),
    sec('Sposta disegno', actions(...[['←', -1, 0], ['↑', 0, -1], ['↓', 0, 1], ['→', 1, 0]].map(([t, dc, dr]) => button(t, () => act(() => {
      const m = new Map(); layer().dots.forEach((v, k) => { const [c, r] = k.split(',').map(Number); m.set((c + dc) + ',' + (r + dr), v); }); layer().dots = m; })))))
  ];
}
// Accende o spegne gli effetti e sceglie un livello su cui si possa disegnare
function showBase(on) {
  base.show = on; selection = stamp = null;
  if (on) {
    let top = [...doc.layers].reverse().find(l => l.over);
    if (!top) { const id = Math.max(0, ...doc.layers.map(x => +x.id || 0)) + 1; top = { id, name: 'Sopra', visible: true, opacity: 1, over: true, dots: new Map() }; doc.layers.push(top); }
    doc.activeId = top.id;
  } else {
    const under = [...doc.layers].reverse().find(l => !l.over);
    if (under) doc.activeId = under.id;
  }
  changed(); renderPanel();
}
function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function loadExtras(rec) {             // sfondo con effetti e stato del Lab di un disegno
  const b = rec?.base, src = typeof b?.src === 'string' && b.src.startsWith('data:image/') ? b.src : '';
  base = { img: src ? await loadImg(src) : null, src, show: !!b?.show };
  labState = rec?.lab || null;
}
const extras = () => ({ base: base.img ? { src: base.src, show: base.show } : null, lab: labState });
const PANES = { dot: paneDot, grid: paneGrid, sheet: paneSheet, layers: paneLayers };
function renderPanel() {
  syncVsliders();
  const pane = $('#pane'), y = pane.scrollTop;
  pane.replaceChildren(...PANES[ui.tab]().filter(Boolean));
  pane.scrollTop = y;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  drawPreview();
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { ui.tab = b.dataset.tab; saveUI(); renderPanel(); $('#pane').scrollTop = 0; });

/* ---------- Cursori laterali ---------- */
const VS = { size: { min: .5, max: 10, get: () => ui.size, set: v => { ui.size = v; saveUI(); render(); }, fmt: v => v.toFixed(1) },
  scale: { min: .1, max: 1.8, get: () => ui.brush.scale, set: v => setParam('scale', v), fmt: v => Math.round(v * 100) + '%' } };
function syncVsliders() {
  for (const [k, s] of Object.entries(VS)) {
    const t = $('#vs-' + k), v = s.get();
    t.firstElementChild.style.height = clamp((v - s.min) / (s.max - s.min) * 100, 4, 100) + '%';
    t.nextElementSibling.textContent = k === 'size' && isPixel() ? Math.max(1, Math.floor(v)) + ' px' : s.fmt(v);
    t.parentElement.hidden = k === 'scale' && isPixel();
  }
}
for (const [k, s] of Object.entries(VS)) {
  const t = $('#vs-' + k); t.title = k === 'size' ? 'Raggio pennello' : 'Grandezza punto';
  typeable(t.nextElementSibling, () => ({ value: s.get(), min: s.min, max: s.max, step: .01, fmt: s.fmt }), v => { s.set(v); if (k === 'scale') { endParam(); renderPanel(); } syncVsliders(); });
  const move = e => { const b = t.getBoundingClientRect(); const n = clamp(1 - (e.clientY - b.top) / b.height, 0, 1); s.set(+(s.min + n * (s.max - s.min)).toFixed(2)); syncVsliders(); };
  t.onpointerdown = e => { t.setPointerCapture(e.pointerId); move(e); };
  t.onpointermove = e => { if (t.hasPointerCapture(e.pointerId)) { if (k === 'scale') setLive(true); move(e); } };
  t.onpointerup = t.onpointercancel = () => { setLive(false); if (k === 'scale') { endParam(); renderPanel(); } };
}

/* ---------- SVG personalizzato ---------- */
function measure(d) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden'); p.setAttribute('d', d); svg.append(p); document.body.append(svg);
  const b = p.getBBox(); svg.remove();
  return b.width || b.height ? [b.x + b.width / 2, b.y + b.height / 2, Math.max(b.width, b.height) / 2] : null;
}
function svgSheet() {
  const ta = el('input', { type: 'text', value: ui.brush.svgPath, placeholder: 'M 0 -10 L 3 -3 L 10 0 …', 'aria-label': 'Tracciato' });
  openSheet('Forma SVG', button('Scegli file .svg', () => $('#f-svg').click(), 'full'), sec('Tracciato', ta),
    actions(button('Annulla', closeSheet), button('Usa', () => {
      const d = cleanPath(ta.value.trim()), box = d && measure(d);
      if (!box) return toast('Tracciato non valido');
      ui.brush.svgBox = box; setParam('svgPath', d); setParam('shape', 'svg'); endParam(); closeSheet(); renderPanel();
    }, 'primary')));
  $('#f-svg').onchange = async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    const x = new DOMParser().parseFromString(await file.text(), 'image/svg+xml'), parts = [];
    x.querySelectorAll('path,polygon,rect,circle').forEach(n => {
      const a = k => +n.getAttribute(k) || 0;
      if (n.tagName === 'path') parts.push((n.getAttribute('d') || '').trim().replace(/^m\s*(-?[\d.]+)[\s,]*(-?[\d.]+)[\s,]*(?=[-.\d])/, 'M$1 $2 l').replace(/^m/, 'M'));
      else if (n.tagName === 'polygon') parts.push('M' + n.getAttribute('points').trim() + 'Z');
      else if (n.tagName === 'rect') parts.push(`M${a('x')} ${a('y')}h${a('width')}v${a('height')}h${-a('width')}Z`);
      else parts.push(Geo.circle(a('r'), 1, a('cx'), a('cy')));
    });
    const d = cleanPath(parts.join(' '));
    if (d) { ta.value = d; toast('Forma letta'); } else toast('Nessuna forma nel file');
  };
}

/* ---------- Testo a punti ---------- */
function textSheet() {
  const input = el('input', { type: 'text', placeholder: 'CIAO', 'aria-label': 'Testo', autocapitalize: 'characters' });
  let size = 1;
  const box = el('div');
  const draw = () => box.replaceChildren(chips([[1, 'Piccolo'], [2, 'Medio'], [3, 'Grande']], size, v => { size = v; draw(); }));
  draw();
  openSheet('Testo a punti', sec('Testo', input), sec('Misura', box), actions(button('Annulla', closeSheet), button('Posiziona', () => {
    const base = Geo.text(input.value);
    if (!base.length) return toast('Scrivi qualcosa');
    const cfg = { ...ui.brush, gooey: ui.brush.gooey }, cells = [];
    base.forEach(([x, y]) => { for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) cells.push([x * size + i, y * size + j, cfg]); });
    const w = Math.max(...cells.map(c => c[0])), h = Math.max(...cells.map(c => c[1]));
    closeSheet(); setTool('pixel');
    stamp = { cells, w, h, once: true }; hover = at(clamp(Math.floor((doc.cols - w) / 2), 0, doc.cols - 1), clamp(Math.floor((doc.rows - h) / 2), 0, doc.rows - 1));
    toast(w >= doc.cols || h >= doc.rows ? 'Testo più grande della griglia' : 'Trascina e rilascia'); changed();
  }, 'primary')));
  input.focus();
}

/* ---------- Salvataggio ---------- */
function serialize() {
  const styles = [], index = new Map();
  const id = d => { let i = index.get(d); if (i == null) { i = styles.push(d) - 1; index.set(d, i); } return i; };
  return { version: 5, sheetW: doc.sheetW, sheetH: doc.sheetH, margin: doc.margin, paperColor: doc.paper, cols: doc.cols, rows: doc.rows,
    topology: doc.topology, gapX: doc.gapX, gapY: doc.gapY, gridAngle: doc.gridAngle, gridScale: doc.gridScale, activeId: doc.activeId,
    layers: doc.layers.map(l => ({ id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, over: !!l.over, dots: [...l.dots].map(([k, d]) => [k, id(d)]) })),
    styles };
}
// Legge sia il formato nuovo sia i .dotstudio della versione precedente
function deserialize(data) {
  if (!data || !Array.isArray(data.layers) || !data.layers.length) throw new Error('formato');
  const styles = (data.styles || []).map(cleanBrush), old = new Map();
  const num = (v, d, a, z) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, a, z) : d;
  const styleOf = v => {
    if (typeof v === 'number') return styles[v] || { ...BASE_BRUSH };
    const k = JSON.stringify(v); if (!old.has(k)) old.set(k, cleanBrush(v)); return old.get(k);
  };
  const layers = data.layers.slice(0, 8).map((l, i) => ({ id: +l.id || i + 1, name: String(l.name || 'Livello ' + (i + 1)), visible: l.visible !== false,
    opacity: num(l.opacity, 1, 0, 1), over: !!l.over, dots: new Map((l.dots || []).filter(x => /^-?\d+,-?\d+$/.test(x[0])).map(([k, v]) => [k, styleOf(v)])) }));
  return { sheetW: num(data.sheetW, 1200, 200, 4096), sheetH: num(data.sheetH, 1200, 200, 4096), margin: num(data.margin, 48, 0, 200),
    paper: cleanColor(data.paperColor, '#F5F4F0'), cols: Math.round(num(data.cols, 32, 6, 160)), rows: Math.round(num(data.rows, 32, 6, 160)),
    topology: ['pixel', 'ortho', 'brick', 'hex', 'radial'].includes(data.topology) ? data.topology : 'ortho', gapX: num(data.gapX, 1, .05, 10), gapY: num(data.gapY, 1, .05, 10), gridScale: num(data.gridScale, 1, .1, 10),
    gridAngle: num(data.gridAngle, 0, -45, 45), layers, activeId: layers.some(l => l.id === +data.activeId) ? +data.activeId : layers[0].id };
}
let dbp = null;
function db(mode, fn) {
  dbp ||= new Promise((res, rej) => { const q = indexedDB.open('dot-studio', 1); q.onupgradeneeded = () => q.result.createObjectStore('works', { keyPath: 'id' }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  return dbp.then(d => new Promise((res, rej) => { const t = d.transaction('works', mode), q = fn(t.objectStore('works')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }));
}
let saveT = null, dirty = false;
function scheduleSave() { dirty = true; clearTimeout(saveT); saveT = setTimeout(save, 1800); }
async function save() {
  clearTimeout(saveT);
  if (!dirty || busy()) { if (dirty) saveT = setTimeout(save, 700); return; }
  dirty = false;
  try {
    const rec = { id: work.id, name: work.name, updated: Date.now(), thumb: workThumb(),
      data: serialize(), underlay: underlay.src, opacity: underlay.opacity, ...extras() };
    await db('readwrite', s => s.put(rec)); store.set('last', work.id);
  } catch { dirty = true; toast('Salvataggio non riuscito'); }
}
// Anteprima per la galleria; con tanti punti bastano quadratini
function workThumb() {
  const f = Math.min(1, 320 / Math.max(doc.sheetW, doc.sheetH));
  if (baseOn() || doc.layers.reduce((n, l) => n + l.dots.size, 0) < 2500) return artCanvas(f).toDataURL('image/png');
  const c = el('canvas', { width: Math.round(doc.sheetW * f), height: Math.round(doc.sheetH * f) }), x = c.getContext('2d'), side = grid().step * f;
  x.fillStyle = doc.paper; x.fillRect(0, 0, c.width, c.height);
  for (const l of doc.layers) if (l.visible) l.dots.forEach((d, key) => {
    const i = key.indexOf(','), p = at(+key.slice(0, i), +key.slice(i + 1));
    if (!p) return;
    const w = side * (isPixel() ? 1.1 : Math.min(1, d.scale));
    x.fillStyle = d.color; x.fillRect((p.x + doc.sheetW / 2) * f - w / 2, (p.y + doc.sheetH / 2) * f - w / 2, w, w);
  });
  return c.toDataURL('image/png');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);
async function openWork(rec) {
  artKey = '';
  work = { id: rec.id, name: rec.name };
  doc = deserialize(rec.data); history = []; future = []; selection = stamp = hover = null;
  await loadUnderlay(rec.underlay, rec.opacity);
  await loadExtras(rec);
  refreshAll(); store.set('last', work.id);
}
function refreshAll() {
  artKey = ''; autoAll = false;
  invalidateGrid(); $('#work-name').textContent = work.name;
  $('#btn-undo').disabled = !history.length; $('#btn-redo').disabled = !future.length;
  fit(); renderPanel(); contextBar(); syncVsliders();
}
async function createWork(name, data) {
  await save();
  work = { id: uid(), name };
  doc = data || newDoc(); history = []; future = []; selection = stamp = null; underlay = { img: null, src: '', opacity: .35 };
  await loadExtras(null);
  dirty = true; refreshAll(); await save();
}
async function gallery() {
  await save();
  let all = [];
  try { all = (await db('readonly', s => s.getAll())).sort((a, b) => b.updated - a.updated); } catch {}
  const name = el('input', { type: 'text', value: work.name, 'aria-label': 'Nome del disegno', onchange: e => { work.name = e.target.value.trim() || 'Senza titolo'; $('#work-name').textContent = work.name; dirty = true; save().then(gallery); } });
  openSheet('I tuoi disegni', sec('Nome', name),
    actions(button('Nuovo', async () => { closeSheet(); await createWork('Disegno ' + (all.length + 1)); }, 'primary'),
      button('Duplica', async () => { closeSheet(); const keep = { ...underlay }, more = extras(); await createWork(work.name + ' copia', deserialize(serialize())); underlay = keep; await loadExtras(more); dirty = true; render(); renderPanel(); toast('Duplicato'); }),
      button('Importa', () => $('#f-proj').click())),
    el('div', { class: 'works' }, all.map(r => el('button', { class: 'work' + (r.id === work.id ? ' on' : ''), onclick: async () => { closeSheet(); await openWork(r); } },
      el('div', { class: 'thumb', style: `background-image:url(${r.thumb})` }), el('span', {}, r.name)))),
    button('Elimina questo disegno', () => openSheet('Eliminare «' + work.name + '»?', actions(button('Annulla', gallery), button('Elimina', async () => {
      clearTimeout(saveT); dirty = false;
      await db('readwrite', s => s.delete(work.id));
      const rest = all.filter(r => r.id !== work.id); closeSheet();
      if (rest.length) await openWork(rest[0]); else { work = { id: uid(), name: 'Senza titolo' }; doc = newDoc(); history = []; future = []; underlay = { img: null, src: '', opacity: .35 }; await loadExtras(null); dirty = true; refreshAll(); save(); }
    }, 'danger'))), 'full danger'));
}
$('#f-proj').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const json = JSON.parse(await file.text()), data = deserialize(json);
    closeSheet(); await createWork(file.name.replace(/\.(dotstudio|json)$/i, ''), data);
    if (json.base || json.lab) { await loadExtras(json); render(); renderPanel(); scheduleSave(); }
    if (json.underlay) { await loadUnderlay(String(json.underlay).startsWith('data:image/') ? json.underlay : '', json.opacity); render(); renderPanel(); scheduleSave(); }
    toast('Importato');
  } catch { toast('File non valido'); }
};

/* ---------- Esportazione ---------- */
function artCanvas(scale, transparent) {
  const c = el('canvas', { width: Math.max(1, Math.round(doc.sheetW * scale)), height: Math.max(1, Math.round(doc.sheetH * scale)) }), x = c.getContext('2d');
  if (!transparent) { x.fillStyle = doc.paper; x.fillRect(0, 0, c.width, c.height); }
  x.scale(scale, scale); x.translate(doc.sheetW / 2, doc.sheetH / 2); if (baseOn()) paintBase(x); paintLayers(x);
  return c;
}
function pixelCanvas(k, transparent) {
  const c = el('canvas', { width: doc.cols * k, height: doc.rows * k }), x = c.getContext('2d');
  if (!transparent) { x.fillStyle = doc.paper; x.fillRect(0, 0, c.width, c.height); }
  if (baseOn()) { const { step } = grid(), s = k / step; x.save(); x.scale(s, s); x.translate(doc.cols * step / 2, doc.rows * step / 2); paintBase(x); x.restore(); }
  for (const l of doc.layers) {
    if (!shown(l)) continue;
    x.globalAlpha = l.opacity;
    l.dots.forEach((d, key) => { const [a, b] = key.split(',').map(Number); if (at(a, b)) { x.fillStyle = d.color; x.fillRect(a * k, b * k, k, k); } });
  }
  return c;
}
function svgText(transparent) {
  const f = v => +v.toFixed(4), { sheetW: W, sheetH: H } = doc;
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`];
  if (!transparent) out.push(`<rect width="${W}" height="${H}" fill="${doc.paper}"/>`);
  out.push(`<g transform="translate(${W / 2} ${H / 2})"${isPixel() ? ' shape-rendering="crispEdges"' : ''}>`);
  if (baseOn()) out.push(`<image x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" href="${base.src}"/>`);
  for (const l of doc.layers) {
    if (!shown(l)) continue;
    out.push(`<g opacity="${l.opacity}">`);
    for (const it of layerItems(l)) {
      if (it.d) { out.push(`<path d="${it.d}" fill="${it.cfg.color}"/>`); continue; }
      if (it.s.r <= .2) continue;
      const [rot, kx, ky, ox, oy] = it.s.tr;
      out.push(`<path d="${it.s.d}" fill="${it.cfg.color}" transform="translate(${f(it.p.x)} ${f(it.p.y)}) rotate(${f(rot)}) scale(${f(kx)} ${f(ky)})${ox || oy ? ` translate(${f(ox)} ${f(oy)})` : ''}"/>`);
    }
    out.push('</g>');
  }
  out.push('</g></svg>');
  return out.join('\n');
}
const dataBlob = c => { const [h, b] = c.toDataURL('image/png').split(','), s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: 'image/png' }); };
// Su iPad apre il foglio Condividi (Salva immagine, File, AirDrop); altrove scarica
async function deliver(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob), a = el('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Esportato');
}
function exportSheet() {
  const o = store.get('export', { type: 'png', scale: 2, pixel: 16, transparent: false });
  const body = el('div', { class: 'sec', style: 'gap:24px' });
  const draw = () => {
    store.set('export', o);
    body.replaceChildren(...[
      sec('Formato', chips([['png', 'PNG'], ['svg', 'SVG'], ['pixel', 'Pixel art'], ['project', 'Progetto']], o.type, v => { o.type = v; draw(); })),
      o.type === 'png' && sec('Risoluzione', chips([[1, '1×'], [2, '2×'], [4, '4×']], o.scale, v => { o.scale = v; draw(); })),
      o.type === 'pixel' && sec('Pixel per cella', chips([[1, '1'], [8, '8'], [16, '16'], [32, '32']], o.pixel, v => { o.pixel = v; draw(); })),
      o.type !== 'project' && el('div', { class: 'rows' }, toggle('Sfondo trasparente', o.transparent, v => { o.transparent = v; store.set('export', o); }))
    ].filter(Boolean));
  };
  draw();
  openSheet('Esporta', body, actions(button('Annulla', closeSheet), button('Esporta', () => {
    const name = work.name.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'dot-studio';
    let blob, ext = o.type;
    if (o.type === 'svg') blob = new Blob([svgText(o.transparent)], { type: 'image/svg+xml' });
    else if (o.type === 'project') { blob = new Blob([JSON.stringify({ ...serialize(), underlay: underlay.src, opacity: underlay.opacity, ...extras() })], { type: 'application/json' }); ext = 'dotstudio'; }
    else {
      // Safari non crea immagini oltre circa 16 milioni di pixel
      const max = Math.sqrt(16e6 / (doc.sheetW * doc.sheetH));
      if (o.type === 'png' && o.scale > max) toast('Ridotto al massimo di Safari');
      blob = dataBlob(o.type === 'png' ? artCanvas(Math.min(o.scale, max), o.transparent) : pixelCanvas(o.pixel, o.transparent)); ext = 'png';
    }
    closeSheet(); deliver(blob, `${name}.${ext}`);
  }, 'primary')));
}

/* ---------- Tema e impostazioni ---------- */
const ACCENTS = ['#E5A93B', '#E8742C', '#DC4C3F', '#D9578C', '#3B82D6', '#3E9B6B', '#9A968E'];
const BGS = { dark: '#121110', grey: '#8d8b87', canary: '#F4DC52' };
function mix(a, b, t) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function savePrefs() { store.set('prefs', prefs); }
function applyTheme() {
  const bg = prefs.bg === 'custom' ? prefs.bgCustom : BGS[prefs.bg] || BGS.dark, light = !isDark(bg);
  let tone = cleanColor(prefs.accent, '#E5A93B');
  if (light) tone = mix(tone, '#000000', .42);
  accent = tone;
  const s = document.documentElement.style;
  s.setProperty('--bg', bg);
  s.setProperty('--ink-rgb', light ? '24,22,20' : '245,242,235');
  s.setProperty('--accent', tone);
  s.setProperty('--on-accent', isDark(tone) ? '#ffffff' : '#121110');
  s.setProperty('--bg-lights', prefs.bg === 'dark'
    ? 'radial-gradient(circle at 14% 18%,rgba(164,114,48,.22),transparent 48%),radial-gradient(circle at 84% 78%,rgba(142,68,46,.2),transparent 50%),radial-gradient(circle at 52% 45%,rgba(34,42,62,.34),transparent 65%)'
    : 'linear-gradient(transparent,transparent)');
  document.body.classList.toggle('nograin', !prefs.grain);
  $('meta[name=theme-color]').content = bg;
  render();
}
function settings() {
  const set = (k, v) => { prefs[k] = v; savePrefs(); applyTheme(); settings(); };
  openSheet('Impostazioni',
    sec('Sfondo', chips([['dark', 'Scuro'], ['grey', 'Grigio'], ['canary', 'Canarino'], ['custom', 'Libero']], prefs.bg, v => v === 'custom' ? colorSheet('Sfondo', prefs.bgCustom, c => { prefs.bgCustom = c; set('bg', 'custom'); }) : set('bg', v))),
    sec('Accento', swatches(ACCENTS, prefs.accent, c => set('accent', c), () => colorSheet('Accento', prefs.accent, c => set('accent', c)))),
    el('div', { class: 'rows' },
      toggle('Grana', prefs.grain, v => { prefs.grain = v; savePrefs(); applyTheme(); }),
      toggle('Disegna solo con Pencil', prefs.pencilOnly, v => { prefs.pencilOnly = v; savePrefs(); }),
      toggle('Pressione Pencil', prefs.pressure, v => { prefs.pressure = v; savePrefs(); })),
    sec('Gesti', el('div', { class: 'rows' }, [['Annulla', '2 dita'], ['Ripeti', '3 dita'], ['Solo foglio', '4 dita'], ['Zoom e rotazione', 'pizzico']].map(([a, b]) =>
      el('div', { class: 'row' }, el('span', {}, a), el('span', { class: 'val' }, b))))),
    button('Chiudi', closeSheet, 'full'));
}

/* ---------- Barra in alto e tastiera ---------- */
function toggleFocus() { const on = $('#app').classList.toggle('focus'); $('#btn-unfocus').hidden = !on; requestAnimationFrame(() => { resize(); fit(); }); }
$('#btn-undo').onclick = undo; $('#btn-redo').onclick = redo; $('#btn-fit').onclick = fit;
$('#btn-focus').onclick = $('#btn-unfocus').onclick = toggleFocus;
$('#btn-gallery').onclick = gallery; $('#btn-settings').onclick = settings; $('#btn-export').onclick = exportSheet;
$('#btn-panel').onclick = () => { $('#app').classList.toggle('nopanel'); store.set('nopanel', $('#app').classList.contains('nopanel')); requestAnimationFrame(() => { resize(); fit(); }); };
// Quello che entra nel Lab: carta e livelli sotto, senza lo sfondo già elaborato
function drawingSource() {
  const keep = base.show; base.show = false;
  const under = doc.layers.filter(l => l.over), was = under.map(l => l.visible);
  under.forEach(l => l.visible = false);
  const c = artCanvas(Math.min(2, 4096 / Math.max(doc.sheetW, doc.sheetH)), false);
  under.forEach((l, i) => l.visible = was[i]); base.show = keep;
  return c;
}
async function applyLab(canvas, newWork) {
  const src = canvas.toDataURL('image/png'), img = await loadImg(src), state = labState;
  if (!img) return toast('Immagine troppo grande');
  if (newWork) {
    const data = newDoc(), f = Math.min(1, 2048 / Math.max(img.width, img.height));
    data.sheetW = clamp(Math.round(img.width * f), 200, 4096); data.sheetH = clamp(Math.round(img.height * f), 200, 4096); data.margin = 0;
    const ratio = data.sheetH / data.sheetW; data.cols = ratio > 1 ? Math.max(6, Math.round(64 / ratio)) : 64; data.rows = ratio > 1 ? 64 : Math.max(6, Math.round(64 * ratio));
    data.topology = 'pixel'; data.layers[0].over = true; data.layers[0].name = 'Sopra';
    await createWork(work.name + ' effetti', data);
    labState = state && { ...state, from: 'photo', photo: state.from === 'photo' ? state.photo : state.input };
  }
  base = { img, src, show: false };
  showBase(true); ui.tab = 'layers'; renderPanel(); scheduleSave();
  toast('Disegna sopra agli effetti');
}
const lab = window.Lab({ el, chips, slider, deliver, colorSheet, openSheet, closeSheet, toast, store,
  artwork: drawingSource, apply: applyLab,
  workId: () => work.id,
  state: () => labState,
  remember: s => { labState = s; scheduleSave(); },
  hasDrawing: () => doc.layers.some(l => l.dots.size),
  gen: () => gen.open(),
  underlay: async src => { await loadUnderlay(src); render(); renderPanel(); scheduleSave(); toast('Aggiunto come ricalco'); } });
$('#btn-lab').onclick = () => lab.open();
const gen = window.Gen({ el, chips, slider, openSheet, closeSheet, toast, store, base: BASE_BRUSH,
  brush: () => ui.brush, recent: () => recent, sheet: () => [doc.sheetW, doc.sheetH, doc.paper],
  create: createWork, toLab: () => lab.open() });
$('#btn-gen').onclick = () => gen.open();
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if ((lab.isOpen() || gen.isOpen()) && $('#overlay').hidden) return;
  if (!$('#overlay').hidden) { if (e.key === 'Escape') closeSheet(); return; }
  const k = e.key.toLowerCase();
  if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if ((e.metaKey || e.ctrlKey) && selection && (k === 'c' || k === 'v')) { e.preventDefault(); selAction(k === 'c' ? 'copy' : 'paste'); }
  else if (e.metaKey || e.ctrlKey) return;
  else if (e.key === 'Tab') { e.preventDefault(); toggleFocus(); }
  else if (e.code === 'Space') { spaceDown = true; e.preventDefault(); }
  else if ((e.key === 'Backspace' || e.key === 'Delete') && selection) selAction('del');
  else if (e.key === 'Escape') { selection = stamp = null; changed(); }
  else { const t = TOOLS.find(x => x[2] === k); if (t) { e.preventDefault(); setTool(t[0]); } }
});
window.addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });
new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (w === vw && h === vh) return;
  const refit = Math.abs(w - vw) > 100; resize(); if (refit) fit();
}).observe(stage);

/* ---------- Avvio ---------- */
(async () => {
  if (store.get('nopanel', false)) $('#app').classList.add('nopanel');
  applyTheme(); resize();
  setTool(ui.tool === 'text' ? 'brush' : ui.tool);
  try {
    const last = store.get('last', null);
    const rec = last && await db('readonly', s => s.get(last));
    if (rec) await openWork(rec); else refreshAll();
  } catch { refreshAll(); toast('Archivio non disponibile: esporta spesso'); }
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
