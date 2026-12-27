/* Effetti aggiunti (shapes): si registrano solo quelli elencati, gli altri esistono già nel modulo principale. */
'use strict';
(reg => (def => {
/* Forme: contorni, puntinismo, celle, mosaici, linee */
{ // blocco: gli aiuti restano privati, le altre famiglie non li vedono

/* ---------- Disegno ---------- */
const hx = (r, g, b) => '#' + (1 << 24 | clamp(Math.round(r)) << 16 | clamp(Math.round(g)) << 8 | clamp(Math.round(b))).toString(16).slice(1);
const svgRect = (s, c) => `<rect width="${s.w}" height="${s.h}" fill="${c}"/>`;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1e-6))); return t * t * (3 - 2 * t); };
function put(o, x, y, r, g, b, a) { const D = o.data, q = (y * o.w + x) * 4; D[q] += (r - D[q]) * a; D[q + 1] += (g - D[q + 1]) * a; D[q + 2] += (b - D[q + 2]) * a; }
function capsule(o, x1, y1, x2, y2, rad, c, alpha = 1) {   // segmento a punte tonde, bordo morbido
  const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1e-6;
  const ax = Math.max(0, Math.floor(Math.min(x1, x2) - rad - 1)), bx = Math.min(o.w - 1, Math.ceil(Math.max(x1, x2) + rad + 1));
  const ay = Math.max(0, Math.floor(Math.min(y1, y2) - rad - 1)), by = Math.min(o.h - 1, Math.ceil(Math.max(y1, y2) + rad + 1));
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
    const px = x + .5 - x1, py = y + .5 - y1; let t = (px * dx + py * dy) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = px - t * dx, ey = py - t * dy, d = rad + .5 - Math.sqrt(ex * ex + ey * ey);
    if (d > 0) put(o, x, y, c[0], c[1], c[2], (d < 1 ? d : 1) * alpha);
  }
}
const disc = (o, x, y, r, c, a) => capsule(o, x, y, x, y, r, c, a);
function poly(o, loops, c) {          // riempie uno o più anelli [x,y,x,y...] (regola pari-dispari), antialias
  const SUB = 4; let top = Infinity, bot = -Infinity, left = Infinity, right = -Infinity;
  for (const l of loops) for (let i = 0; i < l.length; i += 2) { if (l[i] < left) left = l[i]; if (l[i] > right) right = l[i]; if (l[i + 1] < top) top = l[i + 1]; if (l[i + 1] > bot) bot = l[i + 1]; }
  const y0 = Math.max(0, Math.floor(top)), y1 = Math.min(o.h, Math.ceil(bot)), x0 = Math.max(0, Math.floor(left)), x1 = Math.min(o.w, Math.ceil(right));
  if (y1 <= y0 || x1 <= x0) return;
  const rows = []; for (let i = (y1 - y0) * SUB; i--;) rows.push([]);
  for (const l of loops) for (let i = 0, n = l.length; i < n; i += 2) {
    let ax = l[i], ay = l[i + 1], bx = l[(i + 2) % n], by = l[(i + 3) % n];
    if (ay === by) continue;
    if (ay > by) { let t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; }
    const from = Math.max(0, Math.ceil((ay - y0) * SUB - .5)), to = Math.min(rows.length, Math.ceil((by - y0) * SUB - .5)), m = (bx - ax) / (by - ay);
    for (let r = from; r < to; r++) rows[r].push(ax + (y0 + (r + .5) / SUB - ay) * m);
  }
  const acc = new Float32Array(x1 - x0 + 2), W = x1 - x0, D = o.data;
  const mark = (x, v) => { x = x < 0 ? 0 : x > W ? W : x; const i = x | 0, f = x - i; acc[i] += v * (1 - f); acc[i + 1] += v * f; };
  for (let y = y0; y < y1; y++) {
    let any = false;
    for (let s = 0; s < SUB; s++) { const xs = rows[(y - y0) * SUB + s]; if (xs.length < 2) continue; any = true; xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { mark(xs[i] - x0, 1 / SUB); mark(xs[i + 1] - x0, -1 / SUB); } }
    if (!any) continue;
    for (let i = 0, sum = 0, q = (y * o.w + x0) * 4; i < W; i++, q += 4) {
      sum += acc[i];
      if (sum > .999) { D[q] = c[0]; D[q + 1] = c[1]; D[q + 2] = c[2]; }
      else if (sum > .002) { D[q] += (c[0] - D[q]) * sum; D[q + 1] += (c[1] - D[q + 1]) * sum; D[q + 2] += (c[2] - D[q + 2]) * sum; }
    }
    acc.fill(0);
  }
}
function convex(o, p, c) {          // poligono convesso, veloce: un campione per riga, bordi sfumati in orizzontale
  let top = 1e9, bot = -1e9; for (let i = 1; i < p.length; i += 2) { if (p[i] < top) top = p[i]; if (p[i] > bot) bot = p[i]; }
  const D = o.data, n = p.length;
  for (let y = Math.max(0, Math.round(top)), Y = Math.min(o.h, Math.round(bot)); y < Y; y++) {
    let a = 1e9, b = -1e9;
    for (let i = 0; i < n; i += 2) {
      const x1 = p[i], y1 = p[i + 1], x2 = p[(i + 2) % n], y2 = p[(i + 3) % n], cy = y + .5;
      if (y1 <= cy === y2 <= cy) continue;
      const x = x1 + (cy - y1) * (x2 - x1) / (y2 - y1); if (x < a) a = x; if (x > b) b = x;
    }
    if (a < 0) a = 0; if (b > o.w) b = o.w;
    for (let x = a | 0, q = (y * o.w + x) * 4; x < b; x++, q += 4) {
      const v = (b < x + 1 ? b : x + 1) - (a > x ? a : x);
      if (v >= 1) { D[q] = c[0]; D[q + 1] = c[1]; D[q + 2] = c[2]; }
      else { D[q] += (c[0] - D[q]) * v; D[q + 1] += (c[1] - D[q + 1]) * v; D[q + 2] += (c[2] - D[q + 2]) * v; }
    }
  }
}
const pathD = loops => loops.map(l => { let d = 'M' + f1(l[0]) + ' ' + f1(l[1]) + 'L'; for (let i = 2; i < l.length; i += 2) d += f1(l[i]) + ' ' + f1(l[i + 1]) + ' '; return d.trim() + 'Z'; }).join('');

