/* Colore: mappe, curve, tinta, palette. Matematica in Oklab (B. Ottosson, pubblico dominio). */
'use strict';
const COL_LIN = Float32Array.from({ length: 256 }, (_, i) => i <= 10 ? i / 3294.6 : ((i / 255 + .055) / 1.055) ** 2.4);
const COL_SRGB = Uint8ClampedArray.from({ length: 8193 }, (_, i) => { const x = i / 8192; return Math.round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055)); });
const colEnc = x => COL_SRGB[x <= 0 ? 0 : x >= 1 ? 8192 : x * 8192 + .5 | 0];
const colLab = (r, g, b) => {                      // da RGB lineare a Oklab
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
};
const colRgbLin = (L, a, b) => {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
};
const colOf = h => { const c = rgb(h); return colLab(COL_LIN[c[0]], COL_LIN[c[1]], COL_LIN[c[2]]); };
const colToRgb = v => colRgbLin(v[0], v[1], v[2]).map(colEnc);
// luce percepita 0..1 di un pixel (L di Oklab, per i soli grigi)
const COL_Y = (d, i) => Math.cbrt(.2126 * COL_LIN[d[i]] + .7152 * COL_LIN[d[i + 1]] + .0722 * COL_LIN[d[i + 2]]);

function colRamp(stops, oklab) {      // stops [[posizione 0..1, '#hex']] -> tabella di 1024 colori
  const t = new Uint8ClampedArray(1024 * 3), pts = stops.map(([p, h]) => [p, oklab ? colOf(h) : rgb(h)]);
  for (let i = 0, j = 0; i < 1024; i++) {
    const x = i / 1023;
    while (j < pts.length - 2 && x > pts[j + 1][0]) j++;
    const [p0, a] = pts[j], [p1, b] = pts[j + 1], u = Math.min(1, Math.max(0, (x - p0) / Math.max(1e-6, p1 - p0))), v = a.map((c, k) => c + (b[k] - c) * u);
    t.set(oklab ? colToRgb(v) : v, i * 3);
  }
  return t;
}
const COL_MAPS = {
  tramonto: ['#1b1140', '#7a1f6c', '#e2474b', '#ffa552', '#ffeec2'], cianotipo: ['#06182f', '#12407a', '#4f86b8', '#eef1e6'],
  seppia: ['#1c120b', '#6b4a2f', '#c2a077', '#f6ecd8'], termica: ['#05031a', '#4b0c8a', '#c2185b', '#ff7a00', '#ffe14d', '#ffffff'],
  acido: ['#14002e', '#6a00ff', '#00e0a4', '#e8ff3a'], petrolio: ['#04151a', '#0e5c63', '#e0785a', '#f7e3c4'],
  alba: ['#1b1f4a', '#6b2d73', '#e0525a', '#ffa552', '#fff0c2'], rame: ['#140a08', '#5c2a1c', '#c46b3b', '#f3d2a8'], oceano: ['#03121f', '#0f4c6b', '#27a3a0', '#e8f6e9'],
  foglia: ['#0d1a12', '#2e5d3a', '#a3b84c', '#f7f0c6'], pop: ['#23135e', '#e8352e', '#ffd000', '#fdf6e3'], argento: ['#0e0f12', '#4a4f59', '#a9b0bb', '#f6f7f9']
};

