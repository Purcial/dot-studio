/* Texture */
'use strict';
(() => {
  // rumore morbido 0..1
  const noise = (x, y, seed) => {
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    return (rnd(i + seed, j) * (1 - u) + rnd(i + 1 + seed, j) * u) * (1 - v) + (rnd(i + seed, j + 1) * (1 - u) + rnd(i + 1 + seed, j + 1) * u) * v;
  };
  // campo di rumore calcolato su una griglia rada e interpolato (molto più veloce)
  function field(w, h, step, fn) {
    step = Math.max(1, step);
    const gw = Math.ceil(w / step) + 2, gh = Math.ceil(h / step) + 2, g = new Float32Array(gw * gh), out = new Float32Array(w * h);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g[j * gw + i] = fn(i * step, j * step);
    for (let y = 0; y < h; y++) {
      const fy = y / step, j = fy | 0, v = fy - j;
      for (let x = 0; x < w; x++) {
        const fx = x / step, i = fx | 0, u = fx - i, a = j * gw + i;
        out[y * w + x] = (g[a] * (1 - u) + g[a + 1] * u) * (1 - v) + (g[a + gw] * (1 - u) + g[a + gw + 1] * u) * v;
      }
    }
    return out;
  }
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  def('grana', { name: 'Grana', group: 'Texture', params: [R('amount', 'Forza', 0, 100, 30), R('size', 'Grandezza', 1, 8, 2),
    O('type', 'Tipo', [['fine', 'Netta'], ['film', 'Pellicola'], ['colore', 'A colori']], 'fine')],
    run(s, p, k) {
      const c = Math.max(1, p.size * k), o = copy(s), S = s.data, D = o.data, film = p.type === 'film', color = p.type === 'colore';
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const q = (y * s.w + x) * 4, X = x / c | 0, Y = y / c | 0;
        let n;
        if (film) {       // grumi irregolari, più forti nei mezzi toni
          const l = lum(S, q) / 255;
          n = (noise(x / c, y / c, 1) + noise(x / c / 2.3 + 9, y / c / 2.3, 2) - 1) * p.amount * 1.3 * (.35 + 2.6 * l * (1 - l));
        } else n = (rnd(X, Y) - .5) * p.amount * 1.6;
        for (let ch = 0; ch < 3; ch++) D[q + ch] = S[q + ch] + (color ? (rnd(X + ch * 57, Y) - .5) * p.amount * 1.8 : n);
      }
      return o;
    } });

  def('bagliore', { name: 'Bagliore', group: 'Texture', params: [R('level', 'Soglia', 0, 255, 170), R('radius', 'Raggio', 2, 60, 16), R('amount', 'Forza', 0, 150, 60),
    O('style', 'Stile', [['morbido', 'Morbido'], ['epsilon', 'Epsilon'], ['raggi', 'Strisce'], ['stella', 'Stella']], 'morbido'), C('color', 'Tinta', '#ffffff')],
    run(s, p, k) {
      const hi = each(copy(s), (d, i) => { if (lum(d, i) < p.level) d[i] = d[i + 1] = d[i + 2] = 0; });
      const o = copy(s), a = p.amount / 50, tint = rgb(p.color || '#ffffff').map(v => v / 255), S = s.data, D = o.data, { w, h } = s;
      const style = p.style || 'morbido';
      let glow;                                     // Float32 rgb per pixel
      if (style === 'morbido') {
        const b = boxBlur(hi, Math.max(1, Math.round(p.radius * k))).data;
        glow = new Float32Array(w * h * 3); for (let i = 0, j = 0; i < b.length; i += 4, j += 3) { glow[j] = b[i]; glow[j + 1] = b[i + 1]; glow[j + 2] = b[i + 2]; }
      } else {
        const f = Math.max(1, Math.round(3 * k)), sw = Math.max(1, Math.round(w / f)), sh = Math.max(1, Math.round(h / f)), small = shrink(hi, sw, sh), r = p.radius * k / f;
        const acc = new Float32Array(sw * sh * 3);
        if (style === 'epsilon') {                  // somma di aloni: nucleo acceso, coda lunga
          for (const [mul, weight] of [[.25, .45], [1, .35], [3.5, .4]]) {
            const b = boxBlur(small, Math.max(1, Math.round(r * mul))).data;
            for (let i = 0; i < sw * sh; i++) for (let c = 0; c < 3; c++) acc[i * 3 + c] += b[i * 4 + c] * weight;
          }
        } else {                                    // strisce di luce lungo una o due direzioni
          const len = Math.max(2, r * 6), decay = Math.exp(-3 / len), dirs = style === 'stella' ? [[1, 1], [-1, 1]] : [[1, 0]];
          for (const [dx, dy] of dirs) for (const sign of [1, -1]) {
            const ex = dx * sign, ey = dy * sign, buf = new Float32Array(sw * sh * 3);
            for (let n = 0; n < sh; n++) for (let m = 0; m < sw; m++) {
              const x = ex > 0 ? m : sw - 1 - m, y = ey >= 0 ? n : sh - 1 - n, px = x - ex, py = y - ey, i = (y * sw + x) * 3;
              const prev = px >= 0 && px < sw && py >= 0 && py < sh ? (py * sw + px) * 3 : -1;
              for (let c = 0; c < 3; c++) { buf[i + c] = small.data[(y * sw + x) * 4 + c] * (1 - decay) * (dirs.length > 1 ? 1.1 : 1.3) + (prev < 0 ? 0 : buf[prev + c] * decay); acc[i + c] += buf[i + c] / dirs.length; }
            }
          }
        }
        glow = new Float32Array(w * h * 3);
        for (let y = 0; y < h; y++) {
          const Y = Math.min(sh - 1, Math.max(0, (y + .5) * sh / h - .5)), y0 = Y | 0, y1 = Math.min(sh - 1, y0 + 1), v = Y - y0;
          for (let x = 0; x < w; x++) {
            const X = Math.min(sw - 1, Math.max(0, (x + .5) * sw / w - .5)), x0 = X | 0, x1 = Math.min(sw - 1, x0 + 1), u = X - x0;
            for (let c = 0; c < 3; c++) glow[(y * w + x) * 3 + c] = (acc[(y0 * sw + x0) * 3 + c] * (1 - u) + acc[(y0 * sw + x1) * 3 + c] * u) * (1 - v) + (acc[(y1 * sw + x0) * 3 + c] * (1 - u) + acc[(y1 * sw + x1) * 3 + c] * u) * v;
          }
        }
      }
      for (let i = 0, j = 0; i < D.length; i += 4, j += 3) for (let c = 0; c < 3; c++) D[i + c] = 255 - (255 - S[i + c]) * (255 - Math.min(255, glow[j + c] * a * tint[c])) / 255;
      return o;
    } });

  def('vignetta', { name: 'Vignettatura', group: 'Texture', params: [R('amount', 'Forza', 0, 100, 60, '%'), R('size', 'Apertura', 0, 100, 45, '%'), R('soft', 'Sfumatura', 1, 100, 60, '%'), R('round', 'Rotondità', 0, 100, 50, '%'), C('color', 'Colore', '#000000'), ...XY],
    run(s, p) {
      const o = copy(s), D = o.data, { w, h } = s, ink = rgb(p.color), cx = w * p.x / 100, cy = h * p.y / 100, long = Math.max(w, h), t = p.round / 100;
      const rx = (w * (1 - t) + long * t) / 2, ry = (h * (1 - t) + long * t) / 2, a = p.size / 100, b = a + p.soft / 100;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const m = smooth(a, b, Math.hypot((x - cx) / rx, (y - cy) / ry)) * p.amount / 100, q = (y * w + x) * 4;
        if (m) for (let c = 0; c < 3; c++) D[q + c] += (ink[c] - D[q + c]) * m;
      }
      return o;
    } });

  def('carta', { name: 'Carta', group: 'Texture', params: [C('paper', 'Colore carta', '#f1ead9'), R('grain', 'Ruvidezza', 0, 100, 50), R('fiber', 'Fibre', 0, 100, 45), R('stains', 'Macchie', 0, 100, 20), R('seed', 'Variante', 1, 50, 3)],
    run(s, p, k) {
      const o = copy(s), D = o.data, { w, h } = s, tint = rgb(p.paper), u = Math.max(1, 2.2 * k), seed = p.seed * 13;
      const bumps = field(w, h, k, (x, y) => noise(x / u, y / u, seed) * .65 + noise(x / u / 3.5, y / u / 3.5, seed + 5) * .35);
      const cloud = field(w, h, 12 * k, (x, y) => noise(x / (150 * k), y / (150 * k), seed + 9) * .7 + noise(x / (40 * k), y / (40 * k), seed + 2) * .3);
      // fibre: piccoli tratti curvi chiari e scuri
      const fib = new Float32Array(w * h), count = Math.round(p.fiber * 25 * (w * h) / (1e6 * k * k));
      for (let n = 0; n < count; n++) {
        let x = rnd(n, seed) * w, y = rnd(n + .5, seed) * h, a = rnd(n, seed + 1) * 6.3;
        const len = (6 + rnd(n, seed + 2) * 22) * k, bend = (rnd(n, seed + 3) - .5) * .25 / k, tone = rnd(n, seed + 4) < .65 ? -1 : .8, th = Math.max(1, Math.round(k));
        for (let t = 0; t < len; t++) {
          x += Math.cos(a); y += Math.sin(a); a += bend;
          for (let j = 0; j < th; j++) { const X = x | 0, Y = (y + j) | 0; if (X >= 0 && X < w && Y >= 0 && Y < h) fib[Y * w + X] = tone * Math.sin(Math.PI * t / len); }
        }
      }
      const up = Math.max(1, Math.round(k));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, q = i * 4, relief = bumps[i] - bumps[x >= up && y >= up ? i - up * w - up : i];
        const light = 1 + relief * p.grain / 220 + (cloud[i] - .5) * p.grain / 600 + fib[i] * .16 - smooth(.55, .85, cloud[i]) * p.stains / 350;
        for (let c = 0; c < 3; c++) D[q + c] = D[q + c] * tint[c] / 255 * light;
      }
      return o;
    } });

  def('pieghe', { name: 'Pieghe', group: 'Texture', params: [R('cols', 'Colonne', 1, 6, 2), R('rows', 'Righe', 1, 8, 3), R('amount', 'Forza', 0, 100, 55), R('crumple', 'Stropicciato', 0, 100, 20), R('seed', 'Variante', 1, 50, 4)],
    run(s, p, k) {
      const o = copy(s), D = o.data, { w, h } = s, f = p.amount / 100, seed = p.seed * 7;
      const wav = field(w, h, 8 * k, (x, y) => noise(x / (90 * k), y / (90 * k), seed) - .5);
      // stropicciatura: sfaccettature (celle di Voronoi) ognuna inclinata a modo suo
      let facet = null;
      if (p.crumple) {
        const c = 150 * k;
        facet = field(w, h, 2 * k, (x, y) => {
          const X = (x + noise(x / (60 * k), y / (60 * k), seed + 1) * 26 * k) / c, Y = (y + noise(x / (60 * k), y / (60 * k), seed + 2) * 26 * k) / c;
          let best = 9, bi = 0, bj = 0, bx = 0, by = 0;
          for (let j = Math.floor(Y) - 1; j <= Math.floor(Y) + 1; j++) for (let i = Math.floor(X) - 1; i <= Math.floor(X) + 1; i++) {
            const dx = X - i - rnd(i + seed, j), dy = Y - j - rnd(j, i + seed), d = dx * dx + dy * dy;
            if (d < best) { best = d; bi = i; bj = j; bx = dx; by = dy; }
          }
          return (rnd(bi, bj + seed) - .5) * bx + (rnd(bi + 9, bj + seed) - .5) * by + (rnd(bi, bj + seed + 3) - .5) * .25;
        });
      }
      const axis = (n, len, salt) => {               // ombra lungo un asse: pannelli inclinati e filo della piega
        const tone = new Float32Array(len), size = len / n;
        for (let t = 0; t < len; t++) {
          const i = Math.min(n - 1, t / size | 0), u = t / size - i, dir = (i & 1 ? 1 : -1) * (rnd(i, seed + salt) * .5 + .6);
          let v = (u - .5) * dir * .16;
          const near = Math.round(t / size), d = (t - near * size) / k;
          if (near > 0 && near < n) v += (rnd(near, salt) < .5 ? 1 : -1) * (d < 0 ? -1 : 1) * Math.exp(-Math.abs(d) / 7) * .22 + Math.exp(-d * d / 2.5) * .3;
          tone[t] = v;
        }
        return tone;
      };
      const tx = axis(p.cols, w, 1), ty = axis(p.rows, h, 2);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, q = i * 4;
        const light = (tx[x] + ty[y]) * f * (1 + wav[i] * 1.6) + wav[i] * .08 * f + (facet ? facet[i] * p.crumple / 170 : 0);
        for (let c = 0; c < 3; c++) D[q + c] = light > 0 ? D[q + c] + (255 - D[q + c]) * light : D[q + c] * (1 + light);
      }
      return o;
    } });

  def('consumo', { name: 'Stampa consumata', group: 'Texture', params: [R('amount', 'Usura', 0, 100, 40), R('size', 'Grandezza', 1, 30, 7), C('paper', 'Carta sotto', '#f1ead9'), R('seed', 'Variante', 1, 50, 6)],
    run(s, p, k) {
      const o = copy(s), D = o.data, { w, h } = s, tint = rgb(p.paper), c = Math.max(1, p.size * k), seed = p.seed * 11;
      const speck = field(w, h, k, (x, y) => noise(x / c, y / c, seed) * .65 + noise(x / c * 3.1, y / c * 3.1, seed + 1) * .35);
      const zone = field(w, h, 10 * k, (x, y) => noise(x / (170 * k), y / (170 * k), seed + 2) * .7 + noise(x / (45 * k), y / (45 * k), seed + 3) * .3);
      const lim = 1 - p.amount / 100 * .65;
      for (let i = 0, q = 0; i < w * h; i++, q += 4) {
        const m = smooth(lim - .04, lim + .04, speck[i] * .65 + zone[i] * .45 - .05);
        if (m) for (let n = 0; n < 3; n++) D[q + n] += (tint[n] - D[q + n]) * m * .95;
      }
      return o;
    } });

  def('polvere', { name: 'Polvere e graffi', group: 'Texture', params: [R('dust', 'Polvere', 0, 100, 45), R('hairs', 'Peli', 0, 100, 25), R('scratches', 'Graffi', 0, 100, 30), O('tone', 'Colore', [['chiaro', 'Chiaro'], ['scuro', 'Scuro'], ['misto', 'Misto']], 'chiaro'), R('seed', 'Variante', 1, 50, 8)],
    run(s, p, k) {
      const o = copy(s), D = o.data, { w, h } = s, area = w * h / (1e6 * k * k), seed = p.seed * 5;
      const dot = (x, y, r, v, alpha) => {
        for (let j = Math.floor(y - r); j <= y + r + 1; j++) for (let i = Math.floor(x - r); i <= x + r + 1; i++) {
          if (i < 0 || j < 0 || i >= w || j >= h) continue;
          const m = Math.min(1, Math.max(0, r + .5 - Math.hypot(i - x, j - y))) * alpha;
          if (m) { const q = (j * w + i) * 4; for (let c = 0; c < 3; c++) D[q + c] += (v - D[q + c]) * m; }
        }
      };
      const tone = n => p.tone === 'scuro' ? 15 : p.tone === 'misto' && rnd(n, seed + 9) < .5 ? 15 : 245;
      const stroke = (n, len, curl, r, alpha) => {
        let x = rnd(n, seed + 1) * w, y = rnd(n, seed + 2) * h, a = rnd(n, seed + 3) * 6.3;
        for (let t = 0; t < len; t++) { x += Math.cos(a); y += Math.sin(a); a += (noise(t / (12 * k), n, seed) - .5) * curl / k; dot(x, y, r * Math.sin(Math.PI * (t + .5) / len), tone(n), alpha); }
      };
      for (let n = 0, N = Math.round(p.dust * 12 * area); n < N; n++) dot(rnd(n, seed) * w, rnd(n + .3, seed) * h, (.4 + rnd(n, seed + 4) ** 6 * 5) * k, tone(n), .4 + rnd(n, seed + 5) * .6);
      for (let n = 0, N = Math.round(p.hairs * .35 * area); n < N; n++) stroke(n + 1000, (30 + rnd(n, seed + 6) * 130) * k, .55, 1.1 * k, .8);
      for (let n = 0, N = Math.round(p.scratches * .3 * area); n < N; n++) stroke(n + 5000, (120 + rnd(n, seed + 7) * 600) * k, .02, .8 * k, .3 + rnd(n, seed + 8) * .5);
      return o;
    } });

  def('luce', { name: 'Luce sfuggita', group: 'Texture', params: [R('amount', 'Forza', 0, 100, 70), R('size', 'Ampiezza', 10, 100, 55, '%'), C('color', 'Colore', '#ff5a1f'), C('color2', 'Secondo colore', '#ffc83d'), R('seed', 'Variante', 1, 50, 2)],
    run(s, p) {
      const o = copy(s), D = o.data, { w, h } = s, long = Math.max(w, h), a = rgb(p.color), b = rgb(p.color2);
      const spots = [0, 1, 2].map(n => {
        const side = rnd(n, p.seed) * 4 | 0, t = rnd(n + 3, p.seed);
        return { x: side === 0 ? 0 : side === 1 ? w : t * w, y: side === 2 ? 0 : side === 3 ? h : t * h, r: long * p.size / 100 * (.5 + rnd(n + 6, p.seed) * .7), c: n === 1 ? b : a };
      });
      const step = Math.max(1, long / 250), maps = spots.map(q => field(w, h, step, (x, y) => {
        const dx = (x - q.x) / q.r, dy = (y - q.y) / q.r, v = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * (.7 + noise(x / long * 6, y / long * 6, p.seed) * .7));
        return v * v * p.amount / 70;
      }));
      for (let i = 0, q = 0; i < w * h; i++, q += 4) for (let n = 0; n < 3; n++) {
        const m = maps[n][i];
        if (m) for (let c = 0; c < 3; c++) D[q + c] = 255 - (255 - D[q + c]) * (1 - Math.min(1, m * spots[n].c[c] / 255));
      }
      return o;
    } });
})();
