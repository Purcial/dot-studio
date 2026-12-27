/* Dithering e colore aggiunti: si registrano solo quelli elencati, gli altri esistono già nei moduli principali. */
'use strict';
(reg => (def => {
/* Dithering: algoritmi pubblici riscritti da noi (diffusione dell'errore, matrici ordinate, rumore blu void-and-cluster di Ulichney,
   diffusione a punti di Knuth, Riemersma su curva di Hilbert, coefficienti variabili sui livelli chiave di Ostromoukhov). */
const BAYER = n => { let m = [[0]]; while (m.length < n) { const k = m.length, o = []; for (let y = 0; y < k * 2; y++) { o[y] = []; for (let x = 0; x < k * 2; x++) o[y][x] = 4 * m[y % k][x % k] + [[0, 2], [3, 1]][y / k | 0][x / k | 0]; } m = o; } return m.map(r => r.map(v => (v + .5) / (n * n) - .5)); };
const CLUSTER = [[12, 5, 6, 13], [4, 0, 1, 7], [11, 3, 2, 8], [15, 10, 9, 14]].map(r => r.map(v => (v + .5) / 16 - .5));
const KERNELS = {             // [dx, dy, peso], divisore
  floyd: [[[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]], 16],
  atkinson: [[[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]], 8],
  jarvis: [[[1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]], 48],
  stucki: [[[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]], 42],
  burkes: [[[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2]], 32],
  sierra: [[[1, 0, 5], [2, 0, 3], [-2, 1, 2], [-1, 1, 4], [0, 1, 5], [1, 1, 4], [2, 1, 2], [-1, 2, 2], [0, 2, 3], [1, 2, 2]], 32],
  linee: [[[1, 0, 1]], 1],
  sierra2: [[[1, 0, 4], [2, 0, 3], [-2, 1, 1], [-1, 1, 2], [0, 1, 3], [1, 1, 2], [2, 1, 1]], 16],
  sierralite: [[[1, 0, 2], [-1, 1, 1], [0, 1, 1]], 4],
  falsefloyd: [[[1, 0, 3], [0, 1, 3], [1, 1, 2]], 8],
  fan: [[[1, 0, 7], [-2, 1, 1], [-1, 1, 3], [0, 1, 5]], 16],
  shiaufan: [[[1, 0, 8], [-3, 1, 1], [-2, 1, 1], [-1, 1, 2], [0, 1, 4]], 16],
  stevenson: [[[2, 0, 32], [-3, 1, 12], [-1, 1, 26], [1, 1, 30], [3, 1, 16], [-2, 2, 12], [0, 2, 26], [2, 2, 12], [-3, 3, 5], [-1, 3, 12], [1, 3, 12], [3, 3, 5]], 200],
  colonne: [[[0, 1, 1]], 1],
  diagonali: [[[1, 1, 1]], 1]
};
const nearestIn = (pal, r, g, b) => { let best = pal[0], m = 1e9; for (const c of pal) { const v = 3 * (r - c[0]) ** 2 + 6 * (g - c[1]) ** 2 + (b - c[2]) ** 2; if (v < m) { m = v; best = c; } } return best; };

const PALETTES = { gameboy: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'], riso: ['#f4efe3', '#ff48b0', '#0078bf', '#ffe800', '#1d1d1b'], bauhaus: ['#f1ead8', '#d9372b', '#1f4e9b', '#f2b705', '#151515'], stampa: ['#ffffff', '#00aeef', '#ec008c', '#fff200', '#000000'], terra: ['#2b1d16', '#8b5e3c', '#d9a066', '#efe2c6'], notte: ['#0b0c1e', '#2b2d6e', '#d94e8f', '#ffd9a0'],
  pocket: ['#1f1f1f', '#4d533c', '#8b956d', '#c4cfa1'],
  cga: ['#000000', '#55ffff', '#ff55ff', '#ffffff'],
  cga2: ['#000000', '#55ff55', '#ff5555', '#ffff55'],
  ega: ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'],
  pico8: ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'],
  c64: ['#000000', '#ffffff', '#883932', '#67b6bd', '#8b3f96', '#55a049', '#40318d', '#bfce72', '#8b5429', '#574200', '#b86962', '#505050', '#787878', '#94e089', '#7869c4', '#9f9f9f'],
  spectrum: ['#000000', '#0000d7', '#d70000', '#d700d7', '#00d700', '#00d7d7', '#d7d700', '#d7d7d7', '#0000ff', '#ff0000', '#ff00ff', '#00ff00', '#00ffff', '#ffff00', '#ffffff'],
  grigi: ['#000000', '#555555', '#aaaaaa', '#ffffff'],
  seppia: ['#1e120a', '#5a3d28', '#a98260', '#dcc39c', '#f7ecd5'],
  ciano: ['#0a1f44', '#1d4e89', '#5c8fbd', '#c3d9e4', '#f3f1e7'],
  vapor: ['#2d1b4e', '#6b2d8c', '#ff71ce', '#01cdfe', '#05ffa1', '#fffb96'],
  tramonto: ['#1a1033', '#4b1d52', '#a8325a', '#f06c3b', '#ffc15e', '#fff1c9'],
  pastello: ['#5b5670', '#f4a6a6', '#f9d29d', '#b5e2b6', '#a8d0f0', '#fbf6ee'],
  neon: ['#08080c', '#ff2079', '#04d9ff', '#ccff00', '#ffffff'],
  ambra: ['#160b00', '#6b3a00', '#c77700', '#ffb000'],
  fosforo: ['#001100', '#005b1a', '#00b83a', '#66ff66'],
  rossonero: ['#111111', '#d7261e', '#f4efe6'],
  oceano: ['#06141f', '#0f4c5c', '#2a9d8f', '#e9c46a', '#f1faee'],
  bosco: ['#141c14', '#2f4b32', '#6a8d4e', '#c5b358', '#eee8cf'] };
const PAL = { gameboy: 'Game Boy', riso: 'Riso', bauhaus: 'Bauhaus', stampa: 'CMYK', terra: 'Terra', notte: 'Notte', pocket: 'Pocket', cga: 'CGA 1', cga2: 'CGA 2', ega: 'EGA', pico8: 'PICO-8', c64: 'Commodore 64', spectrum: 'Spectrum', grigi: '4 grigi', seppia: 'Seppia', ciano: 'Cianotipia', vapor: 'Vaporwave', tramonto: 'Tramonto', pastello: 'Pastello', neon: 'Neon', ambra: 'Ambra', fosforo: 'Fosfori', rossonero: 'Rosso e nero', oceano: 'Oceano', bosco: 'Bosco' };

/* ---------- Colore: luce lineare, OKLab, palette dall'immagine ---------- */
const S2L = new Float32Array(256).map((_, i) => { const v = i / 255; return 255 * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); });   // sRGB -> lineare, scala 0-255
const L2S = new Float32Array(4097).map((_, i) => { const v = i / 4096; return 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); });
const toLin = v => S2L[clamp(v) + .5 | 0], toSrgb = v => L2S[v <= 0 ? 0 : v >= 255 ? 4096 : v * 4096 / 255 + .5 | 0];
function okLab(r, g, b) {             // 0-255 sRGB -> [L, a, b] di Ottosson
  const R0 = toLin(r) / 255, G = toLin(g) / 255, B = toLin(b) / 255;
  const l = Math.cbrt(.4122214708 * R0 + .5363325363 * G + .0514459929 * B), m = Math.cbrt(.2119034982 * R0 + .6806995451 * G + .1073969566 * B), s = Math.cbrt(.0883024619 * R0 + .2817188376 * G + .6299787005 * B);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function fromOk(L, a, b) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => toSrgb(v * 255));
}
function matcher(pal, dist) {          // (r,g,b) -> colore della palette più vicino
  if (dist !== 'oklab') return (r, g, b) => nearestIn(pal, r, g, b);
  const lab = pal.map(c => okLab(c[0], c[1], c[2])), cache = new Int16Array(1 << 18).fill(-1);
  return (r, g, b) => {
    const R0 = clamp(r) >> 2, G = clamp(g) >> 2, B = clamp(b) >> 2, key = R0 << 12 | G << 6 | B;
    let best = cache[key];
    if (best < 0) {
      const c = okLab(R0 * 4 + 2, G * 4 + 2, B * 4 + 2); let m = 1e9;
      for (let i = 0; i < lab.length; i++) { const v = (c[0] - lab[i][0]) ** 2 + (c[1] - lab[i][1]) ** 2 + (c[2] - lab[i][2]) ** 2; if (v < m) { m = v; best = i; } }
      cache[key] = best;
    }
    return pal[best];
  };
}
function autoPalette(s, n) {           // median cut in OKLab, poi k-means; ordinata dal più scuro
  const step = Math.max(1, Math.sqrt(s.w * s.h / 6000)), bins = new Map();
  for (let y = step / 2; y < s.h; y += step) for (let x = step / 2; x < s.w; x += step) {
    const i = ((y | 0) * s.w + (x | 0)) * 4, r = s.data[i], g = s.data[i + 1], b = s.data[i + 2], key = r >> 3 << 10 | g >> 3 << 5 | b >> 3;
    const t = bins.get(key) || bins.set(key, [0, 0, 0, 0]).get(key); t[0] += r; t[1] += g; t[2] += b; t[3]++;
  }
  // peso = radice della frequenza: anche i colori piccoli ma diversi (accenti, riflessi) ottengono un posto
  // le tinte (a, b) contano il doppio e i colori vivi pesano di più: i soggetti colorati non si fondono con i grigi dello sfondo
  const pts = [...bins.values()].map(t => { const [L, a, b] = okLab(t[0] / t[3], t[1] / t[3], t[2] / t[3]); return [L, a * 2, b * 2, Math.sqrt(t[3]) * (1 + 8 * Math.hypot(a, b))]; });
  const avg = list => { const m = [0, 0, 0]; let tot = 0; for (const p of list) { tot += p[3]; for (let c = 0; c < 3; c++) m[c] += p[c] * p[3]; } return m.map(v => v / tot); };
  const spread = box => { const m = avg(box), v = [0, 0, 0]; for (const p of box) for (let c = 0; c < 3; c++) v[c] += p[3] * (p[c] - m[c]) ** 2; const axis = v.indexOf(Math.max(...v)); return [v[axis], axis, m[axis]]; };
  const boxes = [{ pts, s: spread(pts) }];
  while (boxes.length < n) {
    let b = 0; for (let i = 1; i < boxes.length; i++) if (boxes[i].s[0] > boxes[b].s[0]) b = i;
    const { pts: box, s: [v, axis, mean] } = boxes[b]; if (v <= 1e-9 || box.length < 2) break;
    box.sort((p, q) => p[axis] - q[axis]); let cut = box.findIndex(p => p[axis] > mean); if (cut < 1) cut = box.length >> 1;
    const a = box.slice(0, cut), c = box.slice(cut); boxes.splice(b, 1, { pts: a, s: spread(a) }, { pts: c, s: spread(c) });
  }
  let cen = boxes.map(b => avg(b.pts));
  for (let it = 0; it < 10; it++) {
    const groups = cen.map(() => []);
    for (const p of pts) { let best = 0, m = 1e9; for (let i = 0; i < cen.length; i++) { const v = (p[0] - cen[i][0]) ** 2 + (p[1] - cen[i][1]) ** 2 + (p[2] - cen[i][2]) ** 2; if (v < m) { m = v; best = i; } } groups[best].push(p); }
    cen = cen.map((c, i) => groups[i].length ? avg(groups[i]) : c);
  }
  return cen.sort((a, b) => a[0] - b[0]).map(c => fromOk(c[0], c[1] / 2, c[2] / 2).map(Math.round));
}

