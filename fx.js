/* Effetti del Lab: girano in un Web Worker su array RGBA. Le misure sono riferite a un lato lungo di 1000 px (k = scala). */
'use strict';
const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
const lum = (d, i) => .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rnd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const img = (w, h) => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });

function shrink(s, w, h) {            // media per blocco
  const o = img(w, h), S = s.data, D = o.data;
  for (let y = 0; y < h; y++) {
    const y0 = y * s.h / h | 0, y1 = Math.max(y0 + 1, (y + 1) * s.h / h | 0);
    for (let x = 0; x < w; x++) {
      const x0 = x * s.w / w | 0, x1 = Math.max(x0 + 1, (x + 1) * s.w / w | 0);
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = y0; j < y1; j++) for (let i = x0, p = (j * s.w + x0) * 4; i < x1; i++, p += 4) { r += S[p]; g += S[p + 1]; b += S[p + 2]; n++; }
      const q = (y * w + x) * 4; D[q] = r / n; D[q + 1] = g / n; D[q + 2] = b / n; D[q + 3] = 255;
    }
  }
  return o;
}
function grow(s, w, h) {              // ingrandimento a blocchi netti
  const o = img(w, h), S = new Uint32Array(s.data.buffer), D = new Uint32Array(o.data.buffer);
  for (let y = 0; y < h; y++) { const row = (y * s.h / h | 0) * s.w; for (let x = 0; x < w; x++) D[y * w + x] = S[row + (x * s.w / w | 0)]; }
  return o;
}
function remap(s, fn) {               // campionamento inverso: fn(x,y) -> [sx,sy]
  const o = img(s.w, s.h), S = new Uint32Array(s.data.buffer), D = new Uint32Array(o.data.buffer), { w, h } = s;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = fn(x, y), sx = p[0] < 0 ? 0 : p[0] > w - 1 ? w - 1 : p[0] + .5 | 0, sy = p[1] < 0 ? 0 : p[1] > h - 1 ? h - 1 : p[1] + .5 | 0;
    D[y * w + x] = S[sy * w + sx];
  }
  return o;
}
function each(s, fn) { const d = s.data; for (let i = 0; i < d.length; i += 4) fn(d, i); return s; }
const copy = s => ({ w: s.w, h: s.h, data: s.data.slice() });
function boxBlur(s, r) {
  if (r < 1) return s;
  const { w, h } = s; let a = s.data.slice(), b = new Uint8ClampedArray(a.length);
  for (let pass = 0; pass < 2; pass++) for (const [len, lines, step, line] of [[w, h, 4, w * 4], [h, w, w * 4, 4]]) {
    const n = 2 * r + 1;
    for (let l = 0; l < lines; l++) {
      const o = l * line;
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += a[o + Math.min(len - 1, Math.max(0, i)) * step + c];
        for (let i = 0; i < len; i++) {
          b[o + i * step + c] = sum / n;
          sum += a[o + Math.min(len - 1, i + r + 1) * step + c] - a[o + Math.max(0, i - r) * step + c];
        }
      }
    }
    [a, b] = [b, a];
  }
  return { w, h, data: a };
}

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

