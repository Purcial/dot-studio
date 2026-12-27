/* ASCII e caratteri, mosaici, LED */
'use strict';
const SETS = { classico: ' .:-=+*#%@', blocchi: ' ░▒▓█', binario: ' 01', lettere: ' .icoaeXWM', punti: ' ·•●',
  esteso: ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$', linee: ' -_|/\\+=<>^vLTXH#', cifre: ' 1732450968', simboli: ' ·+×*○□◇△●■◆▲', matrix: ' ｰｨｲｸｺｿﾁﾄﾉﾌﾔﾖﾙﾚﾛﾝ012789Z:=*+<>' };
const ASC_NAMES = { classico: 'Classico', blocchi: 'Blocchi', binario: 'Binario', lettere: 'Lettere', punti: 'Punti', esteso: 'Esteso', linee: 'Linee', cifre: 'Cifre', simboli: 'Simboli', matrix: 'Katakana' };
const ASC_EDGE = '-/|\\';
const ASC_SX = 4, ASC_SY = 6;

function ascGlyphs({ n, aw, ah, alpha }) {   // copertura e forma (griglia 4x6) di ogni carattere disegnato
  const shape = new Float32Array(n * ASC_SX * ASC_SY), count = new Float32Array(ASC_SX * ASC_SY), mean = new Float32Array(n);
  for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) count[(y * ASC_SY / ah | 0) * ASC_SX + (x * ASC_SX / aw | 0)]++;
  for (let g = 0; g < n; g++) for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
    const c = (y * ASC_SY / ah | 0) * ASC_SX + (x * ASC_SX / aw | 0), v = alpha[y * aw * n + g * aw + x] / 255;
    shape[g * ASC_SX * ASC_SY + c] += v / count[c]; mean[g] += v / (aw * ah);
  }
  return { shape, mean };
}

def('ascii', { name: 'ASCII', group: 'Retini', params: [O('set', 'Caratteri', Object.keys(SETS).map(k => [k, ASC_NAMES[k]]), 'classico'), R('size', 'Grandezza', 5, 40, 11), O('mode', 'Scelta', [['luce', 'Luce'], ['forma', 'Forma'], ['bordi', 'Contorni']], 'luce'), when(R('edge', 'Forza contorni', 0, 100, 50), p => p.mode === 'bordi'), R('contrast', 'Contrasto', -50, 100, 0),
    O('color', 'Colore', [[0, 'Due toni'], [1, 'Originale'], [2, 'Caselle']], 0), O('invert', 'Inverti', YESNO, 0), when(C('ink', 'Testo', '#f2eee3'), p => p.color !== 1), when(C('paper', 'Sfondo', '#141413'), p => p.color !== 2), R('glow', 'Bagliore', 0, 100, 0)],
  atlas: p => p.mode === 'bordi' ? SETS[p.set] + ASC_EDGE : SETS[p.set],        // caratteri da disegnare nella pagina e passare al worker
  run(s, p, k, atlas) {
    const cw = Math.max(3, Math.round(p.size * k)), ch = Math.round(cw * 1.6), cols = Math.ceil(s.w / cw), rows = Math.ceil(s.h / ch), g = shrink(s, cols, rows).data;
    const o = img(s.w, s.h), D = o.data, bg = rgb(p.paper), ink = rgb(p.ink), { n, aw, ah, alpha } = atlas, { shape, mean } = ascGlyphs(atlas);
    const count = p.mode === 'bordi' ? n - ASC_EDGE.length : n, dim = ASC_SX * ASC_SY;
    let max = .001; for (let i = 0; i < count; i++) max = Math.max(max, mean[i]);
    const tone = v => { let t = v / 255; t = Math.min(1, Math.max(0, (t - .5) * (1 + p.contrast / 50) + .5)); return p.invert ? 1 - t : t; };
    // per ogni livello di luce il carattere con la copertura più vicina
    const byTone = new Uint16Array(256);
    for (let v = 0; v < 256; v++) { let best = 0, m = 9; for (let i = 0; i < count; i++) { const e = Math.abs(mean[i] / max - v / 255); if (e < m) { m = e; best = i; } } byTone[v] = best; }
    const pick = new Uint16Array(cols * rows), fine = p.mode === 'luce' ? null : shrink(s, cols * ASC_SX, rows * ASC_SY).data, fw = cols * ASC_SX, fh = rows * ASC_SY;
    const L = fine && new Float32Array(fw * fh); if (fine) for (let i = 0; i < L.length; i++) L[i] = tone(lum(fine, i * 4));
    const cell = new Float32Array(dim);
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      const j = cy * cols + cx, t = tone(lum(g, j * 4));
      let gi = byTone[t * 255 + .5 | 0];
      if (p.mode === 'forma') {
        let spread = 0;
        for (let c = 0; c < dim; c++) { const v = L[(cy * ASC_SY + (c / ASC_SX | 0)) * fw + cx * ASC_SX + c % ASC_SX]; cell[c] = t + (v - t) * 1.6; spread += Math.abs(v - t) / dim; }
        let m = 1e9;
        if (spread > .045) for (let i = 0; i < count; i++) {          // nelle zone piatte conta solo la luce
          let e = (mean[i] / max - t) ** 2 * dim * 2;
          for (let c = 0; c < dim && e < m; c++) e += (shape[i * dim + c] / max * .8 + mean[i] / max * .2 - cell[c]) ** 2;
          if (e < m) { m = e; gi = i; }
        }
      } else if (p.mode === 'bordi') {
        let xx = 0, yy = 0, xy = 0;
        for (let y = cy * ASC_SY; y < (cy + 1) * ASC_SY; y++) for (let x = cx * ASC_SX; x < (cx + 1) * ASC_SX; x++) {
          const gx = L[y * fw + Math.min(fw - 1, x + 1)] - L[y * fw + Math.max(0, x - 1)], gy = L[Math.min(fh - 1, y + 1) * fw + x] - L[Math.max(0, y - 1) * fw + x];
          xx += gx * gx; yy += gy * gy; xy += gx * gy;
        }
        const power = (xx + yy) / dim, coher = Math.hypot(xx - yy, 2 * xy) / (xx + yy + 1e-6);
        if (power > .12 * (1 - p.edge / 110) ** 2 && coher > .45) {
          // direzione del bordo = perpendicolare al gradiente dominante
          const a = (Math.atan2(2 * xy, xx - yy) / 2 + Math.PI / 2 + Math.PI) % Math.PI, sector = Math.round(a / (Math.PI / 4)) % 4;
          gi = count + [0, 3, 2, 1][sector];
        }
      }
      pick[j] = gi;
    }
    for (let y = 0; y < s.h; y++) {
      const cy = y / ch | 0, gy = ((y - cy * ch) * ah / ch | 0) * aw * n;
      for (let x = 0; x < s.w; x++) {
        const cx = x / cw | 0, j = cy * cols + cx, i = j * 4, q = (y * s.w + x) * 4;
        let a = alpha[gy + pick[j] * aw + ((x - cx * cw) * aw / cw | 0)] / 255;
        if (p.mode === 'bordi' && pick[j] < count) a *= .45;           // il riempimento resta sotto ai contorni
        for (let c = 0; c < 3; c++) { const back = p.color === 2 ? g[i + c] : bg[c]; D[q + c] = back + ((p.color === 1 ? g[i + c] : ink[c]) - back) * a; }
        D[q + 3] = 255;
      }
    }
    if (p.glow) ascGlow(o, Math.max(1, Math.round(cw * .6)), p.glow / 60);
    return o;
  } });

