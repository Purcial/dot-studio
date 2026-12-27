/* Regolazioni di base */
'use strict';

def('regola', { name: 'Regolazioni', group: 'Base', params: [R('bright', 'Luminosità', -100, 100, 0), R('contrast', 'Contrasto', -100, 100, 15), R('gamma', 'Gamma', 30, 250, 100), O('invert', 'Inverti', [[0, 'No'], [1, 'Sì']], 0)],
  run(s, p) {
    const lut = new Uint8ClampedArray(256), c = (100 + p.contrast) / 100, f = c * c, g = 1 / (p.gamma / 100);
    for (let i = 0; i < 256; i++) { let v = 255 * Math.pow(i / 255, g); v = (v - 128) * f + 128 + p.bright * 1.6; lut[i] = p.invert ? 255 - clamp(v) : v; }
    return each(copy(s), (d, i) => { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; });
  } });

def('sfoca', { name: 'Sfocatura', group: 'Base', params: [R('radius', 'Raggio', 1, 40, 6)],
  run(s, p, k) { return boxBlur(s, Math.round(p.radius * k)); } });

def('nitidezza', { name: 'Nitidezza', group: 'Base', params: [R('amount', 'Forza', 0, 200, 80), R('radius', 'Raggio', 1, 10, 2)],
  run(s, p, k) { const b = boxBlur(s, Math.max(1, Math.round(p.radius * k))), o = copy(s), a = p.amount / 50; for (let i = 0; i < o.data.length; i++) if ((i & 3) !== 3) o.data[i] = s.data[i] + (s.data[i] - b.data[i]) * a; return o; } });

def('pixel', { name: 'Pixel', group: 'Retini', params: [R('size', 'Grandezza', 2, 60, 12)],
  run(s, p, k) { const c = Math.max(1, p.size * k); return grow(shrink(s, Math.max(1, Math.round(s.w / c)), Math.max(1, Math.round(s.h / c))), s.w, s.h); } });