const COL_N = (i, c) => when(C('c' + i, 'Colore ' + i, c), p => p.map === 'mia' && p.n >= i);
def('duotono', { name: 'Mappa colore', group: 'Colore', params: [O('map', 'Mappa', [['mia', 'Mia'], ['auto', 'Dalla foto'], ['tramonto', 'Tramonto'], ['alba', 'Alba'], ['cianotipo', 'Cianotipo'], ['seppia', 'Seppia'], ['termica', 'Termica'], ['acido', 'Acido'], ['petrolio', 'Petrolio'], ['rame', 'Rame'], ['oceano', 'Oceano'], ['foglia', 'Foglia'], ['pop', 'Pop'], ['argento', 'Argento']], 'mia'),
    when(R('n', 'Numero di colori', 2, 6, 3), p => p.map === 'mia' || p.map === 'auto'), when(C('dark', 'Ombre', '#1d2a6d'), p => p.map === 'mia'), when(C('mid', 'Colore 2', '#d9462f'), p => p.map === 'mia'), when(C('light', 'Colore 3', '#f6e7b0'), p => p.map === 'mia' && p.n >= 3), COL_N(4, '#f6e7b0'), COL_N(5, '#bfe3ff'), COL_N(6, '#ffffff'),
    R('pos', 'Centro', 10, 90, 50, '%'), O('mix', 'Sfumatura', [['oklab', 'Morbida'], ['rgb', 'Classica']], 'oklab'), O('hard', 'Passaggi', [[0, 'Sfumati'], [1, 'Netti']], 0), R('cycles', 'Ripetizioni', 1, 6, 1), O('rev', 'Inverti', YESNO, 0), R('amount', 'Quantità', 0, 100, 100, '%')],
  run(s, p) {
    const hex = c => '#' + c.map(v => Math.round(clamp(v)).toString(16).padStart(2, '0')).join('');
    const cols = p.map === 'mia' ? [p.dark, p.mid, p.light, p.c4, p.c5, p.c6].slice(0, p.n) : p.map === 'auto' ? colExtract(s, p.n).slice().sort((a, b) => a[0] - b[0]).map(c => hex(colToRgb(c))) : COL_MAPS[p.map].slice(), n = cols.length - 1;
    if (p.rev) cols.reverse();
    const c = p.pos / 100, many = p.cycles > 1, at = x => many ? x : x < .5 ? x * 2 * c : c + (x - .5) * 2 * (1 - c), warp = x => x < c ? x / c * .5 : .5 + (x - c) / (1 - c) * .5, t = colRamp(cols.map((h, i) => [at(i / n), h]), p.mix === 'oklab'), a = p.amount / 100, flat = cols.map(rgb);
    const map = new Uint8ClampedArray(1024 * 3);
    for (let v = 0; v < 1024; v++) {
      let u = v / 1023; if (many) { u = warp(u) * p.cycles; const q = u % 2; u = q > 1 ? 2 - q : q; }   // andata e ritorno: nessuno stacco
      const j = (u * 1023 + .5 | 0) * 3;
      if (p.hard) { const x = many ? u : warp(u); map.set(flat[Math.min(n, x * (n + 1) | 0)], v * 3); }
      else for (let k = 0; k < 3; k++) map[v * 3 + k] = t[j + k];
    }
    return each(copy(s), (d, i) => { const j = (lum(d, i) * 1023 / 255 + .5 | 0) * 3; d[i] += (map[j] - d[i]) * a; d[i + 1] += (map[j + 1] - d[i + 1]) * a; d[i + 2] += (map[j + 2] - d[i + 2]) * a; d[i + 3] = 255; });
  } });

def('posterizza', { name: 'Posterizza', group: 'Colore', params: [R('levels', 'Livelli', 2, 12, 4), O('on', 'Agisce su', [['rgb', 'Colori'], ['luce', 'Solo luce']], 'rgb'), R('smooth', 'Ammorbidisci', 0, 20, 0)],
  run(s, p, k) {
    const st = 255 / (p.levels - 1), n = p.levels - 1, src = p.smooth ? boxBlur(s, Math.round(p.smooth * k)) : s;
    if (p.on !== 'luce') return each(copy(src), (d, i) => { for (let c = 0; c < 3; c++) d[i + c] = Math.round(d[i + c] / st) * st; d[i + 3] = 255; });
    return each(copy(src), (d, i) => {
      const v = colLab(COL_LIN[d[i]], COL_LIN[d[i + 1]], COL_LIN[d[i + 2]]), c = colRgbLin(Math.round(v[0] * n) / n, v[1], v[2]);
      d[i] = colEnc(c[0]); d[i + 1] = colEnc(c[1]); d[i + 2] = colEnc(c[2]); d[i + 3] = 255;
    });
  } });

