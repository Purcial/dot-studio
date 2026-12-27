/* Base comune degli effetti: girata sia nella pagina (schede dei parametri) sia nel worker (calcolo).
   Un effetto si registra con def(id, { name, group, params, run }). Le misure sono riferite a un lato lungo di 1000 px (k = scala). */
'use strict';
self.FX = {};
const def = (id, fx) => { if (self.FX[id]) throw new Error('effetto doppio: ' + id); self.FX[id] = fx; };
const R = (k, label, min, max, dflt, unit = '') => ({ k, label, t: 'r', min, max, def: dflt, unit });   // cursore (interi)
const C = (k, label, dflt) => ({ k, label, t: 'c', def: dflt });                                          // colore #rrggbb
const O = (k, label, options, dflt) => ({ k, label, t: 'o', options, def: dflt });                        // scelta [[valore, nome]]
const when = (d, show) => ({ ...d, show });                                                               // visibile solo se show(p)
const XY = [R('x', 'Centro orizzontale', 0, 100, 50, '%'), R('y', 'Centro verticale', 0, 100, 50, '%')];
const YESNO = [[0, 'No'], [1, 'Sì']];
const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
const lum = (d, i) => .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rnd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const img = (w, h) => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });

function shrink(s, w, h) {            // media per blocco
  const o = img(w, h), S = s.data, D = o.data;
  for (let y = 0; y < h; y++) {
    const y0 = y * s.h / h | 0, y1 = Math.max(y0 + 1, (y + 1) * s.h / h | 0);
    for (let x = 0; x < w; x++) {
      const x0 = x * s.w / w | 0, x1 = Math.max(x0 + 1, (x + 1) * s.w / w | 0);
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = y0; j < y1; j++) for (let i = x0, p = (j * s.w + x0) * 4; i < x1; i++, p += 4) { r += S[p]; g += S[p + 1]; b += S[p + 2]; n++; }
      const q = (y * w + x) * 4; D[q] = r / n; D[q + 1] = g / n; D[q + 2] = b / n; D[q + 3] = 255;
    }
  }
  return o;
}
function grow(s, w, h) {              // ingrandimento a blocchi netti
  const o = img(w, h), S = new Uint32Array(s.data.buffer), D = new Uint32Array(o.data.buffer);
  for (let y = 0; y < h; y++) { const row = (y * s.h / h | 0) * s.w; for (let x = 0; x < w; x++) D[y * w + x] = S[row + (x * s.w / w | 0)]; }
  return o;
}
function remap(s, fn) {               // campionamento inverso: fn(x,y) -> [sx,sy]
  const o = img(s.w, s.h), S = new Uint32Array(s.data.buffer), D = new Uint32Array(o.data.buffer), { w, h } = s;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = fn(x, y), sx = p[0] < 0 ? 0 : p[0] > w - 1 ? w - 1 : p[0] + .5 | 0, sy = p[1] < 0 ? 0 : p[1] > h - 1 ? h - 1 : p[1] + .5 | 0;
    D[y * w + x] = S[sy * w + sx];
  }
  return o;
}
function each(s, fn) { const d = s.data; for (let i = 0; i < d.length; i += 4) fn(d, i); return s; }
const copy = s => ({ w: s.w, h: s.h, data: s.data.slice() });
function boxBlur(s, r) {
  if (r < 1) return s;
  const { w, h } = s; let a = s.data.slice(), b = new Uint8ClampedArray(a.length);
  for (let pass = 0; pass < 2; pass++) for (const [len, lines, step, line] of [[w, h, 4, w * 4], [h, w, w * 4, 4]]) {
    const n = 2 * r + 1;
    for (let l = 0; l < lines; l++) {
      const o = l * line;
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += a[o + Math.min(len - 1, Math.max(0, i)) * step + c];
        for (let i = 0; i < len; i++) {
          b[o + i * step + c] = sum / n;
          sum += a[o + Math.min(len - 1, i + r + 1) * step + c] - a[o + Math.max(0, i - r) * step + c];
        }
      }
    }
    [a, b] = [b, a];
  }
  return { w, h, data: a };
}