/* ---------- Matrici e curve ---------- */
let BLUE = null;
function blueNoise() {                 // void-and-cluster, 64x64 ripetibile
  if (BLUE) return BLUE;
  const N = 64, T = N * N, E = new Float64Array(T), on = new Uint8Array(T), G = [], rank = new Int32Array(T);
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) G.push([i, j, Math.exp(-(i * i + j * j) / 4.5)]);
  const flip = (p, v) => { on[p] = v; const x = p % N, y = p / N | 0, sign = v ? 1 : -1; for (const [i, j, g] of G) E[((y + j + N) % N) * N + (x + i + N) % N] += sign * g; };
  const pick = (val, dir) => { let best = -1, m = -Infinity; for (let p = 0; p < T; p++) if (on[p] === val && E[p] * dir > m) { m = E[p] * dir; best = p; } return best; };
  let ones = 0; for (let i = 0; ones < T / 10; i++) { const p = rnd(i, 7) * T | 0; if (!on[p]) { flip(p, 1); ones++; } }
  for (let it = 0; it < T; it++) { const c = pick(1, 1); flip(c, 0); const v = pick(0, -1); flip(v, 1); if (v === c) break; }
  const start = on.slice();
  for (let r = ones - 1; r >= 0; r--) { const c = pick(1, 1); flip(c, 0); rank[c] = r; }
  for (let p = 0; p < T; p++) if (start[p]) flip(p, 1);
  for (let r = ones; r < T; r++) { const v = pick(0, -1); flip(v, 1); rank[v] = r; }
  return BLUE = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (rank[y * N + x] + .5) / T - .5));
}
const KNUTH = [34, 48, 40, 32, 29, 15, 23, 31, 42, 58, 56, 53, 21, 5, 7, 10, 50, 62, 61, 45, 13, 1, 2, 18, 38, 46, 54, 37, 25, 17, 9, 26, 28, 14, 22, 30, 35, 49, 41, 33, 20, 4, 6, 11, 43, 59, 57, 52, 12, 0, 3, 19, 51, 63, 60, 44, 24, 16, 8, 27, 39, 47, 55, 36];
// Livelli chiave dall'appendice di Ostromoukhov (SIGGRAPH 2001): [livello, destra, giù-sinistra, giù]; tra due chiavi si interpola.
const OSTRO = (() => {
  const keys = [[0, 13, 0, 5], [1, 13, 0, 5], [2, 21, 0, 10], [3, 7, 0, 4], [4, 8, 0, 5], [10, 7, 3, 3], [22, 3, 2, 1], [32, 20, 10, 19], [44, 177, 120, 95], [64, 11, 10, 0], [72, 5, 7, 1], [77, 4, 1, 1], [85, 4, 1, 1], [95, 5, 3, 2], [102, 5, 3, 2], [107, 5, 3, 2], [112, 65, 32, 23], [127, 4, 1, 1]].map(([l, ...w]) => [l, ...w.map(v => v / (w[0] + w[1] + w[2]))]);
  const t = new Float32Array(256 * 3);
  for (let v = 0; v < 256; v++) { const l = Math.min(v, 255 - v); let i = 0; while (i < keys.length - 2 && keys[i + 1][0] < l) i++; const a = keys[i], b = keys[i + 1], u = Math.min(1, Math.max(0, (l - a[0]) / (b[0] - a[0]))); for (let c = 0; c < 3; c++) t[v * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * u; }
  return t;
})();
function hilbert(w, h, visit) {        // curva di Hilbert sul quadrato che copre la griglia
  let n = 1; while (n < w || n < h) n *= 2;
  const go = (x, y, ax, ay, bx, by, s) => {
    if (Math.min(x, x + ax + bx) >= w || Math.min(y, y + ay + by) >= h) return;
    if (s === 1) { visit(x + Math.min(0, ax + bx), y + Math.min(0, ay + by)); return; }
    const t = s / 2, hax = ax / 2, hay = ay / 2, hbx = bx / 2, hby = by / 2;
    go(x, y, hbx, hby, hax, hay, t);
    go(x + hax, y + hay, hax, hay, hbx, hby, t);
    go(x + hax + hbx, y + hay + hby, hax, hay, hbx, hby, t);
    go(x + hax + bx, y + hay + by, -hbx, -hby, -hax, -hay, t);
  };
  go(0, 0, n, 0, 0, n, n);
}

/* ---------- Motore comune ---------- */
/* g = immagine a griglia (viene riscritta). o = { mono, lo, hi, pal, dist, levels, spread, bias, lin, serp, jitter, kind, kern, matrix, shift(x,y) }.
   shift è lo spostamento di soglia tra -0.5 e 0.5 (matrici, rumore, onde). */
function ditherGrid(g, o) {
  const { w, h } = g, d = g.data, mono = o.mono, n = mono ? 1 : 3, buf = new Float32Array(w * h * n), lin = o.lin, spread = o.spread;
  for (let i = 0; i < w * h; i++) {
    if (mono) { const v = lum(d, i * 4) + o.bias; buf[i] = lin ? toLin(v) : v; }
    else for (let c = 0; c < 3; c++) { const v = d[i * 4 + c] + o.bias; buf[i * 3 + c] = lin ? toLin(v) : v; }
  }
  const step = 255 / (o.levels - 1), top = o.levels - 1, lv = new Float32Array(o.levels);
  for (let j = 0; j <= top; j++) lv[j] = S2L[j * step + .5 | 0];
  const near = o.pal && matcher(o.pal, o.dist), amp = o.pal ? 96 : step;
  const v = [0, 0, 0], out = [0, 0, 0], col = [0, 0, 0];
  const solve = (x, y, i, m) => {      // sceglie il colore del punto: out = valore per l'errore, col = valore finale
    for (let c = 0; c < n; c++) v[c] = o.tame ? clamp(buf[i + c]) : buf[i + c];
    if (o.jitter) { const j = (rnd(x + 3.3, y + 9.1) - .5) * o.jitter * amp; for (let c = 0; c < n; c++) v[c] += j; }
    if (near) {
      const q = lin ? near(toSrgb(v[0]) + m * amp, toSrgb(v[1]) + m * amp, toSrgb(v[2]) + m * amp) : near(v[0] + m * amp, v[1] + m * amp, v[2] + m * amp);
      for (let c = 0; c < 3; c++) { col[c] = q[c]; out[c] = lin ? S2L[q[c]] : q[c]; if (!lin) v[c] += m * amp; }
    } else for (let c = 0; c < n; c++) {
      if (lin) {
        let j = 0; while (j < top - 1 && v[c] >= lv[j + 1]) j++;
        if ((v[c] - lv[j]) / (lv[j + 1] - lv[j]) + m > .5) j++;
        out[c] = lv[j]; col[c] = j * step;
      } else { v[c] += m * amp; col[c] = out[c] = clamp(Math.round(v[c] / step) * step); }
    }
    const q = (y * w + x) * 4;
    if (mono) { const a = col[0] / 255; for (let c = 0; c < 3; c++) d[q + c] = o.lo[c] + (o.hi[c] - o.lo[c]) * a; }
    else { d[q] = col[0]; d[q + 1] = col[1]; d[q + 2] = col[2]; }
  };
  const push = (X, Y, c, e) => { if (X >= 0 && X < w && Y >= 0 && Y < h) buf[(Y * w + X) * n + c] += e; };
  if (o.kind === 'riemersma') {
    const Q = 16, wt = new Float32Array(Q); let tot = 0; for (let i = 0; i < Q; i++) tot += wt[i] = 16 ** (i / (Q - 1)); for (let i = 0; i < Q; i++) wt[i] /= tot;
    const past = new Float32Array(Q * 3); let head = 0;       // head = errore più vecchio
    hilbert(w, h, (x, y) => {
      const i = (y * w + x) * n;
      for (let c = 0; c < n; c++) { let s = 0; for (let k = 0; k < Q; k++) s += past[((head + k) % Q) * 3 + c] * wt[k]; buf[i + c] += s * spread; }
      solve(x, y, i, 0);
      for (let c = 0; c < n; c++) past[head * 3 + c] = v[c] - out[c];
      head = (head + 1) % Q;
    });
  } else if (o.kind === 'punti') {     // diffusione a punti di Knuth
    for (let cls = 0; cls < 64; cls++) {
      const at = KNUTH.indexOf(cls), ox = at % 8, oy = at / 8 | 0;
      for (let y = oy; y < h; y += 8) for (let x = ox; x < w; x += 8) {
        const i = (y * w + x) * n; solve(x, y, i, 0);
        const to = []; let tot = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && X < w && Y >= 0 && Y < h && KNUTH[(Y % 8) * 8 + X % 8] > cls) { const k = dx && dy ? 1 : 2; to.push(X, Y, k); tot += k; } }
        for (let c = 0; c < n; c++) { const e = (v[c] - out[c]) * spread / (tot || 1); for (let k = 0; k < to.length; k += 3) push(to[k], to[k + 1], c, e * to[k + 2]); }
      }
    }
  } else {
    const kern = o.kern, variable = o.kind === 'ostro', diffuse = kern || variable, matrix = o.matrix, serp = o.serp, orig = variable ? buf.slice() : null;
    for (let y = 0; y < h; y++) {
      const back = diffuse && serp && y % 2, dir = back ? -1 : 1;
      for (let j = 0; j < w; j++) {
        const x = back ? w - 1 - j : j, i = (y * w + x) * n;
        let m = 0;
        if (matrix) m = matrix[y % matrix.length][x % matrix[0].length] * spread;
        else if (o.shift) m = o.shift(x, y) * spread;
        solve(x, y, i, m);
        if (kern) for (let c = 0; c < n; c++) {
          const err = (v[c] - out[c]) * spread / kern[1];
          const list = kern[0]; for (let t = 0; t < list.length; t++) { const q = list[t], X = x + dir * q[0], Y = y + q[1]; if (X >= 0 && X < w && Y < h) buf[(Y * w + X) * n + c] += err * q[2]; }
        } else if (variable) for (let c = 0; c < n; c++) {
          let tone = clamp(lin ? toSrgb(orig[i + c]) : orig[i + c]);
          if (!near && top > 1) tone = (tone % step) * top;
          const t = (tone + .5 | 0) * 3, err = (v[c] - out[c]) * spread;
          push(x + dir, y, c, err * OSTRO[t]); push(x - dir, y + 1, c, err * OSTRO[t + 1]); push(x, y + 1, c, err * OSTRO[t + 2]);
        }
      }
    }
  }
  return g;
}