/* Curve di un campo al livello L (marching squares): anelli chiusi in coordinate immagine */
function iso(f, gw, gh, L, w, h) {
  const W = gw + 2, H = gh + 2, v = (i, j) => i < 1 || j < 1 || i > gw || j > gh ? -1e9 : f[(j - 1) * gw + i - 1];
  const next = new Int32Array(W * H * 2).fill(-1), starts = [];
  const CASES = [[], [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2], [2, 3], [2, 0], [0, 1, 2, 3], [2, 1], [1, 3], [1, 0], [0, 3], []];
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const m = (v(i, j) > L ? 1 : 0) | (v(i + 1, j) > L ? 2 : 0) | (v(i + 1, j + 1) > L ? 4 : 0) | (v(i, j + 1) > L ? 8 : 0), c = CASES[m];
    if (!c.length) continue;
    const ids = [(j * W + i) * 2, (j * W + i + 1) * 2 + 1, ((j + 1) * W + i) * 2, (j * W + i) * 2 + 1];
    for (let n = 0; n < c.length; n += 2) { next[ids[c[n]]] = ids[c[n + 1]]; starts.push(ids[c[n]]); }
  }
  const sx = w / (gw - 1), sy = h / (gh - 1), loops = [];
  for (let id of starts) {
    if (next[id] < 0) continue;
    const l = [];
    while (next[id] >= 0) {
      const down = id & 1, n = id >> 1, i = n % W, j = n / W | 0, a = v(i, j), b = v(i + !down, j + down), t = (L - a) / (b - a);
      const x = Math.min(w, Math.max(0, (i - 1 + (down ? 0 : t)) * sx)), y = Math.min(h, Math.max(0, (j - 1 + (down ? t : 0)) * sy)), m = l.length;
      if (!m || Math.abs(x - l[m - 2]) + Math.abs(y - l[m - 1]) > 1.2) l.push(x, y);
      const to = next[id]; next[id] = -1; id = to;
    }
    if (l.length > 5) loops.push(l);
  }
  return loops;
}
function gauss(g, w, h, sigma) {      // sfocatura gaussiana su un campo: nucleo vero se piccola, tre passate a media se grande
  const out = Float32Array.from(g), tmp = new Float32Array(g.length);
  if (sigma < .3) return out;
  const axes = [[w, h, 1, w], [h, w, w, 1]];
  if (sigma < 2.5) {
    const r = Math.ceil(sigma * 2.5), ker = []; let t = 0;
    for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * sigma * sigma)); ker.push(v); t += v; }
    let a = out, b = tmp;
    for (const [len, lines, step, line] of axes) {
      for (let l = 0; l < lines; l++) for (let i = 0; i < len; i++) { let s = 0; for (let j = -r; j <= r; j++) { const x = i + j; s += a[l * line + (x < 0 ? 0 : x >= len ? len - 1 : x) * step] * ker[j + r]; } b[l * line + i * step] = s / t; }
      [a, b] = [b, a];
    }
    return a;
  }
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2)); let a = out, b = tmp;
  for (let pass = 0; pass < 3; pass++) for (const [len, lines, step, line] of axes) {
    for (let l = 0; l < lines; l++) {
      const o = l * line; let s = 0;
      for (let i = -r; i <= r; i++) s += a[o + Math.min(len - 1, Math.max(0, i)) * step];
      for (let i = 0; i < len; i++) { b[o + i * step] = s / (2 * r + 1); s += a[o + Math.min(len - 1, i + r + 1) * step] - a[o + Math.max(0, i - r) * step]; }
    }
    [a, b] = [b, a];
  }
  return a;
}
function sampler(weights, seed) {     // campionamento per importanza, sequenza a bassa discrepanza (niente caso vero)
  const cum = new Float64Array(weights.length); let t = 0;
  for (let i = 0; i < weights.length; i++) cum[i] = t += weights[i];
  return n => { const u = (rnd(seed, 3) + n * .6180339887498949) % 1 * t; let a = 0, b = cum.length - 1; while (a < b) { const m = a + b >> 1; if (cum[m] < u) a = m + 1; else b = m; } return a; };
}
const VAR = R('seed', 'Variante', 1, 99, 1);
const TONI = O('color', 'Colore', [[0, 'Due toni'], [1, 'Originale']], 0);
const inkIf = C('ink', 'Inchiostro', '#141413');
const INK = when(inkIf, p => !p.color), PAPER = C('paper', 'Carta', '#f2eee3');

/* ---------- Contorni ---------- */
function edgeCover(s, p, k) {         // copertura d'inchiostro 0..1
  const { w, h } = s, n = w * h, g = gray(s), cov = new Float32Array(n), th = p.thick * k;
  if (p.mode === 'xdog') {            // Winnemöller 2012: (1+p)G(s) - pG(1.6s), soglia morbida tanh
    const s1 = Math.max(.5, th * .5), a = gauss(g, w, h, s1), b = gauss(g, w, h, s1 * 1.6), tau = p.force / 4, eps = p.level * 2.55;
    for (let i = 0; i < n; i++) { const v = (1 + tau) * a[i] - tau * b[i]; cov[i] = v >= eps ? 0 : -Math.tanh((v - eps) * .025); }
    return cov;
  }
  const b = gauss(g, w, h, p.mode === 'canny' ? 1.4 * Math.max(.6, k) : Math.max(.5, th * .35)), { mag, ang } = sobel(b, w, h);
  if (p.mode === 'sobel') {
    const gain = p.force / 60, thr = p.level * 1.6;
    for (let i = 0; i < n; i++) cov[i] = smooth(thr, thr + 140, mag[i] * gain);
    return cov;
  }
  const thin = new Float32Array(n), mark = new Uint8Array(n), stack = [], hi = Math.max(4, p.level * 2 * 100 / p.force), lo = hi * .4;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {   // soppressione dei non massimi
    const i = y * w + x, m = mag[i]; if (m < lo) continue;
    const dir = Math.round(ang[i] / (Math.PI / 4) + 8) % 4, d = dir === 0 ? 1 : dir === 1 ? w + 1 : dir === 2 ? w : w - 1;
    if (m >= mag[i - d] && m > mag[i + d]) { thin[i] = m; if (m >= hi) { mark[i] = 1; stack.push(i); } }
  }
  while (stack.length) { const i = stack.pop(); for (const d of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) { const j = i + d; if (!mark[j] && thin[j] >= lo) { mark[j] = 1; stack.push(j); } } }
  const rad = Math.max(.6, th / 2), R0 = Math.ceil(rad + .5), stamp = [];
  for (let y = -R0; y <= R0; y++) for (let x = -R0; x <= R0; x++) { const a = Math.min(1, rad + .5 - Math.hypot(x, y)); if (a > 0) stamp.push(x, y, a); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mark[y * w + x]) for (let i = 0; i < stamp.length; i += 3) {
    const X = x + stamp[i], Y = y + stamp[i + 1]; if (X >= 0 && Y >= 0 && X < w && Y < h && cov[Y * w + X] < stamp[i + 2]) cov[Y * w + X] = stamp[i + 2];
  }
  return cov;
}
def('contorni', { name: 'Contorni', group: 'Forme', params: [O('mode', 'Metodo', [['xdog', 'Inchiostro (XDoG)'], ['canny', 'Linea netta (Canny)'], ['sobel', 'Bagliore (Sobel)']], 'xdog'), R('thick', 'Spessore', 1, 12, 3), R('force', 'Forza', 20, 300, 100, '%'), R('level', 'Soglia', 1, 100, 30), TONI, INK, PAPER],
  run(s, p, k) {
    const cov = edgeCover(s, p, k), o = fill(s.w, s.h, p.paper), D = o.data, ink = rgb(p.ink);
    for (let i = 0, q = 0; i < cov.length; i++, q += 4) if (cov[i] > 0) for (let c = 0; c < 3; c++) D[q + c] += ((p.color ? s.data[q + c] : ink[c]) - D[q + c]) * cov[i];
    return o;
  },
  svg(s, p, k) {
    const step = 2, gw = Math.ceil(s.w / step) + 1, gh = Math.ceil(s.h / step) + 1, cov = edgeCover(s, p, k), f = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = Math.min(s.w - 1, i * s.w / (gw - 1) | 0), y = Math.min(s.h - 1, j * s.h / (gh - 1) | 0); f[j * gw + i] = cov[y * s.w + x]; }
    let ink = p.ink;
    if (p.color) { let r = 0, g = 0, b = 0, t = 0; for (let i = 0; i < cov.length; i++) { r += s.data[i * 4] * cov[i]; g += s.data[i * 4 + 1] * cov[i]; b += s.data[i * 4 + 2] * cov[i]; t += cov[i]; } ink = hx(r / t || 0, g / t || 0, b / t || 0); }
    return svgRect(s, p.paper) + `<path fill="${ink}" fill-rule="evenodd" d="${pathD(iso(f, gw, gh, .45, s.w, s.h))}"/>`;
  } });

