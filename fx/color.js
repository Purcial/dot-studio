/* Colore */
'use strict';

def('duotono', { name: 'Mappa colore', group: 'Colore', params: [C('dark', 'Ombre', '#1d2a6d'), C('mid', 'Mezzi toni', '#d9462f'), C('light', 'Luci', '#f6e7b0')],
  run(s, p) { const a = rgb(p.dark), m = rgb(p.mid), b = rgb(p.light); return each(copy(s), (d, i) => { const t = lum(d, i) / 255 * 2, from = t < 1 ? a : m, to = t < 1 ? m : b, u = t < 1 ? t : t - 1; d[i] = from[0] + (to[0] - from[0]) * u; d[i + 1] = from[1] + (to[1] - from[1]) * u; d[i + 2] = from[2] + (to[2] - from[2]) * u; }); } });

def('posterizza', { name: 'Posterizza', group: 'Colore', params: [R('levels', 'Livelli', 2, 12, 4)],
  run(s, p) { const st = 255 / (p.levels - 1); return each(copy(s), (d, i) => { for (let c = 0; c < 3; c++) d[i + c] = Math.round(d[i + c] / st) * st; }); } });

def('soglia', { name: 'Soglia', group: 'Colore', params: [R('level', 'Soglia', 0, 255, 128), C('dark', 'Scuro', '#141413'), C('light', 'Chiaro', '#f2eee3')],
  run(s, p) { const a = rgb(p.dark), b = rgb(p.light); return each(copy(s), (d, i) => { const c = lum(d, i) > p.level ? b : a; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }); } });