function ascGlow(o, r, amount) {      // alone "a schermo" calcolato in piccolo
  const f = Math.max(1, r / 2 | 0), sw = Math.ceil(o.w / f), sh = Math.ceil(o.h / f), b = boxBlur(shrink(o, sw, sh), 2).data, D = o.data;
  for (let y = 0; y < o.h; y++) {
    const fy = Math.max(0, Math.min(sh - 1.001, (y + .5) / f - .5)), y0 = fy | 0, v = fy - y0;
    for (let x = 0; x < o.w; x++) {
      const fx = Math.max(0, Math.min(sw - 1.001, (x + .5) / f - .5)), x0 = fx | 0, u = fx - x0, p = (y0 * sw + x0) * 4, q = (y * o.w + x) * 4;
      for (let c = 0; c < 3; c++) { const t = b[p + c] + (b[p + 4 + c] - b[p + c]) * u, d = b[p + sw * 4 + c] + (b[p + sw * 4 + 4 + c] - b[p + sw * 4 + c]) * u, g = (t + (d - t) * v) * amount; D[q + c] = 255 - (255 - D[q + c]) * (255 - Math.min(255, g)) / 255; }
    }
  }
}

def('matrix', { name: 'Matrix', group: 'Retini', params: [R('size', 'Grandezza', 6, 40, 12), R('len', 'Lunghezza scie', 3, 60, 18), R('rain', 'Pioggia', 0, 100, 55, '%'), R('image', 'Immagine', 0, 100, 80, '%'), R('contrast', 'Contrasto', 0, 100, 35), C('ink', 'Colore', '#35ff6a'), C('paper', 'Sfondo', '#030a05'), R('glow', 'Bagliore', 0, 100, 45), R('seed', 'Variante', 1, 50, 1)],
  atlas: () => SETS.matrix,
  run(s, p, k, atlas) {
    const cw = Math.max(4, Math.round(p.size * k)), ch = Math.round(cw * 1.35), cols = Math.ceil(s.w / cw), rows = Math.ceil(s.h / ch), g = shrink(s, cols, rows).data;
    const o = img(s.w, s.h), D = o.data, bg = rgb(p.paper), ink = rgb(p.ink), { n, aw, ah, alpha } = atlas;
    const col = new Float32Array(cols * rows * 3), glyph = new Uint16Array(cols * rows);
    for (let x = 0; x < cols; x++) {
      const period = rows + p.len + (rnd(x, p.seed + 1) * rows | 0), head = rnd(x, p.seed) * period, head2 = (head + period * (.4 + .2 * rnd(x, p.seed + 2))) % period;
      for (let y = 0; y < rows; y++) {
        const j = y * cols + x, trail = h => { const d = (h - y + period) % period; return d < p.len ? 1 - d / p.len : 0; };
        const t = Math.max(trail(head), trail(head2)), l = Math.min(1, Math.max(0, (lum(g, j * 4) / 255 - .5) * (1 + p.contrast / 40) + .5));
        const v = Math.min(1, l * p.image / 100 * (.75 + .25 * rnd(j, p.seed + 4)) + t * t * p.rain / 100 * (.35 + .65 * l));
        const white = t > 1 - 1.5 / p.len ? p.rain / 100 * .8 : Math.max(0, v - .8) * 1.5;
        for (let c = 0; c < 3; c++) col[j * 3 + c] = bg[c] + (ink[c] + (255 - ink[c]) * white - bg[c]) * v;
        glyph[j] = 1 + (rnd(j + .5, p.seed + 9) * (n - 1) | 0);
      }
    }
    for (let y = 0; y < s.h; y++) {
      const cy = y / ch | 0, gy = ((y - cy * ch) * ah / ch | 0) * aw * n;
      for (let x = 0; x < s.w; x++) {
        const cx = x / cw | 0, j = cy * cols + cx, a = alpha[gy + glyph[j] * aw + ((x - cx * cw) * aw / cw | 0)] / 255, q = (y * s.w + x) * 4;
        for (let c = 0; c < 3; c++) D[q + c] = bg[c] + (col[j * 3 + c] - bg[c]) * a;
        D[q + 3] = 255;
      }
    }
    if (p.glow) ascGlow(o, cw, p.glow / 45);
    return o;
  } });