/* ---------- Puntinismo: Voronoi pesato (Secord 2002) ---------- */
function stipple(s, p, k) {
  const sc = Math.min(1, 480 / Math.max(s.w, s.h)), gw = Math.max(2, Math.round(s.w * sc)), gh = Math.max(2, Math.round(s.h * sc)), small = shrink(s, gw, gh).data, m = gw * gh;
  const den = new Float32Array(m);
  for (let i = 0; i < m; i++) { let t = 1 - lum(small, i * 4) / 255; if (p.invert) t = 1 - t; t = Math.pow(t, p.contrast / 100 * 1.6); den[i] = t < .015 ? 0 : t; }
  const draw = sampler(den.map(v => v || 1e-6), p.seed), N = p.count, px = new Float32Array(N), py = new Float32Array(N), pd = new Float32Array(N);
  for (let n = 0; n < N; n++) { const i = draw(n); px[n] = i % gw + rnd(n, p.seed); py[n] = (i / gw | 0) + rnd(n, p.seed + 50); pd[n] = den[i]; }
  const own = new Int32Array(m), sx = new Float32Array(N), sy = new Float32Array(N), sw = new Float32Array(N), sn = new Float32Array(N);
  const iters = p.iter;
  for (let it = 0; it < iters; it++) {
    own.fill(-1);
    for (let n = 0; n < N; n++) own[Math.min(gh - 1, py[n] | 0) * gw + Math.min(gw - 1, px[n] | 0)] = n;
    for (const dir of [1, -1]) {      // due scansioni: ogni pixel eredita il punto più vicino dai vicini
      const nb = [-dir, 0, -gw * dir, -1, -gw * dir, 0, -gw * dir, 1];
      for (let i = dir > 0 ? 0 : m - 1; i >= 0 && i < m; i += dir) {
        const x = i % gw, y = (i - x) / gw; let best = own[i], bd = best < 0 ? 1e12 : (px[best] - x - .5) ** 2 + (py[best] - y - .5) ** 2;
        for (let e = 0; e < 8; e += 2) {
          const ox = e === 0 ? -dir : nb[e + 1], j = e === 0 ? i - dir : i + nb[e] + ox;
          if (x + ox < 0 || x + ox >= gw || j < 0 || j >= m) continue;
          const c = own[j]; if (c < 0 || c === best) continue;
          const d = (px[c] - x - .5) ** 2 + (py[c] - y - .5) ** 2; if (d < bd) { bd = d; best = c; }
        }
        own[i] = best;
      }
    }
    sx.fill(0); sy.fill(0); sw.fill(0); sn.fill(0);
    for (let i = 0; i < m; i++) { const c = own[i]; if (c < 0) continue; const v = den[i], x = i % gw; sx[c] += (x + .5) * v; sy[c] += ((i - x) / gw + .5) * v; sw[c] += v; sn[c]++; }
    for (let n = 0; n < N; n++) if (sw[n] > 0) { px[n] = sx[n] / sw[n]; py[n] = sy[n] / sw[n]; pd[n] = sw[n] / sn[n]; }
  }
  const out = [];
  for (let n = 0; n < N; n++) {
    if (pd[n] < .02) continue;
    const x = px[n] * s.w / gw, y = py[n] * s.h / gh, i = (Math.min(s.h - 1, y | 0) * s.w + Math.min(s.w - 1, x | 0)) * 4;
    out.push([x, y, p.size * k * (.3 + .85 * Math.sqrt(pd[n])), p.color ? [s.data[i], s.data[i + 1], s.data[i + 2]] : null]);
  }
  return out;
}
def('puntinismo', { name: 'Puntinismo', group: 'Forme', params: [R('count', 'Punti', 500, 15000, 6000), R('size', 'Grandezza punto', 1, 12, 3), R('contrast', 'Contrasto', 40, 200, 100, '%'), R('iter', 'Rifinitura', 0, 30, 14), O('invert', 'Inverti', YESNO, 0), VAR, TONI, INK, PAPER],
  run(s, p, k) { const o = fill(s.w, s.h, p.paper), ink = rgb(p.ink); for (const [x, y, r, c] of stipple(s, p, k)) disc(o, x, y, r, c || ink); return o; },
  svg(s, p, k) {
    const dots = stipple(s, p, k).map(([x, y, r, c]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}"${c ? ` fill="${hx(...c)}"` : ''}/>`).join('');
    return svgRect(s, p.paper) + `<g fill="${p.ink}">${dots}</g>`;
  } });

/* ---------- Vetrata (celle di Voronoi) ---------- */
function cells(s, p, k) {
  const { w, h } = s, c = Math.max(6, p.size * k), cols = Math.ceil(w / c), rows = Math.ceil(h / c), n = cols * rows, X = new Float32Array(n), Y = new Float32Array(n);
  const mag = p.follow ? sobel(gauss(gray(s), w, h, 1), w, h).mag : null, j = p.jitter / 100;
  for (let r = 0, i = 0; r < rows; r++) for (let q = 0; q < cols; q++, i++) {
    let x = (q + .5 + (rnd(i, p.seed) - .5) * j) * c, y = (r + .5 + (rnd(i, p.seed + 40) - .5) * j) * c;
    if (mag) {                        // il seme scivola verso il dettaglio più forte della sua casella
      let best = 0, bx = x, by = y;
      for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const u = (q + (a + .5) / 5) * c, v = (r + (b + .5) / 5) * c; if (u >= w || v >= h) continue; const m = mag[(v | 0) * w + (u | 0)]; if (m > best) { best = m; bx = u; by = v; } }
      const t = p.follow / 100 * Math.min(1, best / 250); x += (bx - x) * t; y += (by - y) * t;
    }
    X[i] = x; Y[i] = y;
  }
  const own = new Int32Array(w * h), sum = new Float64Array(n * 4);
  for (let y = 0, i = 0; y < h; y++) {
    const r = y / c | 0;
    for (let x = 0; x < w; x++, i++) {
      const q = x / c | 0; let best = 0, bd = 1e18;
      for (let b = Math.max(0, r - 2), B = Math.min(rows - 1, r + 2); b <= B; b++) for (let a = Math.max(0, q - 2), A = Math.min(cols - 1, q + 2); a <= A; a++) {
        const m = b * cols + a, dx = x + .5 - X[m], dy = y + .5 - Y[m], d = dx * dx + dy * dy; if (d < bd) { bd = d; best = m; }
      }
      own[i] = best; const t = best * 4, S = s.data; sum[t] += S[i * 4]; sum[t + 1] += S[i * 4 + 1]; sum[t + 2] += S[i * 4 + 2]; sum[t + 3]++;
    }
  }
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) col[i * 3 + a] = sum[i * 4 + a] / (sum[i * 4 + 3] || 1);
  return { c, cols, rows, X, Y, own, col };
}
def('vetrata', { name: 'Vetrata', group: 'Forme', params: [R('size', 'Grandezza tessere', 10, 120, 34), R('jitter', 'Irregolarità', 0, 100, 85, '%'), R('follow', 'Segue i dettagli', 0, 100, 50, '%'), R('lead', 'Piombo', 0, 14, 3), VAR, O('style', 'Stile', [['vetro', 'Vetro'], ['piatto', 'Piatto']], 'vetro'), C('ink', 'Colore piombo', '#141413')],
  run(s, p, k) {
    const { c, cols, rows, X, Y, own, col } = cells(s, p, k), { w, h } = s, o = img(w, h), D = o.data, ink = rgb(p.ink), lead = p.lead * k / 2, glass = p.style === 'vetro';
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const m = own[i], q = m % cols, r = (m - q) / cols, x1 = X[m], y1 = Y[m], px = x + .5, py = y + .5, d1 = (px - x1) ** 2 + (py - y1) ** 2;
      let a = 0;
      if (lead > 0) {
        let edge = 1e9;
        for (let b = Math.max(0, r - 2), B = Math.min(rows - 1, r + 2); b <= B; b++) for (let e = Math.max(0, q - 2), E = Math.min(cols - 1, q + 2); e <= E; e++) {
          const j = b * cols + e; if (j === m) continue;
          const dx = X[j] - x1, dy = Y[j] - y1, d = ((px - X[j]) ** 2 + (py - Y[j]) ** 2 - d1) / (2 * Math.sqrt(dx * dx + dy * dy) || 1); if (d < edge) edge = d;
        }
        a = Math.min(1, Math.max(0, lead - edge + .5));
      }
      let light = 1;
      if (glass) light = 1.08 - .16 * ((px - x1) + (py - y1)) / c + (noise2d(px / (c * .3), py / (c * .3), p.seed) - .5) * .14 + (rnd(m, p.seed + 7) - .5) * .12;
      const t = i * 4;
      for (let ch = 0; ch < 3; ch++) { const v = col[m * 3 + ch] * light; D[t + ch] = v + (ink[ch] - v) * a; }
      D[t + 3] = 255;
    }
    return o;
  },
  svg(s, p, k) {
    const { cols, rows, X, Y, col } = cells(s, p, k);
    let out = '';
    for (let r = 0, m = 0; r < rows; r++) for (let q = 0; q < cols; q++, m++) {
      let cell = [0, 0, s.w, 0, s.w, s.h, 0, s.h];          // rettangolo tagliato dalle bisettrici dei vicini
      for (let b = Math.max(0, r - 2); b <= Math.min(rows - 1, r + 2); b++) for (let e = Math.max(0, q - 2); e <= Math.min(cols - 1, q + 2); e++) {
        const j = b * cols + e; if (j === m || !cell.length) continue;
        const nx = X[j] - X[m], ny = Y[j] - Y[m], lim = (X[j] ** 2 + Y[j] ** 2 - X[m] ** 2 - Y[m] ** 2) / 2, next = [];
        for (let i = 0; i < cell.length; i += 2) {
          const ax = cell[i], ay = cell[i + 1], bx = cell[(i + 2) % cell.length], by = cell[(i + 3) % cell.length], da = ax * nx + ay * ny - lim, db = bx * nx + by * ny - lim;
          if (da <= 0) next.push(ax, ay);
          if (da * db < 0) { const t = da / (da - db); next.push(ax + (bx - ax) * t, ay + (by - ay) * t); }
        }
        cell = next;
      }
      if (cell.length > 5) out += `<path fill="${hx(col[m * 3], col[m * 3 + 1], col[m * 3 + 2])}" d="${pathD([cell])}"/>`;
    }
    return p.lead ? `<g stroke="${p.ink}" stroke-width="${f1(p.lead * k)}" stroke-linejoin="round">${out}</g>` : out;
  } });

