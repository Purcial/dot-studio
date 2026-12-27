/* Distorsioni */
'use strict';
(() => {
  const EDGE = O('edge', 'Bordi', [['estendi', 'Estesi'], ['specchio', 'Specchiati'], ['ripeti', 'Ripetuti']], 'estendi');
  const fold = (v, n, mode) => {
    if (mode === 'specchio') { const m = 2 * (n - 1) || 1; v = ((v % m) + m) % m; return v > n - 1 ? m - v : v; }
    if (mode === 'ripeti') return ((v % n) + n) % n;
    return v < 0 ? 0 : v > n - 1 ? n - 1 : v;
  };
  // campionamento inverso bilineare: fn(x,y) -> [sx,sy]
  function warp(s, fn, edge) {
    const { w, h } = s, o = img(w, h), S = s.data, D = o.data, wrap = edge === 'ripeti';
    for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
      const p = fn(x, y), sx = fold(p[0], w, edge), sy = fold(p[1], h, edge), x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0;
      const x1 = x0 < w - 1 ? x0 + 1 : wrap ? 0 : x0, y1 = y0 < h - 1 ? y0 + 1 : wrap ? 0 : y0;
      const a = (y0 * w + x0) * 4, b = (y0 * w + x1) * 4, c = (y1 * w + x0) * 4, d = (y1 * w + x1) * 4;
      for (let n = 0; n < 3; n++) D[q + n] = (S[a + n] * (1 - fx) + S[b + n] * fx) * (1 - fy) + (S[c + n] * (1 - fx) + S[d + n] * fx) * fy;
      D[q + 3] = 255;
    }
    return o;
  }
  const noise = (X, Y, seed) => {
    const i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    return (rnd(i + seed, j) * (1 - u) + rnd(i + 1 + seed, j) * u) * (1 - v) + (rnd(i + seed, j + 1) * (1 - u) + rnd(i + 1 + seed, j + 1) * u) * v - .5;
  };
  const WAVES = {
    seno: Math.sin,
    quadra: a => Math.sin(a) >= 0 ? 1 : -1,
    triangolo: a => Math.asin(Math.sin(a)) * 2 / Math.PI,
    sega: a => { const t = a / (2 * Math.PI); return 2 * (t - Math.floor(t + .5)); },
    gradini: a => Math.round(Math.sin(a) * 2) / 2
  };

  def('onde', { name: 'Onde', group: 'Distorsioni', params: [O('dir', 'Direzione', [['h', 'Orizzontale'], ['v', 'Verticale']], 'h'), R('amp', 'Ampiezza', 0, 150, 30), R('length', 'Lunghezza', 10, 600, 160), R('phase', 'Fase', 0, 360, 0, '°'),
    O('shape', 'Forma', [['seno', 'Morbida'], ['quadra', 'Quadra'], ['triangolo', 'Triangolo'], ['sega', 'Sega'], ['gradini', 'Gradini']], 'seno'), EDGE],
    run(s, p, k) {
      const amp = p.amp * k, f = 2 * Math.PI / (p.length * k), ph = p.phase * Math.PI / 180, W = WAVES[p.shape] || Math.sin;
      return warp(s, p.dir === 'v' ? (x, y) => [x, y + W(x * f + ph) * amp] : (x, y) => [x + W(y * f + ph) * amp, y], p.edge);
    } });

  def('increspa', { name: 'Increspatura', group: 'Distorsioni', params: [R('amp', 'Ampiezza', 0, 80, 18), R('length', 'Lunghezza', 10, 300, 70), ...XY],
    run(s, p, k) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, amp = p.amp * k, f = 2 * Math.PI / (p.length * k); return warp(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) || 1, q = 1 + Math.sin(r * f) * amp / r; return [cx + dx * q, cy + dy * q]; }, 'specchio'); } });

  def('vortice', { name: 'Vortice', group: 'Distorsioni', params: [R('angle', 'Rotazione', -720, 720, 180, '°'), R('radius', 'Raggio', 5, 100, 50, '%'), ...XY],
    run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, R = Math.max(s.w, s.h) * p.radius / 100, A = p.angle * Math.PI / 180; return warp(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r >= R) return [x, y]; const a = Math.atan2(dy, dx) + A * (1 - r / R) ** 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }, 'specchio'); } });

  def('bombatura', { name: 'Bombatura', group: 'Distorsioni', params: [R('amount', 'Forza', -100, 100, 45), R('radius', 'Raggio', 5, 100, 45, '%'), ...XY],
    run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, R = Math.max(s.w, s.h) * p.radius / 100, e = Math.pow(2, p.amount / 60); return warp(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r >= R || !r) return [x, y]; const q = Math.pow(r / R, e - 1); return [cx + dx * q, cy + dy * q]; }); } });

  def('disturbo', { name: 'Liquido', group: 'Distorsioni', params: [R('amount', 'Forza', 0, 150, 40), R('size', 'Scala', 5, 300, 80), R('seed', 'Variante', 1, 50, 5), R('detail', 'Dettaglio', 1, 4, 1)],
    run(s, p, k) {
      const c = Math.max(2, p.size * k), a = p.amount * k * 2, oct = p.detail || 1, { w, h } = s;
      // spostamenti calcolati su una griglia rada (passo legato al dettaglio più fine) e interpolati
      const step = Math.max(2, c / 2 ** (oct - 1) / 8), gw = Math.ceil(w / step) + 2, gh = Math.ceil(h / step) + 2, G = new Float32Array(gw * gh * 2);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) for (let o = 0, f = 1; o < oct; o++, f *= 2) {
        const q = (j * gw + i) * 2, X = i * step * f / c, Y = j * step * f / c;
        G[q] += noise(X, Y, p.seed + o * 13) / f; G[q + 1] += noise(X, Y, p.seed + 91 + o * 13) / f;
      }
      return warp(s, (x, y) => {
        const fx = x / step, fy = y / step, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, q = (j * gw + i) * 2, r = q + gw * 2;
        return [x + ((G[q] * (1 - u) + G[q + 2] * u) * (1 - v) + (G[r] * (1 - u) + G[r + 2] * u) * v) * a,
          y + ((G[q + 1] * (1 - u) + G[q + 3] * u) * (1 - v) + (G[r + 1] * (1 - u) + G[r + 3] * u) * v) * a];
      }, 'specchio');
    } });

  def('caleido', { name: 'Caleidoscopio', group: 'Distorsioni', params: [R('segments', 'Spicchi', 2, 24, 8), R('angle', 'Rotazione', 0, 360, 0, '°'), ...XY],
    run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, seg = 2 * Math.PI / p.segments, rot = p.angle * Math.PI / 180; return warp(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); let a = Math.atan2(dy, dx) - rot; a = ((a % seg) + seg) % seg; if (a > seg / 2) a = seg - a; return [cx + Math.cos(a + rot) * r, cy + Math.sin(a + rot) * r]; }, 'specchio'); } });

  def('specchio', { name: 'Specchio', group: 'Distorsioni', params: [O('axis', 'Asse', [['h', 'Sinistra'], ['v', 'Alto'], ['q', 'Quattro']], 'h'), O('flip', 'Lato opposto', YESNO, 0)],
    run(s, p) {
      const mx = x => p.axis !== 'v' && (p.flip ? x < s.w / 2 : x > s.w / 2) ? s.w - 1 - x : x, my = y => p.axis !== 'h' && (p.flip ? y < s.h / 2 : y > s.h / 2) ? s.h - 1 - y : y;
      return remap(s, (x, y) => [mx(x), my(y)]);
    } });

  const isPlanet = p => p.mode === 'pianeta' || p.mode === 'tunnel';
  function planet(s, p) {
    const TAU = Math.PI * 2, mod = (v, n) => ((v % n) + n) % n;
      const { w, h } = s, cx = w * p.x / 100, cy = h * p.y / 100, Rm = Math.min(w, h) * p.size / 200, rot = p.angle / 360, tw = p.twist / 100;
      const map = (t, lat) => { let v = p.mode === 'tunnel' ? lat : 1 - lat; return [t * (w - 1), v * (h - 1)]; };
      const at = (x, y, off) => {                       // proiezione stereografica
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), lat = 2 * Math.atan(r / Rm) / Math.PI;
        let t = mod((Math.atan2(dy, dx) - Math.PI / 2) / TAU + rot + lat * tw + off, 1);
        if (p.seam) t = 1 - Math.abs(2 * t - 1);
        return map(t, Math.min(1, lat));
      };
      const o = remapSmooth(s, (x, y) => at(x, y, 0));
      if (!p.seam) {                                    // sfuma il taglio con la copia ruotata di mezzo giro
        const o2 = remapSmooth(s, (x, y) => at(x, y, .5));
        for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
          const dx = x - cx, dy = y - cy, lat = 2 * Math.atan(Math.hypot(dx, dy) / Rm) / Math.PI, t = mod((Math.atan2(dy, dx) - Math.PI / 2) / TAU + rot + lat * tw, 1), d = Math.min(t, 1 - t);
          if (d < .12) { let m = 1 - d / .12; m = m * m * (3 - 2 * m); for (let c = 0; c < 3; c++) o.data[q + c] += (o2.data[q + c] - o.data[q + c]) * m; }
        }
      }
      return o;
  }
  def('polare', { name: 'Polare e pianeta', group: 'Distorsioni', params: [O('mode', 'Verso', [['cerchio', 'In cerchio'], ['striscia', 'A striscia'], ['pianeta', 'Piccolo pianeta'], ['tunnel', 'Tunnel']], 'cerchio'), R('angle', 'Rotazione', 0, 360, 90, '°'),
      when(R('zoom', 'Zoom', 30, 250, 100, '%'), p => !isPlanet(p)), when(R('size', 'Grandezza', 10, 200, 45, '%'), isPlanet), when(R('twist', 'Torsione', -100, 100, 0), isPlanet), when(O('seam', 'Cucitura', [[1, 'A specchio'], [0, 'Sfumata']], 0), isPlanet), ...XY],
    run(s, p) {
      if (isPlanet(p)) return planet(s, p);
      const { w, h } = s, cx = w * p.x / 100, cy = h * p.y / 100, rot = p.angle * Math.PI / 180, max = Math.hypot(w, h) / 2 * 100 / p.zoom, T = 2 * Math.PI;
      if (p.mode === 'striscia') return warp(s, (x, y) => { const a = x / w * T + rot, r = y / h * max; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }, 'specchio');
      return warp(s, (x, y) => {
        const dx = x - cx, dy = y - cy; let t = (Math.atan2(dy, dx) + rot) / T; t -= Math.floor(t);
        return [(t < .5 ? t * 2 : 2 - t * 2) * (w - 1), Math.hypot(dx, dy) / max * (h - 1)];   // andata e ritorno: nessuna cucitura
      }, 'specchio');
    } });

  def('sposta', { name: 'Displacement', group: 'Distorsioni', params: [O('mode', 'Tipo', [['linea', 'In linea'], ['rilievo', 'Rilievo'], ['flusso', 'Flusso']], 'linea'), R('amount', 'Forza', -200, 200, 60), R('soft', 'Morbidezza', 0, 60, 6), R('angle', 'Angolo', 0, 360, 0, '°')],
    run(s, p, k) {
      const { w, h } = s, m = boxBlur(s, Math.round(p.soft * k)).data, L = new Float32Array(w * h), amp = p.amount * k, a = p.angle * Math.PI / 180;
      for (let i = 0; i < L.length; i++) L[i] = lum(m, i * 4);
      const cos = Math.cos(a), sin = Math.sin(a), d = Math.max(1, Math.round(4 * k));
      if (p.mode === 'rilievo') return warp(s, (x, y) => {
        const i = y * w + x, gx = L[x + d < w ? i + d : i] - L[x >= d ? i - d : i], gy = L[y + d < h ? i + d * w : i] - L[y >= d ? i - d * w : i];
        return [x + (gx * cos - gy * sin) / 64 * amp, y + (gx * sin + gy * cos) / 64 * amp];
      }, 'specchio');
      if (p.mode === 'flusso') return warp(s, (x, y) => { const t = L[y * w + x] / 255 * 2 * Math.PI + a; return [x + Math.cos(t) * amp * .5, y + Math.sin(t) * amp * .5]; }, 'specchio');
      return warp(s, (x, y) => { const v = (L[y * w + x] / 255 - .5) * 2 * amp; return [x + cos * v, y + sin * v]; }, 'specchio');
    } });

  def('vetro', { name: 'Vetro', group: 'Distorsioni', params: [O('mode', 'Tipo', [['righe', 'Cannettato'], ['mattoni', 'Vetrocemento'], ['smeriglio', 'Smerigliato']], 'righe'), R('size', 'Passo', 4, 200, 48), R('amount', 'Forza', 0, 100, 55), when(R('angle', 'Angolo', 0, 180, 0, '°'), p => p.mode !== 'smeriglio')],
    run(s, p, k) {
      const size = Math.max(2, p.size * k), a = p.angle * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), f = p.amount / 100;
      if (p.mode === 'smeriglio') {
        const g = Math.max(1, size / 8), amp = p.amount * k * .5;
        return warp(s, (x, y) => [x + noise(x / g, y / g, 3) * amp + (rnd(x / k | 0, y / k | 0) - .5) * amp * .5, y + noise(x / g, y / g, 57) * amp + (rnd(y / k | 0, x / k | 0) - .5) * amp * .5], 'specchio');
      }
      const lens = u => { const t = u / size, v = (t - Math.floor(t)) * 2 - 1; return (v * Math.abs(v) - v * .25) * size * f * 1.3; };
      return warp(s, (x, y) => {
        const u = x * cos + y * sin, v = -x * sin + y * cos, du = lens(u), dv = p.mode === 'mattoni' ? lens(v) : 0;
        return [x + du * cos - dv * sin, y + du * sin + dv * cos];
      }, 'specchio');
    } });

  def('colata', { name: 'Gocciolamento', group: 'Distorsioni', params: [O('dir', 'Verso', [['giu', 'Giù'], ['su', 'Su'], ['destra', 'Destra'], ['sinistra', 'Sinistra']], 'giu'), R('level', 'Soglia', 0, 255, 120), R('length', 'Lunghezza', 0, 600, 180), R('width', 'Larghezza', 1, 60, 6), O('from', 'Colano', [['chiari', 'Chiari'], ['scuri', 'Scuri']], 'scuri'), R('seed', 'Variante', 1, 50, 8)],
    run(s, p, k) {
      const { w, h } = s, o = copy(s), S = new Uint32Array(s.data.buffer), D = new Uint32Array(o.data.buffer), side = p.dir === 'destra' || p.dir === 'sinistra', back = p.dir === 'su' || p.dir === 'sinistra';
      const len = side ? w : h, lines = side ? h : w, step = side ? 1 : w, line = side ? w : 1, wd = Math.max(1, Math.round(p.width * k)), dark = p.from !== 'chiari';
      for (let l = 0; l < lines; l++) {
        const band = l / wd | 0, mid = Math.min(lines - 1, band * wd + (wd >> 1));
        const reach = p.length * k * (.15 + rnd(band, p.seed) ** 2 * 1.4);
        // la goccia ha la punta tonda
        const u = wd > 2 ? (l % wd + .5) / wd * 2 - 1 : 0, round = (1 - Math.sqrt(Math.max(0, 1 - u * u))) * wd / 2;
        let color = 0, left = 0;
        for (let j = 0; j < len; j++) {
          const t = back ? len - 1 - j : j, i = l * line + t * step, ref = mid * line + t * step, v = lum(s.data, ref * 4);
          if (dark ? v < p.level : v >= p.level) { color = S[ref]; left = reach - round; }
          else if (left > 0) { D[i] = color; left--; }
        }
      }
      return o;
    } });

  def('piastrelle', { name: 'Piastrelle', group: 'Distorsioni', params: [R('cols', 'Colonne', 2, 30, 6), R('shift', 'Spostamento', 0, 100, 30, '%'), R('turn', 'Ruotate', 0, 100, 25, '%'), R('gap', 'Fuga', 0, 30, 3), C('color', 'Colore fuga', '#f2efe6'), R('seed', 'Variante', 1, 50, 11)],
    run(s, p, k) {
      const { w, h } = s, size = w / p.cols, rows = Math.max(1, Math.round(h / size)), th = h / rows, gap = p.gap * k / 2, ink = rgb(p.color);
      const o = warp(s, (x, y) => {
        const i = x / size | 0, j = y / th | 0, turn = rnd(i + p.seed * 5, j) < p.turn / 100 ? 1 + (rnd(j, i + p.seed) * 3 | 0) : 0;
        let u = (x + .5) / size - i - .5, v = (y + .5) / th - j - .5;
        for (let n = 0; n < turn; n++) [u, v] = [v, -u];
        return [(i + .5 + u + (rnd(i, j + p.seed) - .5) * p.shift / 50) * size, (j + .5 + v + (rnd(i + 31, j + p.seed) - .5) * p.shift / 50) * th];
      }, 'specchio');
      if (gap > 0) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = x % size, v = y % th;
        if (u < gap || size - u <= gap || v < gap || th - v <= gap) { const q = (y * w + x) * 4; o.data[q] = ink[0]; o.data[q + 1] = ink[1]; o.data[q + 2] = ink[2]; }
      }
      return o;
    } });
})();