def('soglia', { name: 'Soglia', group: 'Colore', params: [R('level', 'Soglia', 0, 255, 128), C('dark', 'Scuro', '#141413'), C('light', 'Chiaro', '#f2eee3'), R('soft', 'Morbidezza', 0, 100, 0)],
  run(s, p) { const a = rgb(p.dark), b = rgb(p.light), w = p.soft * 1.27; return each(copy(s), (d, i) => { const l = lum(d, i), u = w ? Math.min(1, Math.max(0, (l - p.level + w) / (2 * w))) : l > p.level ? 1 : 0; for (let c = 0; c < 3; c++) d[i + c] = a[c] + (b[c] - a[c]) * u; d[i + 3] = 255; }); } });

function colCurve(pts) {              // curva monotona (Fritsch-Carlson) -> tabella 256
  const n = pts.length, dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 2 / (1 / m[i - 1] + 1 / m[i]);
  const out = new Float32Array(256);
  for (let x = 0, j = 0; x < 256; x++) {
    const u = x / 255; while (j < n - 2 && u > pts[j + 1][0]) j++;
    const h = dx[j], q = (u - pts[j][0]) / h, q2 = q * q, q3 = q2 * q;
    out[x] = (2 * q3 - 3 * q2 + 1) * pts[j][1] + (q3 - 2 * q2 + q) * h * t[j] + (-2 * q3 + 3 * q2) * pts[j + 1][1] + (q3 - q2) * h * t[j + 1];
  }
  return out;
}

const COL_CURVE = { contrasto: [0, 18, 50, 82, 100], morbida: [8, 30, 52, 72, 92], opaca: [14, 26, 50, 75, 94], notte: [0, 10, 28, 60, 95], solare: [0, 70, 100, 70, 0], inverti: [100, 75, 50, 25, 0] };
const colOwn = (k, label, d) => when(R(k, label, 0, 100, d), p => p.preset === 'mia');
def('livelli', { name: 'Livelli e curve', group: 'Colore', params: [O('ch', 'Canale', [['tutti', 'Tutti'], ['r', 'Rosso'], ['g', 'Verde'], ['b', 'Blu']], 'tutti'), O('auto', 'Automatico', YESNO, 0),
    when(R('black', 'Punto nero', 0, 254, 0), p => p.auto !== 1), when(R('white', 'Punto bianco', 1, 255, 255), p => p.auto !== 1), R('gamma', 'Mezzitoni', -100, 100, 0),
    O('preset', 'Curva', [['mia', 'Personale'], ['contrasto', 'Contrasto a S'], ['morbida', 'Morbida'], ['opaca', 'Opaca'], ['notte', 'Cupa'], ['solare', 'Solarizzata'], ['inverti', 'Negativo']], 'mia'),
    colOwn('p0', 'Curva nero', 0), colOwn('p1', 'Curva ombre', 25), colOwn('p2', 'Curva medi', 50), colOwn('p3', 'Curva luci', 75), colOwn('p4', 'Curva bianco', 100), R('amount', 'Quantità curva', 0, 100, 100, '%'),
    R('lo', 'Uscita minima', 0, 255, 0), R('up', 'Uscita massima', 0, 255, 255)],
  run(s, p) {
    let black = p.black, white = p.white;
    if (p.auto) { const hist = new Uint32Array(256), d = s.data; for (let i = 0; i < d.length; i += 4) hist[lum(d, i) | 0]++; const cut = d.length / 4 * .005; let n = 0; for (black = 0; black < 254 && (n += hist[black]) < cut; black++); n = 0; for (white = 255; white > 1 && (n += hist[white]) < cut; white--); }
    white = Math.max(white, black + 1);
    const curve = colCurve((COL_CURVE[p.preset] || [p.p0, p.p1, p.p2, p.p3, p.p4]).map((v, i) => [i / 4, v / 100])), g = 2 ** (-p.gamma / 60), a = p.amount / 100, t = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) { const u = Math.min(1, Math.max(0, (i - black) / (white - black))) ** g, c = Math.min(1, Math.max(0, u + (curve[u * 255 + .5 | 0] - u) * a)); t[i] = p.lo + c * (p.up - p.lo); }
    const list = p.ch === 'tutti' ? [0, 1, 2] : ['rgb'.indexOf(p.ch)];
    return each(copy(s), (d, i) => { for (const c of list) d[i + c] = t[d[i + c]]; d[i + 3] = 255; });
  } });

