/* Effetti aggiunti (distort): si registrano solo quelli elencati, gli altri esistono già nel modulo principale. */
'use strict';
(reg => (def => {
/* Distorsioni */

def('onde', { name: 'Onde', group: 'Distorsioni', params: [O('dir', 'Direzione', [['h', 'Orizzontale'], ['v', 'Verticale']], 'h'), R('amp', 'Ampiezza', 0, 150, 30), R('length', 'Lunghezza', 10, 600, 160), R('phase', 'Fase', 0, 360, 0, '°')],
  run(s, p, k) { const amp = p.amp * k, f = 2 * Math.PI / (p.length * k), ph = p.phase * Math.PI / 180; return remapSmooth(s, p.dir === 'v' ? (x, y) => [x, y + Math.sin(x * f + ph) * amp] : (x, y) => [x + Math.sin(y * f + ph) * amp, y]); } });

def('increspa', { name: 'Increspatura', group: 'Distorsioni', params: [R('amp', 'Ampiezza', 0, 80, 18), R('length', 'Lunghezza', 10, 300, 70), ...XY],
  run(s, p, k) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, amp = p.amp * k, f = 2 * Math.PI / (p.length * k); return remapSmooth(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) || 1, q = 1 + Math.sin(r * f) * amp / r; return [cx + dx * q, cy + dy * q]; }); } });

def('vortice', { name: 'Vortice', group: 'Distorsioni', params: [R('angle', 'Rotazione', -720, 720, 180, '°'), R('radius', 'Raggio', 5, 100, 50, '%'), ...XY],
  run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, R = Math.max(s.w, s.h) * p.radius / 100, A = p.angle * Math.PI / 180; return remapSmooth(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r >= R) return [x, y]; const a = Math.atan2(dy, dx) + A * (1 - r / R) ** 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }); } });

def('bombatura', { name: 'Bombatura', group: 'Distorsioni', params: [R('amount', 'Forza', -100, 100, 45), R('radius', 'Raggio', 5, 100, 45, '%'), ...XY],
  run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, R = Math.max(s.w, s.h) * p.radius / 100, e = Math.pow(2, p.amount / 60); return remapSmooth(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r >= R || !r) return [x, y]; const q = Math.pow(r / R, e - 1); return [cx + dx * q, cy + dy * q]; }); } });

def('disturbo', { name: 'Liquido', group: 'Distorsioni', params: [R('amount', 'Forza', 0, 150, 40), R('size', 'Scala', 5, 300, 80), R('seed', 'Variante', 1, 50, 5)],
  run(s, p, k) { const c = Math.max(2, p.size * k), a = p.amount * k; const n = (x, y, seed) => { const X = x / c, Y = y / c, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); return (rnd(i + seed, j) * (1 - u) + rnd(i + 1 + seed, j) * u) * (1 - v) + (rnd(i + seed, j + 1) * (1 - u) + rnd(i + 1 + seed, j + 1) * u) * v - .5; }; return remapSmooth(s, (x, y) => [x + n(x, y, p.seed) * a * 2, y + n(x, y, p.seed + 91) * a * 2]); } });

def('caleido', { name: 'Caleidoscopio', group: 'Distorsioni', params: [R('segments', 'Spicchi', 2, 24, 8), R('angle', 'Rotazione', 0, 360, 0, '°'), ...XY],
  run(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, seg = 2 * Math.PI / p.segments, rot = p.angle * Math.PI / 180; return remapSmooth(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); let a = Math.atan2(dy, dx) - rot; a = ((a % seg) + seg) % seg; if (a > seg / 2) a = seg - a; let X = cx + Math.cos(a + rot) * r, Y = cy + Math.sin(a + rot) * r; const W = 2 * (s.w - 1), H = 2 * (s.h - 1); X = ((X % W) + W) % W; Y = ((Y % H) + H) % H; return [X > s.w - 1 ? W - X : X, Y > s.h - 1 ? H - Y : Y]; }); } });