/* ---------- Triangoli (Delaunay, Bowyer-Watson) ---------- */
function delaunay(pts, w, h) {
  const n = pts.length, big = (w + h) * 20;
  const P = pts.concat([[-big, -big], [w / 2, big], [big, -big]]);
  const order = pts.map((_, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
  const tri = (a, b, c) => {
    const [ax, ay] = P[a], bx = P[b][0] - ax, by = P[b][1] - ay, cx = P[c][0] - ax, cy = P[c][1] - ay, d = 2 * (bx * cy - by * cx) || 1e-9;
    const ux = (cy * (bx * bx + by * by) - by * (cx * cx + cy * cy)) / d, uy = (bx * (cx * cx + cy * cy) - cx * (bx * bx + by * by)) / d;
    return { a, b, c, x: ax + ux, y: ay + uy, r: ux * ux + uy * uy };
  };
  let open = [tri(n, n + 1, n + 2)]; const done = [];
  for (const i of order) {
    const [x, y] = P[i], edges = new Map(), keep = [];
    for (const t of open) {
      const dx = x - t.x;
      if (dx > 0 && dx * dx > t.r) { done.push(t); continue; }
      if (dx * dx + (y - t.y) ** 2 > t.r + 1e-7) { keep.push(t); continue; }
      for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { const key = u < v ? u * (n + 3) + v : v * (n + 3) + u; if (edges.has(key)) edges.delete(key); else edges.set(key, [u, v]); }
    }
    for (const [u, v] of edges.values()) keep.push(tri(u, v, i));
    open = keep;
  }
  return done.concat(open).filter(t => t.a < n && t.b < n && t.c < n).map(t => [P[t.a], P[t.b], P[t.c]]);
}
function lowpoly(s, p, k) {
  const { w, h } = s, { mag } = sobel(gauss(gray(s), w, h, Math.max(1, 1.5 * k)), w, h);
  const N = p.count, detail = Math.round(N * p.detail / 100), even = Math.max(4, N - detail), pts = [], step = Math.sqrt(w * h / even), cols = Math.max(1, Math.round(w / step)), rows = Math.max(1, Math.round(h / step));
  const gap = Math.max(2, Math.sqrt(w * h / N) * .35), gw = Math.ceil(w / gap), used = new Set();
  const add = (x, y) => { const key = (y / gap | 0) * (gw + 1) + (x / gap | 0); if (used.has(key)) return false; used.add(key); pts.push([x, y]); return true; };
  for (let i = 0; i <= cols; i++) { add(i * w / cols, 0); add(i * w / cols, h); }
  for (let j = 1; j < rows; j++) { add(0, j * h / rows); add(w, j * h / rows); }
  if (detail) { const draw = sampler(mag.map(v => v > 40 ? v * v : 1), p.seed); for (let i = 0, got = 0; got < detail && i < detail * 3; i++) { const j = draw(i); if (add(j % w + .5 + rnd(i, p.seed) * 1e-3, (j / w | 0) + .5 + rnd(i, p.seed + 9) * 1e-3)) got++; } }
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) add((c + .15 + rnd(i, p.seed + 1) * .7) * w / cols, (r + .15 + rnd(i, p.seed + 2) * .7) * h / rows);
  const S = s.data;
  return delaunay(pts, w, h).map(([a, b, c]) => {
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]) || 1e-9;
    let r = 0, g = 0, bl = 0, m = 0;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), Y = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y <= Y; y++)
      for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), X = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x <= X; x++) {
        const u = ((b[1] - c[1]) * (x + .5 - c[0]) + (c[0] - b[0]) * (y + .5 - c[1])) / det, v = ((c[1] - a[1]) * (x + .5 - c[0]) + (a[0] - c[0]) * (y + .5 - c[1])) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const q = (y * w + x) * 4; r += S[q]; g += S[q + 1]; bl += S[q + 2]; m++;
      }
    if (!m) { const q = (Math.min(h - 1, (a[1] + b[1] + c[1]) / 3 | 0) * w + Math.min(w - 1, (a[0] + b[0] + c[0]) / 3 | 0)) * 4; r = S[q]; g = S[q + 1]; bl = S[q + 2]; m = 1; }
    return [[a[0], a[1], b[0], b[1], c[0], c[1]], [r / m, g / m, bl / m]];
  });
}
def('triangoli', { name: 'Triangoli low-poly', group: 'Forme', params: [R('count', 'Punti', 100, 6000, 1400), R('detail', 'Segue i dettagli', 0, 100, 65, '%'), R('line', 'Bordi', 0, 8, 0), VAR, C('ink', 'Colore bordi', '#141413')],
  run(s, p, k) {
    const o = copy(s), tris = lowpoly(s, p, k), ink = rgb(p.ink), r = p.line * k / 2;
    for (let i = 3; i < o.data.length; i += 4) o.data[i] = 255;
    for (const [t, c] of tris) poly(o, [t], c);
    if (p.line) for (const [t] of tris) for (let i = 0; i < 6; i += 2) capsule(o, t[i], t[i + 1], t[(i + 2) % 6], t[(i + 3) % 6], r, ink);
    return o;
  },
  svg(s, p, k) {
    return lowpoly(s, p, k).map(([t, c]) => { const col = hx(...c); return `<path fill="${col}" stroke="${p.line ? p.ink : col}" stroke-width="${f1(p.line ? p.line * k : .7)}" stroke-linejoin="round" d="${pathD([t])}"/>`; }).join('');
  } });