function prepGrid(g, p) {              // contrasto, mezzi toni e nitidezza prima del dithering
  if (p.sharp) { const b = boxBlur(g, 1).data, d = g.data, a = p.sharp / 40; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] += (d[i + c] - b[i + c]) * a; }
  if (p.contrast || p.mids) {
    const f = p.contrast > 0 ? 1 + p.contrast / 50 : 1 + p.contrast / 100, e = 2 ** (-(p.mids || 0) / 100);
    const t = new Uint8ClampedArray(256).map((_, v) => (255 * (v / 255) ** e - 128) * f + 128);
    each(g, (d, i) => { for (let c = 0; c < 3; c++) d[i + c] = t[d[i + c]]; });
  }
  return g;
}
function dotShapes(g, W, H, shape, bg) {   // ogni cella diventa un punto con una forma, sul colore di fondo
  const o = img(W, H), S = new Uint32Array(g.data.buffer), D = new Uint32Array(o.data.buffer), c = rgb(bg), back = (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0;
  const cw = W / g.w, ch = H / g.h;
  for (let y = 0; y < H; y++) {
    const gy = (y + .5) / ch, j = Math.min(g.h - 1, gy | 0), v = gy - j - .5;
    for (let x = 0; x < W; x++) {
      const gx = (x + .5) / cw, i = Math.min(g.w - 1, gx | 0), u = gx - i - .5;
      const inside = shape === 'tondo' ? u * u + v * v < .2 : shape === 'rombo' ? Math.abs(u) + Math.abs(v) < .55 : shape === 'righe' ? Math.abs(v) < .32 : Math.abs(u) < .38 && Math.abs(v) < .38;
      D[y * W + x] = inside ? S[j * g.w + i] : back;
    }
  }
  return o;
}

const DIFF = ['floyd', 'atkinson', 'jarvis', 'stucki', 'burkes', 'sierra', 'sierra2', 'sierralite', 'falsefloyd', 'fan', 'shiaufan', 'stevenson', 'ostro', 'linee', 'colonne', 'diagonali', 'riemersma', 'punti'];
const isDiff = p => DIFF.includes(p.algo);
const paletted = p => p.mode === 'palette' || p.mode === 'toni';
/* parametri di colore condivisi da tutti gli effetti di dithering */
const colorParams = (dflt = 'duo') => [
  O('mode', 'Colore', [['duo', 'Due toni'], ['colore', 'Originale'], ['palette', 'Palette'], ['toni', 'Palette per luminosità']], dflt),
  when(C('dark', 'Scuro', '#141413'), p => p.mode === 'duo'), when(C('light', 'Chiaro', '#f2eee3'), p => p.mode === 'duo'),
  when(O('pal', 'Palette', [...Object.entries(PAL), ['auto', "Dall'immagine"], ['mia', 'Personale']], 'riso'), paletted),
  when(R('ncol', 'Numero di colori', 2, 16, 6), p => paletted(p) && p.pal === 'auto'),
  when(C('c1', 'Colore 1', '#141413'), p => paletted(p) && p.pal === 'mia'), when(C('c2', 'Colore 2', '#1f4e9b'), p => paletted(p) && p.pal === 'mia'),
  when(C('c3', 'Colore 3', '#d9372b'), p => paletted(p) && p.pal === 'mia'), when(C('c4', 'Colore 4', '#f1ead8'), p => paletted(p) && p.pal === 'mia'),
  when(O('dist', 'Scelta del colore', [['classica', 'Classica'], ['oklab', 'Percettiva (OKLab)']], 'classica'), p => p.mode === 'palette')
];
const toneParams = () => [R('contrast', 'Contrasto', -100, 100, 0), R('mids', 'Mezzi toni', -100, 100, 0), R('sharp', 'Nitidezza', 0, 100, 0)];
const paletteOf = (p, g) => p.pal === 'mia' ? [p.c1, p.c2, p.c3, p.c4].map(rgb) : p.pal === 'auto' ? autoPalette(g, p.ncol) : PALETTES[p.pal].map(rgb);
/* esegue il motore scegliendo il modo colore; extra = parametri dell'algoritmo */
function runColor(g, p, extra) {
  const lo = rgb(p.dark), hi = rgb(p.light);
  const o = { mono: p.mode === 'duo' || p.mode === 'toni', lo, hi, pal: null, dist: p.dist, levels: p.levels || 2, spread: (p.spread ?? 100) / 100, bias: p.bias || 0, lin: p.space === 'lineare', serp: p.serp !== 0, jitter: (p.jitter || 0) / 100, ...extra };
  if (p.mode === 'palette') {
    o.pal = paletteOf(p, g);
    // colori fuori palette farebbero accumulare l'errore in macchie: lo si limita (non nel caso classico, che resta com'era)
    o.tame = o.lin || p.dist === 'oklab' || p.pal === 'auto' || p.pal === 'mia';
  }
  if (p.mode === 'toni') {              // dithering sulla luminosità, poi rampa di colori dal più scuro
    const ramp = paletteOf(p, g).sort((a, b) => .299 * a[0] + .587 * a[1] + .114 * a[2] - .299 * b[0] - .587 * b[1] - .114 * b[2]), top = ramp.length - 1;
    Object.assign(o, { levels: ramp.length, lo: [0, 0, 0], hi: [255, 255, 255] });
    ditherGrid(g, o);
    return each(g, (d, i) => { const c = ramp[Math.round(d[i] / 255 * top)]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; });
  }
  return ditherGrid(g, o);
}
const gridOf = (s, size, k) => { const c = Math.max(1, size * k); return shrink(s, Math.max(1, Math.round(s.w / c)), Math.max(1, Math.round(s.h / c))); };

def('dither', { name: 'Dithering', group: 'Dithering', params: [O('algo', 'Algoritmo', [['floyd', 'Floyd'], ['atkinson', 'Atkinson'], ['jarvis', 'Jarvis'], ['stucki', 'Stucki'], ['burkes', 'Burkes'], ['sierra', 'Sierra'], ['bayer2', 'Bayer 2'], ['bayer4', 'Bayer 4'], ['bayer8', 'Bayer 8'], ['cluster', 'Grappolo'], ['rumore', 'Rumore'], ['linee', 'Strisce'],
      ['sierra2', 'Sierra 2 righe'], ['sierralite', 'Sierra leggero'], ['falsefloyd', 'Floyd ridotto'], ['fan', 'Fan'], ['shiaufan', 'Shiau-Fan'], ['stevenson', 'Stevenson-Arce'], ['ostro', 'Ostromoukhov'], ['riemersma', 'Riemersma'], ['punti', 'Punti (Knuth)'], ['colonne', 'Colonne'], ['diagonali', 'Diagonali'], ['bayer16', 'Bayer 16'], ['blu', 'Rumore blu'], ['ign', 'Trama fine']], 'atkinson'),
      R('size', 'Grana', 1, 24, 4), ...colorParams(), when(R('levels', 'Livelli', 2, 8, 2), p => !paletted(p)), R('spread', 'Intensità', 0, 150, 100, '%'), R('bias', 'Esposizione', -100, 100, 0), ...toneParams(),
      O('space', 'Calcolo della luce', [['schermo', 'Schermo'], ['lineare', 'Lineare (fedele)']], 'schermo'),
      when(O('serp', 'Serpentina', YESNO, 1), p => isDiff(p) && p.algo !== 'riemersma' && p.algo !== 'punti'),
      when(R('jitter', 'Disturbo soglia', 0, 100, 0, '%'), isDiff),
      when(R('seed', 'Variante', 0, 50, 0), p => p.algo === 'rumore'),
      O('shape', 'Forma del punto', [['pieno', 'Pieno'], ['quadro', 'Quadretti'], ['tondo', 'Tondo'], ['rombo', 'Rombo'], ['righe', 'Righe']], 'pieno'),
      when(C('bg', 'Fondo tra i punti', '#141413'), p => p.shape !== 'pieno')],
  run(s, p, k) {
    const g = prepGrid(gridOf(s, p.size, k), p), a = p.algo, seed = p.seed * 17.3;
    const matrix = a === 'bayer2' ? BAYER(2) : a === 'bayer4' ? BAYER(4) : a === 'bayer8' ? BAYER(8) : a === 'bayer16' ? BAYER(16) : a === 'cluster' ? CLUSTER : a === 'blu' ? blueNoise() : null;
    const shift = a === 'rumore' ? (x, y) => rnd(x + seed, y) - .5 : a === 'ign' ? (x, y) => (52.9829189 * ((.06711056 * x + .00583715 * y) % 1)) % 1 - .5 : null;
    // "linee", "colonne" e "diagonali" vivono di una sola direzione: niente serpentina
    const one = a === 'linee' || a === 'colonne' || a === 'diagonali';
    runColor(g, p, { kind: a, kern: KERNELS[a], matrix, shift, ...(one && { serp: false }) });
    return p.shape === 'pieno' ? grow(g, s.w, s.h) : dotShapes(g, s.w, s.h, p.shape, p.bg);
  } });

/* ---------- Dithering a motivo: soglie disegnate (linee, cerchi, croci...) con angolo ---------- */
const tri = v => Math.abs(v - Math.floor(v) - .5) * 2;   // onda triangolare 0..1..0
const MOTIVI = {                       // (u, v) in [-0.5, 0.5] dentro la piastrella -> ordine di accensione
  linee: (u, v) => Math.abs(v),
  colonne: u => Math.abs(u),
  griglia: (u, v) => Math.min(Math.abs(u), Math.abs(v)),
  tratteggio: (u, v) => Math.min(tri(u + v), tri(u - v)),
  punti: (u, v) => Math.hypot(u, v),
  esagoni: (u, v) => Math.min(Math.hypot(u, v), Math.hypot(Math.abs(u) - .5, Math.abs(v) - .5)),
  cerchi: (u, v) => tri(Math.hypot(u, v) * 2.5),
  rombi: (u, v) => Math.abs(u) + Math.abs(v),
  quadrati: (u, v) => tri(Math.max(Math.abs(u), Math.abs(v)) * 4),
  croci: (u, v) => Math.min(Math.abs(u), Math.abs(v)) * 3 + Math.max(Math.abs(u), Math.abs(v)),
  stelle: (u, v) => Math.sqrt(Math.abs(u)) + Math.sqrt(Math.abs(v)),
  spirale: (u, v) => tri(Math.hypot(u, v) * 3 - Math.atan2(v, u) / (2 * Math.PI)),
  onde: (u, v) => tri(v + .22 * Math.sin(u * 2 * Math.PI) + .5),
  zigzag: (u, v) => tri(v + Math.abs(u) + .25),
  mattoni: (u, v) => { const row = v < 0 ? 0 : 1, x = (u + row * .5 + 1) % 1; return Math.min(Math.abs(x - .5), Math.abs(Math.abs(v) - .25) * 2); },
  scacchi: (u, v) => (u * v > 0 ? 0 : 1) + Math.hypot(Math.abs(u) - .25, Math.abs(v) - .25),
  squame: (u, v) => tri(Math.min(Math.hypot(u, v - .5), Math.hypot(u - .5, v), Math.hypot(u + .5, v)) * 3)
};
const TILE = 64;
function tile(kind) {                  // soglie equalizzate: ogni tono copre la giusta percentuale
  const f = MOTIVI[kind], list = [];
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) list.push([f((x + .5) / TILE - .5, (y + .5) / TILE - .5) + rnd(x, y) * 1e-6, y * TILE + x]);
  list.sort((a, b) => a[0] - b[0]);
  const t = new Float32Array(TILE * TILE);
  list.forEach(([, i], r) => t[i] = .5 - (r + .5) / list.length);   // ordine basso = si accende per primo
  return t;
}
def('motivo', { name: 'Dithering a motivo', group: 'Dithering', params: [
    O('kind', 'Motivo', [['linee', 'Linee'], ['colonne', 'Colonne'], ['griglia', 'Griglia'], ['tratteggio', 'Tratteggio'], ['punti', 'Punti'], ['esagoni', 'Punti sfalsati'], ['cerchi', 'Cerchi'], ['rombi', 'Rombi'], ['quadrati', 'Quadrati'], ['croci', 'Croci'], ['stelle', 'Stelle'], ['spirale', 'Spirale'], ['onde', 'Onde'], ['zigzag', 'Zigzag'], ['mattoni', 'Mattoni'], ['scacchi', 'Scacchi'], ['squame', 'Squame']], 'linee'),
    R('period', 'Passo del motivo', 4, 80, 16), R('angle', 'Angolo', -90, 90, 45, '°'), R('size', 'Grana', 1, 12, 2), ...colorParams(),
    when(R('levels', 'Livelli', 2, 8, 2), p => !paletted(p)), R('spread', 'Intensità', 0, 150, 100, '%'), R('bias', 'Esposizione', -100, 100, 0), ...toneParams()],
  run(s, p, k) {
    const g = prepGrid(gridOf(s, p.size, k), p), t = tile(p.kind), cell = s.w / g.w;
    const per = Math.max(2, p.period * k / cell), a = p.angle * Math.PI / 180, ca = Math.cos(a) * TILE / per, sa = Math.sin(a) * TILE / per;
    runColor(g, p, { shift: (x, y) => t[(Math.floor(y * ca - x * sa) & 63) * TILE + (Math.floor(x * ca + y * sa) & 63)] });
    return grow(g, s.w, s.h);
  } });