/* ---------- Aiuti condivisi dalle famiglie ---------- */
function remapSmooth(s, fn) {         // come remap ma interpolato: bordi morbidi nelle distorsioni
  const o = img(s.w, s.h), S = s.data, D = o.data, { w, h } = s;
  for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
    const p = fn(x, y), sx = p[0] < 0 ? 0 : p[0] > w - 1 ? w - 1 : p[0], sy = p[1] < 0 ? 0 : p[1] > h - 1 ? h - 1 : p[1];
    const x0 = sx | 0, y0 = sy | 0, u = sx - x0, v = sy - y0, a = (y0 * w + x0) * 4, b = x0 < w - 1 ? a + 4 : a, down = y0 < h - 1 ? w * 4 : 0;
    const wa = (1 - u) * (1 - v), wb = u * (1 - v), wc = (1 - u) * v, wd = u * v;
    for (let c = 0; c < 3; c++) D[q + c] = S[a + c] * wa + S[b + c] * wb + S[a + down + c] * wc + S[b + down + c] * wd;
    D[q + 3] = 255;
  }
  return o;
}
function gray(s) { const n = s.w * s.h, g = new Float32Array(n), d = s.data; for (let i = 0; i < n; i++) g[i] = lum(d, i * 4); return g; }   // luminosità 0-255
function sobel(g, w, h) {             // contorni: { mag, ang } per pixel
  const mag = new Float32Array(w * h), ang = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = x ? -1 : 0, r = x < w - 1 ? 1 : 0, i = y * w + x, u = i - (y ? w : 0), d = i + (y < h - 1 ? w : 0);
    const gx = g[u + r] + 2 * g[i + r] + g[d + r] - g[u + l] - 2 * g[i + l] - g[d + l], gy = g[d + l] + 2 * g[d] + g[d + r] - g[u + l] - 2 * g[u] - g[u + r];
    mag[i] = Math.hypot(gx, gy); ang[i] = Math.atan2(gy, gx);
  }
  return { mag, ang };
}
function noise2d(x, y, seed = 0) {     // rumore morbido 0-1, passo 1
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
  return (rnd(i + seed, j) * (1 - u) + rnd(i + 1 + seed, j) * u) * (1 - v) + (rnd(i + seed, j + 1) * (1 - u) + rnd(i + 1 + seed, j + 1) * u) * v;
}
function fbm(x, y, seed = 0, oct = 4) { let v = 0, a = .5, t = 0; for (let i = 0; i < oct; i++) { v += noise2d(x, y, seed + i * 17) * a; t += a; a /= 2; x *= 2; y *= 2; } return v / t; }
const fill = (w, h, hex) => { const o = img(w, h), c = rgb(hex); new Uint32Array(o.data.buffer).fill((255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0); return o; };
const f1 = v => Math.round(v * 10) / 10;   // numeri corti negli SVG

const BLEND = {           // a = sotto, b = effetto, 0-255
  normal: (a, b) => b, multiply: (a, b) => a * b / 255, screen: (a, b) => 255 - (255 - a) * (255 - b) / 255,
  overlay: (a, b) => a < 128 ? 2 * a * b / 255 : 255 - 2 * (255 - a) * (255 - b) / 255,
  soft: (a, b) => ((255 - 2 * b) * a * a / 255 + 2 * b * a) / 255,
  darken: Math.min, lighten: Math.max, add: (a, b) => a + b, difference: (a, b) => Math.abs(a - b)
};
function mix(under, over, mode = 'normal', opacity = 1, mask) {   // fusione, opacità e maschera (alfa 0-255) di un effetto
  if ((mode === 'normal' || !BLEND[mode]) && opacity >= 1 && !mask) return over;
  const fn = BLEND[mode] || BLEND.normal, o = img(under.w, under.h), A = under.data, B = over.data, D = o.data;
  for (let i = 0, q = 0; q < D.length; i++, q += 4) {
    const t = mask ? opacity * mask[i] / 255 : opacity;
    for (let c = 0; c < 3; c++) D[q + c] = A[q + c] + (clamp(fn(A[q + c], B[q + c])) - A[q + c]) * t;
    D[q + 3] = 255;
  }
  return o;
}