const FX = {
  regola(s, p) {
    const lut = new Uint8ClampedArray(256), c = (100 + p.contrast) / 100, f = c * c, g = 1 / (p.gamma / 100);
    for (let i = 0; i < 256; i++) { let v = 255 * Math.pow(i / 255, g); v = (v - 128) * f + 128 + p.bright * 1.6; lut[i] = p.invert ? 255 - clamp(v) : v; }
    return each(copy(s), (d, i) => { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; });
  },
  sfoca(s, p, k) { return boxBlur(s, Math.round(p.radius * k)); },
  nitidezza(s, p, k) { const b = boxBlur(s, Math.max(1, Math.round(p.radius * k))), o = copy(s), a = p.amount / 50; for (let i = 0; i < o.data.length; i++) if ((i & 3) !== 3) o.data[i] = s.data[i] + (s.data[i] - b.data[i]) * a; return o; },
  pixel(s, p, k) { const c = Math.max(1, p.size * k); return grow(shrink(s, Math.max(1, Math.round(s.w / c)), Math.max(1, Math.round(s.h / c))), s.w, s.h); },
  dither(s, p, k) {
    const c = Math.max(1, p.size * k), w = Math.max(1, Math.round(s.w / c)), h = Math.max(1, Math.round(s.h / c)), g = shrink(s, w, h), d = g.data;
    const mono = p.mode === 'duo', pal = p.mode === 'palette' ? p.palette.map(rgb) : null, levels = p.levels, step = 255 / (levels - 1);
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
  },
  retino(s, p, k) {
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
  },
  ascii(s, p, k, atlas) {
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
  },
  duotono(s, p) { const a = rgb(p.dark), m = rgb(p.mid), b = rgb(p.light); return each(copy(s), (d, i) => { const t = lum(d, i) / 255 * 2, from = t < 1 ? a : m, to = t < 1 ? m : b, u = t < 1 ? t : t - 1; d[i] = from[0] + (to[0] - from[0]) * u; d[i + 1] = from[1] + (to[1] - from[1]) * u; d[i + 2] = from[2] + (to[2] - from[2]) * u; }); },
  posterizza(s, p) { const st = 255 / (p.levels - 1); return each(copy(s), (d, i) => { for (let c = 0; c < 3; c++) d[i + c] = Math.round(d[i + c] / st) * st; }); },
  soglia(s, p) { const a = rgb(p.dark), b = rgb(p.light); return each(copy(s), (d, i) => { const c = lum(d, i) > p.level ? b : a; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }); },
  sort(s, p) {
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
  },
  fette(s, p, k) { const th = Math.max(2, p.height * k); return remap(s, (x, y) => { const b = y / th | 0, on = rnd(b, p.seed + 7) < p.density / 100; return [on ? (x + Math.round((rnd(b, p.seed) - .5) * p.amount * k * 2) + s.w) % s.w : x, y]; }); },
  canali(s, p, k) {
    const o = copy(s), a = p.angle * Math.PI / 180, dx = Math.round(Math.cos(a) * p.offset * k), dy = Math.round(Math.sin(a) * p.offset * k), { w, h } = s;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [c, m] of [[0, 1], [2, -1]]) {
      const X = Math.min(w - 1, Math.max(0, x + dx * m)), Y = Math.min(h - 1, Math.max(0, y + dy * m));
      o.data[(y * w + x) * 4 + c] = s.data[(Y * w + X) * 4 + c];
    }
    return o;
  },
  scanline(s, p, k) { const sp = Math.max(2, Math.round(p.size * k)), o = copy(s); for (let y = 0; y < s.h; y++) if (y % sp < sp / 2) for (let x = 0; x < s.w; x++) for (let c = 0; c < 3; c++) o.data[(y * s.w + x) * 4 + c] *= 1 - p.amount / 100; return o; },
  onde(s, p, k) { const amp = p.amp * k, f = 2 * Math.PI / (p.length * k), ph = p.phase * Math.PI / 180; return remap(s, p.dir === 'v' ? (x, y) => [x, y + Math.sin(x * f + ph) * amp] : (x, y) => [x + Math.sin(y * f + ph) * amp, y]); },
  increspa(s, p, k) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, amp = p.amp * k, f = 2 * Math.PI / (p.length * k); return remap(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) || 1, q = 1 + Math.sin(r * f) * amp / r; return [cx + dx * q, cy + dy * q]; }); },
  vortice(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, R = Math.max(s.w, s.h) * p.radius / 100, A = p.angle * Math.PI / 180; return remap(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r >= R) return [x, y]; const a = Math.atan2(dy, dx) + A * (1 - r / R) ** 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }); },
  bombatura(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, R = Math.max(s.w, s.h) * p.radius / 100, e = Math.pow(2, p.amount / 60); return remap(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r >= R || !r) return [x, y]; const q = Math.pow(r / R, e - 1); return [cx + dx * q, cy + dy * q]; }); },
  caleido(s, p) { const cx = s.w * p.x / 100, cy = s.h * p.y / 100, seg = 2 * Math.PI / p.segments, rot = p.angle * Math.PI / 180; return remap(s, (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); let a = Math.atan2(dy, dx) - rot; a = ((a % seg) + seg) % seg; if (a > seg / 2) a = seg - a; let X = cx + Math.cos(a + rot) * r, Y = cy + Math.sin(a + rot) * r; const W = 2 * (s.w - 1), H = 2 * (s.h - 1); X = ((X % W) + W) % W; Y = ((Y % H) + H) % H; return [X > s.w - 1 ? W - X : X, Y > s.h - 1 ? H - Y : Y]; }); },
  specchio(s, p) { return remap(s, (x, y) => [p.axis !== 'v' && x > s.w / 2 ? s.w - 1 - x : x, p.axis !== 'h' && y > s.h / 2 ? s.h - 1 - y : y]); },
  disturbo(s, p, k) { const c = Math.max(2, p.size * k), a = p.amount * k; const n = (x, y, seed) => { const X = x / c, Y = y / c, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); return (rnd(i + seed, j) * (1 - u) + rnd(i + 1 + seed, j) * u) * (1 - v) + (rnd(i + seed, j + 1) * (1 - u) + rnd(i + 1 + seed, j + 1) * u) * v - .5; }; return remap(s, (x, y) => [x + n(x, y, p.seed) * a * 2, y + n(x, y, p.seed + 91) * a * 2]); },
  grana(s, p, k) { const c = Math.max(1, p.size * k), o = copy(s); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const n = (rnd(x / c | 0, y / c | 0) - .5) * p.amount * 1.6, q = (y * s.w + x) * 4; for (let ch = 0; ch < 3; ch++) o.data[q + ch] = s.data[q + ch] + n; } return o; },
  bagliore(s, p, k) { const hi = each(copy(s), (d, i) => { if (lum(d, i) < p.level) d[i] = d[i + 1] = d[i + 2] = 0; }), b = boxBlur(hi, Math.max(1, Math.round(p.radius * k))).data, o = copy(s), a = p.amount / 50; for (let i = 0; i < o.data.length; i++) if ((i & 3) !== 3) o.data[i] = 255 - (255 - s.data[i]) * (255 - Math.min(255, b[i] * a)) / 255; return o; }
};

let source = null, cache = [], atlases = {};
onmessage = e => {
  const m = e.data;
  if (m.source) { source = m.source; cache = []; return; }
  try {
    Object.assign(atlases, m.atlases || {});
    const k = Math.max(source.w, source.h) / 1000;
    let cur = source, key = '', hit = true;
    const stack = m.stack.filter(f => f.on);
    for (let i = 0; i < stack.length; i++) {
      key += JSON.stringify(stack[i]);
      if (hit && cache[i]?.key === key) { cur = cache[i].out; continue; }
      hit = false;
      const f = stack[i];
      cur = FX[f.type](cur, f.p, k, atlases[f.p.set]);
      cache[i] = { key, out: cur };
    }
    cache.length = stack.length;
    const data = cur.data.slice();
    postMessage({ id: m.id, w: cur.w, h: cur.h, data }, [data.buffer]);
  } catch (err) { cache = []; postMessage({ id: m.id, error: String(err.message || err) }); }
};