/* ---------- Curve di livello ---------- */
function levels(s, p, k) {
  const step = Math.max(2, 3 * k), gw = Math.max(3, Math.round(s.w / step)), gh = Math.max(3, Math.round(s.h / step));
  const f = gauss(gray(shrink(s, gw, gh)), gw, gh, p.smooth * k / step), list = [];
  for (let i = 1; i < p.levels; i++) list.push(iso(f, gw, gh, i * 255 / p.levels + .01, s.w, s.h));
  const a = rgb(p.ink), b = rgb(p.paper), tone = i => { const t = i / Math.max(1, p.levels - 1); return [0, 1, 2].map(c => a[c] + (b[c] - a[c]) * t); };
  return { list, tone };
}
def('isolinee', { name: 'Curve di livello', group: 'Forme', params: [R('levels', 'Livelli', 3, 30, 10), R('smooth', 'Morbidezza', 0, 40, 8), R('line', 'Spessore linea', 0, 10, 2), O('style', 'Stile', [['linee', 'Solo linee'], ['fasce', 'Fasce di colore']], 'linee'), C('ink', 'Inchiostro', '#141413'), PAPER],
  run(s, p, k) {
    const { list, tone } = levels(s, p, k), bands = p.style === 'fasce', o = fill(s.w, s.h, bands ? p.ink : p.paper), ink = rgb(p.ink), r = p.line * k / 2;
    list.forEach((loops, i) => {
      if (bands) poly(o, loops, tone(i + 1));
      if (p.line) for (const l of loops) for (let j = 0; j < l.length; j += 2) capsule(o, l[j], l[j + 1], l[(j + 2) % l.length], l[(j + 3) % l.length], r, ink);
    });
    return o;
  },
  svg(s, p, k) {
    const { list, tone } = levels(s, p, k), bands = p.style === 'fasce';
    return svgRect(s, bands ? p.ink : p.paper) + list.map((loops, i) => loops.length ? `<path fill="${bands ? hx(...tone(i + 1)) : 'none'}" fill-rule="evenodd" stroke="${p.line ? p.ink : 'none'}" stroke-width="${f1(p.line * k)}" stroke-linejoin="round" d="${pathD(loops)}"/>` : '').join('');
  } });

/* ---------- Mosaico LEGO ---------- */
const BRICKS = ['#f4f4f4', '#a0a5a9', '#6c6e68', '#1b2a34', '#c91a09', '#720e0f', '#fe8a18', '#f2cd37', '#bbe90b', '#4b9f4a', '#237841', '#184632', '#36aebf', '#5a93db', '#0055bf', '#0a3463', '#81007b', '#c870a0', '#fc97ac', '#e4cd9e', '#958a73', '#d09168', '#aa7d55', '#582a12'].map(rgb);
function nearest(pal, r, g, b) {      // distanza pesata "redmean"
  let best = 0, bd = 1e12;
  for (let i = 0; i < pal.length; i++) { const c = pal[i], m = (r + c[0]) / 2, x = r - c[0], y = g - c[1], z = b - c[2], d = (2 + m / 256) * x * x + 4 * y * y + (2 + (255 - m) / 256) * z * z; if (d < bd) { bd = d; best = i; } }
  return pal[best];
}
function blocks(s, p, k, min) {
  const c = Math.max(min, p.size * k), cols = Math.ceil(s.w / c), rows = Math.ceil(s.h / c), g = shrink(s, cols, rows).data;
  return { c, cols, rows, g, sx: s.w / cols, sy: s.h / rows };
}
def('lego', { name: 'Mosaico LEGO', group: 'Forme', params: [R('size', 'Grandezza mattoncino', 8, 80, 24), O('pal', 'Colori', [['lego', 'Mattoncini'], ['foto', 'Originali']], 'lego'), R('relief', 'Rilievo', 0, 100, 60, '%')],
  run(s, p, k) {
    const { cols, rows, g, sx, sy } = blocks(s, p, k, 6), o = img(s.w, s.h), D = o.data, rel = p.relief / 100;
    const col = []; for (let i = 0; i < cols * rows; i++) col.push(p.pal === 'lego' ? nearest(BRICKS, g[i * 4], g[i * 4 + 1], g[i * 4 + 2]) : [g[i * 4], g[i * 4 + 1], g[i * 4 + 2]]);
    for (let y = 0, q = 0; y < s.h; y++) {
      const r = Math.min(rows - 1, y / sy | 0), v = (y + .5) / sy - r;
      for (let x = 0; x < s.w; x++, q += 4) {
        const cx = Math.min(cols - 1, x / sx | 0), u = (x + .5) / sx - cx, c = col[r * cols + cx], du = u - .5, dv = v - .5, d = Math.sqrt(du * du + dv * dv);
        let add = 0, mul = 1;
        const e = Math.min(u, v) * sx, f = Math.min(1 - u, 1 - v) * sx;
        if (f < 1.2) mul = 1 - .4 * rel; else if (e < 1.2) add = 45 * rel;
        const stud = Math.min(1, Math.max(0, (.31 - d) * sx + .5));
        if (stud < 1) { const sd = Math.hypot(du - .08, dv - .1); mul *= 1 - .55 * rel * smooth(.4, .27, sd) * (1 - stud); }
        if (stud > 0) { const slope = -(du + dv) / (d || 1) * .707, rim = smooth(.21, .31, d); add += stud * rel * (rim * slope * 100 + 12); mul *= 1 - stud * rim * Math.max(0, -slope) * .2 * rel; }
        D[q] = c[0] * mul + add; D[q + 1] = c[1] * mul + add; D[q + 2] = c[2] * mul + add; D[q + 3] = 255;
      }
    }
    return o;
  },
  svg(s, p, k) {
    const { cols, rows, g, sx, sy } = blocks(s, p, k, 6), rel = p.relief / 100, r = Math.min(sx, sy) * .31;
    let out = '';
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i += 4) {
      const c = p.pal === 'lego' ? nearest(BRICKS, g[i], g[i + 1], g[i + 2]) : [g[i], g[i + 1], g[i + 2]], col = hx(...c), X = (x + .5) * sx, Y = (y + .5) * sy;
      out += `<rect x="${f1(x * sx)}" y="${f1(y * sy)}" width="${f1(sx)}" height="${f1(sy)}" fill="${col}" stroke="${hx(c[0] * .65, c[1] * .65, c[2] * .65)}" stroke-width="${f1(rel)}"/>`
        + `<circle cx="${f1(X + r * .25)}" cy="${f1(Y + r * .3)}" r="${f1(r)}" opacity="${f1(.4 * rel)}"/><circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(r)}" fill="${col}" stroke="${hx(c[0] + 60 * rel, c[1] + 60 * rel, c[2] + 60 * rel)}" stroke-width="${f1(r * .14)}"/>`;
    }
    return out;
  } });

