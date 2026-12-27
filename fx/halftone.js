/* Retini */
'use strict';

// Forme: [area del segno a misura 1, distanza dal bordo (positiva dentro) a misura r, misura che riempie tutta la cella]
const POLY = (n, rot) => { const N = Array.from({ length: n }, (_, i) => { const a = rot + i * 2 * Math.PI / n; return [Math.cos(a), Math.sin(a)]; }), ap = Math.cos(Math.PI / n);
  return (u, v, r) => { let m = -Infinity; for (let i = 0; i < n; i++) { const d = u * N[i][0] + v * N[i][1]; if (d > m) m = d; } return r * ap - m; }; };
const MARKS = {
  esagoni: [2.598, POLY(6, 0), .82],
  triangoli: [1.299, POLY(3, Math.PI / 2), 1.45],
  stelle: [1.32, (u, v, r) => { const rr = Math.hypot(u, v), a = Math.abs(((Math.atan2(u, -v) / 1.25664 % 1) + 1.5) % 1 - .5) * 2; return r * (1 - .55 * a) - rr; }, 1.6],
  cuori: [1.785, (u, v, r) => { const a = r, y = v + a * .1, h = a * .7071; const dia = (h - Math.abs(u) - Math.abs(y - a * .0)) * .7071; const c1 = a / 2 - Math.hypot(u - h / 2, y + h / 2), c2 = a / 2 - Math.hypot(u + h / 2, y + h / 2); return Math.max(dia, c1, c2); }, 1.3],
  anelli: [1, null, 0],
  euclideo: [1, null, 0],
  ellisse: [Math.PI, (u, v, r) => (r - Math.hypot(u * .75, v * 1.33)) * .85, .9]
};

// campiona il colore/tono al centro del segno e disegna la copertura su una cella
const paint = (D, q, bg, fg, al) => { for (let ch = 0; ch < 3; ch++) D[q + ch] = bg[ch] + (fg[ch] - bg[ch]) * al; D[q + 3] = 255; };
const tone = (soft, i, p) => {
  let t = 1 - lum(soft, i) / 255;
  if (p.invert) t = 1 - t;
  if (p.contrast) t = (t - .5) * (1 + p.contrast / 50) + .5;
  t *= p.gain / 100;
  return t < 0 ? 0 : t > 1 ? 1 : t;
};
// disturbo morbido a griglia (per il tratto a mano)
const NOISE = Float32Array.from({ length: 65536 }, (_, i) => rnd(i & 255, i >> 8));
const vnoise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const x0 = X & 255, x1 = (X + 1) & 255, y0 = (Y & 255) << 8, y1 = ((Y + 1) & 255) << 8, a = NOISE[y0 | x0], b = NOISE[y0 | x1], c = NOISE[y1 | x0], d = NOISE[y1 | x1]; return a + (b - a) * sx + (c - a + (a - b + d - c) * sx) * sy - .5; };
const INK = () => [O('color', 'Colore', [[0, 'Due toni'], [1, 'Originale']], 0), when(C('ink', 'Inchiostro', '#141413'), p => !p.color), C('paper', 'Carta', '#f2eee3')];
const TONE = () => [R('gain', 'Peso', 40, 180, 100, '%'), R('contrast', 'Contrasto', -50, 100, 0), O('invert', 'Negativo', YESNO, 0)];

const SHAPES = [['punti', 'Punti'], ['linee', 'Linee'], ['quadri', 'Quadri'], ['rombi', 'Rombi'], ['croci', 'Croci'], ['euclideo', 'Tipografico'], ['ellisse', 'Ellissi'], ['anelli', 'Anelli'], ['esagoni', 'Esagoni'], ['triangoli', 'Triangoli'], ['stelle', 'Stelle'], ['cuori', 'Cuori'], ['griglia', 'Reticolo'], ['onde', 'Onde']];
const LINEAR = { linee: 1, onde: 1, griglia: 1 };          // segni continui: non hanno celle