/* ---------- Dithering modulato: un'onda sposta la soglia mentre l'errore si diffonde ---------- */
def('modulazione', { name: 'Dithering modulato', group: 'Dithering', params: [
    O('wave', 'Forma', [['righe', 'Righe'], ['onde', 'Onde'], ['cerchi', 'Cerchi'], ['raggi', 'Raggi'], ['maglia', 'Maglia'], ['nuvole', 'Nuvole'], ['glitch', 'Blocchi']], 'onde'),
    R('period', 'Passo', 4, 120, 18), R('depth', 'Forza modulazione', 0, 200, 90, '%'), when(R('angle', 'Angolo', -90, 90, 0, '°'), p => p.wave === 'righe' || p.wave === 'onde' || p.wave === 'maglia'),
    when(XY[0], p => p.wave === 'cerchi' || p.wave === 'raggi'), when(XY[1], p => p.wave === 'cerchi' || p.wave === 'raggi'),
    when(R('seed', 'Variante', 0, 50, 1), p => p.wave === 'nuvole' || p.wave === 'glitch'),
    O('algo', 'Diffusione', [['floyd', 'Floyd'], ['atkinson', 'Atkinson'], ['jarvis', 'Jarvis'], ['linee', 'Strisce'], ['colonne', 'Colonne'], ['nessuna', 'Nessuna']], 'floyd'),
    R('size', 'Grana', 1, 16, 2), ...colorParams(), when(R('levels', 'Livelli', 2, 8, 2), p => !paletted(p)), R('spread', 'Intensità', 0, 150, 100, '%'), R('bias', 'Esposizione', -100, 100, 0), ...toneParams()],
  run(s, p, k) {
    const g = prepGrid(gridOf(s, p.size, k), p), cell = s.w / g.w, per = Math.max(2, p.period * k / cell), f = 2 * Math.PI / per;
    const a = p.angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cx = p.x / 100 * g.w, cy = p.y / 100 * g.h, depth = p.depth / 100, spokes = Math.max(3, Math.round(600 / p.period));
    const wave = {
      righe: (x, y) => Math.sin((y * ca - x * sa) * f),
      onde: (x, y) => { const u = x * ca + y * sa, v = y * ca - x * sa; return Math.sin((v + Math.sin(u * f / 4) * per) * f); },
      cerchi: (x, y) => Math.sin(Math.hypot(x - cx, y - cy) * f),
      raggi: (x, y) => Math.sin(Math.atan2(y - cy, x - cx) * spokes),
      maglia: (x, y) => Math.sin((x * ca + y * sa) * f) * Math.sin((y * ca - x * sa) * f),
      nuvole: (x, y) => fbm(x / per, y / per, p.seed * 31) * 4 - 2,
      glitch: (x, y) => rnd(Math.floor(x / per / 1.5) + p.seed * 13, Math.floor(y / per * 2)) * 2 - 1
    }[p.wave];
    const one = p.algo === 'linee' || p.algo === 'colonne';
    // lo spostamento entra nella scelta del colore ma resta nell'errore: l'immagine conserva i toni
    runColor(g, p, { kern: KERNELS[p.algo], shift: (x, y) => wave(x, y) * depth * .5, ...(one && { serp: false }) });
    return grow(g, s.w, s.h);
  } });

