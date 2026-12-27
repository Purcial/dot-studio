/* Dithering */
'use strict';
const BAYER = n => { let m = [[0]]; while (m.length < n) { const k = m.length, o = []; for (let y = 0; y < k * 2; y++) { o[y] = []; for (let x = 0; x < k * 2; x++) o[y][x] = 4 * m[y % k][x % k] + [[0, 2], [3, 1]][y / k | 0][x / k | 0]; } m = o; } return m.map(r => r.map(v => (v + .5) / (n * n) - .5)); };
const CLUSTER = [[12, 5, 6, 13], [4, 0, 1, 7], [11, 3, 2, 8], [15, 10, 9, 14]].map(r => r.map(v => (v + .5) / 16 - .5));
const KERNELS = {             // [dx, dy, peso], divisore
  floyd: [[[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]], 16],
  atkinson: [[[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]], 8],
  jarvis: [[[1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]], 48],
  stucki: [[[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]], 42],
  burkes: [[[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2]], 32],
  sierra: [[[1, 0, 5], [2, 0, 3], [-2, 1, 2], [-1, 1, 4], [0, 1, 5], [1, 1, 4], [2, 1, 2], [-1, 2, 2], [0, 2, 3], [1, 2, 2]], 32],
  linee: [[[1, 0, 1]], 1]
};
const PALETTES = { gameboy: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'], riso: ['#f4efe3', '#ff48b0', '#0078bf', '#ffe800', '#1d1d1b'], bauhaus: ['#f1ead8', '#d9372b', '#1f4e9b', '#f2b705', '#151515'], stampa: ['#ffffff', '#00aeef', '#ec008c', '#fff200', '#000000'], terra: ['#2b1d16', '#8b5e3c', '#d9a066', '#efe2c6'], notte: ['#0b0c1e', '#2b2d6e', '#d94e8f', '#ffd9a0'], cga: ['#000000', '#55ffff', '#ff55ff', '#ffffff'], pico: ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'], seppia: ['#24170f', '#6b4a32', '#b89470', '#f3e6cc'], neon: ['#08060f', '#ff2a6d', '#05d9e8', '#d1f7ff'], grigi: ['#111111', '#555555', '#999999', '#dddddd'] };
const PAL = { gameboy: 'Game Boy', riso: 'Riso', bauhaus: 'Bauhaus', stampa: 'CMYK', terra: 'Terra', notte: 'Notte', cga: 'CGA', pico: 'Pico-8', seppia: 'Seppia', neon: 'Neon', grigi: 'Grigi' };

// Matrice ordinata qualsiasi: le celle sono accese nell'ordine dato da f (soglie tutte diverse, -0.5..0.5)
const rankMatrix = (n, f) => {
  const c = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) c.push([f(x, y) + rnd(x, y) * 1e-4, x, y]);
  c.sort((a, b) => a[0] - b[0]);
  const m = Array.from({ length: n }, () => new Array(n));
  c.forEach(([, x, y], i) => m[y][x] = (i + .5) / (n * n) - .5);
  return m;
};

// Blue noise 64x64 col metodo void-and-cluster (Ulichney), calcolato una volta sola
let BLUE = null;
function blueNoise() {
  if (BLUE) return BLUE;
  const N = 64, A = N * N, on = new Uint8Array(A), E = new Float32Array(A), K = [];
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) K.push(x, y, Math.exp(-(x * x + y * y) / 4.5));
  const set = (i, v) => { on[i] = v; const x = i % N, y = i / N | 0, s = v ? 1 : -1; for (let j = 0; j < K.length; j += 3) E[((y + K[j + 1]) & 63) * N + ((x + K[j]) & 63)] += s * K[j + 2]; };
  const find = (v, sign) => { let best = 0, m = -Infinity; for (let i = 0; i < A; i++) if (on[i] === v && E[i] * sign > m) { m = E[i] * sign; best = i; } return best; };
  let ones = 0;
  for (let i = 0; ones < A / 10; i++) { const p = rnd(i, 7) * A | 0; if (!on[p]) { set(p, 1); ones++; } }
  for (let it = 0; it < A; it++) { const c = find(1, 1); set(c, 0); const v = find(0, -1); set(v, 1); if (v === c) break; }
  const start = on.slice(), Es = E.slice(), rank = new Int32Array(A);
  for (let r = ones - 1; r >= 0; r--) { const c = find(1, 1); set(c, 0); rank[c] = r; }
  on.set(start); E.set(Es);
  for (let r = ones; r < A; r++) { const v = find(0, -1); set(v, 1); rank[v] = r; }
  return BLUE = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (rank[y * N + x] + .5) / A - .5));
}