/* ---------- Voxel isometrici ---------- */
function voxels(s, p, k, face) {      // cubi disegnati dal fondo verso chi guarda: la foto resta dritta
  const c = Math.max(18 * k, p.size * k), half = c / 2, quart = c / 4, H = c * p.height / 25, S = s.data;
  const rows = Math.ceil((s.h + H) / quart) + 3, cols = Math.ceil(s.w / c) + 2;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const x = q * c + (r & 1 ? half : 0), y = (r - Math.ceil(H * .5 / quart)) * quart;
    let R0 = 0, G = 0, B = 0, n = 0;
    const sy = Math.min(s.h - 1, Math.max(0, y));
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = Math.min(s.w - 1, Math.max(0, x + a * c * .25 | 0)), v = Math.min(s.h - 1, Math.max(0, sy + b * quart * .6 | 0)), i = (v * s.w + u) * 4; R0 += S[i]; G += S[i + 1]; B += S[i + 2]; n++; }
    R0 /= n; G /= n; B /= n;
    let t = (.299 * R0 + .587 * G + .114 * B) / 255; if (p.invert) t = 1 - t;
    const lift = Math.round(t * H / quart) * quart, top = y - lift + H * .5, base = y + H * .5 + c * .5;
    if (top - quart > s.h || base + quart < 0) continue;
    face([x - half, top, x, top + quart, x, base + quart, x - half, base], [R0 * .72, G * .72, B * .72]);
    face([x, top + quart, x + half, top, x + half, base, x, base + quart], [R0 * .5, G * .5, B * .5]);
    face([x, top - quart, x + half, top, x, top + quart, x - half, top], [R0 * .82, G * .82, B * .82]);   // spigolo
    face([x, top - quart * .86, x + half * .86, top, x, top + quart * .86, x - half * .86, top], [R0 * 1.06 + 8, G * 1.06 + 8, B * 1.06 + 8]);
  }
}
def('voxel', { name: 'Voxel isometrici', group: 'Forme', params: [R('size', 'Grandezza cubo', 18, 100, 34), R('height', 'Altezza', 0, 100, 45, '%'), O('invert', 'Alte le parti', [[0, 'Chiare'], [1, 'Scure']], 0), C('paper', 'Sfondo', '#141413')],
  run(s, p, k) { const o = fill(s.w, s.h, p.paper); voxels(s, p, k, (t, c) => convex(o, t, c)); return o; },
  svg(s, p, k) { let out = ''; voxels(s, p, k, (t, c) => { out += `<path fill="${hx(...c)}" d="${pathD([t])}"/>`; }); return svgRect(s, p.paper) + out; } });

/* ---------- LED ---------- */
const SUBPIX = [[255, 40, 40], [40, 255, 70], [60, 90, 255]];
def('led', { name: 'Pannello LED', group: 'Forme', params: [R('size', 'Passo', 6, 60, 14), O('shape', 'Forma', [['tondi', 'Tondi'], ['quadri', 'Quadri'], ['rgb', 'Subpixel RGB']], 'tondi'), R('glow', 'Alone', 0, 100, 45, '%'), R('gain', 'Luminosità', 50, 200, 105, '%'), C('paper', 'Pannello', '#0b0b0d')],
  run(s, p, k) {
    const { cols, rows, g, sx, sy } = blocks(s, p, k, 4), o = img(s.w, s.h), D = o.data, bg = rgb(p.paper), gain = p.gain / 100, glow = p.glow / 100, c = Math.min(sx, sy);
    for (let y = 0, q = 0; y < s.h; y++) {
      const r = Math.min(rows - 1, y / sy | 0), v = (y + .5) / sy - r - .5;
      for (let x = 0; x < s.w; x++, q += 4) {
        const col = Math.min(cols - 1, x / sx | 0), u = (x + .5) / sx - col - .5, i = (r * cols + col) * 4;
        let a, cr = g[i] * gain, cg = g[i + 1] * gain, cb = g[i + 2] * gain;
        if (p.shape === 'tondi') a = Math.min(1, Math.max(0, (.4 - Math.sqrt(u * u + v * v)) * c + .5));
        else if (p.shape === 'quadri') a = Math.min(1, Math.max(0, (.42 - Math.max(Math.abs(u), Math.abs(v))) * c + .5));
        else {
          const n = Math.min(2, (u + .5) * 3 | 0), du = Math.abs(u + .5 - (n + .5) / 3);
          a = Math.min(1, Math.max(0, Math.min((.15 - du) * c, (.44 - Math.abs(v)) * c) + .5));
          const val = [cr, cg, cb][n] / 255, f = SUBPIX[n]; cr = f[0] * val * 1.5; cg = f[1] * val * 1.5; cb = f[2] * val * 1.5;
        }
        const core = p.shape === 'rgb' ? 1 : 1.12 - .5 * (u * u + v * v);
        let lr = 0, lg = 0, lb = 0;
        if (glow) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) {   // alone: somma dei vicini
          const X = col + e, Y = r + b; if (X < 0 || Y < 0 || X >= cols || Y >= rows) continue;
          let f = 1 - ((u - e) ** 2 + (v - b) ** 2) / 1.35; if (f <= 0) continue; f *= f * f * glow * .7;
          const j = (Y * cols + X) * 4; lr += g[j] * f; lg += g[j + 1] * f; lb += g[j + 2] * f;
        }
        D[q] = bg[0] + (Math.min(255, cr * core) - bg[0]) * a + lr * (1 - a * .6);
        D[q + 1] = bg[1] + (Math.min(255, cg * core) - bg[1]) * a + lg * (1 - a * .6);
        D[q + 2] = bg[2] + (Math.min(255, cb * core) - bg[2]) * a + lb * (1 - a * .6);
        D[q + 3] = 255;
      }
    }
    return o;
  },
  svg(s, p, k) {
    const { cols, rows, g, sx, sy } = blocks(s, p, k, 4), gain = p.gain / 100, c = Math.min(sx, sy);
    let halo = '', core = '';
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i += 4) {
      const col = [g[i] * gain, g[i + 1] * gain, g[i + 2] * gain], X = (x + .5) * sx, Y = (y + .5) * sy;
      if (p.glow && lum(g, i) > 30) halo += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(c * .65)}" fill="${hx(...col)}"/>`;
      if (p.shape === 'tondi') core += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(c * .4)}" fill="${hx(...col)}"/>`;
      else if (p.shape === 'quadri') core += `<rect x="${f1(X - c * .42)}" y="${f1(Y - c * .42)}" width="${f1(c * .84)}" height="${f1(c * .84)}" fill="${hx(...col)}"/>`;
      else for (let n = 0; n < 3; n++) { const val = Math.min(1.2, col[n] / 255 * 1.2), f = SUBPIX[n]; core += `<rect x="${f1(x * sx + (n / 3 + .04) * sx)}" y="${f1(Y - sy * .42)}" width="${f1(sx * .26)}" height="${f1(sy * .84)}" fill="${hx(f[0] * val, f[1] * val, f[2] * val)}"/>`; }
    }
    return svgRect(s, p.paper) + (p.glow ? `<g opacity="${f1(p.glow / 300)}">${halo}</g>` : '') + core;
  } });