/* ---------- Dithering per canali: ogni inchiostro ha la sua griglia, con fuori registro ---------- */
def('dithercanali', { name: 'Dithering a canali', group: 'Dithering', params: [
    O('inks', 'Canali', [['rgb', 'Luce RGB'], ['cmyk', 'Inchiostri CMYK'], ['due', 'Due inchiostri']], 'cmyk'),
    O('algo', 'Algoritmo', [['floyd', 'Floyd'], ['atkinson', 'Atkinson'], ['sierralite', 'Sierra leggero'], ['bayer4', 'Bayer 4'], ['bayer8', 'Bayer 8'], ['blu', 'Rumore blu'], ['cluster', 'Grappolo']], 'atkinson'),
    R('size', 'Grana', 2, 16, 3), R('shift', 'Fuori registro', 0, 40, 6), R('angle', 'Direzione', 0, 360, 30, '°'), R('bias', 'Esposizione', -100, 100, 0),
    when(C('paper', 'Carta', '#f4efe3'), p => p.inks !== 'rgb'),
    when(C('ink1', 'Primo inchiostro', '#ff48b0'), p => p.inks === 'due'), when(C('ink2', 'Secondo inchiostro', '#0078bf'), p => p.inks === 'due')],
  run(s, p, k) {
    const g = gridOf(s, p.size, k), { w, h } = g, n = w * h, d = g.data;
    const matrix = p.algo === 'bayer4' ? BAYER(4) : p.algo === 'bayer8' ? BAYER(8) : p.algo === 'cluster' ? CLUSTER : p.algo === 'blu' ? blueNoise() : null;
    const count = p.inks === 'rgb' ? 3 : p.inks === 'cmyk' ? 4 : 2, planes = [];
    for (let c = 0; c < count; c++) {
      const t = img(w, h);
      for (let i = 0, q = 0; i < n; i++, q += 4) {
        const r = clamp(d[q] + p.bias), gr = clamp(d[q + 1] + p.bias), b = clamp(d[q + 2] + p.bias);
        let v;                          // 0 = inchiostro pieno per CMYK e due inchiostri; luce per RGB
        if (p.inks === 'rgb') v = c === 0 ? r : c === 1 ? gr : b;
        else {
          const max = Math.max(r, gr, b);
          if (p.inks === 'cmyk') v = c === 3 ? max : max ? 255 - (max - (c === 0 ? r : c === 1 ? gr : b)) / max * 255 : 255;
          else v = c === 0 ? r * .5 + b * .5 - (255 - gr) * .15 : gr * .6 + b * .4 - (255 - r) * .25;
        }
        t.data[q] = t.data[q + 1] = t.data[q + 2] = v; t.data[q + 3] = 255;
      }
      planes.push(ditherGrid(t, { mono: true, lo: [0, 0, 0], hi: [255, 255, 255], levels: 2, spread: 1, bias: 0, serp: true, kern: KERNELS[p.algo], matrix: matrix && (c % 2 ? matrix.map(r => r.slice().reverse()) : matrix) }).data);
    }
    const inks = p.inks === 'cmyk' ? ['#00aeef', '#ec008c', '#ffed00', '#1d1d1b'].map(rgb) : p.inks === 'due' ? [rgb(p.ink1), rgb(p.ink2)] : null, paper = rgb(p.paper);
    const o = img(s.w, s.h), D = o.data, off = [];
    for (let c = 0; c < count; c++) { const a = p.angle * Math.PI / 180 + c * 2 * Math.PI / count, r = c === 3 ? 0 : p.shift * k; off.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]); }
    for (let y = 0, q = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, q += 4) {
      let r = inks ? paper[0] : 0, gr = inks ? paper[1] : 0, b = inks ? paper[2] : 0;
      for (let c = 0; c < count; c++) {
        const X = Math.min(s.w - 1, Math.max(0, x - off[c][0])), Y = Math.min(s.h - 1, Math.max(0, y - off[c][1]));
        const on = planes[c][(((Y * h / s.h) | 0) * w + ((X * w / s.w) | 0)) * 4] > 127;
        if (!inks) { if (on) { if (c === 0) r = 255; else if (c === 1) gr = 255; else b = 255; } }
        else if (!on) { r = r * inks[c][0] / 255; gr = gr * inks[c][1] / 255; b = b * inks[c][2] / 255; }
      }
      D[q] = r; D[q + 1] = gr; D[q + 2] = b; D[q + 3] = 255;
    }
    return o;
  } });