def('retino', { name: 'Retino', group: 'Retini', params: [O('shape', 'Forma', SHAPES, 'punti'), when(O('layout', 'Disposizione', [['quadrata', 'Quadrata'], ['esagonale', 'Esagonale'], ['sfalsata', 'Sfalsata'], ['cerchi', 'Cerchi']], 'quadrata'), p => !LINEAR[p.shape]),
    R('size', 'Passo', 4, 60, 12), R('angle', 'Angolo', 0, 180, 45, '°'), ...TONE(), R('rough', 'Irregolarità', 0, 100, 0, '%'), ...INK()],
  run(s, p, k) {
    const c = Math.max(2, p.size * k), a = p.angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), { w, h } = s;
    const soft = boxBlur(s, Math.max(1, Math.round(c / 3))).data, o = img(w, h), D = o.data, S = s.data, ink = rgb(p.ink), bg = rgb(p.paper), fg = [0, 0, 0];
    const line = LINEAR[p.shape], layout = line ? 'quadrata' : p.layout, hex = layout === 'esagonale', area = hex ? .866 : 1;
    const rough = p.rough / 100, mark = MARKS[p.shape], cu0 = (w * cs + h * sn) / 2 / c, cv0 = (-w * sn + h * cs) / 2 / c;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let u = (x * cs + y * sn) / c, v = (-x * sn + y * cs) / c;
      if (rough && line) { u += vnoise(x / c / 2, y / c / 2) * rough; v += vnoise(x / c / 2 + 31, y / c / 2) * rough; }
      let cu, cv, du, dv, id = 0;                     // centro della cella e scostamento, in celle
      if (hex) {
        const j0 = Math.floor(v / .866); let best = 9;
        for (let j = j0; j <= j0 + 1; j++) { const off = j & 1 ? .5 : 0, ci = Math.round(u - off) + off, cj = j * .866, d2 = (u - ci) ** 2 + (v - cj) ** 2; if (d2 < best) { best = d2; cu = ci; cv = cj; } }
        du = u - cu; dv = v - cv;
      } else if (layout === 'sfalsata') {
        const j = Math.floor(v), off = j & 1 ? .5 : 0; cu = Math.floor(u - off) + .5 + off; cv = j + .5; du = u - cu; dv = v - cv;
      } else if (layout === 'cerchi') {
        const X = u - cu0, Y = v - cv0, ring = Math.round(Math.hypot(X, Y)), n = Math.max(1, Math.round(6.2832 * ring)), ang = Math.atan2(Y, X);
        const th = Math.round(ang / 6.2832 * n) / n * 6.2832, ct = Math.cos(th), st = Math.sin(th);
        cu = cu0 + ring * ct; cv = cv0 + ring * st;
        const ex = u - cu, ey = v - cv; dv = -(ex * ct + ey * st); du = ex * -st + ey * ct;
      } else { cu = Math.floor(u) + .5; cv = Math.floor(v) + .5; du = u - cu; dv = v - cv; }
      let X = (cu * cs - cv * sn) * c | 0, Y = (cu * sn + cv * cs) * c | 0;
      if (line) { X = x; Y = y; }
      X = X < 0 ? 0 : X >= w ? w - 1 : X; Y = Y < 0 ? 0 : Y >= h ? h - 1 : Y;
      const i = (Y * w + X) * 4, t = tone(soft, i, p);
      let gain = 1;
      if (rough && !line) { id = rnd(Math.round(cu * 16), Math.round(cv * 16)); du += (id - .5) * rough * .5; dv += (rnd(id, 3) - .5) * rough * .5; gain = 1 + (rnd(id, 5) - .5) * rough * .7; }
      const tc = Math.min(1, t * area * gain);
      let dist;                                        // distanza dal bordo del segno, in celle (positivo = dentro)
      switch (p.shape) {
        case 'punti': dist = (tc > .785 ? .5 + (t - .785) : Math.sqrt(tc / Math.PI)) - Math.hypot(du, dv); break;
        case 'quadri': dist = Math.sqrt(tc) / 2 - Math.max(Math.abs(du), Math.abs(dv)); break;
        case 'rombi': dist = Math.sqrt(tc / 2) - Math.abs(du) - Math.abs(dv); break;
        case 'linee': dist = t / 2 - Math.abs(dv); break;
        case 'onde': dist = t / 2 - Math.abs(((v + Math.sin(u * 1.5708) * .45) % 1 + 1) % 1 - .5); break;
        case 'griglia': dist = (1 - Math.sqrt(1 - t)) / 2 - Math.min(Math.abs(du), Math.abs(dv)); break;
        case 'croci': dist = t * .3 - Math.min(Math.abs(du), Math.abs(dv)); break;
        case 'euclideo': dist = tc <= .5 ? Math.sqrt(tc / Math.PI) - Math.hypot(du, dv) : Math.hypot(.5 - Math.abs(du), .5 - Math.abs(dv)) - Math.sqrt((1 - tc) / Math.PI); if (t >= .995) dist = 1; break;
        case 'anelli': { const R0 = tc > .785 ? .5 + (t - .785) : Math.sqrt(tc / Math.PI), rr = Math.hypot(du, dv); dist = Math.min(R0 + .06 - rr, rr - (R0 + .06) * Math.max(0, .6 - t * .65)); break; }
        default: {
          if (p.shape !== 'ellisse' && p.shape !== 'esagoni') { const d0 = du; du = d0 * cs - dv * sn; dv = d0 * sn + dv * cs; }   // restano dritti anche col retino ruotato
          const r0 = Math.sqrt(tc / mark[0]), full = Math.sqrt(1 / mark[0]), e = t > .6 ? ((t - .6) / .4) ** 2 : 0;
          dist = mark[1](du, dv, r0 * (1 + (mark[2] / full - 1) * e));
        }
      }
      const al = t <= .01 ? 0 : Math.min(1, Math.max(0, dist * c + .5));
      for (let ch = 0; ch < 3; ch++) fg[ch] = p.color ? S[i + ch] : ink[ch];
      paint(D, (y * w + x) * 4, bg, fg, al);
    }
    return o;
  } });