/* ---------- Punto croce ---------- */
function palette(g, count, max) {     // k-medie deterministico: semi presi lungo la scala dei toni
  const all = []; for (let i = 0; i < count; i += Math.max(1, count / 3000 | 0)) all.push([g[i * 4], g[i * 4 + 1], g[i * 4 + 2]]);
  const pal = [all[0]], far = all.map(() => 1e12);
  while (pal.length < max) {
    const last = pal[pal.length - 1]; let best = 0;
    for (let i = 0; i < all.length; i++) { const c = all[i], d = 2 * (c[0] - last[0]) ** 2 + 4 * (c[1] - last[1]) ** 2 + 3 * (c[2] - last[2]) ** 2; if (d < far[i]) far[i] = d; if (far[i] > far[best]) best = i; }
    if (!far[best]) break;
    pal.push(all[best]);
  }
  for (let it = 0; it < 5; it++) {
    const sum = pal.map(() => [0, 0, 0, 0]);
    for (const c of all) { const t = sum[pal.indexOf(nearest(pal, ...c))]; t[0] += c[0]; t[1] += c[1]; t[2] += c[2]; t[3]++; }
    sum.forEach((t, i) => { if (t[3]) pal[i] = [t[0] / t[3], t[1] / t[3], t[2] / t[3]]; });
  }
  return pal;
}
function stitches(s, p, k) {
  const b = blocks(s, p, k, 6), pal = palette(b.g, b.cols * b.rows, p.colors), cloth = rgb(p.paper), list = [];
  for (let y = 0, i = 0; y < b.rows; y++) for (let x = 0; x < b.cols; x++, i += 4) {
    if (p.blank && Math.abs(b.g[i] - cloth[0]) + Math.abs(b.g[i + 1] - cloth[1]) + Math.abs(b.g[i + 2] - cloth[2]) < 60) continue;
    list.push([x * b.sx, y * b.sy, nearest(pal, b.g[i], b.g[i + 1], b.g[i + 2])]);
  }
  return { ...b, list };
}
def('puntocroce', { name: 'Punto croce', group: 'Forme', params: [R('size', 'Grandezza punto', 8, 48, 14), R('colors', 'Fili (colori)', 2, 40, 18), R('thick', 'Spessore filo', 50, 150, 100, '%'), O('blank', 'Lascia vuoto il chiaro', YESNO, 0), C('paper', 'Tela', '#e8e0cd')],
  run(s, p, k) {
    const { list, sx, sy } = stitches(s, p, k), o = fill(s.w, s.h, p.paper), D = o.data, r = Math.min(sx, sy) * .2 * p.thick / 100;
    for (let y = 0, q = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, q += 4) {   // trama della tela
      const u = (x + .5) / sx % 1, v = (y + .5) / sy % 1, hole = Math.min(u, 1 - u) < .13 && Math.min(v, 1 - v) < .13;
      const m = hole ? .72 : 1 + (Math.sin(u * Math.PI * 4) * Math.sin(v * Math.PI * 4)) * .05 + (rnd(x >> 1, y >> 1) - .5) * .06;
      D[q] *= m; D[q + 1] *= m; D[q + 2] *= m;
    }
    for (const [x, y, c] of list) {
      const a = x + sx * .14, b = x + sx * .86, t = y + sy * .14, d = y + sy * .86, dark = c.map(v => v * .62), light = c.map(v => v * 1.12 + 22);
      capsule(o, a + r * .5, t + r * .7, b + r * .5, d + r * .7, r, [0, 0, 0], .22);
      capsule(o, a, d, b, t, r, dark); capsule(o, a, d, b, t, r * .55, c.map(v => v * .85));
      capsule(o, a, t, b, d, r, dark); capsule(o, a, t, b, d, r * .7, c); capsule(o, a + sx * .12, t + sy * .12 - r * .2, b - sx * .12, d - sy * .12 - r * .2, r * .25, light, .8);
    }
    return o;
  },
  svg(s, p, k) {
    const { list, sx, sy } = stitches(s, p, k), r = Math.min(sx, sy) * .2 * p.thick / 100;
    return svgRect(s, p.paper) + `<g fill="none" stroke-linecap="round" stroke-width="${f1(r * 2)}">` + list.map(([x, y, c]) => {
      const a = f1(x + sx * .14), b = f1(x + sx * .86), t = f1(y + sy * .14), d = f1(y + sy * .86);
      return `<path stroke="${hx(...c.map(v => v * .75))}" d="M${a} ${d}L${b} ${t}"/><path stroke="${hx(...c)}" d="M${a} ${t}L${b} ${d}"/>`;
    }).join('') + '</g>';
  } });

/* ---------- Rilievo ---------- */
def('rilievo', { name: 'Rilievo', group: 'Forme', params: [R('angle', 'Direzione luce', 0, 360, 135, '°'), R('depth', 'Profondità', 1, 20, 4), R('force', 'Forza', 20, 400, 160, '%'), R('smooth', 'Morbidezza', 0, 20, 2), O('mode', 'Aspetto', [['grigio', 'Grigio'], ['colore', 'Sul colore'], ['carta', 'Carta goffrata']], 'grigio'), when(C('paper', 'Carta', '#e9e4d8'), p => p.mode === 'carta')],
  run(s, p, k) {
    const { w, h } = s, g = gauss(gray(s), w, h, p.smooth * k), a = p.angle * Math.PI / 180, d = Math.max(.5, p.depth * k / 2), dx = Math.cos(a) * d, dy = -Math.sin(a) * d;
    const o = img(w, h), D = o.data, f = p.force / 100, paper = rgb(p.paper);
    const at = (x, y) => {
      x = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x; y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
      const X = x | 0, Y = y | 0, u = x - X, v = y - Y, i = Y * w + X;
      return (g[i] * (1 - u) + g[i + 1] * u) * (1 - v) + (g[i + w] * (1 - u) + g[i + w + 1] * u) * v;
    };
    for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
      const e = (at(x - dx, y - dy) - at(x + dx, y + dy)) * f;      // lato verso la luce più chiaro
      for (let c = 0; c < 3; c++) D[q + c] = p.mode === 'grigio' ? 128 + e : p.mode === 'colore' ? s.data[q + c] + e : paper[c] + e * .8;
      D[q + 3] = 255;
    }
    return o;
  } });