/* Colore */

def('duotono', { name: 'Mappa colore', group: 'Colore', params: [C('dark', 'Ombre', '#1d2a6d'), C('mid', 'Mezzi toni', '#d9462f'), C('light', 'Luci', '#f6e7b0')],
  run(s, p) { const a = rgb(p.dark), m = rgb(p.mid), b = rgb(p.light); return each(copy(s), (d, i) => { const t = lum(d, i) / 255 * 2, from = t < 1 ? a : m, to = t < 1 ? m : b, u = t < 1 ? t : t - 1; d[i] = from[0] + (to[0] - from[0]) * u; d[i + 1] = from[1] + (to[1] - from[1]) * u; d[i + 2] = from[2] + (to[2] - from[2]) * u; }); } });

def('posterizza', { name: 'Posterizza', group: 'Colore', params: [R('levels', 'Livelli', 2, 12, 4)],
  run(s, p) { const st = 255 / (p.levels - 1); return each(copy(s), (d, i) => { for (let c = 0; c < 3; c++) d[i + c] = Math.round(d[i + c] / st) * st; }); } });

def('soglia', { name: 'Soglia', group: 'Colore', params: [R('level', 'Soglia', 0, 255, 128), C('dark', 'Scuro', '#141413'), C('light', 'Chiaro', '#f2eee3')],
  run(s, p) { const a = rgb(p.dark), b = rgb(p.light); return each(copy(s), (d, i) => { const c = lum(d, i) > p.level ? b : a; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }); } });

/* ---------- Regolazioni di colore ---------- */
const lut = fn => new Uint8ClampedArray(256).map((_, v) => Math.round(fn(v / 255) * 255));
const applyLut = (s, r, g = r, b = r) => each(copy(s), (d, i) => { d[i] = r[d[i]]; d[i + 1] = g[d[i + 1]]; d[i + 2] = b[d[i + 2]]; });
function curve(pts) {                  // curva morbida e monotona per punti [x, y] in 0-1 (Fritsch-Carlson)
  const n = pts.length, dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 2 / (1 / m[i - 1] + 1 / m[i]);
  return x => {
    let i = 0; while (i < n - 2 && x > pts[i + 1][0]) i++;
    const h = dx[i], u = Math.min(1, Math.max(0, (x - pts[i][0]) / h)), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * pts[i][1] + (u3 - 2 * u2 + u) * h * t[i] + (-2 * u3 + 3 * u2) * pts[i + 1][1] + (u3 - u2) * h * t[i + 1];
  };
}
const CH = [['tutti', 'Tutti'], ['r', 'Rosso'], ['g', 'Verde'], ['b', 'Blu']];
const onChannel = (s, ch, t) => { const id = lut(v => v); return ch === 'tutti' ? applyLut(s, t) : applyLut(s, ch === 'r' ? t : id, ch === 'g' ? t : id, ch === 'b' ? t : id); };

def('tonalita', { name: 'Tonalità e saturazione', group: 'Colore', params: [R('hue', 'Tonalità', -180, 180, 0, '°'), R('sat', 'Saturazione', -100, 100, 25), R('vib', 'Vividezza', -100, 100, 0), R('temp', 'Temperatura', -100, 100, 0), R('tint', 'Tinta verde/magenta', -100, 100, 0), R('light', 'Luminosità', -100, 100, 0), O('colorize', 'Colora tutto', YESNO, 0), when(C('ink', 'Colore', '#c0603a'), p => p.colorize === 1)],
  run(s, p) {                          // matrice di rotazione della tinta a luminanza costante, poi saturazione e vividezza
    const a = p.hue * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), sat = 1 + p.sat / 100, vib = p.vib / 100, ink = rgb(p.ink), il = .299 * ink[0] + .587 * ink[1] + .114 * ink[2];
    const M = [.299 + .701 * co + .168 * si, .587 - .587 * co + .330 * si, .114 - .114 * co - .497 * si,
      .299 - .299 * co - .328 * si, .587 + .413 * co + .035 * si, .114 - .114 * co + .292 * si,
      .299 - .3 * co + 1.25 * si, .587 - .588 * co - 1.05 * si, .114 + .886 * co - .203 * si];
    const gain = [1 + p.temp / 400 + p.tint / 800, 1 - p.tint / 400, 1 - p.temp / 400 + p.tint / 800], e = 2 ** (-p.light / 100);
    const t = lut(v => v ** e);
    return each(copy(s), (d, i) => {
      let r = d[i] * gain[0], g = d[i + 1] * gain[1], b = d[i + 2] * gain[2];
      if (p.hue) [r, g, b] = [M[0] * r + M[1] * g + M[2] * b, M[3] * r + M[4] * g + M[5] * b, M[6] * r + M[7] * g + M[8] * b];
      const l = .299 * r + .587 * g + .114 * b, k = sat * (1 + vib * (1 - (Math.max(r, g, b) - Math.min(r, g, b)) / 255));
      r = l + (r - l) * k; g = l + (g - l) * k; b = l + (b - l) * k;
      if (p.colorize) { const u = clamp(l); const f = u < il ? u / il : (255 - u) / (255 - il), base = u < il ? 0 : 255; r = base + (ink[0] - base) * f; g = base + (ink[1] - base) * f; b = base + (ink[2] - base) * f; }
      d[i] = t[clamp(r) | 0]; d[i + 1] = t[clamp(g) | 0]; d[i + 2] = t[clamp(b) | 0];
    });
  } });