const mod = (a, n) => ((a % n) + n) % n;
const MATRICES = {
  bayer2: () => BAYER(2), bayer4: () => BAYER(4), bayer8: () => BAYER(8), bayer16: () => BAYER(16), cluster: () => CLUSTER,
  cluster8: () => rankMatrix(8, (x, y) => { const u = mod(x + y + .5, 8) - 4, v = mod(x - y + .5, 8) - 4; return (Math.floor((x + y) / 8) + Math.floor((x - y) / 8)) & 1 ? -Math.hypot(u, v) + 20 : Math.hypot(u, v); }),
  blue: blueNoise,
  righeh: () => rankMatrix(4, (x, y) => [0, 2, 1, 3][y] * 10 + [0, 2, 1, 3][x]),
  righev: () => rankMatrix(4, (x, y) => [0, 2, 1, 3][x] * 10 + [0, 2, 1, 3][y]),
  diag: () => rankMatrix(6, (x, y) => mod(x + y, 6) * 10 + mod(x - y, 6)),
  intreccio: () => rankMatrix(8, (x, y) => ((x >> 2) + (y >> 2)) & 1 ? Math.abs((x & 3) - 1.5) * 10 + (y & 3) : Math.abs((y & 3) - 1.5) * 10 + (x & 3)),
  mattoni: () => rankMatrix(8, (x, y) => { const row = y >> 2, bx = mod(x + row * 4, 8); return (y & 3) === 0 || bx === 0 ? mod(x * 3 + y, 8) / 8 : 2 + Math.abs(bx - 4) + Math.abs((y & 3) - 2); }),
  trama: () => rankMatrix(8, (x, y) => Math.min(mod(x - y, 8), mod(x + y, 8)) * 10 + mod(x * 3 + y * 5, 8)),
  spirale: () => rankMatrix(12, (x, y) => { const dx = x - 5.5, dy = y - 5.5; return Math.hypot(dx, dy) / 2.6 + (Math.atan2(dy, dx) / 6.2832 + .5); }),
  anelli: () => rankMatrix(12, (x, y) => { const r = Math.hypot(x - 5.5, y - 5.5); return mod(r, 3) * 10 + r; })
};
const MCACHE = {};

// Nuovi nuclei a diffusione d'errore
Object.assign(KERNELS, {
  falso: [[[1, 0, 3], [0, 1, 3], [1, 1, 2]], 8],
  sierra2: [[[1, 0, 4], [2, 0, 3], [-2, 1, 1], [-1, 1, 2], [0, 1, 3], [1, 1, 2], [2, 1, 1]], 16],
  sierralite: [[[1, 0, 2], [-1, 1, 1], [0, 1, 1]], 4],
  fan: [[[1, 0, 7], [-2, 1, 1], [-1, 1, 3], [0, 1, 5]], 16],
  shiau: [[[1, 0, 4], [-2, 1, 1], [-1, 1, 1], [0, 1, 2]], 8],
  shiau2: [[[1, 0, 8], [-3, 1, 1], [-2, 1, 1], [-1, 1, 2], [0, 1, 4]], 16],
  stevenson: [[[2, 0, 32], [-3, 1, 12], [-1, 1, 26], [1, 1, 30], [3, 1, 16], [-2, 2, 12], [0, 2, 26], [2, 2, 12], [-3, 3, 5], [-1, 3, 12], [1, 3, 12], [3, 3, 5]], 200],
  colonne: [[[0, 1, 1]], 1]
});
// Coefficienti variabili col tono (idea di Ostromoukhov, valori nostri): [tono, destra, giù-sinistra, giù]
const VARPTS = [[0, 13, 0, 5], [4, 8, 0, 5], [12, 7, 3, 3], [24, 3, 2, 1], [48, 8, 5, 4], [64, 2, 1, 1], [85, 4, 3, 1], [96, 5, 2, 3], [112, 4, 3, 3], [128, 1, 1, 0]];
let VAR = null;
const varTable = () => VAR || (VAR = Array.from({ length: 256 }, (_, i) => {
  const t = i > 128 ? 255 - i : i; let j = 1; while (j < VARPTS.length - 1 && VARPTS[j][0] < t) j++;
  const a = VARPTS[j - 1], b = VARPTS[j], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
  const c = [1, 2, 3].map(q => { const na = a[q] / (a[1] + a[2] + a[3]), nb = b[q] / (b[1] + b[2] + b[3]); return na + (nb - na) * f; });
  return c;
}));
// Matrice di classe per la dot diffusion (Knuth)
const KNUTH = [34, 48, 40, 32, 29, 15, 23, 31, 42, 58, 56, 53, 21, 5, 7, 10, 50, 62, 61, 45, 13, 1, 2, 18, 38, 46, 54, 37, 25, 17, 9, 26, 28, 14, 22, 30, 35, 49, 41, 33, 20, 4, 6, 11, 43, 59, 57, 52, 12, 0, 3, 19, 51, 63, 60, 44, 24, 16, 8, 27, 39, 47, 55, 36];