def('tinta', { name: 'Tinta e saturazione', group: 'Colore', params: [R('hue', 'Tinta', -180, 180, 0, '°'), R('sat', 'Saturazione', -100, 100, 0), R('vib', 'Vividezza', -100, 100, 0), R('light', 'Luminosità', -100, 100, 0), R('temp', 'Temperatura', -100, 100, 0), R('tint', 'Verde / magenta', -100, 100, 0), O('colorize', 'Colora tutto', YESNO, 0), when(C('ink', 'Colore', '#c0603a'), p => p.colorize === 1)],
  run(s, p) {
    const ink = colOf(p.ink), a = p.hue * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), sat = 1 + p.sat / 100, vib = p.vib / 100, dl = p.light / 300, warm = p.temp / 1500, mag = p.tint / 1500;
    return each(copy(s), (d, i) => {
      const v = colLab(COL_LIN[d[i]], COL_LIN[d[i + 1]], COL_LIN[d[i + 2]]), k = sat * Math.max(0, 1 + vib * (1 - Math.min(1, Math.hypot(v[1], v[2]) / .2)));
      let L = v[0] + dl, A = (v[1] * cs - v[2] * sn) * k + mag, B = (v[1] * sn + v[2] * cs) * k + warm;
      if (p.colorize) { const u = Math.max(0, Math.min(1, L < ink[0] ? L / ink[0] : (1 - L) / (1 - ink[0]))); A = ink[1] * u; B = ink[2] * u; }
      const c = colRgbLin(L, A, B);
      d[i] = colEnc(c[0]); d[i + 1] = colEnc(c[1]); d[i + 2] = colEnc(c[2]); d[i + 3] = 255;
    });
  } });

def('cambiacolore', { name: 'Cambia colore', group: 'Colore', params: [C('from', 'Colore da cambiare', '#e65028'), C('to', 'Nuovo colore', '#2f6fd6'), R('tol', 'Tolleranza', 0, 100, 30), R('soft', 'Sfumatura', 0, 100, 30), O('keep', 'Mantieni ombre', YESNO, 1)],
  run(s, p) {
    const f = colOf(p.from), t = colOf(p.to), tol = p.tol / 250, soft = p.soft / 300 + .001;
    return each(copy(s), (d, i) => {
      d[i + 3] = 255;
      const v = colLab(COL_LIN[d[i]], COL_LIN[d[i + 1]], COL_LIN[d[i + 2]]);
      const u = Math.min(1, (tol + soft - Math.hypot((v[0] - f[0]) * .5, v[1] - f[1], v[2] - f[2])) / soft);
      if (u <= 0) return;
      const c = colRgbLin(v[0] + ((p.keep ? v[0] + t[0] - f[0] : t[0]) - v[0]) * u, v[1] + (t[1] + (p.keep ? v[1] - f[1] : 0) - v[1]) * u, v[2] + (t[2] + (p.keep ? v[2] - f[2] : 0) - v[2]) * u);
      d[i] = colEnc(c[0]); d[i + 1] = colEnc(c[1]); d[i + 2] = colEnc(c[2]);
    });
  } });