def('livelli', { name: 'Livelli', group: 'Colore', params: [O('ch', 'Canale', CH, 'tutti'), O('auto', 'Automatico', YESNO, 0), when(R('black', 'Punto nero', 0, 254, 20), p => p.auto !== 1), when(R('white', 'Punto bianco', 1, 255, 235), p => p.auto !== 1), R('gamma', 'Mezzi toni', -100, 100, 0), R('lo', 'Uscita minima', 0, 255, 0), R('hi', 'Uscita massima', 0, 255, 255)],
  run(s, p) {
    let black = p.black, white = p.white;
    if (p.auto) { const hist = new Uint32Array(256), d = s.data; for (let i = 0; i < d.length; i += 4) hist[lum(d, i) | 0]++; const cut = d.length / 4 * .005; let n = 0; for (black = 0; black < 254 && (n += hist[black]) < cut; black++); n = 0; for (white = 255; white > 1 && (n += hist[white]) < cut; white--); }
    white = Math.max(white, black + 1);
    const e = 2 ** (-p.gamma / 100);
    return onChannel(s, p.ch, lut(v => (p.lo + (p.hi - p.lo) * Math.min(1, Math.max(0, (v * 255 - black) / (white - black))) ** e) / 255));
  } });

const CURVE = { mia: null, contrasto: [0, 18, 50, 82, 100], morbida: [8, 30, 52, 72, 92], opaca: [14, 26, 50, 75, 94], solare: [0, 70, 100, 70, 0], inverti: [100, 75, 50, 25, 0], notte: [0, 10, 28, 60, 95] };
const own = p => p.preset === 'mia';
def('curve', { name: 'Curve', group: 'Colore', params: [O('ch', 'Canale', CH, 'tutti'), O('preset', 'Curva', [['mia', 'Personale'], ['contrasto', 'Contrasto a S'], ['morbida', 'Morbida'], ['opaca', 'Opaca'], ['notte', 'Cupa'], ['solare', 'Solarizzata'], ['inverti', 'Negativo']], 'mia'),
    when(R('p0', 'Nero', 0, 100, 0), own), when(R('p1', 'Ombre', 0, 100, 18), own), when(R('p2', 'Mezzi toni', 0, 100, 50), own), when(R('p3', 'Luci', 0, 100, 82), own), when(R('p4', 'Bianco', 0, 100, 100), own), R('amount', 'Quantità', 0, 100, 100, '%')],
  run(s, p) {
    const y = CURVE[p.preset] || [p.p0, p.p1, p.p2, p.p3, p.p4], f = curve(y.map((v, i) => [i / 4, v / 100])), a = p.amount / 100;
    return onChannel(s, p.ch, lut(v => v + (f(v) - v) * a));
  } });

const GRADS = { alba: ['#1b1f4a', '#6b2d73', '#e0525a', '#ffa552', '#fff0c2'], termico: ['#05010f', '#3b0f8f', '#c81d77', '#ff7a00', '#ffe600', '#ffffff'], acido: ['#12002e', '#ff2bd6', '#00e5ff', '#d9ff00'], rame: ['#140a08', '#5c2a1c', '#c46b3b', '#f3d2a8'], oceano: ['#03121f', '#0f4c6b', '#27a3a0', '#e8f6e9'], foglia: ['#0d1a12', '#2e5d3a', '#a3b84c', '#f7f0c6'], pop: ['#23135e', '#e8352e', '#ffd000', '#fdf6e3'], argento: ['#0e0f12', '#4a4f59', '#a9b0bb', '#f6f7f9'] };
const stop = (i, c) => when(C('s' + i, 'Colore ' + i, c), p => p.preset === 'mio' && p.n >= i);
def('mappagradiente', { name: 'Mappa sfumata', group: 'Colore', params: [O('preset', 'Sfumatura', [['alba', 'Alba'], ['termico', 'Termico'], ['acido', 'Acido'], ['rame', 'Rame'], ['oceano', 'Oceano'], ['foglia', 'Foglia'], ['pop', 'Pop'], ['argento', 'Argento'], ['auto', "Dall'immagine"], ['mio', 'Personale']], 'alba'),
    when(R('n', 'Numero di colori', 2, 6, 4), p => p.preset === 'mio' || p.preset === 'auto'), stop(1, '#141433'), stop(2, '#7a2a6e'), stop(3, '#ee6c4d'), stop(4, '#f6e7b0'), stop(5, '#bfe3ff'), stop(6, '#ffffff'),
    O('invert', 'Inverti', YESNO, 0), O('hard', 'Passaggi', [[0, 'Sfumati'], [1, 'Netti']], 0), R('cycles', 'Ripetizioni', 1, 6, 1), R('shift', 'Centro', -100, 100, 0), R('mix', 'Quantità', 0, 100, 100, '%')],
  run(s, p) {
    let stops = p.preset === 'mio' ? [p.s1, p.s2, p.s3, p.s4, p.s5, p.s6].slice(0, p.n).map(rgb) : p.preset === 'auto' ? autoPalette(s, p.n) : GRADS[p.preset].map(rgb);
    if (p.invert) stops = stops.slice().reverse();
    const lab = stops.map(c => okLab(c[0], c[1], c[2])), e = 2 ** (-p.shift / 100), map = [];
    for (let v = 0; v < 256; v++) {
      let t = (v / 255) ** e * p.cycles; if (p.cycles > 1) { const q = t % 2; t = q > 1 ? 2 - q : q; }   // andata e ritorno: nessuno stacco
      if (p.hard) map[v] = stops[Math.min(stops.length - 1, t * stops.length | 0)];
      else { const x = t * (stops.length - 1), i = Math.min(stops.length - 2, x | 0), u = x - i; map[v] = fromOk(...[0, 1, 2].map(c => lab[i][c] + (lab[i + 1][c] - lab[i][c]) * u)); }
    }
    const a = p.mix / 100;
    return each(copy(s), (d, i) => { const c = map[lum(d, i) + .5 | 0]; for (let j = 0; j < 3; j++) d[i + j] += (c[j] - d[i + j]) * a; });
  } });