const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return 255 * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); });

// Palette estratta dall'immagine (median cut)
function medianCut(d, count) {
  const px = [], step = Math.max(1, (d.length / 4 / 20000) | 0) * 4;
  for (let i = 0; i < d.length; i += step) px.push([d[i], d[i + 1], d[i + 2]]);
  const boxes = [px];
  while (boxes.length < count) {
    let bi = -1, bc = 0, score = 0;
    boxes.forEach((b, i) => { if (b.length < 2) return; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (const p of b) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; } const sc = (hi - lo) * Math.sqrt(b.length); if (sc > score) { score = sc; bi = i; bc = c; } } });
    if (bi < 0) break;
    const b = boxes[bi].sort((p, q) => p[bc] - q[bc]); let cut = b.length >> 1;
    while (cut < b.length - 1 && b[cut][bc] === b[cut - 1][bc]) cut++;
    boxes.splice(bi, 1, b.slice(0, cut), b.slice(cut));
  }
  return boxes.map(b => [0, 1, 2].map(c => Math.round(b.reduce((a, p) => a + p[c], 0) / b.length)));
}

// Curva di Hilbert: posizione d -> [x, y] in un quadrato n x n (n potenza di 2)
function hilbert(n, d, out) {
  let x = 0, y = 0;
  for (let s = 1; s < n; s *= 2) {
    const rx = 1 & (d >> 1), ry = 1 & (d ^ rx);
    if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } const t = x; x = y; y = t; }
    x += s * rx; y += s * ry; d >>= 2;
  }
  out[0] = x; out[1] = y;
}

const ALGOS = [['floyd', 'Floyd'], ['atkinson', 'Atkinson'], ['jarvis', 'Jarvis'], ['stucki', 'Stucki'], ['burkes', 'Burkes'], ['sierra', 'Sierra'], ['sierra2', 'Sierra 2'], ['sierralite', 'Sierra Lite'], ['falso', 'Floyd corto'], ['fan', 'Fan'], ['shiau', 'Shiau-Fan'], ['shiau2', 'Shiau-Fan 2'], ['stevenson', 'Stevenson'], ['variabile', 'Variabile'], ['riemersma', 'Riemersma'], ['knuth', 'Knuth'],
  ['bayer2', 'Bayer 2'], ['bayer4', 'Bayer 4'], ['bayer8', 'Bayer 8'], ['bayer16', 'Bayer 16'], ['blue', 'Blue noise'], ['ign', 'Gradiente'], ['rumore', 'Rumore'],
  ['cluster', 'Grappolo'], ['cluster8', 'Grappolo 45°'], ['righeh', 'Righe orizz.'], ['righev', 'Righe vert.'], ['diag', 'Diagonali'], ['intreccio', 'Intreccio'], ['mattoni', 'Mattoni'], ['trama', 'Trama'], ['spirale', 'Spirale'], ['anelli', 'Anelli'], ['linee', 'Strisce'], ['colonne', 'Colature']];

