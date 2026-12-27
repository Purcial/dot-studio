/* Stampa: risograph, quadricromia, fotocopia. Separazione a inchiostri veri su carta, sovrapposti in moltiplicazione (luce lineare). */
'use strict';
// colori indicativi degli inchiostri Riso (valori a schermo, non campionati su stampa)
const STP_INKS = { rosa: ['Rosa fluo', '#ff48b0'], blu: ['Blu', '#0078bf'], giallo: ['Giallo', '#ffe800'], nero: ['Nero', '#1d1d1b'], rosso: ['Rosso', '#f15060'], verde: ['Verde', '#00a95c'],
  arancio: ['Arancio', '#ff6c2f'], viola: ['Viola', '#765ba7'], petrolio: ['Petrolio', '#00838a'], federale: ['Blu notte', '#3d5588'], sole: ['Girasole', '#ffb511'], menta: ['Menta', '#82d8d5'] };
const STP_LIST = Object.entries(STP_INKS).map(([k, v]) => [k, v[0]]);
const STP_N = 17;

// Per ogni colore di una griglia 17x17x17 cerca le coperture (0..1) che meglio lo rifanno; fixed(r,g,b) può imporre il nero.
function stpTable(inks, paper, fixed) {
  const n = inks.length, P = rgb(paper).map(v => COL_LIN[v]), I = inks.map(h => rgb(h).map(v => 1 - COL_LIN[v])), T = new Float32Array(STP_N ** 3 * n);
  const a = new Float64Array(n);
  let goal;
  const err = () => {
    let r = P[0], g = P[1], b = P[2], tot = 0;
    for (let i = 0; i < n; i++) { r *= 1 - a[i] * I[i][0]; g *= 1 - a[i] * I[i][1]; b *= 1 - a[i] * I[i][2]; tot += a[i]; }
    const v = colLab(r, g, b);
    return (v[0] - goal[0]) ** 2 + 1.5 * ((v[1] - goal[1]) ** 2 + (v[2] - goal[2]) ** 2) + .0004 * tot;
  };
  for (let z = 0; z < STP_N; z++) for (let y = 0; y < STP_N; y++) for (let x = 0; x < STP_N; x++) {
    const src = [x, y, z].map(v => COL_LIN[v * 255 / (STP_N - 1) | 0]);
    goal = colLab(src[0] * P[0], src[1] * P[1], src[2] * P[2]);       // il bianco della foto diventa la carta
    a.fill(0);
    const k = fixed ? fixed(x / 16, y / 16, z / 16) : -1, free = fixed ? n - 1 : n;
    if (fixed) a[n - 1] = k;
    let best = err();
    for (let step = .5; step > .01; step /= 2) for (let moved = true, tries = 0; moved && tries < 8; tries++) {
      moved = false;
      for (let i = 0; i < free; i++) for (const dir of [step, -step]) {
        const old = a[i], next = Math.min(1, Math.max(0, old + dir)); if (next === old) continue;
        a[i] = next; const e = err(); if (e < best - 1e-9) { best = e; moved = true; break; } a[i] = old;
      }
    }
    T.set(a, ((z * STP_N + y) * STP_N + x) * n);
  }
  return T;
}
function stpSeparate(s, T, n) {       // interpolazione trilineare -> un piano di copertura per inchiostro
  const { w, h } = s, S = s.data, planes = Array.from({ length: n }, () => new Float32Array(w * h)), f = (STP_N - 1) / 255;
  const dx = n, dy = STP_N * n, dz = STP_N * STP_N * n;
  for (let p = 0; p < w * h; p++) {
    let x = S[p * 4] * f, y = S[p * 4 + 1] * f, z = S[p * 4 + 2] * f;
    const xi = Math.min(STP_N - 2, x | 0), yi = Math.min(STP_N - 2, y | 0), zi = Math.min(STP_N - 2, z | 0); x -= xi; y -= yi; z -= zi;
    const o = ((zi * STP_N + yi) * STP_N + xi) * n;
    for (let i = 0; i < n; i++) {
      const q = o + i, a = T[q] + (T[q + dx] - T[q]) * x, b = T[q + dy] + (T[q + dy + dx] - T[q + dy]) * x, c = T[q + dz] + (T[q + dz + dx] - T[q + dz]) * x, d = T[q + dz + dy] + (T[q + dz + dy + dx] - T[q + dz + dy]) * x;
      const ab = a + (b - a) * y; planes[i][p] = ab + (c + (d - c) * y - ab) * z;
    }
  }
  return planes;
}
// soglie del retino a punto tondo "euclideo": valore = frazione di cella coperta quando il punto arriva lì
const STP_SPOT = (() => {
  const N = 64, v = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = Math.abs((x + .5) / N - .5), q = Math.abs((y + .5) / N - .5); v.push([u + q <= .5 ? u * u + q * q : .5 - (.5 - u) ** 2 - (.5 - q) ** 2, y * N + x]); }
  v.sort((a, b) => a[0] - b[0]);
  const t = new Float32Array(N * N); v.forEach(([, i], r) => t[i] = (r + .5) / (N * N)); return t;
})();
const stpHash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const stpNoise = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = stpHash(xi, yi, s), b = stpHash(xi + 1, yi, s), c = stpHash(xi, yi + 1, s), d = stpHash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

