/* ASCII e caratteri */
'use strict';
const SETS = { classico: ' .:-=+*#%@', blocchi: ' ░▒▓█', binario: ' 01', lettere: ' .icoaeXWM', punti: ' ·•●' };

def('ascii', { name: 'ASCII', group: 'Retini', params: [O('set', 'Caratteri', Object.keys(SETS).map(k => [k, k[0].toUpperCase() + k.slice(1)]), 'classico'), R('size', 'Grandezza', 5, 40, 11), O('color', 'Colore', [[0, 'Due toni'], [1, 'Originale']], 0), O('invert', 'Inverti', [[0, 'No'], [1, 'Sì']], 0), when(C('ink', 'Testo', '#f2eee3'), p => !p.color), C('paper', 'Sfondo', '#141413')],
  atlas: p => SETS[p.set],        // caratteri da disegnare nella pagina e passare al worker
  run(s, p, k, atlas) {
    const cw = Math.max(3, Math.round(p.size * k)), ch = Math.round(cw * 1.6), cols = Math.ceil(s.w / cw), rows = Math.ceil(s.h / ch), g = shrink(s, cols, rows).data;
    const o = img(s.w, s.h), D = o.data, bg = rgb(p.paper), ink = rgb(p.ink), { n, aw, ah, alpha } = atlas;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const cx = x / cw | 0, cy = y / ch | 0, i = (cy * cols + cx) * 4;
      let t = lum(g, i) / 255; if (p.invert) t = 1 - t;
      const gi = Math.min(n - 1, t * n | 0), a = alpha[((y - cy * ch) * ah / ch | 0) * aw * n + gi * aw + ((x - cx * cw) * aw / cw | 0)] / 255, q = (y * s.w + x) * 4;
      for (let c = 0; c < 3; c++) D[q + c] = bg[c] + ((p.color ? g[i + c] : ink[c]) - bg[c]) * a;
      D[q + 3] = 255;
    }
    return o;
  } });