def('dither', { name: 'Dithering', group: 'Retini', params: [O('algo', 'Algoritmo', ALGOS, 'atkinson'),
      R('size', 'Grana', 1, 24, 4), O('mode', 'Colore', [['duo', 'Due toni'], ['colore', 'Originale'], ['palette', 'Palette'], ['auto', 'Dalla foto']], 'duo'), when(C('dark', 'Scuro', '#141413'), p => p.mode === 'duo'), when(C('light', 'Chiaro', '#f2eee3'), p => p.mode === 'duo'), when(O('pal', 'Palette', Object.entries(PAL), 'riso'), p => p.mode === 'palette'), when(R('ncol', 'Colori', 2, 16, 6), p => p.mode === 'auto'), when(R('levels', 'Livelli', 2, 8, 2), p => p.mode === 'duo' || p.mode === 'colore'), R('spread', 'Intensità', 0, 150, 100, '%'), R('bias', 'Esposizione', -100, 100, 0),
      R('contrast', 'Contrasto', -100, 100, 0), R('sharp', 'Nitidezza', 0, 200, 0, '%'), R('jitter', 'Disturbo', 0, 100, 0, '%'), when(O('serp', 'Serpentina', YESNO, 1), p => (p.algo in KERNELS && p.algo !== 'linee' && p.algo !== 'colonne') || p.algo === 'variabile'), O('lin', 'Luce lineare', YESNO, 0)],
  run(s, p, k) {
    const c = Math.max(1, p.size * k), w = Math.max(1, Math.round(s.w / c)), h = Math.max(1, Math.round(s.h / c)), g = shrink(s, w, h), d = g.data;
    if (p.sharp) { const b = boxBlur(g, 1).data, a = p.sharp / 100; for (let i = 0; i < d.length; i += 4) for (let ch = 0; ch < 3; ch++) d[i + ch] += (d[i + ch] - b[i + ch]) * a; }
    const mono = p.mode === 'duo', paletted = p.mode === 'palette' || p.mode === 'auto', linear = !!p.lin;
    const srgbPal = p.mode === 'palette' ? PALETTES[p.pal].map(rgb) : p.mode === 'auto' ? medianCut(d, p.ncol) : null;
    const tone = v => linear ? LIN[clamp(Math.round(v))] : v;
    const pal = srgbPal && (linear ? srgbPal.map(col => col.map(v => LIN[v])) : srgbPal);
    const levels = p.levels, step = 255 / (levels - 1), outL = Array.from({ length: levels }, (_, i) => Math.round(i * step)), atL = outL.map(tone);
    const n = mono ? 1 : 3, buf = new Float32Array(w * h * n), cf = 1 + p.contrast / 100 * (p.contrast > 0 ? 2 : 1);
    const pre = v => { if (p.contrast) v = (v - 127.5) * cf + 127.5; v += p.bias; return linear ? LIN[clamp(Math.round(v))] : v; };
    for (let i = 0; i < w * h; i++) if (mono) buf[i] = pre(lum(d, i * 4)); else for (let ch = 0; ch < 3; ch++) buf[i * 3 + ch] = pre(d[i * 4 + ch]);
    const spread = p.spread / 100, jit = p.jitter / 100;
    const mk = MATRICES[p.algo], matrix = mk ? MCACHE[p.algo] || (MCACHE[p.algo] = mk()) : null, ms = matrix ? matrix.length : 0;
    const noise = p.algo === 'rumore' || p.algo === 'ign', ordered = !!matrix || noise;
    const vals = [0, 0, 0], res = [0, 0, 0], col = [0, 0, 0];   // valore richiesto, valore ottenuto (spazio di lavoro), colore sRGB
    // sceglie il colore per la cella; t = soglia ordinata (-0.5..0.5), tj = disturbo sulla soglia
    function pick(t, tj) {
      if (pal) {
        const amp = t * spread * 96 + tj * 160, r = vals[0] + amp, gg = vals[1] + amp, b = vals[2] + amp;
        let best = 0, m = Infinity;
        for (let j = 0; j < pal.length; j++) { const q = pal[j], dr = r - q[0], dg = gg - q[1], db = b - q[2], e = 3 * dr * dr + 6 * dg * dg + db * db; if (e < m) { m = e; best = j; } }
        for (let ch = 0; ch < 3; ch++) { res[ch] = pal[best][ch]; col[ch] = srgbPal[best][ch]; }
        return;
      }
      for (let ch = 0; ch < n; ch++) {
        const v = vals[ch]; let l = 0; while (l < levels - 2 && v >= atL[l + 1]) l++;
        const f = (v - atL[l]) / (atL[l + 1] - atL[l]) + t * spread + tj;
        if (f >= .5) l++;
        res[ch] = atL[l]; col[ch] = outL[l];
      }
    }
    function put(x, y) {
      const o = (y * w + x) * 4;
      if (mono) { const a = col[0] / 255; for (let ch = 0; ch < 3; ch++) d[o + ch] = lo[ch] + (hi[ch] - lo[ch]) * a; }
      else { d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; }
      d[o + 3] = 255;
    }
    const lo = mono ? rgb(p.dark) : null, hi = mono ? rgb(p.light) : null;
    // errore limitato: con le palette, fuori gamma si accumulerebbe senza fine
    const load = i => { for (let ch = 0; ch < n; ch++) { const v = buf[i * n + ch]; vals[ch] = v < -128 ? -128 : v > 383 ? 383 : v; } };
    const give = (i, ch, e) => buf[i * n + ch] += e;

    if (p.algo === 'riemersma') {
      let side = 1; while (side < Math.max(w, h)) side *= 2;
      const L = 16, W = Array.from({ length: L }, (_, i) => 16 ** (i / (L - 1)) / 16), Q = new Float32Array(L * n), xy = [0, 0];
      let head = 0;                                   // posizione del più vecchio
      for (let q = 0; q < side * side; q++) {
        hilbert(side, q, xy); const x = xy[0], y = xy[1]; if (x >= w || y >= h) continue;
        const i = y * w + x;
        for (let ch = 0; ch < n; ch++) { let e = 0; for (let j = 0; j < L; j++) e += Q[((head + j) % L) * n + ch] * W[j]; vals[ch] = buf[i * n + ch] + e * spread * .5; }
        pick(0, jit ? (rnd(x, y) - .5) * jit : 0);
        for (let ch = 0; ch < n; ch++) Q[head * n + ch] = Math.max(-255, Math.min(255, buf[i * n + ch] - res[ch]));
        head = (head + 1) % L; put(x, y);
      }
    } else if (p.algo === 'knuth') {
      const order = Array.from({ length: 64 }, () => []);
      KNUTH.forEach((v, i) => order[v] = [i % 8, i / 8 | 0]);
      const done = new Uint8Array(w * h);
      for (let cls = 0; cls < 64; cls++) for (let y = order[cls][1]; y < h; y += 8) for (let x = order[cls][0]; x < w; x += 8) {
        const i = y * w + x; load(i); pick(0, jit ? (rnd(x, y) - .5) * jit : 0); put(x, y); done[i] = 1;
        let tot = 0;
        for (let pass = 0; pass < 2; pass++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h || done[Y * w + X]) continue;
          const wt = dx && dy ? 1 : 2;
          if (!pass) tot += wt; else for (let ch = 0; ch < n; ch++) give(Y * w + X, ch, (vals[ch] - res[ch]) * spread * wt / tot);
        }
      }
    } else {
      const vari = p.algo === 'variabile' ? varTable() : null, kern = KERNELS[p.algo];
      const KX = kern && kern[0].map(q => q[0]), KY = kern && kern[0].map(q => q[1]), KW = kern && kern[0].map(q => q[2] / kern[1]);
      const serp = p.serp !== 0 && !ordered && p.algo !== 'linee' && p.algo !== 'colonne';
      for (let y = 0; y < h; y++) {
        const back = serp && y % 2, dir = back ? -1 : 1;
        for (let j = 0; j < w; j++) {
          const x = back ? w - 1 - j : j, i = y * w + x;
          let t = 0, tj = jit ? (rnd(x + 9, y) - .5) * jit : 0;
          if (matrix) t = matrix[y % ms][x % ms];
          else if (p.algo === 'rumore') t = rnd(x, y) - .5;
          else if (p.algo === 'ign') t = (52.9829189 * ((.06711056 * x + .00583715 * y) % 1)) % 1 - .5;
          load(i);
          if (vari) {                                  // soglia modulata nei mezzi toni per rompere le scie
            const tn = clamp(Math.round(mono ? vals[0] : (vals[0] + vals[1] + vals[2]) / 3));
            tj += (rnd(x, y) - .5) * .5 * (1 - Math.abs(tn - 127.5) / 127.5);
          }
          pick(t, tj); put(x, y);
          if (kern) for (let ch = 0; ch < n; ch++) {
            const err = (vals[ch] - res[ch]) * spread;
            for (let q = 0; q < KW.length; q++) { const X = x + KX[q] * dir, Y = y + KY[q]; if (X >= 0 && X < w && Y < h) buf[(Y * w + X) * n + ch] += err * KW[q]; }
          }
          if (vari) for (let ch = 0; ch < n; ch++) {
            const tn = vals[ch] < 0 ? 0 : vals[ch] > 255 ? 255 : vals[ch] | 0, cc = vari[tn], err = (vals[ch] - res[ch]) * spread;
            if (x + dir >= 0 && x + dir < w) give(i + dir, ch, err * cc[0]);
            if (y + 1 < h) { if (x - dir >= 0 && x - dir < w) give(i + w - dir, ch, err * cc[1]); give(i + w, ch, err * cc[2]); }
          }
        }
      }
    }
    return grow(g, s.w, s.h);
  } });