const zone = z => p => p.zone === z;
const bal = (z, name) => [['r', 'Ciano / Rosso'], ['g', 'Magenta / Verde'], ['b', 'Giallo / Blu']].map(([c, label]) => when(R(z + c, label + ' · ' + name, -100, 100, z === 'o' && c === 'b' ? 30 : z === 'l' && c === 'r' ? 30 : 0), zone(z)));
def('bilanciamento', { name: 'Bilanciamento colore', group: 'Colore', params: [O('zone', 'Zona', [['o', 'Ombre'], ['m', 'Mezzi toni'], ['l', 'Luci']], 'o'), ...bal('o', 'ombre'), ...bal('m', 'mezzi'), ...bal('l', 'luci'), O('keep', 'Mantieni luminosità', YESNO, 1)],
  run(s, p) {
    const w = [v => (1 - v) ** 2, v => 4 * v * (1 - v), v => v * v];     // peso di ombre, mezzi, luci
    const off = ['r', 'g', 'b'].map(c => new Float32Array(256).map((_, v) => (p['o' + c] * w[0](v / 255) + p['m' + c] * w[1](v / 255) + p['l' + c] * w[2](v / 255)) * .7));
    return each(copy(s), (d, i) => {
      const l = lum(d, i) + .5 | 0;
      let r = d[i] + off[0][l], g = d[i + 1] + off[1][l], b = d[i + 2] + off[2][l];
      if (p.keep) { const dl = l - (.299 * r + .587 * g + .114 * b); r += dl; g += dl; b += dl; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    });
  } });

/* Look pellicola: curve per canale [nero..bianco], saturazione, tinta di ombre e luci. Ricette nostre. */
const FILM = {
  caldo: { r: [4, 28, 56, 80, 99], g: [2, 24, 50, 76, 97], b: [6, 24, 45, 68, 90], sat: 1.05 },
  freddo: { r: [2, 21, 47, 74, 96], g: [3, 25, 51, 76, 97], b: [8, 31, 56, 79, 99], sat: .95 },
  sbiadito: { r: [12, 30, 53, 74, 92], g: [11, 29, 52, 73, 91], b: [15, 32, 52, 70, 87], sat: .75 },
  diapositiva: { r: [0, 17, 52, 83, 100], g: [0, 18, 51, 81, 99], b: [1, 21, 52, 80, 98], sat: 1.3 },
  istantanea: { r: [9, 30, 58, 80, 95], g: [7, 27, 54, 78, 94], b: [18, 34, 50, 68, 85], sat: .85, shadow: [-8, 4, 14], high: [10, 4, -10] },
  cross: { r: [0, 15, 50, 86, 100], g: [3, 22, 55, 83, 98], b: [18, 33, 48, 63, 82], sat: 1.15 },
  arancio: { r: [1, 21, 51, 80, 99], g: [3, 24, 50, 75, 97], b: [7, 28, 50, 71, 93], sat: 1.05, shadow: [-22, 6, 20], high: [20, 4, -20] },
  bleach: { r: [0, 15, 50, 85, 100], g: [0, 15, 50, 85, 100], b: [1, 17, 51, 85, 99], sat: .35 },
  noir: { r: [0, 14, 46, 82, 100], g: [0, 14, 46, 82, 100], b: [0, 14, 46, 82, 100], sat: 0 },
  seppia: { r: [8, 32, 60, 82, 97], g: [5, 26, 50, 73, 92], b: [3, 18, 37, 59, 82], sat: 0, mono: 1 },
  cianotipia: { r: [3, 9, 25, 57, 93], g: [10, 28, 50, 73, 95], b: [24, 49, 69, 84, 95], sat: 0, mono: 1 }
};
def('pellicola', { name: 'Pellicola', group: 'Colore', params: [O('look', 'Aspetto', [['caldo', 'Caldo'], ['freddo', 'Freddo'], ['sbiadito', 'Sbiadito'], ['diapositiva', 'Diapositiva'], ['istantanea', 'Istantanea'], ['cross', 'Sviluppo incrociato'], ['arancio', 'Arancio e ciano'], ['bleach', 'Salto sbianca'], ['noir', 'Bianco e nero'], ['seppia', 'Seppia'], ['cianotipia', 'Cianotipia']], 'caldo'),
    R('amount', 'Quantità', 0, 100, 100, '%'), R('halo', 'Alone rosso sulle luci', 0, 100, 20), R('grain', 'Grana', 0, 100, 20), R('vignette', 'Vignettatura', 0, 100, 25), R('seed', 'Variante', 0, 50, 1)],
  run(s, p, k) {
    const f = FILM[p.look], a = p.amount / 100, [lr, lg, lb] = ['r', 'g', 'b'].map(c => lut(curve(f[c].map((v, i) => [i / 4, v / 100])))), sh = f.shadow || [0, 0, 0], hi = f.high || [0, 0, 0];
    let halo = null;
    if (p.halo) { const m = img(s.w, s.h); for (let i = 0; i < m.data.length; i += 4) m.data[i] = m.data[i + 1] = m.data[i + 2] = (lum(s.data, i) - 190) * 4; halo = boxBlur(m, Math.max(1, Math.round(9 * k))).data; }
    const o = copy(s), d = o.data, { w, h } = s, cell = Math.max(1, 1.6 * k), amp = p.grain * .7, vg = p.vignette / 100;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2], l = lum(d, i), sat = f.sat;
      let r = f.mono ? l : l + (r0 - l) * sat, g = f.mono ? l : l + (g0 - l) * sat, b = f.mono ? l : l + (b0 - l) * sat;
      const u = l / 255, ws = (1 - u) * (1 - u), wh = u * u;
      r = lr[clamp(r) | 0] + sh[0] * ws + hi[0] * wh; g = lg[clamp(g) | 0] + sh[1] * ws + hi[1] * wh; b = lb[clamp(b) | 0] + sh[2] * ws + hi[2] * wh;
      r = r0 + (r - r0) * a; g = g0 + (g - g0) * a; b = b0 + (b - b0) * a;
      if (halo) { const e = halo[i] * p.halo / 100 * (1 - u * .6); r += e * .9; g += e * .25; }
      if (vg) { const dx = x / w - .5, dy = y / h - .5, v = 1 - vg * Math.min(1, (dx * dx + dy * dy) * 2) ** 1.5; r *= v; g *= v; b *= v; }
      if (amp) { const n = (vnoise(x / cell, y / cell, p.seed * 91) - .5) * amp * (1.4 - Math.abs(u - .5)) * 1.6; r += n; g += n; b += n; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    return o;
  } });

const fixedPal = p => p.pal !== 'auto';
def('riduci', { name: 'Riduci colori', group: 'Colore', params: [O('pal', 'Palette', [['auto', "Dall'immagine"], ...Object.entries(PAL)], 'auto'), when(R('ncol', 'Numero di colori', 2, 24, 6), p => !fixedPal(p)), when(O('dist', 'Scelta del colore', [['oklab', 'Percettiva (OKLab)'], ['classica', 'Classica']], 'oklab'), fixedPal), R('smooth', 'Macchie morbide', 0, 20, 2), O('strip', 'Mostra campioni', YESNO, 0)],
  run(s, p, k) {
    const pal = p.pal === 'auto' ? autoPalette(s, p.ncol) : PALETTES[p.pal].map(rgb), near = matcher(pal, p.pal === 'auto' ? 'oklab' : p.dist);
    const r = Math.round(p.smooth * k), o = r ? boxBlur(s, r) : copy(s);
    each(o, (d, i) => { const c = near(d[i], d[i + 1], d[i + 2]); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; });
    if (p.strip) {                     // striscia dei colori in basso
      const hh = Math.round(s.h * .08), d = o.data;
      for (let y = s.h - hh; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = pal[x * pal.length / s.w | 0], i = (y * s.w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }
    }
    return o;
  } });

def('miscela', { name: 'Miscela canali', group: 'Colore', params: [O('swap', 'Scambio', [['gbr', 'Verde Blu Rosso'], ['brg', 'Blu Rosso Verde'], ['bgr', 'Blu Verde Rosso'], ['rbg', 'Rosso Blu Verde'], ['grb', 'Verde Rosso Blu'], ['rgb', 'Nessuno']], 'brg'), O('mono', 'Bianco e nero', YESNO, 0), when(R('wr', 'Peso del rosso', -100, 200, 30, '%'), p => p.mono === 1), when(R('wg', 'Peso del verde', -100, 200, 59, '%'), p => p.mono === 1), when(R('wb', 'Peso del blu', -100, 200, 11, '%'), p => p.mono === 1), O('neg', 'Negativo', [[0, 'No'], [1, 'Colori'], [2, 'Solo luminosità']], 0)],
  run(s, p) {
    const at = [...p.swap].map(c => 'rgb'.indexOf(c));
    return each(copy(s), (d, i) => {
      const px = [d[i], d[i + 1], d[i + 2]];
      let r = px[at[0]], g = px[at[1]], b = px[at[2]];
      if (p.mono) r = g = b = clamp((r * p.wr + g * p.wg + b * p.wb) / 100);
      if (p.neg === 1) { r = 255 - r; g = 255 - g; b = 255 - b; }
      else if (p.neg === 2) { const t = 255 - 2 * (.299 * r + .587 * g + .114 * b); r += t; g += t; b += t; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    });
  } });

})((id, fx) => { if (['motivo', 'modulazione', 'dithercanali', 'tonalita', 'curve', 'mappagradiente', 'bilanciamento', 'pellicola', 'miscela'].includes(id)) reg(id, fx); }))(def);
