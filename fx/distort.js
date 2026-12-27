/* Distorsioni */
'use strict';

def('onde', { name: 'Onde', group: 'Distorsioni', params: [O('dir', 'Direzione', [['h', 'Orizzontale'], ['v', 'Verticale']], 'h'), R('amp', 'Ampiezza', 0, 150, 30), R('length', 'Lunghezza', 10, 600, 160), R('phase', 'Fase', 0, 360, 0, '°')],
  run(s, p, k) { const amp = p.amp * k, f = 2 * Math.PI / (p.length * k), ph = p.phase * Math.PI / 180; return remap(s, p.dir === 'v' ? (x, y) => [x, y + Math.sin(x * f + ph) * amp] : (x, y) => [x + Math.sin(y * f + ph) * amp, y]); } });

def('increspa', { name: 'Increspatura', group: 'Distorsioni', params: [R('amp', 'Ampiezza', 0, 80, 18), R('length', 'Lunghezza', 10, 300, 70), ...XY],
  run(s, p, k) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, amp = p.amp * k, f = 2 * Math.PI / (p.length * k); return remap(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) || 1, q = 1 + Math.sin(r * f) * amp / r; return [cx + dx * q, cy + dy * q]; }); } });

def('vortice', { name: 'Vortice', group: 'Distorsioni', params: [R('angle', 'Rotazione', -720, 720, 180, '°'), R('radius', 'Raggio', 5, 100, 50, '%'), ...XY],
  run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, R = Math.max(s.w, s.h) * p.radius / 100, A = p.angle * Math.PI / 180; return remap(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r >= R) return [x, y]; const a = Math.atan2(dy, dx) + A * (1 - r / R) ** 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }); } });

def('bombatura', { name: 'Bombatura', group: 'Distorsioni', params: [R('amount', 'Forza', -100, 100, 45), R('radius', 'Raggio', 5, 100, 45, '%'), ...XY],
  run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, R = Math.max(s.w, s.h) * p.radius / 100, e = Math.pow(2, p.amount / 60); return remap(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r >= R || !r) return [x, y]; const q = Math.pow(r / R, e - 1); return [cx + dx * q, cy + dy * q]; }); } });

def('disturbo', { name: 'Liquido', group: 'Distorsioni', params: [R('amount', 'Forza', 0, 150, 40), R('size', 'Scala', 5, 300, 80), R('seed', 'Variante', 1, 50, 5)],
  run(s, p, k) { const c = Math.max(2, p.size * k), a = p.amount * k; const n = (x, y, seed) => { const X = x / c, Y = y / c, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); return (rnd(i + seed, j) * (1 - u) + rnd(i + 1 + seed, j) * u) * (1 - v) + (rnd(i + seed, j + 1) * (1 - u) + rnd(i + 1 + seed, j + 1) * u) * v - .5; }; return remap(s, (x, y) => [x + n(x, y, p.seed) * a * 2, y + n(x, y, p.seed + 91) * a * 2]); } });

def('caleido', { name: 'Caleidoscopio', group: 'Distorsioni', params: [R('segments', 'Spicchi', 2, 24, 8), R('angle', 'Rotazione', 0, 360, 0, '°'), ...XY],
  run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, seg = 2 * Math.PI / p.segments, rot = p.angle * Math.PI / 180; return remap(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); let a = Math.atan2(dy, dx) - rot; a = ((a % seg) + seg) % seg; if (a > seg / 2) a = seg - a; let X = cx + Math.cos(a + rot) * r, Y = cy + Math.sin(a + rot) * r; const W = 2 * (s.w - 1), H = 2 * (s.h - 1); X = ((X % W) + W) % W; Y = ((Y % H) + H) % H; return [X > s.w - 1 ? W - X : X, Y > s.h - 1 ? H - Y : Y]; }); } });

def('specchio', { name: 'Specchio', group: 'Distorsioni', params: [O('axis', 'Asse', [['h', 'Sinistra'], ['v', 'Alto'], ['q', 'Quattro']], 'h')],
  run(s, p) { return remap(s, (x, y) => [p.axis !== 'v' && x > s.w / 2 ? s.w - 1 - x : x, p.axis !== 'h' && y > s.h / 2 ? s.h - 1 - y : y]); } });