// Stampa i piani uno sopra l'altro. o: { screen, cell, angles, shift, grain, opacity, gain, k, seed }
function stpPrint(s, planes, inks, paper, o) {
  const { w, h } = s, out = img(w, h), D = out.data, n = inks.length, k = o.k, P = rgb(paper).map(v => COL_LIN[v]);
  const acc = new Float32Array(w * h * 3);
  for (let p = 0; p < w * h; p++) { acc[p * 3] = P[0]; acc[p * 3 + 1] = P[1]; acc[p * 3 + 2] = P[2]; }
  for (let i = 0; i < n; i++) {
    const ink = rgb(inks[i]).map(v => 1 - COL_LIN[Math.round(v * o.opacity + 255 * (1 - o.opacity))]), plane = planes[i], ang = o.angles[i] * Math.PI / 180, cs = Math.cos(ang), sn = Math.sin(ang), c = Math.max(2, o.cell * k);
    const sx = Math.round((rnd(i + 1, o.seed) - .5) * 2 * o.shift * k), sy = Math.round((rnd(i + 7, o.seed + 3) - .5) * 2 * o.shift * k), seed = o.seed * 31 + i;
    for (let y = 0; y < h; y++) {
      const Y = Math.min(h - 1, Math.max(0, y - sy));
      for (let x = 0; x < w; x++) {
        let a = plane[Y * w + Math.min(w - 1, Math.max(0, x - sx))];
        if (o.gain && a > 0 && a < 1) a += o.gain * a * (1 - a);
        if (a < .004) continue;
        let m = a;
        if (o.screen === 'punti') {
          const u = (x * cs + y * sn) / c, v = (y * cs - x * sn) / c, t = STP_SPOT[((v - Math.floor(v)) * 64 | 0) * 64 + ((u - Math.floor(u)) * 64 | 0)];
          m = a > .996 ? 1 : Math.min(1, Math.max(0, (a - t) * c * .5 + .5));
        } else if (o.screen === 'grana') {
          const g = Math.max(1, o.cell * k * .3), t = .1 + .8 * (stpNoise(x / g, y / g, seed) * .65 + stpHash(x / k | 0, y / k | 0, seed + 5) * .35);
          m = a > .97 ? 1 : Math.min(1, Math.max(0, (a - t) * 2.2 + .5));
        }
        if (o.grain && m > 0) {
          const v = stpNoise(x / (9 * k), y / (9 * k), seed + 11) * .6 + stpHash(x / (1.5 * k) | 0, y / (1.5 * k) | 0, seed + 13) * .4;
          m *= 1 - o.grain * Math.max(0, v - .45) * .9;
        }
        const q = (y * w + x) * 3; acc[q] *= 1 - m * ink[0]; acc[q + 1] *= 1 - m * ink[1]; acc[q + 2] *= 1 - m * ink[2];
      }
    }
  }
  for (let p = 0; p < w * h; p++) { D[p * 4] = colEnc(acc[p * 3]); D[p * 4 + 1] = colEnc(acc[p * 3 + 1]); D[p * 4 + 2] = colEnc(acc[p * 3 + 2]); D[p * 4 + 3] = 255; }
  return out;
}

const STP_MEMO = new Map();           // la separazione dipende solo da inchiostri e carta: si riusa mentre muovi i cursori
const stpCached = (key, make) => { let t = STP_MEMO.get(key); if (!t) { if (STP_MEMO.size > 8) STP_MEMO.clear(); STP_MEMO.set(key, t = make()); } return t; };