/* Palette estratta dall'immagine: median cut in 48 gruppi fini, fusione di Ward fino a n (i piccoli colori vivi restano), poi ritocco k-means. Tutto in Oklab. */
function colExtract(s, n) {
  const f = 110 / Math.max(s.w, s.h), g = shrink(s, Math.max(1, Math.round(s.w * f)), Math.max(1, Math.round(s.h * f))).data, pts = [];
  for (let i = 0; i < g.length; i += 4) pts.push(colLab(COL_LIN[g[i]], COL_LIN[g[i + 1]], COL_LIN[g[i + 2]]));
  const stat = box => { let axis = 0, spread = -1; for (let c = 0; c < 3; c++) { let lo = 9, hi = -9; for (const q of box) { if (q[c] < lo) lo = q[c]; if (q[c] > hi) hi = q[c]; } const d = (hi - lo) * (c ? 1.5 : 1); if (d > spread) { spread = d; axis = c; } } return { box, axis, score: spread * Math.sqrt(box.length) }; };
  const boxes = [stat(pts.slice())];
  while (boxes.length < 48) {
    let b = 0; for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[b].score) b = i;
    const { box, axis } = boxes[b]; if (box.length < 2 || boxes[b].score <= 0) break;
    box.sort((x, y) => x[axis] - y[axis]);
    // taglia nel salto più largo vicino al centro, così non spezza un colore pieno
    let h = box.length >> 1, gap = -1;
    for (let i = box.length >> 3 || 1; i <= box.length - (box.length >> 3 || 1); i++) { const d = box[i][axis] - box[i - 1][axis]; if (d > gap) { gap = d; h = i; } }
    boxes.splice(b, 1, stat(box.slice(0, h)), stat(box.slice(h)));
  }
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + 2.5 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  const groups = boxes.map(({ box }) => ({ c: [0, 1, 2].map(k => box.reduce((a, q) => a + q[k], 0) / box.length), w: box.length ** .6 }));
  while (groups.length > n) {
    let a = 0, b = 1, m = 1e18;
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) { const v = d2(groups[i].c, groups[j].c) * groups[i].w * groups[j].w / (groups[i].w + groups[j].w); if (v < m) { m = v; a = i; b = j; } }
    const x = groups[a], y = groups[b], w = x.w + y.w;
    groups[a] = { c: x.c.map((v, k) => (v * x.w + y.c[k] * y.w) / w), w }; groups.splice(b, 1);
  }
  let cen = groups.map(q => q.c);
  for (let it = 0; it < 4; it++) {
    const sum = cen.map(() => [0, 0, 0, 0]);
    for (const q of pts) { const t = sum[colNear(cen, q[0], q[1], q[2])]; t[0] += q[0]; t[1] += q[1]; t[2] += q[2]; t[3]++; }
    cen = sum.map((t, i) => t[3] ? [t[0] / t[3], t[1] / t[3], t[2] / t[3]] : cen[i]);
  }
  return cen.sort((a, b) => a[0] - b[0]);
}
function colNear(pal, L, a, b) { let best = 0, m = 1e9; for (let i = 0; i < pal.length; i++) { const c = pal[i], v = (L - c[0]) ** 2 + (a - c[1]) ** 2 + (b - c[2]) ** 2; if (v < m) { m = v; best = i; } } return best; }
function colFinder(pal) {             // indice del colore più vicino, con memoria a 6 bit per canale
  const memo = new Int8Array(1 << 18).fill(-1);
  return (r, g, b) => { const key = (r >> 2) << 12 | (g >> 2) << 6 | b >> 2; let v = memo[key]; if (v < 0) { const q = colLab(COL_LIN[r & 252 | 2], COL_LIN[g & 252 | 2], COL_LIN[b & 252 | 2]); v = memo[key] = colNear(pal, q[0], q[1], q[2]); } return v; };
}
const COL_PAL = {
  poster: ['#141414', '#1f4e9b', '#d9372b', '#f2b705', '#f1ead8'], riso: ['#1d1d1b', '#0078bf', '#ff48b0', '#ffe800', '#f4efe3'],
  anni70: ['#2b1d16', '#7b2d26', '#d96c2c', '#e8a93a', '#6f7d3c', '#f0e2bf'], pastello: ['#45405a', '#8fa9d6', '#a8d5ba', '#f2b5c4', '#f7d9a8', '#fbf4e6'],
  cga: ['#000000', '#55ffff', '#ff55ff', '#ffffff'], gameboy: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  pico: ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'],
  grigi: ['#111111', '#555555', '#999999', '#dddddd']
};