def('mosaico', { name: 'Mosaico', group: 'Retini', params: [O('shape', 'Pezzo', [['mattoncini', 'Mattoncini'], ['quadri', 'Tessere'], ['cerchi', 'Cerchi'], ['esagoni', 'Esagoni'], ['croce', 'Punto croce']], 'mattoncini'), R('size', 'Grandezza', 6, 80, 22), R('colors', 'Colori (0 = tutti)', 0, 24, 12), R('gap', 'Fuga', 0, 30, 6, '%'), R('relief', 'Rilievo', 0, 100, 60, '%'), C('paper', 'Fondo', '#1b1a18')],
  run(s, p, k) {
    const c = Math.max(4, p.size * k), { w, h } = s, hex = p.shape === 'esagoni', rh = hex ? c * .866 : c, cols = Math.ceil(w / c) + 1, rows = Math.ceil(h / rh) + 1;
    const pal = p.colors > 1 ? colExtract(s, p.colors) : null, find = pal && colFinder(pal), rgbs = pal && pal.map(colToRgb), soft = boxBlur(s, Math.round(c / 3)).data;
    const col = new Uint8ClampedArray(cols * rows * 3);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const X = Math.min(w - 1, (x + (hex && y & 1 ? 0 : hex ? -.5 : .5)) * c | 0), Y = Math.min(h - 1, (y + (hex ? 0 : .5)) * rh | 0), i = (Y * w + Math.max(0, X)) * 4;
      let v = [soft[i], soft[i + 1], soft[i + 2]]; if (pal) v = rgbs[find(v[0], v[1], v[2])];
      col.set(v, (y * cols + x) * 3);
    }
    const o = img(w, h), D = o.data, bg = rgb(p.paper), gap = p.gap / 200, relief = p.relief / 100, edge = v => v < 0 ? 0 : v > 1 ? 1 : v;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let cx, cy, du, dv, inside, shade = 0;            // du, dv: posizione nel pezzo, -0.5..0.5
      if (hex) {
        const r0 = Math.floor(y / rh); let best = 9e9;
        for (let r = r0; r <= r0 + 1; r++) { const off = r & 1 ? .5 : 0, q = Math.round(x / c - off), a = x / c - q - off, b = (y - r * rh) / c, dd = a * a + b * b; if (dd < best && r < rows) { best = dd; cx = q + (r & 1 ? 0 : 0); cy = r; du = a; dv = b; } }
        const m = Math.max(Math.abs(du), Math.abs(du) * .5 + Math.abs(dv) * .866);
        inside = edge((.5 - gap - m) * c + .5); shade = -dv * .5 * relief * edge((m - .34) * 8);
      } else {
        cx = x / c | 0; cy = y / c | 0; du = x / c - cx - .5; dv = y / c - cy - .5;
        const m = Math.max(Math.abs(du), Math.abs(dv));
        if (p.shape === 'cerchi') { const r = Math.hypot(du, dv); inside = edge((.5 - gap - r) * c + .5); shade = relief * ((-du - dv) * .9 * edge(r * 2.6 - .2)); }
        else if (p.shape === 'croce') {
          const t = .13 + .05 * (1 - gap * 3), d1 = Math.abs(du - dv) * .707, d2 = Math.abs(du + dv) * .707, lim = edge((.47 - gap - m) * c + .5), over = edge((t - d2) * c + .5);
          inside = Math.max(over, edge((t - d1) * c + .5)) * lim;
          shade = relief * ((over > .5 ? .22 - d2 / t * .4 : -.08 - d1 / t * .3));
        } else {
          inside = edge((.5 - gap * .5 - m) * c + .5);
          const bev = p.shape === 'mattoncini' ? .07 : .12, lit = edge((-dv - .5 + bev + gap) / bev) + edge((-du - .5 + bev + gap) / bev), dark = edge((dv - .5 + bev + gap) / bev) + edge((du - .5 + bev + gap) / bev);
          shade = relief * (lit - dark) * .3;
          if (p.shape === 'mattoncini') {
            const r = Math.hypot(du, dv), cast = Math.hypot(du - .08, dv - .09), top = edge((.3 - r) * c + .5);
            if (top < 1) shade -= relief * .35 * edge((.31 - cast) * c * .4 + .5) * (1 - top);
            shade += top * relief * ((-du - dv) / (r + .001) * .28 * edge((r - .23) * c * .6) + .04);
          }
        }
      }
      const j = (Math.min(rows - 1, cy) * cols + Math.max(0, Math.min(cols - 1, cx))) * 3, q = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) { const v = col[j + ch], f = shade > 0 ? v + (255 - v) * Math.min(1, shade) : v * (1 + Math.max(-1, shade)); D[q + ch] = bg[ch] + (f - bg[ch]) * inside; }
      D[q + 3] = 255;
    }
    return o;
  } });

