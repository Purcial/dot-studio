/* Retini */
'use strict';

def('retino', { name: 'Retino', group: 'Retini', params: [O('shape', 'Forma', [['punti', 'Punti'], ['linee', 'Linee'], ['quadri', 'Quadri'], ['rombi', 'Rombi'], ['croci', 'Croci']], 'punti'), R('size', 'Passo', 4, 60, 12), R('angle', 'Angolo', 0, 180, 45, '°'), R('gain', 'Peso', 40, 180, 100, '%'), O('color', 'Colore', [[0, 'Due toni'], [1, 'Originale']], 0), when(C('ink', 'Inchiostro', '#141413'), p => !p.color), C('paper', 'Carta', '#f2eee3')],
  run(s, p, k) {
    const c = Math.max(2, p.size * k), a = p.angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), { w, h } = s;
    const soft = boxBlur(s, Math.max(1, Math.round(c / 3))).data, o = img(w, h), D = o.data, S = s.data, ink = rgb(p.ink), bg = rgb(p.paper);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x * cs + y * sn) / c, v = (-x * sn + y * cs) / c, cu = Math.floor(u) + .5, cv = Math.floor(v) + .5, du = u - cu, dv = v - cv;
      let X = (cu * cs - cv * sn) * c | 0, Y = (cu * sn + cv * cs) * c | 0;
      if (p.shape === 'linee') { X = x; Y = y; }
      X = X < 0 ? 0 : X >= w ? w - 1 : X; Y = Y < 0 ? 0 : Y >= h ? h - 1 : Y;
      const i = (Y * w + X) * 4; let t = 1 - lum(soft, i) / 255; t = Math.min(1, Math.max(0, t * p.gain / 100));
      let dist;                                  // distanza dal bordo del segno, in celle (positivo = dentro)
      if (p.shape === 'punti') dist = (t > .785 ? .5 + (t - .785) : Math.sqrt(t / Math.PI)) - Math.hypot(du, dv);
      else if (p.shape === 'quadri') dist = Math.sqrt(t) / 2 - Math.max(Math.abs(du), Math.abs(dv));
      else if (p.shape === 'rombi') dist = Math.sqrt(t / 2) - Math.abs(du) - Math.abs(dv);
      else if (p.shape === 'linee') dist = t / 2 - Math.abs(dv);
      else dist = t * .3 - Math.min(Math.abs(du), Math.abs(dv));
      const al = t <= .01 ? 0 : Math.min(1, Math.max(0, dist * c + .5)), q = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) { const fg = p.color ? S[i + ch] : ink[ch]; D[q + ch] = bg[ch] + (fg - bg[ch]) * al; }
      D[q + 3] = 255;
    }
    return o;
  } });
