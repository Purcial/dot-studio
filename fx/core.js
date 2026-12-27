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