def('led', { name: 'Pannello LED', group: 'Retini', params: [O('type', 'Tipo', [['tondi', 'Tondi'], ['quadri', 'Quadri'], ['rgb', 'Subpixel RGB']], 'tondi'), R('size', 'Passo', 5, 50, 12), R('dot', 'Punto', 40, 100, 76, '%'), R('gain', 'Intensità', 50, 250, 130, '%'), R('off', 'LED spenti', 0, 60, 14, '%'), R('glow', 'Bagliore', 0, 100, 55), C('paper', 'Fondo', '#08080a')],
  run(s, p, k) {
    const c = Math.max(3, Math.round(p.size * k)), { w, h } = s, cols = Math.ceil(w / c), rows = Math.ceil(h / c), g = shrink(s, cols, rows).data;
    // maschera di una cella, con quale canale accende (-1 = tutti)
    const mask = new Float32Array(c * c), chan = new Int8Array(c * c).fill(-1), r = p.dot / 200;
    for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
      const du = (x + .5) / c - .5, dv = (y + .5) / c - .5, i = y * c + x;
      let d = r - Math.hypot(du, dv);
      if (p.type === 'quadri') d = r - Math.max(Math.abs(du), Math.abs(dv));
      else if (p.type === 'rgb') { const t = (du + .5) * 3; chan[i] = Math.min(2, t | 0); d = Math.min((r * .92 - Math.abs(t - chan[i] - .5)) / 3, r + .03 - Math.abs(dv)); }
      mask[i] = Math.min(1, Math.max(0, d * c + .5));
    }
    const o = img(w, h), D = o.data, bg = rgb(p.paper), gain = p.gain / 100, off = p.off * 1.3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((y / c | 0) * cols + (x / c | 0)) * 4, m = (y % c) * c + x % c, a = mask[m], q = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) { const lit = chan[m] < 0 || chan[m] === ch ? Math.min(255, g[i + ch] * gain + off) : off * .5; D[q + ch] = bg[ch] + (Math.max(bg[ch], lit) - bg[ch]) * a; }
      D[q + 3] = 255;
    }
    if (p.glow) ascGlow(o, c, p.glow / 55);
    return o;
  } });
