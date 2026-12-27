/* Texture */
'use strict';

def('grana', { name: 'Grana', group: 'Texture', params: [R('amount', 'Forza', 0, 100, 30), R('size', 'Grandezza', 1, 8, 2)],
  run(s, p, k) { const c = Math.max(1, p.size * k), o = copy(s); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const n = (rnd(x / c | 0, y / c | 0) - .5) * p.amount * 1.6, q = (y * s.w + x) * 4; for (let ch = 0; ch < 3; ch++) o.data[q + ch] = s.data[q + ch] + n; } return o; } });

def('bagliore', { name: 'Bagliore', group: 'Texture', params: [R('level', 'Soglia', 0, 255, 170), R('radius', 'Raggio', 2, 60, 16), R('amount', 'Forza', 0, 150, 60)],
  run(s, p, k) { const hi = each(copy(s), (d, i) => { if (lum(d, i) < p.level) d[i] = d[i + 1] = d[i + 2] = 0; }), b = boxBlur(hi, Math.max(1, Math.round(p.radius * k))).data, o = copy(s), a = p.amount / 50; for (let i = 0; i < o.data.length; i++) if ((i & 3) !== 3) o.data[i] = 255 - (255 - s.data[i]) * (255 - Math.min(255, b[i] * a)) / 255; return o; } });