def('specchio', { name: 'Specchio', group: 'Distorsioni', params: [O('axis', 'Asse', [['h', 'Sinistra'], ['v', 'Alto'], ['q', 'Quattro']], 'h')],
  run(s, p) { return remap(s, (x, y) => [p.axis !== 'v' && x > s.w / 2 ? s.w - 1 - x : x, p.axis !== 'h' && y > s.h / 2 ? s.h - 1 - y : y]); } });

/* Proiezioni, piastrelle, vetro, deformazioni alla Space Type Generator, sfocature di movimento */
{
  const TAU = Math.PI * 2;
  const mirror = (v, n) => { const m = 2 * (n - 1); v = ((v % m) + m) % m; return v > n - 1 ? m - v : v; };   // ripete a specchio
  const wrap = (v, n) => ((v % n) + n) % n;

  def('spostamento', { name: 'Spostamento da rumore', group: 'Distorsioni', params: [O('type', 'Rumore', [['nuvole', 'Nuvole'], ['turbo', 'Turbolento'], ['blocchi', 'Blocchi'], ['celle', 'Celle'], ['fasce', 'Fasce'], ['foto', 'Dalla foto']], 'turbo'), R('amount', 'Forza', 0, 300, 45), R('size', 'Scala', 10, 600, 180), R('detail', 'Dettaglio', 1, 6, 3), O('axis', 'Verso', [['xy', 'Entrambi'], ['x', 'Orizzontale'], ['y', 'Verticale']], 'xy'), R('split', 'Separa colori', 0, 100, 0, '%'), R('seed', 'Variante', 1, 50, 2)],
    run(s, p, k) {
      const { w, h } = s, c = Math.max(3, p.size * k), a = p.amount * k, st = 2, gw = Math.ceil(w / st) + 2, gh = Math.ceil(h / st) + 2, DX = new Float32Array(gw * gh), DY = new Float32Array(gw * gh);
      const exact = p.type === 'blocchi' || p.type === 'celle' || p.type === 'fasce';
      const L = p.type === 'foto' ? gray(boxBlur(s, Math.max(1, Math.round(c / 20)))) : null;
      const field = (x, y) => {
        const u = x / c, v = y / c;
        if (p.type === 'blocchi') { const i = Math.floor(u * 2), j = Math.floor(v * 2), t = rnd(i + p.seed, j + 3) < .1 + p.detail * .1 ? 1 : 0; return [(rnd(i, j + p.seed) - .5) * t, (rnd(i + 7, j + p.seed) - .5) * t]; }
        if (p.type === 'fasce') { const j = Math.floor(v * 3 + noise2d(v * 7, p.seed) * p.detail / 2), i = Math.floor(u); return [rnd(j, p.seed) - .5, (rnd(i, p.seed + 4) - .5) * .25]; }
        if (p.type === 'celle') { const i = Math.floor(u), j = Math.floor(v); let best = 9, bi = 0, bj = 0; for (let n = -1; n < 2; n++) for (let m = -1; m < 2; m++) { const X = i + m + rnd(i + m, j + n + p.seed), Y = j + n + rnd(i + m + 9, j + n + p.seed), d = (u - X) ** 2 + (v - Y) ** 2; if (d < best) { best = d; bi = i + m; bj = j + n; } } return [rnd(bi, bj + p.seed * 3) - .5, rnd(bi + 5, bj + p.seed * 3) - .5]; }
        if (p.type === 'foto') { const X = Math.min(w - 1, Math.max(0, x | 0)), Y = Math.min(h - 1, Math.max(0, y | 0)), t = L[Y * w + X] / 255 - .5; return [t, t]; }
        let nx = fbm(u, v, p.seed, p.detail), ny = fbm(u, v, p.seed + 91, p.detail);
        if (p.type === 'turbo') { const wx = fbm(u + nx * 2.5, v + ny * 2.5, p.seed + 13, p.detail), wy = fbm(u + ny * 2.5, v + nx * 2.5, p.seed + 57, p.detail); return [(wx - .5) * 1.7, (wy - .5) * 1.7]; }
        return [(nx - .5) * 1.4, (ny - .5) * 1.4];
      };
      if (!exact) for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const f = field(i * st, j * st); DX[j * gw + i] = f[0]; DY[j * gw + i] = f[1]; }
      const xon = p.axis !== 'y' ? a * 2 : 0, yon = p.axis !== 'x' ? a * 2 : 0, o = img(w, h), S = s.data, D = o.data, sp = p.split / 100 * .25;
      for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
        let fx, fy;
        if (exact) { const f = field(x, y); fx = f[0]; fy = f[1]; }
        else { const gx = x / st, gy = y / st, i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, n = j * gw + i; fx = (DX[n] * (1 - u) + DX[n + 1] * u) * (1 - v) + (DX[n + gw] * (1 - u) + DX[n + gw + 1] * u) * v; fy = (DY[n] * (1 - u) + DY[n + 1] * u) * (1 - v) + (DY[n + gw] * (1 - u) + DY[n + gw + 1] * u) * v; }
        for (let ch = 0; ch < 3; ch++) {
          const m = 1 + (ch - 1) * sp;
          let X = mirror(x + fx * xon * m, w), Y = mirror(y + fy * yon * m, h);
          const x0 = X | 0, y0 = Y | 0, u = X - x0, v = Y - y0, i = (y0 * w + x0) * 4 + ch, r = x0 < w - 1 ? 4 : 0, dn = y0 < h - 1 ? w * 4 : 0;
          D[q + ch] = (S[i] * (1 - u) + S[i + r] * u) * (1 - v) + (S[i + dn] * (1 - u) + S[i + dn + r] * u) * v;
        }
        D[q + 3] = 255;
      }
      return o;
    } });

  def('polari', { name: 'Coordinate polari', group: 'Distorsioni', params: [O('dir', 'Verso', [['cerchio', 'Avvolgi a cerchio'], ['striscia', 'Srotola']], 'cerchio'), R('angle', 'Rotazione', 0, 360, 0, '°'), O('seam', 'Cucitura', [[1, 'A specchio'], [0, 'Netta']], 1), R('zoom', 'Ingrandimento', 30, 300, 100, '%'), ...XY],
    run(s, p) {
      const { w, h } = s, cx = w * p.x / 100, cy = h * p.y / 100, rot = p.angle / 360, z = p.zoom / 100, Rm = Math.min(w, h) / 2 * z;
      const col = t => { t = wrap(t, 1); return (p.seam ? 1 - Math.abs(2 * t - 1) : t) * (w - 1); };
      if (p.dir === 'striscia') return remapSmooth(s, (x, y) => { const a = (x / w - rot) * TAU - Math.PI / 2, r = y / h * Math.hypot(w, h) / 2 / z; return [mirror(cx + Math.cos(a) * r, w), mirror(cy + Math.sin(a) * r, h)]; });
      return remapSmooth(s, (x, y) => { const dx = x - cx, dy = y - cy; return [col((Math.atan2(dy, dx) + Math.PI / 2) / TAU + rot), mirror(Math.hypot(dx, dy) / Rm * (h - 1), h)]; });
    } });

  def('pianeta', { name: 'Piccolo pianeta', group: 'Distorsioni', params: [O('type', 'Forma', [['pianeta', 'Pianeta'], ['tunnel', 'Tunnel']], 'pianeta'), R('size', 'Grandezza', 10, 200, 45, '%'), R('angle', 'Rotazione', 0, 360, 0, '°'), R('twist', 'Torsione', -100, 100, 0), O('seam', 'Cucitura', [[1, 'A specchio'], [0, 'Sfumata']], 0), ...XY],
    run(s, p) {
      const { w, h } = s, cx = w * p.x / 100, cy = h * p.y / 100, Rm = Math.min(w, h) * p.size / 200, rot = p.angle / 360, tw = p.twist / 100;
      const map = (t, lat) => { let v = p.type === 'tunnel' ? lat : 1 - lat; return [t * (w - 1), v * (h - 1)]; };
      const at = (x, y, off) => {                       // proiezione stereografica
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), lat = 2 * Math.atan(r / Rm) / Math.PI;
        let t = wrap((Math.atan2(dy, dx) - Math.PI / 2) / TAU + rot + lat * tw + off, 1);
        if (p.seam) t = 1 - Math.abs(2 * t - 1);
        return map(t, Math.min(1, lat));
      };
      const o = remapSmooth(s, (x, y) => at(x, y, 0));
      if (!p.seam) {                                    // sfuma il taglio con la copia ruotata di mezzo giro
        const o2 = remapSmooth(s, (x, y) => at(x, y, .5));
        for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
          const dx = x - cx, dy = y - cy, lat = 2 * Math.atan(Math.hypot(dx, dy) / Rm) / Math.PI, t = wrap((Math.atan2(dy, dx) - Math.PI / 2) / TAU + rot + lat * tw, 1), d = Math.min(t, 1 - t);
          if (d < .12) { let m = 1 - d / .12; m = m * m * (3 - 2 * m); for (let c = 0; c < 3; c++) o.data[q + c] += (o2.data[q + c] - o.data[q + c]) * m; }
        }
      }
      return o;
    } });

  def('strisce', { name: 'Stiramento a strisce', group: 'Distorsioni', params: [O('mode', 'Tipo', [['tira', 'Tira da una linea'], ['bande', 'Strisce sfalsate'], ['fessura', 'Ripeti strisce']], 'tira'), O('dir', 'Direzione', [['v', 'Verticale'], ['h', 'Orizzontale']], 'v'), R('pos', 'Da dove', 0, 100, 55, '%'), when(R('width', 'Larghezza strisce', 2, 200, 24), p => p.mode !== 'tira'), R('vary', 'Irregolarità', 0, 100, 20, '%'), R('seed', 'Variante', 1, 50, 6)],
    run(s, p, k) {
      const { w, h } = s, v = p.dir === 'v', len = v ? h : w, bw = Math.max(1, (p.width || 24) * k), pos = len * p.pos / 100;
      return remapSmooth(s, (x, y) => {
        const a = v ? x : y;                             // di traverso
        let b = v ? y : x;                               // lungo lo stiramento
        if (p.mode === 'tira') { const c = a / (3 * k) | 0, st = pos + (noise2d(a / (60 * k), p.seed) - .5 + (rnd(c, p.seed) - .5) * .35) * len * p.vary / 100; if (b > st) b = st; }
        else if (p.mode === 'bande') { const i = a / bw | 0, st = pos + (rnd(i, p.seed) - .5) * len * (p.vary / 50 + .2); if (b > st) b = st; }
        else { const i = a / bw | 0, off = (rnd(i, p.seed) - .5) * len * p.vary / 100 + (i % 2 ? 1 : -1) * (pos - len / 2); b = mirror(b + off, len); }
        return v ? [x, b] : [b, y];
      });
    } });

  def('piastrelle', { name: 'Piastrelle', group: 'Distorsioni', params: [O('mode', 'Tipo', [['mescola', 'Mescolate'], ['sfalsa', 'Sfalsate'], ['gira', 'Girate'], ['lente', 'A lente'], ['campo', 'Campo ondulato'], ['ripeti', 'Ripetizione']], 'campo'), R('cols', 'Colonne', 2, 60, 10), R('gap', 'Fuga', 0, 30, 0), R('amount', 'Forza', 0, 100, 55, '%'), C('bg', 'Colore fuga', '#111111'), R('seed', 'Variante', 1, 50, 3)],
    run(s, p, k) {
      const { w, h } = s, cols = p.cols, tw = w / cols, rows = Math.max(1, Math.round(h / tw)), th = h / rows, gap = p.gap * k / 2, amt = p.amount / 100, bg = rgb(p.bg);
      const o = remapSmooth(s, (x, y) => {
        if (p.mode === 'ripeti') { const n = Math.max(2, cols >> 1), X = wrap(x * n, 2 * w), Y = wrap(y * n, 2 * h), mx = X > w - 1 ? 2 * w - 1 - X : X, my = Y > h - 1 ? 2 * h - 1 - Y : Y; return [x + (mx - x) * Math.min(1, amt * 2), y + (my - y) * Math.min(1, amt * 2)]; }
        let i = Math.min(cols - 1, x / tw | 0), j = Math.min(rows - 1, y / th | 0);
        if (p.mode === 'sfalsa') { const X = mirror(x + (rnd(j, p.seed) - .5) * amt * w * .6, w); return [X, y]; }
        let u = x - (i + .5) * tw, v = y - (j + .5) * th;
        if (p.mode === 'mescola') { if (rnd(i + p.seed, j) < amt) { i = rnd(i, j + p.seed * 7) * cols | 0; j = rnd(i + 3, j + p.seed * 5) * rows | 0; } }
        else if (p.mode === 'gira') { if (rnd(i + p.seed, j + 2) < amt) { const r = 1 + (rnd(i, j + p.seed) * 3 | 0); for (let t = 0; t < r; t++) { const a = u; u = -v * tw / th; v = a * th / tw; } } }
        else if (p.mode === 'lente') { const z = 1 - amt * 1.6 * (1 - Math.min(1, (u * u / tw / tw + v * v / th / th) * 4)); u *= z; v *= z; }
        else { const ph = (i / cols * 2 + j / rows * 1.4) * TAU + p.seed, a = Math.sin(ph) * amt * .9, z = 1 / (1 + Math.cos(ph * .8 + 1) * amt * .7), c = Math.cos(a), d = Math.sin(a), U = (u * c - v * d) * z; v = (u * d + v * c) * z; u = U; }
        return [mirror((i + .5) * tw + u, w), mirror((j + .5) * th + v, h)];
      });
      if (gap > 0) for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
        const u = x % tw, v = y % th, m = Math.min(1, Math.max(0, gap - Math.min(u, tw - u, v, th - v) + .5));
        if (m) for (let c = 0; c < 3; c++) o.data[q + c] += (bg[c] - o.data[q + c]) * m;
      }
      return o;
    } });

  def('vetro', { name: 'Vetro scanalato', group: 'Distorsioni', params: [O('dir', 'Scanalature', [['v', 'Verticali'], ['h', 'Orizzontali'], ['cerchi', 'Cerchi'], ['onde', 'Ondulate']], 'v'), R('width', 'Larghezza', 4, 150, 40), R('amount', 'Rifrazione', -200, 200, 90, '%'), R('shine', 'Riflessi', 0, 100, 35, '%'), R('frost', 'Smerigliato', 0, 40, 0), R('angle', 'Inclinazione', -45, 45, 0, '°'), ...XY.map(x => when(x, p => p.dir === 'cerchi'))],
    run(s, p, k) {
      const { w, h } = s, bw = Math.max(3, p.width * k), am = p.amount / 100, a = p.angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), fr = p.frost * k;
      const cx = w * p.x / 100, cy = h * p.y / 100, o = img(w, h), S = s.data, D = o.data;
      for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
        let t, nx, ny;
        if (p.dir === 'cerchi') { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) || 1; t = r; nx = dx / r; ny = dy / r; }
        else {
          if (p.dir === 'h') { t = -x * sa + y * ca; nx = -sa; ny = ca; } else { t = x * ca + y * sa; nx = ca; ny = sa; }
          if (p.dir === 'onde') t += Math.sin(y / (bw * 2.2)) * bw * .7;
        }
        const u = ((t / bw % 1) + 1) % 1 * 2 - 1;        // -1..1 dentro la scanalatura
        const off = u * (.45 + .55 * u * u) * am * bw;    // lente cilindrica
        let X = x + nx * off, Y = y + ny * off;
        if (fr) { X += (rnd(x, y) - .5) * fr; Y += (rnd(y + .5, x) - .5) * fr; }
        const light = p.shine / 100 * (Math.exp(-((u + .55) ** 2) * 22) * 110 - Math.pow(Math.abs(u), 6) * 120);
        for (let c = 0; c < 3; c++) {                    // due campioni di traverso: niente scalette
          let v = 0;
          for (const e of [-.25, .25]) {
            const PX = mirror(X + nx * e, w), PY = mirror(Y + ny * e, h), x0 = PX | 0, y0 = PY | 0, fx = PX - x0, fy = PY - y0, i = (y0 * w + x0) * 4 + c, r = x0 < w - 1 ? 4 : 0, dn = y0 < h - 1 ? w * 4 : 0;
            v += (S[i] * (1 - fx) + S[i + r] * fx) * (1 - fy) + (S[i + dn] * (1 - fx) + S[i + dn + r] * fx) * fy;
          }
          D[q + c] = v / 2 + light;
        }
        D[q + 3] = 255;
      }
      return o;
    } });

  // Cilindro, bandiera e nastro: le deformazioni 3D di Space Type Generator applicate all'immagine
  def('cilindro', { name: 'Cilindro', group: 'Distorsioni', params: [O('dir', 'Asse', [['v', 'Verticale'], ['h', 'Orizzontale']], 'v'), R('radius', 'Larghezza', 20, 100, 80, '%'), R('turn', 'Rotazione', 0, 360, 0, '°'), R('repeat', 'Ripetizioni', 1, 8, 2), R('coil', 'Spirale', -100, 100, 12), R('bands', 'Anelli', 1, 20, 1), R('light', 'Ombra', 0, 100, 60, '%'), C('bg', 'Sfondo', '#111111')],
    run(s, p) {
      const { w, h } = s, v = p.dir === 'v', A = v ? w : h, B = v ? h : w, rad = A * p.radius / 200, bg = rgb(p.bg), o = img(w, h), S = s.data, D = o.data, bandH = B / p.bands;
      for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
        const a = v ? x : y, b = v ? y : x, n = (a + .5 - A / 2) / rad, cov = Math.min(1, Math.max(0, (1 - Math.abs(n)) * rad + .5));
        D[q] = bg[0]; D[q + 1] = bg[1]; D[q + 2] = bg[2]; D[q + 3] = 255;
        if (!cov) continue;
        const nn = Math.max(-1, Math.min(1, n)), th = Math.asin(nn), depth = Math.cos(th);
        const band = b / bandH | 0, t = wrap(.5 + (th / TAU + p.turn / 360) * p.repeat + p.coil / 100 * (b / B) * 2 + (p.bands > 1 ? band * .13 : 0), 1) * (A - 1);
        const bb = b;
        const PX = v ? t : bb, PY = v ? bb : t, x0 = PX | 0, y0 = PY | 0, fx = PX - x0, fy = PY - y0, shade = 1 - p.light / 100 * (1 - depth) * .95;
        const i = (y0 * w + x0) * 4, r = x0 < w - 1 ? 4 : 0, dn = y0 < h - 1 ? w * 4 : 0;
        const edge = p.bands > 1 ? Math.min(1, Math.min(b - band * bandH, (band + 1) * bandH - b) / (bandH * .04 + 1)) : 1;
        for (let c = 0; c < 3; c++) { const val = ((S[i + c] * (1 - fx) + S[i + r + c] * fx) * (1 - fy) + (S[i + dn + c] * (1 - fx) + S[i + dn + r + c] * fx) * fy) * shade; D[q + c] = bg[c] + (val - bg[c]) * cov * edge; }
      }
      return o;
    } });

  def('bandiera', { name: 'Bandiera', group: 'Distorsioni', params: [R('amp', 'Ampiezza', 0, 100, 40), R('waves', 'Onde', 1, 8, 2), R('phase', 'Fase', 0, 360, 0, '°'), R('tilt', 'Diagonale', -100, 100, 35), R('light', 'Pieghe in luce', 0, 100, 55, '%'), R('margin', 'Margine', 0, 25, 8, '%'), C('bg', 'Sfondo', '#111111')],
    run(s, p) {
      const { w, h } = s, amp = p.amp / 100 * h * .08, ph = p.phase * Math.PI / 180, mx = w * p.margin / 100, my = h * p.margin / 100, bg = rgb(p.bg), o = img(w, h), S = s.data, D = o.data;
      for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
        const arg = (x / w + p.tilt / 100 * y / h * .5) * p.waves * TAU + ph, grow = .25 + .75 * x / w;
        const Y = (y - Math.sin(arg) * amp * grow - my) / (h - 2 * my) * (h - 1), X = (x - Math.sin(arg * .5 + y / h * 5) * amp * .4 * grow - mx) / (w - 2 * mx) * (w - 1);
        const cov = Math.max(0, Math.min(1, X + 1, w - X, Y + 1, h - Y));
        D[q] = bg[0]; D[q + 1] = bg[1]; D[q + 2] = bg[2]; D[q + 3] = 255;
        if (!cov) continue;
        const PX = Math.max(0, Math.min(w - 1, X)), PY = Math.max(0, Math.min(h - 1, Y)), x0 = PX | 0, y0 = PY | 0, fx = PX - x0, fy = PY - y0, i = (y0 * w + x0) * 4, r = x0 < w - 1 ? 4 : 0, dn = y0 < h - 1 ? w * 4 : 0;
        const light = Math.cos(arg) * p.light / 100 * grow * Math.min(1, p.amp / 30);
        for (let c = 0; c < 3; c++) { let val = (S[i + c] * (1 - fx) + S[i + r + c] * fx) * (1 - fy) + (S[i + dn + c] * (1 - fx) + S[i + dn + r + c] * fx) * fy; val = light > 0 ? val + (255 - val) * light * .45 : val * (1 + light * .7); D[q + c] = bg[c] + (val - bg[c]) * cov; }
      }
      return o;
    } });

  // Sfocature: medie successive a distanza dimezzata, equivalgono a 2^n campioni con sole n passate
  const passes = (s, n, mapAt) => {
    let src = s;
    for (let i = 0; i < n; i++) {
      const f = mapAt(i), a = remapSmooth(src, (x, y) => f(x, y, 1)), b = remapSmooth(src, (x, y) => f(x, y, -1)), A = a.data, B = b.data;
      for (let j = 0; j < A.length; j += 4) for (let c = 0; c < 3; c++) A[j + c] = (A[j + c] + B[j + c] + (i & 1)) >> 1;
      src = a;
    }
    return src === s ? copy(s) : src;
  };
  const steps = L => L < 1 ? 0 : Math.min(8, Math.ceil(Math.log2(L / 1.3)));

  def('mosso', { name: 'Sfocatura direzionale', group: 'Distorsioni', params: [R('length', 'Lunghezza', 0, 300, 60), R('angle', 'Angolo', 0, 360, 0, '°')],
    run(s, p, k) {
      const L = p.length * k, a = p.angle * Math.PI / 180, dx = Math.cos(a) * L, dy = Math.sin(a) * L;
      return passes(s, steps(L), i => { const t = 1 / (4 << i); return (x, y, g) => [x + dx * t * g, y + dy * t * g]; });
    } });

  def('radiale', { name: 'Sfocatura radiale', group: 'Distorsioni', params: [O('type', 'Tipo', [['zoom', 'Zoom'], ['giro', 'Rotazione']], 'zoom'), R('amount', 'Forza', 0, 100, 30), ...XY],
    run(s, p) {
      const cx = s.w * p.x / 100, cy = s.h * p.y / 100, amt = p.amount / 100 * .5, L = amt * Math.hypot(s.w, s.h) / 2;
      return passes(s, steps(L), i => {
        const t = amt / (4 << i);
        if (p.type === 'zoom') return (x, y, g) => [cx + (x - cx) * (1 + t * g), cy + (y - cy) * (1 + t * g)];
        const c = Math.cos(t), n = Math.sin(t); return (x, y, g) => [cx + (x - cx) * c - (y - cy) * n * g, cy + (x - cx) * n * g + (y - cy) * c];
      });
    } });
}

})((id, fx) => { if (['pianeta', 'cilindro', 'bandiera', 'mosso', 'radiale'].includes(id)) reg(id, fx); }))(def);
