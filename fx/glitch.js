/* Glitch */
'use strict';
(() => {
  const DIRS = [['h', 'Orizzontale'], ['v', 'Verticale']];

  // campione bilineare di un canale, bordi estesi
  const tap = (d, w, h, x, y, c) => {
    x = x < 0 ? 0 : x > w - 1 ? w - 1 : x; y = y < 0 ? 0 : y > h - 1 ? h - 1 : y;
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = (y0 * w + x0) * 4 + c, r = x0 < w - 1 ? 4 : 0, b = y0 < h - 1 ? w * 4 : 0;
    return (d[i] * (1 - fx) + d[i + r] * fx) * (1 - fy) + (d[i + b] * (1 - fx) + d[i + b + r] * fx) * fy;
  };

  /* ---------- Pixel sort ---------- */
  function sortKeys(d, n, by) {
    const K = new Float32Array(n);
    for (let j = 0, i = 0; j < n; j++, i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (by === 'lum') { K[j] = lum(d, i); continue; }
      const M = Math.max(r, g, b), m = Math.min(r, g, b), c = M - m;
      if (by === 'sat') K[j] = M ? c / M * 255 : 0;
      else if (by === 'val') K[j] = M;
      else { let H = !c ? 0 : M === r ? ((g - b) / c + 6) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4; K[j] = H / 6 * 255; }
    }
    return K;
  }
  def('sort', { name: 'Pixel sort', group: 'Glitch', params: [O('dir', 'Direzione', DIRS, 'v'), R('low', 'Da', 0, 255, 60), R('high', 'A', 0, 255, 200), O('reverse', 'Inverti', YESNO, 0),
    O('by', 'Ordina per', [['lum', 'Luce'], ['hue', 'Tinta'], ['sat', 'Saturazione'], ['val', 'Valore']], 'lum'),
    O('interval', 'Tratti', [['soglia', 'Soglia'], ['bordi', 'Bordi'], ['caso', 'Casuali']], 'soglia'),
    R('angle', 'Inclinazione', -90, 90, 0, '°'),
    R('max', 'Lunghezza max', 0, 1000, 0),
    when(R('seed', 'Variante', 1, 50, 1), p => p.interval === 'caso' || p.max > 0)],
    run(s, p, k) {
      const o = copy(s), S = new Uint32Array(s.data.buffer), D = new Uint32Array(o.data.buffer), { w, h } = s, n = w * h;
      const K = sortKeys(s.data, n, p.by || 'lum'), L = p.by === 'lum' || !p.by ? K : sortKeys(s.data, n, 'lum');
      const a = ((p.dir === 'v' ? 90 : 0) + (p.angle || 0)) * Math.PI / 180, alongX = Math.abs(Math.cos(a)) >= Math.abs(Math.sin(a));
      const slope = alongX ? Math.tan(a) : 1 / Math.tan(a), len = alongX ? w : h, cross = alongX ? h : w;
      const off = new Int32Array(len); for (let j = 0; j < len; j++) off[j] = Math.round(j * slope);
      const lo = Math.min(0, off[len - 1]), hi = Math.max(0, off[len - 1]), max = (p.max || 0) * k, run = new Int32Array(len);
      for (let c = -hi; c < cross - lo; c++) {
        let m = 0, limit = 0, part = 0, prev = -1;
        const flush = () => {
          if (m > 1) { const sorted = run.slice(0, m).sort((x, y) => p.reverse ? K[y] - K[x] : K[x] - K[y]); for (let j = 0; j < m; j++) D[run[j]] = S[sorted[j]]; }
          m = 0;
        };
        const newLimit = () => { const r = rnd(c + part++ * 17.3, p.seed || 1); limit = p.interval === 'caso' ? Math.max(2, (max || 240 * k) * (.1 + r)) : max ? Math.max(2, max * (.5 + r)) : Infinity; };
        newLimit();
        for (let j = 0; j < len; j++) {
          const q = off[j] + c;
          if (q < 0 || q >= cross) { flush(); prev = -1; continue; }
          const pos = alongX ? q * w + j : j * w + q;
          let inside = true;
          if (p.interval === 'bordi') { if (prev >= 0 && Math.abs(L[pos] - L[prev]) > 4 + p.low / 3) flush(); inside = L[pos] <= p.high; }
          else if (p.interval !== 'caso') inside = L[pos] >= p.low && L[pos] <= p.high;
          prev = pos;
          if (!inside) { flush(); continue; }
          run[m++] = pos;
          if (m >= limit) { flush(); newLimit(); }
        }
        flush();
      }
      return o;
    } });

  def('fette', { name: 'Fette', group: 'Glitch', params: [R('height', 'Altezza', 2, 120, 24), R('amount', 'Spostamento', 0, 300, 60), R('density', 'Quante', 0, 100, 45, '%'), R('seed', 'Variante', 1, 50, 3),
    O('dir', 'Direzione', DIRS, 'h'), R('split', 'Stacco colore', 0, 60, 0)],
    run(s, p, k) {
      const o = copy(s), S = s.data, D = o.data, { w, h } = s, vert = p.dir === 'v', th = Math.max(2, p.height * k);
      const len = vert ? h : w, lines = vert ? w : h, step = vert ? w : 1, line = vert ? 1 : w, split = Math.round((p.split || 0) * k);
      for (let l = 0; l < lines; l++) {
        const b = l / th | 0;
        if (rnd(b, p.seed + 7) >= p.density / 100) continue;
        const shift = Math.round((rnd(b, p.seed) - .5) * p.amount * k * 2);
        for (let j = 0; j < len; j++) for (let c = 0; c < 3; c++) {
          const from = (((j + shift + (c - 1) * split) % len) + len) % len;
          D[(l * line + j * step) * 4 + c] = S[(l * line + from * step) * 4 + c];
        }
      }
      return o;
    } });

  def('canali', { name: 'Canali RGB', group: 'Glitch', params: [R('offset', 'Distanza', 0, 80, 10), R('angle', 'Angolo', 0, 360, 0, '°'),
    O('pair', 'Canali', [['rb', 'Rosso / blu'], ['rg', 'Rosso / verde'], ['gb', 'Verde / blu']], 'rb')],
    run(s, p, k) {
      const o = copy(s), a = p.angle * Math.PI / 180, dx = Math.round(Math.cos(a) * p.offset * k), dy = Math.round(Math.sin(a) * p.offset * k), { w, h } = s;
      const pair = p.pair === 'rg' ? [[0, 1], [1, -1]] : p.pair === 'gb' ? [[1, 1], [2, -1]] : [[0, 1], [2, -1]];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [c, m] of pair) {
        const X = Math.min(w - 1, Math.max(0, x + dx * m)), Y = Math.min(h - 1, Math.max(0, y + dy * m));
        o.data[(y * w + x) * 4 + c] = s.data[(Y * w + X) * 4 + c];
      }
      return o;
    } });

  def('aberrazione', { name: 'Aberrazione', group: 'Glitch', params: [R('amount', 'Forza', 0, 100, 30), R('falloff', 'Solo ai bordi', 0, 100, 50, '%'),
    O('mode', 'Resa', [['rgb', 'Tre colori'], ['spettro', 'Spettro']], 'spettro'), ...XY],
    run(s, p) {
      const o = img(s.w, s.h), S = s.data, D = o.data, { w, h } = s, cx = w * p.x / 100, cy = h * p.y / 100, far = Math.hypot(w, h) / 2;
      const amt = p.amount / 100 * .08, pow = p.falloff / 50;
      // pesi per canale: rosso all'esterno, blu all'interno
      const taps = p.mode === 'rgb' ? [[1, 1, 0, 0], [0, 0, 1, 0], [-1, 0, 0, 1]]
        : [-1, -.66, -.33, 0, .33, .66, 1].map(t => [t, Math.max(0, t + .34), Math.max(0, 1 - Math.abs(t) * 1.4), Math.max(0, .34 - t)]);
      const sum = [1, 2, 3].map(c => taps.reduce((a, t) => a + t[c], 0));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = x - cx, dy = y - cy, f = amt * Math.pow(Math.min(1, Math.hypot(dx, dy) / far), pow), q = (y * w + x) * 4;
        let r = 0, g = 0, b = 0;
        for (const t of taps) {
          const m = 1 - t[0] * f, X = cx + dx * m, Y = cy + dy * m;
          if (t[1]) r += tap(S, w, h, X, Y, 0) * t[1];
          if (t[2]) g += tap(S, w, h, X, Y, 1) * t[2];
          if (t[3]) b += tap(S, w, h, X, Y, 2) * t[3];
        }
        D[q] = r / sum[0]; D[q + 1] = g / sum[1]; D[q + 2] = b / sum[2]; D[q + 3] = 255;
      }
      return o;
    } });

  def('scanline', { name: 'Scanline', group: 'Glitch', params: [R('size', 'Passo', 2, 30, 6), R('amount', 'Forza', 0, 100, 45, '%'),
    O('dir', 'Direzione', DIRS, 'h'), O('soft', 'Bordo', [[0, 'Netto'], [1, 'Morbido']], 0)],
    run(s, p, k) {
      const sp = Math.max(2, Math.round(p.size * k)), o = copy(s), a = p.amount / 100;
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const t = p.dir === 'v' ? x : y, m = p.soft ? (1 + Math.cos(t / sp * 2 * Math.PI)) / 2 : t % sp < sp / 2 ? 1 : 0;
        if (m) for (let c = 0; c < 3; c++) o.data[(y * s.w + x) * 4 + c] *= 1 - a * m;
      }
      return o;
    } });

  /* ---------- JPEG: compressione vera a blocchi (DCT + tabelle standard) con errori nel flusso ---------- */
  const QY = [16,11,10,16,24,40,51,61,12,12,14,19,26,58,60,55,14,13,16,24,40,57,69,56,14,17,22,29,51,87,80,62,18,22,37,56,68,109,103,77,24,35,55,64,81,104,113,92,49,64,78,87,103,121,120,101,72,92,95,98,112,100,103,99];
  const QC = [17,18,24,47,99,99,99,99,18,21,26,66,99,99,99,99,24,26,56,99,99,99,99,99,47,66,99,99,99,99,99,99,...Array(32).fill(99)];
  const COS = new Float32Array(64);
  for (let u = 0; u < 8; u++) for (let x = 0; x < 8; x++) COS[u * 8 + x] = (u ? .5 : Math.SQRT1_2 / 2) * Math.cos((2 * x + 1) * u * Math.PI / 16);
  const tmp = new Float32Array(64), coef = new Float32Array(64);
  function crush(b, Q) {                                // blocco 8x8: DCT, quantizza, torna indietro
    let v;
    for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { v = 0; for (let x = 0; x < 8; x++) v += COS[u * 8 + x] * b[y * 8 + x]; tmp[y * 8 + u] = v; }
    for (let u = 0; u < 8; u++) for (let q = 0; q < 8; q++) { v = 0; for (let y = 0; y < 8; y++) v += COS[q * 8 + y] * tmp[y * 8 + u]; coef[q * 8 + u] = Math.round(v / Q[q * 8 + u]) * Q[q * 8 + u]; }
    for (let u = 0; u < 8; u++) for (let y = 0; y < 8; y++) { v = 0; for (let q = 0; q < 8; q++) v += COS[q * 8 + y] * coef[q * 8 + u]; tmp[y * 8 + u] = v; }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { v = 0; for (let u = 0; u < 8; u++) v += COS[u * 8 + x] * tmp[y * 8 + u]; b[y * 8 + x] = v; }
  }
  def('jpeg', { name: 'JPEG rotto', group: 'Glitch', params: [R('quality', 'Qualità', 1, 60, 8), R('size', 'Blocchi', 1, 6, 2), R('errors', 'Errori', 0, 100, 30), R('seed', 'Variante', 1, 50, 4)],
    run(s, p, k) {
      const f = Math.max(1, Math.round(p.size * k)), w = Math.max(16, Math.round(s.w / f)), h = Math.max(16, Math.round(s.h / f));
      const low = f > 1 ? shrink(s, w, h).data : s.data, mw = Math.ceil(w / 16), mh = Math.ceil(h / 16), W = mw * 16, H = mh * 16;
      const sc = p.quality < 50 ? 5000 / p.quality : 200 - 2 * p.quality, table = t => t.map(v => Math.min(255, Math.max(1, (v * sc + 50) / 100 | 0)));
      const qy = table(QY), qc = table(QC), Y = new Float32Array(W * H), Cb = new Float32Array(W * H / 4), Cr = new Float32Array(W * H / 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (Math.min(h - 1, y) * w + Math.min(w - 1, x)) * 4, r = low[i], g = low[i + 1], b = low[i + 2], j = (y >> 1) * (W / 2) + (x >> 1);
        Y[y * W + x] = .299 * r + .587 * g + .114 * b - 128;
        Cb[j] += (-.1687 * r - .3313 * g + .5 * b) / 4; Cr[j] += (.5 * r - .4187 * g - .0813 * b) / 4;
      }
      const block = new Float32Array(64);
      const pass = (P, stride, ox, oy, Q) => {
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) block[y * 8 + x] = P[(oy + y) * stride + ox + x];
        crush(block, Q);
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) P[(oy + y) * stride + ox + x] = block[y * 8 + x];
      };
      for (let m = 0; m < mw * mh; m++) {
        const mx = m % mw, my = m / mw | 0;
        for (let b = 0; b < 4; b++) pass(Y, W, mx * 16 + (b & 1) * 8, my * 16 + (b >> 1) * 8, qy);
        pass(Cb, W / 2, mx * 8, my * 8, qc); pass(Cr, W / 2, mx * 8, my * 8, qc);
      }
      // errori: da un blocco in poi scivolano posizione e valori medi, come in un file corrotto
      const out = img(w, h), D = out.data, total = mw * mh, state = new Float32Array(total * 4), prob = p.errors / 100 * .02;
      let shift = 0, dy = 0, du = 0, dv = 0;
      for (let m = 0; m < total; m++) {
        if (rnd(m, p.seed) < prob) {
          if (rnd(m, p.seed + 3) < .35) shift = dy = du = dv = 0;
          else { shift += Math.round((rnd(m, p.seed + 5) - .5) * mw); dy = (rnd(m, p.seed + 11) - .5) * 90; du = (rnd(m, p.seed + 13) - .5) * 160; dv = (rnd(m, p.seed + 17) - .5) * 160; }
        }
        state.set([shift, dy, du, dv], m * 4);
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const m = (y >> 4) * mw + (x >> 4), st = m * 4, from = ((m + state[st]) % total + total) % total;
        const X = (from % mw) * 16 + (x & 15), Z = (from / mw | 0) * 16 + (y & 15), j = (Z >> 1) * (W / 2) + (X >> 1);
        const l = Y[Z * W + X] + 128 + state[st + 1], u = Cb[j] + state[st + 2], v = Cr[j] + state[st + 3], q = (y * w + x) * 4;
        D[q] = l + 1.402 * v; D[q + 1] = l - .3441 * u - .7141 * v; D[q + 2] = l + 1.772 * u; D[q + 3] = 255;
      }
      return f > 1 ? grow(out, s.w, s.h) : w === s.w && h === s.h ? out : grow(out, s.w, s.h);
    } });

  /* ---------- Datamosh: macroblocchi trascinati da vettori di movimento accumulati ---------- */
  def('mosh', { name: 'Datamosh', group: 'Glitch', params: [R('block', 'Blocco', 4, 80, 20), R('amount', 'Movimento', 0, 60, 14), R('trail', 'Scia', 1, 30, 10), R('density', 'Quanti', 0, 100, 55, '%'),
    O('flow', 'Moto', [['immagine', 'Dall\'immagine'], ['caso', 'A caso'], ['giu', 'Colata']], 'immagine'), R('seed', 'Variante', 1, 50, 7)],
    run(s, p, k) {
      const { w, h } = s, b = Math.max(4, Math.round(p.block * k)), bw = Math.ceil(w / b), bh = Math.ceil(h / b), amp = p.amount * k;
      const vx = new Int32Array(bw * bh), vy = new Int32Array(bw * bh), on = new Uint8Array(bw * bh);
      const L = (x, y) => lum(s.data, (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4);
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
        const q = j * bw + i, zone = rnd((i / 4 | 0) + p.seed * 3.1, j / 2 | 0);       // blocchi vicini si muovono insieme
        on[q] = (zone * .7 + rnd(i + p.seed, j) * .3) < p.density / 100 ? 1 : 0;
        let dx, dy;
        if (p.flow === 'immagine') { const x = i * b + (b >> 1), y = j * b + (b >> 1); dx = (L(x + b, y) - L(x - b, y)) / 90 + (zone - .5); dy = (L(x, y + b) - L(x, y - b)) / 90 + (rnd(i / 5 | 0, p.seed) - .5) * .5; }
        else if (p.flow === 'giu') { dx = (rnd(i, p.seed + 2) - .5) * .15; dy = .3 + rnd(i, p.seed) * .9; }
        else { dx = (rnd(i / 3 | 0, (j / 3 | 0) + p.seed) - .5) * 2; dy = (rnd((i / 3 | 0) + 40, (j / 3 | 0) + p.seed) - .5) * 2; }
        vx[q] = Math.round(dx * amp); vy[q] = Math.round(dy * amp);
      }
      let a = new Uint32Array(s.data.slice().buffer), c = a.slice();
      for (let t = 0; t < p.trail; t++) {
        for (let y = 0; y < h; y++) {
          const row = (y / b | 0) * bw;
          for (let x = 0; x < w; x++) {
            const q = row + (x / b | 0);
            if (!on[q]) { c[y * w + x] = a[y * w + x]; continue; }
            let X = x - vx[q], Y = y - vy[q];
            X = X < 0 ? 0 : X >= w ? w - 1 : X; Y = Y < 0 ? 0 : Y >= h ? h - 1 : Y;
            c[y * w + x] = a[Y * w + X];
          }
        }
        [a, c] = [c, a];
      }
      return { w, h, data: new Uint8ClampedArray(a.buffer) };
    } });

  def('corrotto', { name: 'Dati corrotti', group: 'Glitch', params: [R('amount', 'Quanti', 0, 100, 35), R('size', 'Grandezza', 10, 500, 160), R('color', 'Colore falsato', 0, 100, 50, '%'), R('seed', 'Variante', 1, 50, 9)],
    run(s, p, k) {
      const o = copy(s), S = s.data, D = o.data, { w, h } = s;
      for (let n = 0; n < p.amount; n++) {
        const r = i => rnd(n * 7.7 + i, p.seed);
        const bw = Math.max(2, Math.round(p.size * k * (.2 + r(1) * 1.6))), bh = Math.max(2, Math.round(p.size * k * (.02 + r(2) ** 3 * .5)));
        const x0 = r(3) * w - bw / 2 | 0, y0 = r(4) * h | 0, sx = x0 + Math.round((r(5) - .5) * p.size * k * 2), sy = y0 + (r(6) < .7 ? 0 : Math.round((r(7) - .5) * p.size * k));
        const wrong = r(8) < p.color / 100, type = r(9) * 4 | 0, stretch = r(10) < .25 ? 8 + (r(11) * 24 | 0) : 1, cell = Math.max(1, Math.round(stretch * k));
        for (let y = Math.max(0, y0); y < Math.min(h, y0 + bh); y++) for (let x = Math.max(0, x0); x < Math.min(w, x0 + bw); x++) {
          const X = ((sx + ((x - x0) / cell | 0) * cell) % w + w) % w, Y = Math.min(h - 1, Math.max(0, sy + y - y0)), i = (Y * w + X) * 4, q = (y * w + x) * 4;
          if (!wrong) { D[q] = S[i]; D[q + 1] = S[i + 1]; D[q + 2] = S[i + 2]; }
          else if (type === 0) { D[q] = S[i + 1]; D[q + 1] = S[i + 2]; D[q + 2] = S[i]; }
          else if (type === 1) { D[q] = 255 - S[i]; D[q + 1] = S[i + 1]; D[q + 2] = 255 - S[i + 2]; }
          else if (type === 2) { D[q] = S[i] + 110; D[q + 1] = S[i + 1] - 40; D[q + 2] = S[i + 2] + 80; }
          else { D[q] = S[i] ^ 96; D[q + 1] = S[i + 1] ^ 48; D[q + 2] = S[i + 2] ^ 160; }
        }
      }
      return o;
    } });

  /* ---------- VHS: colore sbavato, righe che tremano, disturbi di tracking ---------- */
  def('vhs', { name: 'VHS', group: 'Glitch', params: [R('bleed', 'Sbavatura', 0, 100, 45), R('jitter', 'Tremolio', 0, 100, 30), R('tracking', 'Tracking', 0, 100, 40), R('noise', 'Rumore', 0, 100, 25), R('seed', 'Variante', 1, 50, 6)],
    run(s, p, k) {
      const { w, h } = s, S = s.data, o = img(w, h), D = o.data, u = Math.max(1, Math.round(2 * k));
      const Y = new Float32Array(w), I = new Float32Array(w), Q = new Float32Array(w), PI = new Float32Array(w + 1), PQ = new Float32Array(w + 1);
      const rad = Math.round(p.bleed * .22 * k), lag = Math.round(p.bleed * .14 * k), soft = Math.max(1, Math.round(p.bleed * .025 * k));
      const bands = [0, 1, 2].map(i => ({ y: rnd(i, p.seed) * h, th: (8 + rnd(i + 5, p.seed) * 45) * k }));
      for (let y = 0; y < h; y++) {
        const line = y / u | 0;
        let off = ((rnd(line, p.seed) - .5) * 4 + Math.sin(line * .045 + p.seed) * 3 * rnd(line / 40 | 0, p.seed + 1)) * p.jitter / 30 * k;
        let burst = 0;
        for (const b of bands) { const d = Math.abs(y - b.y) / b.th; if (d < 1) burst = Math.max(burst, (1 - d) * p.tracking / 100); }
        off += burst * (30 + rnd(line, p.seed + 2) * 30) * k;
        if (y > h * .965) { off += (y - h * .965) * p.tracking / 60; burst = Math.max(burst, p.tracking / 250); }
        for (let x = 0; x < w; x++) {
          const X = Math.min(w - 1, Math.max(0, Math.round(x + off))), i = (y * w + X) * 4, r = S[i], g = S[i + 1], b = S[i + 2];
          Y[x] = .299 * r + .587 * g + .114 * b; PI[x + 1] = PI[x] + .596 * r - .274 * g - .322 * b; PQ[x + 1] = PQ[x] + .211 * r - .523 * g + .312 * b;
        }
        for (let x = 0; x < w; x++) {
          const c = Math.min(w - 1, Math.max(0, x - lag)), a = Math.max(0, c - rad), z = Math.min(w, c + rad + 1);
          I[x] = (PI[z] - PI[a]) / (z - a); Q[x] = (PQ[z] - PQ[a]) / (z - a);
        }
        for (let x = 0; x < w; x++) {
          const a = Y[Math.max(0, x - soft)], b = Y[Math.min(w - 1, x + soft)], far = Y[Math.max(0, x - soft * 4)];
          let l = (a + Y[x] * 2 + b) / 4; l += (l - far) * p.bleed / 400;                 // alone sui bordi
          const t = x / u | 0;
          l += (rnd(t, line + p.seed * 31) - .5) * p.noise * .9;
          if (burst && rnd(t / 9 | 0, line * 1.7 + p.seed) < burst * .3) l += 150 * rnd(t, line) * burst + 40;
          l = 10 + l * .94;
          const q = (y * w + x) * 4;
          D[q] = l + .956 * I[x] + .621 * Q[x]; D[q + 1] = l - .272 * I[x] - .647 * Q[x]; D[q + 2] = l - 1.106 * I[x] + 1.703 * Q[x]; D[q + 3] = 255;
        }
      }
      return o;
    } });

  def('crt', { name: 'Tubo CRT', group: 'Glitch', params: [R('curve', 'Curvatura', 0, 100, 30), O('mask', 'Fosfori', [['griglia', 'Righe'], ['slot', 'Fessure'], ['punti', 'Punti'], ['no', 'Nessuno']], 'slot'),
    R('size', 'Passo', 3, 24, 9), R('scan', 'Scanline', 0, 100, 45, '%'), R('glow', 'Alone', 0, 100, 40), R('vignette', 'Vignetta', 0, 100, 45, '%')],
    run(s, p, k) {
      const { w, h } = s, S = s.data, o = img(w, h), D = o.data, c = p.curve / 100 * .18;
      const B = boxBlur(s, Math.round(10 * k)).data, glow = p.glow / 100 * .8, pitch = Math.max(3, Math.round(p.size * k)), third = pitch / 3, scan = p.scan / 100;
      const gain = p.mask === 'no' ? 1 : 1.45;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const nx = (x + .5) / w * 2 - 1, ny = (y + .5) / h * 2 - 1, X = nx * (1 + c * ny * ny), Y = ny * (1 + c * nx * nx), q = (y * w + x) * 4;
        D[q + 3] = 255;
        if (Math.abs(X) > 1 || Math.abs(Y) > 1) continue;
        const sx = (X + 1) / 2 * w - .5, sy = (Y + 1) / 2 * h - .5;
        const col = x / pitch | 0, yy = p.mask === 'slot' && col & 1 ? y + pitch : y;
        const sub = (x % pitch) / third | 0;
        let cell = 1;
        if (p.mask === 'slot') cell = yy % (pitch * 2) < Math.max(1, third) ? .45 : 1;
        else if (p.mask === 'punti') { const dx = ((x % third) / third - .5), dy = ((y + sub * third / 2) % third) / third - .5; cell = Math.max(.25, 1.35 - (dx * dx + dy * dy) * 3.2); }
        const line = 1 - scan * (1 - Math.cos(sy / pitch * 2 * Math.PI)) / 2;
        const vig = 1 - p.vignette / 100 * Math.min(1, Math.pow(nx * nx * nx * nx + ny * ny * ny * ny, .8) * .75);
        for (let ch = 0; ch < 3; ch++) {
          const m = p.mask === 'no' ? 1 : (sub === ch ? 1.25 : .5) * cell;
          D[q + ch] = (tap(S, w, h, sx, sy, ch) * m * gain * line + Math.max(0, B[q + ch] - 70) * glow) * vig;
        }
      }
      return o;
    } });

  def('slitscan', { name: 'Slit scan', group: 'Glitch', params: [O('mode', 'Tipo', [['stira', 'Stiro'], ['strisce', 'Strisce'], ['tempo', 'Tempo']], 'stira'), O('dir', 'Direzione', DIRS, 'h'),
    R('pos', 'Fessura', 0, 100, 55, '%'), R('amount', 'Forza', 0, 100, 60), when(R('width', 'Larghezza', 1, 120, 14), p => p.mode !== 'stira'), R('seed', 'Variante', 1, 50, 2)],
    run(s, p, k) {
      const { w, h } = s, o = img(w, h), S = new Uint32Array(s.data.buffer), D = new Uint32Array(o.data.buffer), vert = p.dir === 'v';
      const len = vert ? h : w, lines = vert ? w : h, step = vert ? w : 1, line = vert ? 1 : w;
      const slit = Math.round((len - 1) * p.pos / 100), a = p.amount / 100, wd = Math.max(1, Math.round(p.width * k));
      const noise = (t, seed) => { const i = Math.floor(t); let f = t - i; f *= f * (3 - 2 * f); return rnd(i, seed) * (1 - f) + rnd(i + 1, seed) * f; };
      for (let l = 0; l < lines; l++) {
        const wob = noise(l / (60 * k), p.seed), band = l / wd | 0;
        const edge = slit + (wob - .5) * len * .12 * a, delta = (noise(band / 7, p.seed + 4) - .5) * 1.4 + (rnd(band, p.seed) - .5) * .25;
        for (let j = 0; j < len; j++) {
          let from = j;
          if (p.mode === 'strisce') { const n = j / wd | 0, start = n * wd; from = start + (j - start) * (1 - a) + (noise(n / 4, p.seed) - .5) * a * len * .25; }
          else if (p.mode === 'tempo') from = j + delta * a * len * .5;
          else if (j > edge) { const span = (len - edge) * a; from = j < edge + span ? edge : j - span; }
          from = from < 0 ? -from : from > len - 1 ? 2 * (len - 1) - from : from;
          D[l * line + j * step] = S[l * line + Math.max(0, Math.min(len - 1, from | 0)) * step];
        }
      }
      return o;
    } });
})();