/* ---------- Linee a rilievo di luminosità ---------- */
function ridges(s, p, k) {
  const { w, h } = s, mx = w * p.margin / 100, my = h * p.margin / 100, n = p.lines, gap = (h - 2 * my) / n, amp = gap * 6 * p.amp / 100, step = Math.max(2, 3 * k);
  const gw = Math.max(2, Math.round((w - 2 * mx) / step)), small = shrink(s, Math.max(2, Math.round(w / step)), Math.max(2, Math.round(h / step))), g = gauss(gray(small), small.w, small.h, p.smooth * k / step), list = [];
  for (let i = 0; i < n; i++) {
    // le righe partono più in basso della metà dell'ampiezza, così il disegno resta centrato
    const base = my + (i + .5) * gap + Math.min(amp * .35, my), pts = [], gy = Math.min(small.h - 1, Math.max(0, (my + (i + .5) * gap) * small.h / h | 0));
    let r = 0, gr = 0, b = 0;
    for (let j = 0; j <= gw; j++) {
      const x = mx + (w - 2 * mx) * j / gw, gx = Math.min(small.w - 1, x * small.w / w | 0);
      let t = g[gy * small.w + gx] / 255; if (p.invert) t = 1 - t;
      pts.push(x, base - t * t * amp);
      const q = (gy * small.w + gx) * 4; r += small.data[q]; gr += small.data[q + 1]; b += small.data[q + 2];
    }
    list.push({ base, pts, color: p.color ? [r, gr, b].map(v => v / (gw + 1)) : null });
  }
  return { list, gap };
}
def('rilievolinee', { name: 'Linee a rilievo', group: 'Forme', params: [R('lines', 'Righe', 10, 160, 60), R('amp', 'Ampiezza', 0, 200, 80, '%'), R('line', 'Spessore linea', 1, 10, 2), R('smooth', 'Morbidezza', 0, 30, 5), R('margin', 'Margine', 0, 25, 8, '%'), O('invert', 'Inverti', YESNO, 0), TONI, when(C('ink', 'Linea', '#f2eee3'), p => !p.color), C('paper', 'Sfondo', '#141413')],
  run(s, p, k) {
    const { list, gap } = ridges(s, p, k), o = fill(s.w, s.h, p.paper), paper = rgb(p.paper), ink = rgb(p.ink), r = p.line * k / 2;
    for (const { base, pts, color } of list) {
      poly(o, [pts.concat([pts[pts.length - 2], base + gap, pts[0], base + gap])], paper);
      for (let i = 0; i + 3 < pts.length; i += 2) capsule(o, pts[i], pts[i + 1], pts[i + 2], pts[i + 3], r, color || ink);
    }
    return o;
  },
  svg(s, p, k) {
    const { list, gap } = ridges(s, p, k);
    return svgRect(s, p.paper) + list.map(({ base, pts, color }) => {
      let d = 'M' + f1(pts[0]) + ' ' + f1(pts[1]) + 'L'; for (let i = 2; i < pts.length; i += 2) d += f1(pts[i]) + ' ' + f1(pts[i + 1]) + ' ';
      return `<path fill="${p.paper}" d="${d}L${f1(pts[pts.length - 2])} ${f1(base + gap)}L${f1(pts[0])} ${f1(base + gap)}Z"/><path fill="none" stroke="${color ? hx(...color) : p.ink}" stroke-width="${f1(p.line * k)}" stroke-linejoin="round" stroke-linecap="round" d="${d.trim()}"/>`;
    }).join('');
  } });

/* ---------- Quadtree ---------- */
function quadtree(s, p, k) {
  const { w, h } = s, W = w + 1, S = s.data, I = [0, 1, 2, 3, 4].map(() => new Float64Array(W * (h + 1)));
  for (let y = 0; y < h; y++) {
    const run = [0, 0, 0, 0, 0];
    for (let x = 0; x < w; x++) {
      const q = (y * w + x) * 4, l = lum(S, q), v = [S[q], S[q + 1], S[q + 2], l, l * l], i = (y + 1) * W + x + 1;
      for (let c = 0; c < 5; c++) I[c][i] = I[c][i - W] + (run[c] += v[c]);
    }
  }
  const sum = (c, x0, y0, x1, y1) => I[c][y1 * W + x1] - I[c][y0 * W + x1] - I[c][y1 * W + x0] + I[c][y0 * W + x0];
  const min = Math.max(2, p.min * k), out = [];
  const split = (x0, y0, x1, y1) => {
    const a = Math.round(x0), b = Math.round(y0), c = Math.min(w, Math.round(x1)), d = Math.min(h, Math.round(y1)), n = (c - a) * (d - b);
    if (n <= 0) return;
    const m = sum(3, a, b, c, d) / n, dev = Math.sqrt(Math.max(0, sum(4, a, b, c, d) / n - m * m));
    if (dev > p.thr && (x1 - x0) / 2 >= min) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; split(x0, y0, mx, my); split(mx, y0, x1, my); split(x0, my, mx, y1); split(mx, my, x1, y1); return; }
    out.push([a, b, c, d, [sum(0, a, b, c, d) / n, sum(1, a, b, c, d) / n, sum(2, a, b, c, d) / n]]);
  };
  const side = Math.max(w, h) / 4;
  for (let y = 0; y < h - .5; y += side) for (let x = 0; x < w - .5; x += side) split(x, y, x + side, y + side);
  return out;
}
def('quadtree', { name: 'Quadtree', group: 'Forme', params: [R('thr', 'Soglia dettaglio', 2, 60, 12), R('min', 'Cella minima', 2, 60, 6), R('line', 'Bordi', 0, 8, 1), O('shape', 'Forma', [['quadri', 'Quadri'], ['cerchi', 'Cerchi'], ['rombi', 'Rombi']], 'quadri'), C('ink', 'Colore bordi', '#141413')],
  run(s, p, k) {
    const o = fill(s.w, s.h, p.ink), D = o.data, gap = p.line * k / 2;
    for (const [x0, y0, x1, y1, c] of quadtree(s, p, k)) {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 - gap, ry = (y1 - y0) / 2 - gap, r = Math.min(rx, ry);
      if (r <= 0) continue;
      if (p.shape === 'cerchi') disc(o, cx, cy, r, c);
      else if (p.shape === 'rombi') poly(o, [[cx, cy - ry, cx + rx, cy, cx, cy + ry, cx - rx, cy]], c);
      else for (let y = y0; y < y1; y++) {
        const ay = Math.max(0, Math.min(1, Math.min(y + 1, y1 - gap) - Math.max(y, y0 + gap)));
        for (let x = x0; x < x1; x++) { const a = ay * Math.max(0, Math.min(1, Math.min(x + 1, x1 - gap) - Math.max(x, x0 + gap))), q = (y * s.w + x) * 4; if (a > 0) for (let n = 0; n < 3; n++) D[q + n] += (c[n] - D[q + n]) * a; }
      }
    }
    return o;
  },
  svg(s, p, k) {
    const gap = p.line * k / 2;
    return svgRect(s, p.ink) + quadtree(s, p, k).map(([x0, y0, x1, y1, c]) => {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 - gap, ry = (y1 - y0) / 2 - gap, col = hx(...c);
      if (rx <= 0 || ry <= 0) return '';
      if (p.shape === 'cerchi') return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(Math.min(rx, ry))}" fill="${col}"/>`;
      if (p.shape === 'rombi') return `<path fill="${col}" d="${pathD([[cx, cy - ry, cx + rx, cy, cx, cy + ry, cx - rx, cy]])}"/>`;
      return `<rect x="${f1(x0 + gap)}" y="${f1(y0 + gap)}" width="${f1(rx * 2)}" height="${f1(ry * 2)}" fill="${col}"/>`;
    }).join('');
  } });
}

})((id, fx) => { if (['contorni', 'vetrata', 'triangoli', 'isolinee', 'voxel', 'puntocroce', 'rilievo', 'rilievolinee', 'quadtree'].includes(id)) reg(id, fx); }))(def);