def('palette', { name: 'Palette', group: 'Colore', params: [O('pal', 'Palette', [['auto', 'Dalla foto'], ['poster', 'Poster'], ['riso', 'Riso'], ['anni70', 'Anni 70'], ['pastello', 'Pastello'], ['cga', 'CGA'], ['gameboy', 'Game Boy'], ['pico', 'Pico-8'], ['grigi', 'Grigi']], 'auto'),
    when(R('n', 'Colori', 2, 16, 6), p => p.pal === 'auto'), O('by', 'Abbina per', [['vicino', 'Somiglianza'], ['luce', 'Luce']], 'vicino'), O('dith', 'Retinatura', [['no', 'Nessuna'], ['bayer', 'Trama'], ['floyd', 'Diffusa']], 'no'),
    when(R('size', 'Grana', 1, 12, 2), p => p.dith !== 'no'), R('rot', 'Scambia colori', 0, 15, 0), R('boost', 'Vivacità', 0, 100, 0, '%'), R('clean', 'Pulizia', 0, 12, 1)],
  run(s, p, k) {
    let pal = p.pal === 'auto' ? colExtract(s, p.n) : COL_PAL[p.pal].map(colOf).sort((a, b) => a[0] - b[0]);
    const n = pal.length, boost = 1 + p.boost / 80;
    const out = pal.map((_, i) => { const v = pal[(i + p.rot) % n]; return colToRgb([v[0], v[1] * boost, v[2] * boost]); });
    const clean = p.clean && p.dith === 'no' ? boxBlur(s, Math.round(p.clean * k)) : s;
    const c = p.dith === 'no' ? 1 : Math.max(1, p.size * k), g = c === 1 ? copy(clean) : shrink(s, Math.max(1, Math.round(s.w / c)), Math.max(1, Math.round(s.h / c))), { w, h } = g, d = g.data;
    const find = colFinder(pal), lo = pal[0][0], hi = pal[n - 1][0];
    const index = p.by === 'luce' ? (r, gg, b) => { const u = (Math.cbrt(.2126 * COL_LIN[r] + .7152 * COL_LIN[gg] + .0722 * COL_LIN[b]) - .1) / .85; return Math.max(0, Math.min(n - 1, u * n | 0)); } : find;
    const put = (i, j) => { const q = out[j]; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; };
    if (p.dith === 'floyd') {
      // errore diffuso in luce lineare, così i mezzi toni restano fedeli
      const buf = new Float32Array(w * h * 3);
      for (let i = 0; i < w * h; i++) for (let ch = 0; ch < 3; ch++) buf[i * 3 + ch] = COL_LIN[d[i * 4 + ch]];
      const lin = pal.map(v => colRgbLin(v[0], v[1], v[2]));
      for (let y = 0; y < h; y++) {
        const dir = y & 1 ? -1 : 1;
        for (let x = dir > 0 ? 0 : w - 1; x >= 0 && x < w; x += dir) {
          const i = y * w + x, r = buf[i * 3], gg = buf[i * 3 + 1], b = buf[i * 3 + 2], j = index(colEnc(r), colEnc(gg), colEnc(b));
          put(i * 4, j);
          for (let ch = 0; ch < 3; ch++) {
            const e = Math.max(-.5, Math.min(.5, buf[i * 3 + ch] - lin[j][ch])) / 16, nx = x + dir;
            if (nx >= 0 && nx < w) buf[(i + dir) * 3 + ch] += e * 7;
            if (y + 1 < h) { buf[(i + w) * 3 + ch] += e * 5; if (nx >= 0 && nx < w) buf[(i + w + dir) * 3 + ch] += e; if (x - dir >= 0 && x - dir < w) buf[(i + w - dir) * 3 + ch] += e * 3; }
          }
        }
      }
    } else {
      const amp = p.dith === 'bayer' ? 210 / Math.sqrt(n) : 0, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, t = amp * ((B[(y & 3) * 4 + (x & 3)] + .5) / 16 - .5);
        put(i, index(clamp(d[i] + t) | 0, clamp(d[i + 1] + t) | 0, clamp(d[i + 2] + t) | 0));
      }
    }
    return c === 1 ? g : grow(g, s.w, s.h);
  } });