def('riso', { name: 'Risograph', group: 'Stampa', params: [O('n', 'Inchiostri', [[1, '1'], [2, '2'], [3, '3'], [4, '4']], 3), O('a', 'Inchiostro 1', STP_LIST, 'blu'), when(O('b', 'Inchiostro 2', STP_LIST, 'rosa'), p => p.n > 1), when(O('c', 'Inchiostro 3', STP_LIST, 'giallo'), p => p.n > 2), when(O('d', 'Inchiostro 4', STP_LIST, 'nero'), p => p.n > 3),
    O('screen', 'Retino', [['grana', 'Grana'], ['punti', 'Punti'], ['pieno', 'Pieno']], 'grana'), R('size', 'Passo retino', 3, 30, 6), R('off', 'Fuori registro', 0, 30, 4), R('grain', 'Grana inchiostro', 0, 100, 30, '%'), R('opacity', 'Coprenza', 50, 100, 97, '%'), C('paper', 'Carta', '#f4efe3'), R('seed', 'Variante', 1, 50, 1)],
  run(s, p, k) {
    const inks = [p.a, p.b, p.c, p.d].slice(0, p.n).map(x => STP_INKS[x][1]);
    const T = stpCached(inks + p.paper, () => stpTable(inks, p.paper));
    return stpPrint(s, stpSeparate(s, T, inks.length), inks, p.paper, { screen: p.screen, cell: p.size, angles: [15, 75, 0, 45], shift: p.off, grain: p.grain / 100, opacity: p.opacity / 100, gain: 0, k, seed: p.seed });
  } });

const STP_CMYK = ['#00aeef', '#ec008c', '#fff200', '#231f20'];
def('cmyk', { name: 'Quadricromia', group: 'Stampa', params: [R('size', 'Passo retino', 3, 40, 8), R('gcr', 'Nero', 0, 100, 60, '%'), R('gain', 'Ingrossamento punto', 0, 50, 10, '%'), R('off', 'Fuori registro', 0, 30, 0), R('turn', 'Ruota retini', 0, 90, 0, '°'),
    O('view', 'Lastra', [['tutte', 'Tutte'], ['0', 'Ciano'], ['1', 'Magenta'], ['2', 'Giallo'], ['3', 'Nero']], 'tutte'), R('grain', 'Grana inchiostro', 0, 100, 10, '%'), C('paper', 'Carta', '#f7f4ec'), R('seed', 'Variante', 1, 50, 1)],
  run(s, p, k) {
    const gcr = p.gcr / 100, T = stpCached('cmyk' + p.gcr + p.paper, () => stpTable(STP_CMYK, p.paper, (r, g, b) => gcr * Math.max(0, (1 - Math.max(r, g, b) - .1) / .9) ** 1.3));
    let planes = stpSeparate(s, T, 4), inks = STP_CMYK, angles = [15, 75, 0, 45].map(a => a + p.turn), paper = p.paper;
    if (p.view !== 'tutte') { const i = +p.view; planes = [planes[i]]; inks = ['#141414']; angles = [angles[i]]; paper = '#ffffff'; }
    return stpPrint(s, planes, inks, paper, { screen: 'punti', cell: p.size, angles, shift: p.view === 'tutte' ? p.off : 0, grain: p.grain / 100, opacity: .97, gain: p.gain / 100, k, seed: p.seed });
  } });

def('fotocopia', { name: 'Fotocopia', group: 'Stampa', params: [R('level', 'Esposizione', -100, 100, 0), R('detail', 'Dettaglio', 0, 100, 55), R('toner', 'Grana toner', 0, 100, 45), R('streak', 'Righe', 0, 100, 20), C('ink', 'Toner', '#161616'), C('paper', 'Carta', '#ece9e2'), R('seed', 'Variante', 1, 50, 1)],
  run(s, p, k) {
    // contrasto locale (l'immagine contro la sua sfocatura), poi soglia sporca di toner
    const soft = boxBlur(s, Math.max(1, Math.round(9 * k))).data, o = img(s.w, s.h), D = o.data, S = s.data, a = rgb(p.ink), b = rgb(p.paper), { w, h } = s;
    for (let y = 0; y < h; y++) {
      const line = (stpNoise(y / (3 * k), 0, p.seed) - .5) * p.streak * .5;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, l = lum(S, i);
        const v = l + (l - lum(soft, i)) * p.detail / 25 + p.level * .9 + line + (stpNoise(x / (2.2 * k), y / (2.2 * k), p.seed) - .5) * p.toner * 1.7 + (stpHash(x / k | 0, y / k | 0, p.seed) - .5) * p.toner;
        const u = Math.min(1, Math.max(0, (v - 128) / 34 + .5));
        for (let c = 0; c < 3; c++) D[i + c] = a[c] + (b[c] - a[c]) * u;
        D[i + 3] = 255;
      }
    }
    return o;
  } });
