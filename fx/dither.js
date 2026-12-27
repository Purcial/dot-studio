/* Dithering */
'use strict';
const BAYER = n => { let m = [[0]]; while (m.length < n) { const k = m.length, o = []; for (let y = 0; y < k * 2; y++) { o[y] = []; for (let x = 0; x < k * 2; x++) o[y][x] = 4 * m[y % k][x % k] + [[0, 2], [3, 1]][y / k | 0][x / k | 0]; } m = o; } return m.map(r => r.map(v => (v + .5) / (n * n) - .5)); };
const CLUSTER = [[12, 5, 6, 13], [4, 0, 1, 7], [11, 3, 2, 8], [15, 10, 9, 14]].map(r => r.map(v => (v + .5) / 16 - .5));
const KERNELS = {             // [dx, dy, peso], divisore
  floyd: [[[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]], 16],
  atkinson: [[[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]], 8],
  jarvis: [[[1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]], 48],
  stucki: [[[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]], 42],
  burkes: [[[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2]], 32],
  sierra: [[[1, 0, 5], [2, 0, 3], [-2, 1, 2], [-1, 1, 4], [0, 1, 5], [1, 1, 4], [2, 1, 2], [-1, 2, 2], [0, 2, 3], [1, 2, 2]], 32],
  linee: [[[1, 0, 1]], 1]
};
const nearestIn = (pal, r, g, b) => { let best = pal[0], m = 1e9; for (const c of pal) { const v = 3 * (r - c[0]) ** 2 + 6 * (g - c[1]) ** 2 + (b - c[2]) ** 2; if (v < m) { m = v; best = c; } } return best; };

const PALETTES = { gameboy: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'], riso: ['#f4efe3', '#ff48b0', '#0078bf', '#ffe800', '#1d1d1b'], bauhaus: ['#f1ead8', '#d9372b', '#1f4e9b', '#f2b705', '#151515'], stampa: ['#ffffff', '#00aeef', '#ec008c', '#fff200', '#000000'], terra: ['#2b1d16', '#8b5e3c', '#d9a066', '#efe2c6'], notte: ['#0b0c1e', '#2b2d6e', '#d94e8f', '#ffd9a0'] };
const PAL = { gameboy: 'Game Boy', riso: 'Riso', bauhaus: 'Bauhaus', stampa: 'CMYK', terra: 'Terra', notte: 'Notte' };

def('dither', { name: 'Dithering', group: 'Retini', params: [O('algo', 'Algoritmo', [['floyd', 'Floyd'], ['atkinson', 'Atkinson'], ['jarvis', 'Jarvis'], ['stucki', 'Stucki'], ['burkes', 'Burkes'], ['sierra', 'Sierra'], ['bayer2', 'Bayer 2'], ['bayer4', 'Bayer 4'], ['bayer8', 'Bayer 8'], ['cluster', 'Grappolo'], ['rumore', 'Rumore'], ['linee', 'Strisce']], 'atkinson'),
      R('size', 'Grana', 1, 24, 4), O('mode', 'Colore', [['duo', 'Due toni'], ['colore', 'Originale'], ['palette', 'Palette']], 'duo'), when(C('dark', 'Scuro', '#141413'), p => p.mode === 'duo'), when(C('light', 'Chiaro', '#f2eee3'), p => p.mode === 'duo'), when(O('pal', 'Palette', Object.entries(PAL), 'riso'), p => p.mode === 'palette'), when(R('levels', 'Livelli', 2, 8, 2), p => p.mode !== 'palette'), R('spread', 'Intensità', 0, 150, 100, '%'), R('bias', 'Esposizione', -100, 100, 0)],
  run(s, p, k) {
    const c = Math.max(1, p.size * k), w = Math.max(1, Math.round(s.w / c)), h = Math.max(1, Math.round(s.h / c)), g = shrink(s, w, h), d = g.data;
    const mono = p.mode === 'duo', pal = p.mode === 'palette' ? PALETTES[p.pal].map(rgb) : null, levels = p.levels, step = 255 / (levels - 1);
    const n = mono ? 1 : 3, buf = new Float32Array(w * h * n);
    for (let i = 0; i < w * h; i++) if (mono) buf[i] = lum(d, i * 4) + p.bias; else for (let ch = 0; ch < 3; ch++) buf[i * 3 + ch] = d[i * 4 + ch] + p.bias;
    const q = v => clamp(Math.round(v / step) * step);
    const kern = KERNELS[p.algo], matrix = p.algo === 'bayer2' ? BAYER(2) : p.algo === 'bayer4' ? BAYER(4) : p.algo === 'bayer8' ? BAYER(8) : p.algo === 'cluster' ? CLUSTER : null;
    const lo = mono ? rgb(p.dark) : null, hi = mono ? rgb(p.light) : null, spread = p.spread / 100;
    for (let y = 0; y < h; y++) {
      const back = kern && y % 2 && p.algo !== 'linee';
      for (let j = 0; j < w; j++) {
        const x = back ? w - 1 - j : j, i = (y * w + x) * n;
        let t = 0;
        if (matrix) t = matrix[y % matrix.length][x % matrix.length] * (pal ? 96 : step);
        else if (p.algo === 'rumore') t = (rnd(x, y) - .5) * (pal ? 96 : step);
        const v = [], out = [];
        for (let ch = 0; ch < n; ch++) v[ch] = buf[i + ch] + t * spread;
        if (pal) { const col = nearestIn(pal, v[0], v[1], v[2]); out[0] = col[0]; out[1] = col[1]; out[2] = col[2]; }
        else for (let ch = 0; ch < n; ch++) out[ch] = q(v[ch]);
        if (kern) for (let ch = 0; ch < n; ch++) {
          const err = (v[ch] - out[ch]) * spread / kern[1];
          for (const [dx, dy, wt] of kern[0]) { const X = x + (back ? -dx : dx), Y = y + dy; if (X >= 0 && X < w && Y < h) buf[(Y * w + X) * n + ch] += err * wt; }
        }
        const o = (y * w + x) * 4;
        if (mono) { const a = out[0] / 255; for (let ch = 0; ch < 3; ch++) d[o + ch] = lo[ch] + (hi[ch] - lo[ch]) * a; }
        else { d[o] = out[0]; d[o + 1] = out[1]; d[o + 2] = out[2]; }
      }
    }
    return grow(g, s.w, s.h);
  } });