/* Incisione: una sola famiglia di linee che ingrossa nelle ombre */
def('incisione', { name: 'Incisione', group: 'Retini', params: [O('path', 'Andamento', [['onde', 'Onde'], ['linee', 'Rette'], ['cerchi', 'Cerchi'], ['spirale', 'Spirale'], ['raggi', 'Raggi'], ['rilievo', 'Rilievo'], ['zigzag', 'Zigzag']], 'onde'),
    R('size', 'Passo', 4, 60, 11), when(R('angle', 'Angolo', 0, 180, 0, '°'), p => ['onde', 'linee', 'rilievo', 'zigzag'].includes(p.path)),
    when(R('amp', 'Ampiezza', 0, 100, 30), p => ['onde', 'rilievo', 'zigzag'].includes(p.path)), when(R('length', 'Lunghezza', 20, 600, 220), p => p.path === 'onde' || p.path === 'zigzag'),
    ...XY.map(d => when(d, p => ['cerchi', 'spirale', 'raggi'].includes(p.path))), ...TONE(), R('min', 'Filo minimo', 0, 40, 6, '%'), R('rough', 'Irregolarità', 0, 100, 0, '%'), ...INK()],
  run(s, p, k) {
    const { w, h } = s, c = Math.max(2, p.size * k), a = p.angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), o = img(w, h), D = o.data, S = s.data;
    const soft = boxBlur(s, Math.max(1, Math.round(c / 3))).data, form = p.path === 'rilievo' ? boxBlur(s, Math.max(1, Math.round(c * 1.5))).data : null;
    const ink = rgb(p.ink), bg = rgb(p.paper), fg = [0, 0, 0], ox = p.x / 100 * w, oy = p.y / 100 * h, amp = p.amp * k, len = p.length * k, rough = p.rough / 100, min = p.min / 100 * .5;
    const spokes = Math.max(6, Math.round(2 * Math.PI * Math.max(w, h) * .3 / c));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, t = tone(soft, i, p);
      let u = x * cs + y * sn, v = -x * sn + y * cs, phase, pitch = c;    // phase in passi: la linea sta a phase intera + 0.5
      switch (p.path) {
        case 'linee': phase = v / c; break;
        case 'onde': phase = (v + amp * Math.sin(u / len * 6.2832)) / c; break;
        case 'cerchi': phase = Math.hypot(x - ox, y - oy) / c; break;
        case 'spirale': phase = Math.hypot(x - ox, y - oy) / c - Math.atan2(y - oy, x - ox) / 6.2832; break;
        case 'raggi': phase = (Math.atan2(y - oy, x - ox) / 6.2832 + .5) * spokes; pitch = 6.2832 * Math.hypot(x - ox, y - oy) / spokes; break;
        case 'rilievo': phase = (v - amp * 2 * (1 - lum(form, i) / 255)) / c; break;
        default: phase = (v + amp * (Math.abs(((u / len) % 1 + 1) % 1 - .5) * 4 - 1)) / c;   // zigzag
      }
      if (rough) phase += vnoise(x / c / 1.5, y / c / 1.5) * rough * .9 + vnoise(x / 3 / k, y / 3 / k) * rough * .2;
      const d = Math.abs(phase - Math.floor(phase) - .5), half = t <= .01 ? min : Math.max(min, t * .52);
      const al = half <= 0 ? 0 : Math.min(1, Math.max(0, (half - d) * pitch + .5));
      for (let ch = 0; ch < 3; ch++) fg[ch] = p.color ? S[i + ch] : ink[ch];
      paint(D, i, bg, fg, al);
    }
    return o;
  } });

