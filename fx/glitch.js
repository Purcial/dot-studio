/* Glitch */
'use strict';

def('sort', { name: 'Pixel sort', group: 'Glitch', params: [O('dir', 'Direzione', [['h', 'Orizzontale'], ['v', 'Verticale']], 'v'), R('low', 'Da', 0, 255, 60), R('high', 'A', 0, 255, 200), O('reverse', 'Inverti', [[0, 'No'], [1, 'Sì']], 0)],
  run(s, p) {
    const o = copy(s), S = new Uint32Array(s.data.buffer), D = new Uint32Array(o.data.buffer), { w, h } = s, vert = p.dir === 'v';
    const lines = vert ? w : h, len = vert ? h : w, L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = lum(s.data, i * 4);
    for (let l = 0; l < lines; l++) {
      let run = [];
      const flush = () => { if (run.length > 1) { const sorted = run.slice().sort((a, b) => p.reverse ? L[b] - L[a] : L[a] - L[b]); run.forEach((pos, j) => D[pos] = S[sorted[j]]); } run = []; };
      for (let j = 0; j < len; j++) { const pos = vert ? j * w + l : l * w + j; if (L[pos] >= p.low && L[pos] <= p.high) run.push(pos); else flush(); }
      flush();
    }
    return o;
  } });

def('fette', { name: 'Fette', group: 'Glitch', params: [R('height', 'Altezza', 2, 120, 24), R('amount', 'Spostamento', 0, 300, 60), R('density', 'Quante', 0, 100, 45, '%'), R('seed', 'Variante', 1, 50, 3)],
  run(s, p, k) { const th = Math.max(2, p.height * k); return remap(s, (x, y) => { const b = y / th | 0, on = rnd(b, p.seed + 7) < p.density / 100; return [on ? (x + Math.round((rnd(b, p.seed) - .5) * p.amount * k * 2) + s.w) % s.w : x, y]; }); } });

def('canali', { name: 'Canali RGB', group: 'Glitch', params: [R('offset', 'Distanza', 0, 80, 10), R('angle', 'Angolo', 0, 360, 0, '°')],
  run(s, p, k) {
    const o = copy(s), a = p.angle * Math.PI / 180, dx = Math.round(Math.cos(a) * p.offset * k), dy = Math.round(Math.sin(a) * p.offset * k), { w, h } = s;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [c, m] of [[0, 1], [2, -1]]) {
      const X = Math.min(w - 1, Math.max(0, x + dx * m)), Y = Math.min(h - 1, Math.max(0, y + dy * m));
      o.data[(y * w + x) * 4 + c] = s.data[(Y * w + X) * 4 + c];
    }
    return o;
  } });

def('scanline', { name: 'Scanline', group: 'Glitch', params: [R('size', 'Passo', 2, 30, 6), R('amount', 'Forza', 0, 100, 45, '%')],
  run(s, p, k) { const sp = Math.max(2, Math.round(p.size * k)), o = copy(s); for (let y = 0; y < s.h; y++) if (y % sp < sp / 2) for (let x = 0; x < s.w; x++) for (let c = 0; c < 3; c++) o.data[(y * s.w + x) * 4 + c] *= 1 - p.amount / 100; return o; } });