/* Tratteggio incrociato: piu' e' scuro, piu' direzioni si sovrappongono */
def('tratteggio', { name: 'Tratteggio', group: 'Retini', params: [R('size', 'Passo', 4, 40, 9), R('angle', 'Angolo', 0, 180, 45, '°'), R('layers', 'Incroci', 1, 4, 4), R('weight', 'Spessore', 10, 100, 26, '%'), R('rough', 'Mano libera', 0, 100, 35, '%'), ...TONE(), R('seed', 'Variante', 1, 50, 1), ...INK()],
  run(s, p, k) {
    const { w, h } = s, c = Math.max(2, p.size * k), o = img(w, h), D = o.data, S = s.data, soft = boxBlur(s, Math.max(1, Math.round(c / 3))).data;
    const ink = rgb(p.ink), bg = rgb(p.paper), fg = [0, 0, 0], rough = p.rough / 100, n = p.layers;
    const dirs = [0, 90, 45, 135].slice(0, n).map(d => { const a = (p.angle + d) * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, t = tone(soft, i, p);
      let clear = 1;
      for (let l = 0; l < n; l++) {
        let f = (t - l / (n + .35)) * n * .8; if (f <= 0) break; if (f > 1) f = 1;
        const u = (x * dirs[l][0] + y * dirs[l][1]) / c, v = (-x * dirs[l][1] + y * dirs[l][0]) / c;
        let q = v + l * .37 + rough * (vnoise(u / 5 + p.seed * 17, v + l * 9) * 1.1 + vnoise(u * 1.5, v * 1.5 + p.seed) * .2);
        const d = Math.abs(q - Math.floor(q) - .5);
        let half = p.weight / 100 * .42 * (.35 + .65 * f);
        if ((d - half * (1 + rough * .45)) * c >= .5) continue;         // fuori dal tratto: niente altri calcoli
        half *= 1 + rough * vnoise(u / 2, Math.floor(q) * 3.1 + l) * .9;
        clear *= 1 - Math.min(1, Math.max(0, (half - d) * c + .5));
      }
      for (let ch = 0; ch < 3; ch++) fg[ch] = p.color ? S[i + ch] : ink[ch];
      paint(D, i, bg, fg, 1 - clear);
    }
    return o;
  } });

/* Quadricromia: quattro retini agli angoli da stampa, inchiostri che si sommano */
/* Stocastico: punti tutti uguali sparsi a blue noise (FM) oppure puntinato a mano (Voronoi pesato) */
function disc(D, w, h, cx, cy, r, color) {      // punto tondo con bordo sfumato di 1 px
  if (r <= 0) return;
  for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(h - 1, Math.ceil(cy + r + 1)); y++)
    for (let x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(w - 1, Math.ceil(cx + r + 1)); x++) {
      const a = Math.min(1, r + .5 - Math.hypot(x + .5 - cx, y + .5 - cy));
      if (a <= 0) continue;
      const q = (y * w + x) * 4; for (let c = 0; c < 3; c++) D[q + c] += (color[c] - D[q + c]) * a;
    }
}
def('stocastico', { name: 'Puntinato', group: 'Retini', params: [O('type', 'Tipo', [['fm', 'Stocastico'], ['mano', 'A punti']], 'mano'), R('size', 'Grandezza punto', 2, 24, 6), when(R('density', 'Densità', 10, 100, 55, '%'), p => p.type === 'mano'), when(R('vary', 'Variazione', 0, 100, 60, '%'), p => p.type === 'mano'), ...TONE(), R('seed', 'Variante', 1, 50, 1), ...INK()],
  run(s, p, k) {
    const { w, h } = s, o = img(w, h), D = o.data, S = s.data, ink = rgb(p.ink), bg = rgb(p.paper), size = Math.max(1.5, p.size * k);
    for (let i = 0; i < D.length; i += 4) { D[i] = bg[0]; D[i + 1] = bg[1]; D[i + 2] = bg[2]; D[i + 3] = 255; }
    const colorAt = (x, y) => { if (!p.color) return ink; const i = ((y | 0) * w + (x | 0)) * 4; return [S[i], S[i + 1], S[i + 2]]; };
    if (p.type === 'fm') {
      const soft = boxBlur(s, Math.max(1, Math.round(size / 3))).data, B = blueNoise(), off = p.seed * 13;
      for (let j = 0; j * size < h; j++) for (let i = 0; i * size < w; i++) {
        const x = Math.min(w - 1, (i + .5) * size), y = Math.min(h - 1, (j + .5) * size), t = tone(soft, ((y | 0) * w + (x | 0)) * 4, p);
        if (t > B[(j + off * 3) & 63][(i + off) & 63] + .5) disc(D, w, h, x, y, size * .64, colorAt(x, y));
      }
      return o;
    }
    // densita' su una griglia ridotta, poi rilassamento di Lloyd pesato
    const gs = Math.min(1, 400 / Math.max(w, h)), gw = Math.max(1, Math.round(w * gs)), gh = Math.max(1, Math.round(h * gs)), g = shrink(s, gw, gh).data;
    const T = new Float32Array(gw * gh); let sum = 0;
    for (let i = 0; i < gw * gh; i++) { T[i] = tone(g, i * 4, p); sum += T[i]; }
    const dotArea = Math.PI * (size / 2 * gs) ** 2;
    const N = Math.min(14000, Math.round(sum * p.density / 100 / Math.max(.5, dotArea) * .95));
    if (!N) return o;
    const X = new Float32Array(N), Y = new Float32Array(N);
    for (let n = 0, acc = 0, i = 0; n < N; n++) {                 // semina proporzionale al tono
      const target = (n + .5) * sum / N; while (i < gw * gh - 1 && acc + T[i] < target) acc += T[i++];
      X[n] = i % gw + rnd(n, p.seed); Y[n] = (i / gw | 0) + rnd(p.seed, n);
    }
    const cell = Math.max(2, Math.sqrt(gw * gh / N) * 2), nx = Math.ceil(gw / cell), ny = Math.ceil(gh / cell);
    const head = new Int32Array(nx * ny), next = new Int32Array(N), ax = new Float32Array(N), ay = new Float32Array(N), am = new Float32Array(N);
    for (let it = 0; it < 7; it++) {
      head.fill(-1); ax.fill(0); ay.fill(0); am.fill(0);
      for (let n = 0; n < N; n++) { const b = Math.min(ny - 1, Y[n] / cell | 0) * nx + Math.min(nx - 1, X[n] / cell | 0); next[n] = head[b]; head[b] = n; }
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const m = T[y * gw + x]; if (m <= .02) continue;
        const px = x + .5, py = y + .5, bx = px / cell | 0, by = py / cell | 0; let best = -1, bd = Infinity;
        for (let j = Math.max(0, by - 1); j <= Math.min(ny - 1, by + 1); j++) for (let i = Math.max(0, bx - 1); i <= Math.min(nx - 1, bx + 1); i++)
          for (let n = head[j * nx + i]; n >= 0; n = next[n]) { const d = (X[n] - px) ** 2 + (Y[n] - py) ** 2; if (d < bd) { bd = d; best = n; } }
        if (best >= 0) { ax[best] += px * m; ay[best] += py * m; am[best] += m; }
      }
      for (let n = 0; n < N; n++) if (am[n]) { X[n] = ax[n] / am[n]; Y[n] = ay[n] / am[n]; }
    }
    for (let n = 0; n < N; n++) {
      const x = Math.min(w - 1, X[n] / gs), y = Math.min(h - 1, Y[n] / gs), t = T[Math.min(gh - 1, Y[n] | 0) * gw + Math.min(gw - 1, X[n] | 0)];
      if (t <= .02) continue;
      disc(D, w, h, x, y, size / 2 * (1 + p.vary / 100 * (t * 1.5 - .85)), colorAt(x, y));
    }
    return o;
  } });
