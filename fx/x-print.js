/* Stampa aggiunti: si registrano solo quelli elencati, gli altri esistono già nei moduli principali. */
'use strict';
(reg => (def => {
/* Retini */

/* ---------- Aiuti dei retini (usati anche da fx/print.js) ---------- */
const HT_LINES = ['linee', 'onde', 'zigzag', 'concentriche', 'radiali', 'spirale', 'incisione', 'tratteggio'];
const htCellShape = p => !HT_LINES.includes(p.shape) && p.shape !== 'fm';
const htClamp1 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const htHex = (r, g, b) => '#' + (1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1);
const H3 = Math.sqrt(3) / 2;

// centro della cella (in unità di passo, coordinate ruotate) più vicina al punto u,v
function htCentre(grid, u, v, out) {
  if (grid === 'esagonale') {
    const j = Math.floor(v / H3); let best = 9;
    for (let n = j; n <= j + 1; n++) {
      const off = (n & 1) / 2, cu = Math.floor(u - off + .5) + off, cv = n * H3, d = (u - cu) * (u - cu) + (v - cv) * (v - cv);
      if (d < best) { best = d; out[0] = cu; out[1] = cv; }
    }
  } else {
    const j = Math.floor(v), off = grid === 'sfalsata' && j & 1 ? .5 : 0;
    out[0] = Math.floor(u - off) + .5 + off; out[1] = j + .5;
  }
}
// misura del segno (in unità di passo) per un tono t 0..1
function htSize(shape, grid, t) {
  const A = grid === 'esagonale' ? H3 : 1;
  switch (shape) {
    case 'punti': {
      if (grid === 'quadrata') return t > .785 ? .5 + (t - .785) : Math.sqrt(t / Math.PI);
      return t > .785 ? Math.sqrt(.785 * A / Math.PI) + (t - .785) * (grid === 'esagonale' ? .57 : .6) : Math.sqrt(t * A / Math.PI);
    }
    case 'ellisse': return t > .7 ? Math.sqrt(.7 * A / Math.PI) + (t - .7) * 1.05 : Math.sqrt(t * A / Math.PI);
    case 'quadri': return Math.sqrt(t * A) / 2;
    case 'rombi': return Math.sqrt(t * A / 2);
    case 'croci': return t * .3;
    case 'esagoni': return Math.sqrt(t * A / (2 * Math.sqrt(3))) * (grid === 'esagonale' ? 1.002 : 1 + .25 * t * t * t * t);
    case 'triangoli': return Math.sqrt(t * A / (3 * Math.sqrt(3))) * (1 + 1.2 * t * t * t * t);
    case 'stelle': return Math.sqrt(t * A / 1.47) * (1 + .9 * t * t * t * t);   // raggio delle punte
    case 'anelli': return t * .24;                                             // mezzo spessore
  }
}
// distanza dal bordo del segno (positiva = dentro)
function htDist(shape, s, du, dv) {
  const ax = Math.abs(du), ay = Math.abs(dv);
  switch (shape) {
    case 'punti': return s - Math.sqrt(du * du + dv * dv);
    case 'ellisse': return s - Math.sqrt(du * du / 1.7 + dv * dv * 1.7);
    case 'quadri': return s - (ax > ay ? ax : ay);
    case 'rombi': return s - ax - ay;
    case 'croci': return s - (ax < ay ? ax : ay);
    case 'esagoni': return s - Math.max(ax, ax / 2 + ay * H3);
    case 'triangoli': return s - Math.max(dv, ax * H3 - dv / 2);
    case 'stelle': {
      const sect = Math.PI / 5, a = Math.abs((((Math.atan2(du, -dv) % (2 * sect)) + 2 * sect) % (2 * sect)) - sect), r = Math.sqrt(du * du + dv * dv);
      // lato della stella: dalla punta (a = 36°) al vertice interno (a = 0)
      const x = r * Math.cos(sect - a), y = r * Math.sin(sect - a), ix = .5 * s * Math.cos(sect), iy = .5 * s * Math.sin(sect), ex = ix - s, l = Math.hypot(ex, iy);
      return (iy * (s - x) + ex * y) / l;
    }
    case 'anelli': return s - Math.abs(Math.sqrt(du * du + dv * dv) - .28);
  }
}
/* Retino a celle. tone(i) = tono 0..1 del pixel i. Restituisce la copertura 0..1; at (facoltativo) riceve il pixel campionato. */
function htCells(w, h, tone, { shape = 'punti', grid = 'quadrata', c, angle }, at) {
  const a = angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), out = new Float32Array(w * h), m = [0, 0];
  let lu = NaN, lv = NaN, t = 0, size = 0, idx = 0;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const u = (x * cs + y * sn) / c, v = (-x * sn + y * cs) / c;
    htCentre(grid, u, v, m);
    if (m[0] !== lu || m[1] !== lv) {
      lu = m[0]; lv = m[1];
      let X = (lu * cs - lv * sn) * c | 0, Y = (lu * sn + lv * cs) * c | 0;
      X = X < 0 ? 0 : X >= w ? w - 1 : X; Y = Y < 0 ? 0 : Y >= h ? h - 1 : Y;
      idx = Y * w + X; t = tone(idx); size = htSize(shape, grid, t);
    }
    if (at) at[i] = idx;
    if (t > .01) { const al = htDist(shape, size, u - lu, v - lv) * c + .5; out[i] = al <= 0 ? 0 : al >= 1 ? 1 : al; }
  }
  return out;
}
/* Retino stocastico (FM): punti tutti uguali, più fitti dove il tono è scuro (diffusione dell'errore a serpentina con soglia mossa). */
function htFMDots(w, h, tone, d, seed) {
  const gw = Math.ceil(w / d), gh = Math.ceil(h / d), on = new Uint8Array(gw * gh);
  let cur = new Float32Array(gw + 2), next = new Float32Array(gw + 2);
  for (let j = 0; j < gh; j++) {
    const dir = j & 1 ? -1 : 1, Y = Math.min(h - 1, (j + .5) * d | 0);
    for (let n = 0; n < gw; n++) {
      const i = dir > 0 ? n : gw - 1 - n, t = tone(Y * w + Math.min(w - 1, (i + .5) * d | 0)), v = t + cur[i + 1];
      const hit = t > .005 && v > .5 + (rnd(i + seed * 13.7, j) - .5) * .5, e = v - (hit ? 1 : 0);
      if (hit) on[j * gw + i] = 1;
      cur[i + 1 + dir] += e * 7 / 16; next[i + 1 - dir] += e * 3 / 16; next[i + 1] += e * 5 / 16; next[i + 1 + dir] += e / 16;
    }
    [cur, next] = [next, cur]; next.fill(0);
  }
  return { gw, gh, on, d };
}
function htFM(w, h, tone, d, seed = 1) {
  const { gw, gh, on } = htFMDots(w, h, tone, d, seed), out = new Float32Array(w * h), r = d * .64;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    if (!on[j * gw + i]) continue;
    const cx = (i + .5) * d, cy = (j + .5) * d;
    for (let y = Math.max(0, cy - r - 1 | 0); y < Math.min(h, cy + r + 1); y++) for (let x = Math.max(0, cx - r - 1 | 0); x < Math.min(w, cx + r + 1); x++) {
      const al = r - Math.hypot(x + .5 - cx, y + .5 - cy) + .5, q = y * w + x;
      if (al > out[q]) out[q] = al > 1 ? 1 : al;
    }
  }
  return out;
}

/* Retini a linee: campo di fase u (una linea dove la parte frazionaria vale .5) e passo locale in pixel. */
function htField(s, p, k) {           // luminosità molto morbida per l'incisione che segue la forma
  const f = 4, sw = Math.ceil(s.w / f), sh = Math.ceil(s.h / f), b = boxBlur(shrink(s, sw, sh), Math.max(1, Math.round((4 + p.smooth / 4) * k * 2 / f)));
  const g = gray(b);
  return (x, y) => {
    const X = Math.min(sw - 1.001, Math.max(0, x / f - .5)), Y = Math.min(sh - 1.001, Math.max(0, y / f - .5)), i = X | 0, j = Y | 0, u = X - i, v = Y - j, q = j * sw + i;
    return (g[q] * (1 - u) * (1 - v) + g[q + 1] * u * (1 - v) + g[q + sw] * (1 - u) * v + g[q + sw + 1] * u * v) / 255;
  };
}
function htShift(s, p, c, k) {        // spostamento della linea (in pixel) alla coordinata lungo la linea
  if (p.shape === 'onde') { const A = p.amp / 100 * c, L = p.wave * k; return a => A * Math.sin(a * 2 * Math.PI / L); }
  if (p.shape === 'zigzag') { const A = p.amp / 100 * c, L = p.wave * k; return a => A * (4 * Math.abs(a / L - Math.floor(a / L + .5)) - 1); }
  return null;
}
const htHatch = [[0, 0], [1, 90], [2, 45], [3, 135]];   // [livello, angolo aggiunto] del tratteggio
const htHatchTone = (t, lv) => htClamp1(t * 4 - lv) * .36;
function htLineCover(s, p, k, c, tone) {
  const { w, h } = s, out = new Float32Array(w * h), a = p.angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), shape = p.shape;
  const cover = (al, i) => { if (al > 0) out[i] += (al > 1 ? 1 : al) * (1 - out[i]); };
  if (shape === 'tratteggio') {
    for (const [lv, add] of htHatch) {
      const b = (p.angle + add) * Math.PI / 180, bs = -Math.sin(b) / c, bc = Math.cos(b) / c;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const t = htHatchTone(tone(i), lv); if (t <= .005) continue;
        const v = x * bs + y * bc; cover((t / 2 - Math.abs(v - Math.floor(v) - .5)) * c + .5, i);
      }
    }
    return out;
  }
  if (shape === 'concentriche' || shape === 'radiali' || shape === 'spirale') {
    const cx = w * p.x / 100, cy = h * p.y / 100, TAU = 2 * Math.PI;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const t = tone(i); if (t <= .01) continue;
      const X = x + .5 - cx, Y = y + .5 - cy, r = Math.sqrt(X * X + Y * Y);
      if (shape === 'concentriche') { const u = r / c; cover((t / 2 - Math.abs(u - Math.floor(u) - .5)) * c + .5, i); continue; }
      const ang = Math.atan2(Y, X) - a;
      if (shape === 'spirale') { const u = r / c - p.arms * ang / TAU; cover((t / 2 - Math.abs(u - Math.floor(u) - .5)) * c + .5, i); }
      else {                           // i raggi raddoppiano man mano che ci si allontana, così il passo resta costante
        const n = 1 << Math.max(3, Math.ceil(Math.log2(TAU * r / c || 1))), sp = TAU * r / n, u = ang * n / TAU;
        cover((t / 2 - Math.abs(u - Math.round(u))) * sp + .5, i);
      }
    }
    return out;
  }
  const shift = htShift(s, p, c, k);
  if (shape === 'incisione') {
    const L = htField(s, p, k), depth = p.relief / 100 * c * 12, u = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) u[i] = (-x * sn + y * cs + depth * L(x, y)) / c;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const t = tone(i); if (t <= .01) continue;
      const gx = x < w - 1 ? u[i + 1] - u[i] : u[i] - u[i - 1], gy = y < h - 1 ? u[i + w] - u[i] : u[i] - u[i - w];
      cover((t / 2 - Math.abs(u[i] - Math.floor(u[i]) - .5)) / Math.max(.3 / c, Math.hypot(gx, gy)) + .5, i);
    }
    return out;
  }
  const L = p.wave * k, A = p.amp / 100 * c;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const t = tone(i); if (t <= .01) continue;
    const along = x * cs + y * sn, v = (-x * sn + y * cs - (shift ? shift(along) : 0)) / c;
    const slope = !shift ? 0 : shape === 'onde' ? A * 2 * Math.PI / L * Math.cos(along * 2 * Math.PI / L) : 4 * A / L;
    cover((t / 2 - Math.abs(v - Math.floor(v) - .5)) * c / Math.sqrt(1 + slope * slope) + .5, i);
  }
  return out;
}

/* ---------- Vettoriale ---------- */
// poligoni (in unità di passo) di un segno di misura s
function htPath(shape, s, x, y, c, a) {
  const cs = Math.cos(a), sn = Math.sin(a), P = (u, v) => f1(x + (u * cs - v * sn) * c) + ' ' + f1(y + (u * sn + v * cs) * c);
  const poly = pts => 'M' + pts.map(q => P(q[0], q[1])).join('L') + 'Z';
  const circle = (r, sweep) => { const R = f1(r * c); return `M${f1(x - r * c)} ${f1(y)}a${R} ${R} 0 1 ${sweep} ${f1(2 * r * c)} 0a${R} ${R} 0 1 ${sweep} ${f1(-2 * r * c)} 0Z`; };
  switch (shape) {
    case 'punti': return circle(Math.min(s, .72), 0);
    case 'anelli': return circle(.28 + s, 0) + (s < .279 ? circle(.28 - s, 1) : '');
    case 'ellisse': { const rx = Math.min(s, .6) * 1.304, ry = Math.min(s, .6) / 1.304, R = f1(rx * c) + ' ' + f1(ry * c) + ' ' + f1(a * 180 / Math.PI); return `M${P(-rx, 0)}A${R} 1 0 ${P(rx, 0)}A${R} 1 0 ${P(-rx, 0)}Z`; }
    case 'quadri': s = Math.min(s, .5); return poly([[-s, -s], [s, -s], [s, s], [-s, s]]);
    case 'rombi': return poly([[-s, 0], [0, -s], [s, 0], [0, s]]);
    case 'croci': return poly([[-s, -.5], [s, -.5], [s, -s], [.5, -s], [.5, s], [s, s], [s, .5], [-s, .5], [-s, s], [-.5, s], [-.5, -s], [-s, -s]]);
    case 'esagoni': { const R = s / H3; return poly([[s, -R / 2], [s, R / 2], [0, R], [-s, R / 2], [-s, -R / 2], [0, -R]]); }
    case 'triangoli': return poly([[0, -2 * s], [s * 2 * H3, s], [-s * 2 * H3, s]]);
    case 'stelle': return poly(Array.from({ length: 10 }, (_, n) => { const r = n & 1 ? s / 2 : s, b = n * Math.PI / 5 - Math.PI / 2; return [r * Math.cos(b), r * Math.sin(b)]; }));
  }
}
// percorre le celle del retino: add(path, pixel campionato)
function htMarks(w, h, tone, { shape, grid = 'quadrata', c, angle }, add) {
  const a = angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), H = grid === 'esagonale' ? H3 : 1;
  const corners = [[0, 0], [w, 0], [0, h], [w, h]], us = corners.map(([x, y]) => (x * cs + y * sn) / c), vs = corners.map(([x, y]) => (-x * sn + y * cs) / c);
  for (let j = Math.floor(Math.min(...vs) / H) - 1; j <= Math.ceil(Math.max(...vs) / H) + 1; j++) {
    const off = grid === 'quadrata' ? .5 : grid === 'sfalsata' ? (j & 1 ? 1 : .5) : (j & 1) / 2, v = grid === 'esagonale' ? j * H : j + .5;
    for (let n = Math.floor(Math.min(...us)) - 1; n <= Math.ceil(Math.max(...us)) + 1; n++) {
      const u = n + off, x = (u * cs - v * sn) * c, y = (u * sn + v * cs) * c;
      if (x < -c * .7 || y < -c * .7 || x > w + c * .7 || y > h + c * .7) continue;
      const i = (y < 0 ? 0 : y >= h ? h - 1 : y | 0) * w + (x < 0 ? 0 : x >= w ? w - 1 : x | 0), t = tone(i);
      if (t > .02) add(htPath(shape, htSize(shape, grid, t), x, y, c, a), i);
    }
  }
}
// linee a spessore variabile come poligoni
function htRibbons(s, p, k, c, tone, add) {
  const { w, h } = s, step = Math.max(2 * k, Math.min(5 * k, c / 3)), a = p.angle * Math.PI / 180, TAU = 2 * Math.PI;
  // line(n, point(n)->[x,y,nx,ny,spessore massimo]) ; spezza dove la linea si annulla o esce
  const ribbon = (count, point, lv) => {
    let L = [], R = [], mid = 0;
    const flush = () => { if (L.length > 1) add('M' + L.join('L') + 'L' + R.reverse().join('L') + 'Z', mid); L = []; R = []; };
    for (let n = 0; n <= count; n++) {
      const q = point(n), x = q[0], y = q[1];
      let half = 0, i = 0;
      if (x > -c && y > -c && x < w + c && y < h + c) {
        i = (y < 0 ? 0 : y >= h ? h - 1 : y | 0) * w + (x < 0 ? 0 : x >= w ? w - 1 : x | 0);
        const t = lv === undefined ? tone(i) : htHatchTone(tone(i), lv);
        half = t > .02 ? t * q[4] / 2 : 0;
      }
      if (half <= 0) { flush(); continue; }
      L.push(f1(x + q[2] * half) + ' ' + f1(y + q[3] * half)); R.push(f1(x - q[2] * half) + ' ' + f1(y - q[3] * half));
      if (L.length === 4 || L.length === 1) mid = i;
      if (p.color && L.length === 7) { const l = L[6], r = R[6]; flush(); L = [l]; R = [r]; mid = i; }   // tratti corti: ognuno col suo colore
    }
    flush();
  };
  if (p.shape === 'concentriche' || p.shape === 'radiali' || p.shape === 'spirale') {
    const cx = w * p.x / 100, cy = h * p.y / 100, far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + c;
    const polar = (r, b) => [cx + r * Math.cos(b), cy + r * Math.sin(b), Math.cos(b), Math.sin(b), c];
    if (p.shape === 'concentriche') for (let r = c / 2; r < far; r += c) { const m = Math.max(12, Math.ceil(TAU * r / step)); ribbon(m, n => polar(r, n * TAU / m)); }
    else if (p.shape === 'spirale') for (let arm = 0; arm < p.arms; arm++) {
      // r = c * (bracci * ang / 2π + .5 + braccio)
      let b = -TAU * (.5 + arm) / p.arms; const pts = [];
      while (true) { const r = c * (p.arms * b / TAU + .5 + arm); if (r > far) break; pts.push(polar(Math.max(0, r), b + a)); b += step / Math.max(c, r); }
      ribbon(pts.length - 1, n => pts[n]);
    } else {
      const top = 1 << Math.max(3, Math.ceil(Math.log2(TAU * far / c)));
      for (let j = 0; j < top; j++) {
        const b = j * TAU / top + a;
        ribbon(Math.ceil(far / step), n => {
          const r = n * step, m = 1 << Math.max(3, Math.ceil(Math.log2(TAU * r / c || 1)));
          if (j % (top / Math.min(top, m))) return [-1e9, 0];
          return [cx + r * Math.cos(b), cy + r * Math.sin(b), -Math.sin(b), Math.cos(b), TAU * r / Math.min(top, m)];
        });
      }
    }
    return;
  }
  const lines = (angle, lv) => {
    const b = angle * Math.PI / 180, cs = Math.cos(b), sn = Math.sin(b), shift = htShift(s, p, c, k);
    const L = p.shape === 'incisione' && htField(s, p, k), depth = L && p.relief / 100 * c * 12;
    const corners = [[0, 0], [w, 0], [0, h], [w, h]], us = corners.map(([x, y]) => x * cs + y * sn), vs = corners.map(([x, y]) => -x * sn + y * cs);
    const u0 = Math.min(...us) - c, count = Math.ceil((Math.max(...us) + c - u0) / step), extra = L ? Math.ceil(depth / c) + 1 : 2;
    for (let j = Math.floor(Math.min(...vs) / c) - extra; j <= Math.ceil(Math.max(...vs) / c) + extra; j++) {
      const v0 = (j + .5) * c, pos = u => {
        if (shift) return v0 + shift(u);
        if (!L) return v0;
        let v = v0 - depth / 2; for (let it = 0; it < 6; it++) v = (v + v0 - depth * L(u * cs - v * sn, u * sn + v * cs)) / 2;
        return v;
      };
      const vv = Array.from({ length: count + 1 }, (_, n) => pos(u0 + n * step));
      ribbon(count, n => {
        const u = u0 + n * step, v = vv[n], slope = ((vv[n + 1] ?? v) - (vv[n - 1] ?? v)) / (2 * step), l = Math.hypot(1, slope);
        const nu = -slope / l, nv = 1 / l;
        return [u * cs - v * sn, u * sn + v * cs, nu * cs - nv * sn, nu * sn + nv * cs, c / l];
      }, lv);
    }
  };
  if (p.shape === 'tratteggio') for (const [lv, add2] of htHatch) lines(p.angle + add2, lv);
  else lines(p.angle);
}

/* ---------- Retino ---------- */
function htTone(s, p, c) {
  const soft = boxBlur(s, Math.max(1, Math.round(c / (p.shape === 'fm' ? 8 : 3)))).data, g = p.gain / 100, inv = p.invert;
  return { soft, tone: i => { let t = 1 - lum(soft, i * 4) / 255; if (inv) t = 1 - t; t *= g; return t < 0 ? 0 : t > 1 ? 1 : t; } };
}

def('retino', { name: 'Retino', group: 'Retini', params: [
  O('shape', 'Forma', [['punti', 'Punti'], ['linee', 'Linee'], ['quadri', 'Quadri'], ['rombi', 'Rombi'], ['croci', 'Croci'], ['ellisse', 'Ellissi'], ['esagoni', 'Esagoni'], ['triangoli', 'Triangoli'], ['stelle', 'Stelle'], ['anelli', 'Anelli'], ['onde', 'Linee ondulate'], ['zigzag', 'Linee a zig-zag'], ['concentriche', 'Cerchi concentrici'], ['radiali', 'Raggi'], ['spirale', 'Spirale'], ['incisione', 'Incisione (segue la forma)'], ['tratteggio', 'Tratteggio incrociato'], ['fm', 'Stocastico (FM)']], 'punti'),
  R('size', 'Passo', 4, 60, 12),
  when(O('grid', 'Griglia', [['quadrata', 'Quadrata'], ['esagonale', 'Esagonale'], ['sfalsata', 'Sfalsata']], 'quadrata'), htCellShape),
  R('angle', 'Angolo', 0, 180, 45, '°'), R('gain', 'Peso', 40, 180, 100, '%'),
  when(R('amp', 'Ampiezza onda', 0, 200, 60, '%'), p => p.shape === 'onde' || p.shape === 'zigzag'),
  when(R('wave', 'Lunghezza onda', 16, 300, 80), p => p.shape === 'onde' || p.shape === 'zigzag'),
  ...XY.map(d => when(d, p => ['concentriche', 'radiali', 'spirale'].includes(p.shape))),
  when(R('arms', 'Bracci', 1, 12, 1), p => p.shape === 'spirale'),
  when(R('relief', 'Rilievo', 0, 100, 50, '%'), p => p.shape === 'incisione'),
  when(R('smooth', 'Morbidezza forma', 0, 100, 35, '%'), p => p.shape === 'incisione'),
  when(R('seed', 'Variante', 1, 99, 1), p => p.shape === 'fm'),
  O('invert', 'Segni sulle zone', [[0, 'Scure'], [1, 'Chiare']], 0),
  O('color', 'Colore', [[0, 'Due toni'], [1, 'Originale']], 0), when(C('ink', 'Inchiostro', '#141413'), p => !p.color), C('paper', 'Carta', '#f2eee3')],
  run(s, p, k) {
    const c = Math.max(2, p.size * k), { w, h } = s, { soft, tone } = htTone(s, p, c), o = img(w, h), D = o.data, S = s.data, ink = rgb(p.ink), bg = rgb(p.paper);
    let at = null, al;
    if (htCellShape(p)) { at = p.color ? new Int32Array(w * h) : null; al = htCells(w, h, tone, { shape: p.shape, grid: p.grid, c, angle: p.angle }, at); }
    else al = p.shape === 'fm' ? htFM(w, h, tone, Math.max(2 * k, c / 4), p.seed) : htLineCover(s, p, k, c, tone);
    for (let i = 0, q = 0; i < w * h; i++, q += 4) {
      const a = al[i], j = (at ? at[i] : i) * 4;
      for (let ch = 0; ch < 3; ch++) { const fg = p.color ? (at ? S[j + ch] : soft[j + ch]) : ink[ch]; D[q + ch] = bg[ch] + (fg - bg[ch]) * a; }
      D[q + 3] = 255;
    }
    return o;
  },
  svg(s, p, k) {
    const c = Math.max(2, p.size * k), { w, h } = s, { soft, tone } = htTone(s, p, c), groups = new Map();
    const add = (d, i) => {
      const q = i * 4, key = p.color ? htHex(Math.min(255, soft[q] & 0xf8 | 4), soft[q + 1] & 0xf8 | 4, soft[q + 2] & 0xf8 | 4) : p.ink;
      let g = groups.get(key); if (!g) groups.set(key, g = []); g.push(d);
    };
    if (htCellShape(p)) htMarks(w, h, tone, { shape: p.shape, grid: p.grid, c, angle: p.angle }, add);
    else if (p.shape === 'fm') {
      const d = Math.max(2 * k, c / 4), { gw, gh, on } = htFMDots(w, h, tone, d, p.seed);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (on[j * gw + i]) add(htPath('punti', .64, (i + .5) * d, (j + .5) * d, d, 0), Math.min(h - 1, (j + .5) * d | 0) * w + Math.min(w - 1, (i + .5) * d | 0));
    } else htRibbons(s, p, k, c, tone, add);
    let out = `<rect width="${w}" height="${h}" fill="${p.paper}"/>`;
    for (const [fill, list] of groups) out += `<path fill="${fill}" d="${list.join('')}"/>`;
    return out;
  } });

/* Stampa */
// usa gli aiuti dei retini (fx/halftone.js: htCells, htFM, htLineCover, htMarks, htRibbons)

const PR_PLATES = [['c', 'Ciano'], ['m', 'Magenta'], ['y', 'Giallo'], ['k', 'Nero']];
const PR_ANGLE = { c: 15, m: 75, y: 0, k: 45 };
// spostamenti del fuori registro: direzione diversa per ogni lastra, stabile con la Variante
const prOffset = (i, seed, amount) => { const a = rnd(seed * 3.1 + i * 5.7, 2) * 2 * Math.PI, r = amount * (.5 + rnd(seed + i * 11.3, 4) / 2); return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]; };
// sovrastampa: moltiplica sul foglio l'inchiostro con copertura al, spostata di dx,dy
function prMultiply(o, al, ink, dx = 0, dy = 0) {
  const { w, h, data: D } = o, f = ink.map(v => 1 - v / 255);
  for (let y = Math.max(0, dy); y < Math.min(h, h + dy); y++) for (let x = Math.max(0, dx); x < Math.min(w, w + dx); x++) {
    const a = al[(y - dy) * w + x - dx]; if (!a) continue;
    const q = (y * w + x) * 4; D[q] *= 1 - a * f[0]; D[q + 1] *= 1 - a * f[1]; D[q + 2] *= 1 - a * f[2];
  }
}
// copertura di una lastra secondo il tipo di retino
function prScreen(s, k, plate, shape, c, angle, seed, grain) {
  const { w, h } = s, tone = i => plate[i];
  if (shape === 'continuo') return plate;
  if (shape === 'fm') return htFM(w, h, tone, grain, seed);
  if (shape === 'linee') return htLineCover(s, { shape: 'linee', angle }, k, c, tone);
  return htCells(w, h, tone, { shape, c, angle });
}

/* ---------- Quadricromia ---------- */
function prCMYK(s, p, c) {             // le quattro lastre, con sostituzione del grigio (GCR)
  const soft = boxBlur(s, Math.max(1, Math.round(c / (p.shape === 'fm' ? 8 : 4)))).data, n = s.w * s.h, g = p.gain / 100, gcr = p.gcr / 100;
  const P = { c: new Float32Array(n), m: new Float32Array(n), y: new Float32Array(n), k: new Float32Array(n) };
  for (let i = 0, q = 0; i < n; i++, q += 4) {
    const C = 1 - soft[q] / 255, M = 1 - soft[q + 1] / 255, Y = 1 - soft[q + 2] / 255, K = Math.min(C, M, Y) * gcr, d = K < 1 ? g / (1 - K) : 0;
    P.c[i] = Math.min(1, (C - K) * d); P.m[i] = Math.min(1, (M - K) * d); P.y[i] = Math.min(1, (Y - K) * d); P.k[i] = Math.min(1, K * g);
  }
  return P;
}
const PR_FM = c => c / 4;              // misura del punto stocastico rispetto al passo

def('retinocmyk', { name: 'Retino CMYK', group: 'Stampa', params: [
  O('shape', 'Punto', [['punti', 'Tondo'], ['ellisse', 'Ellittico'], ['quadri', 'Quadrato'], ['rombi', 'Rombo'], ['linee', 'Linee'], ['fm', 'Stocastico (FM)']], 'punti'),
  R('size', 'Passo', 4, 60, 10), R('gain', 'Peso', 40, 180, 100, '%'), R('gcr', 'Sostituzione del grigio (GCR)', 0, 100, 70, '%'),
  O('view', 'Lastra', [['tutte', 'Tutte (stampa)'], ...PR_PLATES], 'tutte'),
  when(O('film', 'Colore della lastra', [['nero', 'Nero (pellicola)'], ['ink', 'Inchiostro']], 'nero'), p => p.view !== 'tutte'),
  ...PR_PLATES.map(([id, name]) => R('a' + id, 'Angolo ' + name.toLowerCase(), 0, 180, PR_ANGLE[id], '°')),
  R('reg', 'Fuori registro', 0, 30, 0), when(R('seed', 'Variante', 1, 99, 1), p => p.reg > 0 || p.shape === 'fm'),
  C('c', 'Inchiostro ciano', '#00a7e1'), C('m', 'Inchiostro magenta', '#e6007e'), C('y', 'Inchiostro giallo', '#ffe500'), C('key', 'Inchiostro nero', '#1a1819'), C('paper', 'Carta', '#f4f1e8')],
  run(s, p, k) {
    const c = Math.max(2, p.size * k), P = prCMYK(s, p, c), one = p.view !== 'tutte', film = one && p.film === 'nero', o = fill(s.w, s.h, film ? '#ffffff' : p.paper);
    PR_PLATES.forEach(([id], n) => {
      if (one && p.view !== id) return;
      const al = prScreen(s, k, P[id], p.shape, c, p['a' + id], p.seed * 4 + n, Math.max(1.5 * k, PR_FM(c))), [dx, dy] = one ? [0, 0] : prOffset(n, p.seed, p.reg * k);
      prMultiply(o, al, film ? [0, 0, 0] : rgb(p[id === 'k' ? 'key' : id]), dx, dy);
    });
    return o;
  },
  svg(s, p, k) {
    const c = Math.max(2, p.size * k), P = prCMYK(s, p, c), { w, h } = s, one = p.view !== 'tutte', film = one && p.film === 'nero';
    let out = `<rect width="${w}" height="${h}" fill="${film ? '#ffffff' : p.paper}"/>`;
    PR_PLATES.forEach(([id], n) => {
      if (one && p.view !== id) return;
      const d = [], add = path => d.push(path), tone = i => P[id][i], angle = p['a' + id], [dx, dy] = one ? [0, 0] : prOffset(n, p.seed, p.reg * k);
      if (p.shape === 'linee') htRibbons(s, { shape: 'linee', angle }, k, c, tone, add);
      else if (p.shape === 'fm') {
        const g = Math.max(2 * k, PR_FM(c), Math.sqrt(w * h / 60000)), m = htFMDots(w, h, tone, g, p.seed * 4 + n);   // limite ai punti: file leggero
        for (let j = 0; j < m.gh; j++) for (let i = 0; i < m.gw; i++) if (m.on[j * m.gw + i]) add(htPath('punti', .64, (i + .5) * g, (j + .5) * g, g, 0));
      } else htMarks(w, h, tone, { shape: p.shape, c, angle }, add);
      out += `<path fill="${film ? '#000000' : p[id === 'k' ? 'key' : id]}"${one ? '' : ` style="mix-blend-mode:multiply" transform="translate(${dx} ${dy})"`} d="${d.join('')}"/>`;
    });
    return out;
  } });

/* ---------- Risograph ---------- */
// colori degli inchiostri Riso (valori a schermo di riferimento, da stencil.wiki)
const RISO = [['#000000', 'Nero'], ['#ff48b0', 'Rosa fluo'], ['#0078bf', 'Blu'], ['#3255a4', 'Blu medio'], ['#3d5588', 'Blu federale'], ['#ffe800', 'Giallo'], ['#ff665e', 'Rosso'], ['#f15060', 'Rosso vivo'], ['#ff6c2f', 'Arancio'], ['#ff7477', 'Arancio fluo'], ['#00a95c', 'Verde'], ['#407060', 'Verde bosco'], ['#00838a', 'Ottanio'], ['#5ec8e5', 'Acqua'], ['#765ba7', 'Viola'], ['#914e72', 'Bordeaux'], ['#925f52', 'Marrone'], ['#bb8b41', 'Oro piatto'], ['#62a8e5', 'Fiordaliso'], ['#88898a', 'Grigio chiaro']];
const RISO_N = 17;
/* Separazione in inchiostri qualsiasi: per ogni nodo di un cubo di colori cerca le quantità che, sovrastampate (moltiplicate),
   avvicinano di più il colore. I toni dell'originale vengono prima compressi tra il massimo di inchiostro e la carta. */
function prInkLUT(inks, paper) {
  const P = paper.map(v => v / 255), F = inks.map(ink => ink.map(v => 1 - v / 255)), n = inks.length, N = RISO_N, W = [.3, .59, .11];
  const dark = P.map((v, c) => F.reduce((t, f) => t * (1 - f[c]), v)), lut = new Float32Array(N * N * N * n), a = new Float32Array(n);
  for (let r = 0, q = 0; r < N; r++) for (let g = 0; g < N; g++) for (let b = 0; b < N; b++, q += n) {
    const T = [r, g, b].map((v, c) => dark[c] + v / (N - 1) * (P[c] - dark[c]));
    a.fill(0);
    for (let it = 0; it < 12; it++) for (let i = 0; i < n; i++) {
      let num = 0, den = 1e-6;
      for (let c = 0; c < 3; c++) {
        let B = P[c]; for (let j = 0; j < n; j++) if (j !== i) B *= 1 - a[j] * F[j][c];
        const e = B * F[i][c]; num += W[c] * e * (B - T[c]); den += W[c] * e * e;
      }
      a[i] = htClamp1((num - .0004) / den);
    }
    lut.set(a, q);
  }
  return lut;
}
function prPlates(s, inks, paper, gain) {
  const lut = prInkLUT(inks, paper), n = inks.length, N = RISO_N, m = s.w * s.h, S = s.data, out = inks.map(() => new Float32Array(m));
  const step = [N * N * n, N * n, n], f = [0, 0, 0];
  for (let i = 0, q = 0; i < m; i++, q += 4) {
    let base = 0;
    for (let c = 0; c < 3; c++) { const v = S[q + c] * (N - 1) / 255, j = v >= N - 1 ? N - 2 : v | 0; f[c] = v - j; base += j * step[c]; }
    for (let corner = 0; corner < 8; corner++) {
      let weight = 1, at = base;
      for (let c = 0; c < 3; c++) if (corner >> c & 1) { weight *= f[c]; at += step[c]; } else weight *= 1 - f[c];
      if (weight) for (let j = 0; j < n; j++) out[j][i] += weight * lut[at + j];
    }
    if (gain !== 1) for (let j = 0; j < n; j++) out[j][i] = Math.min(1, out[j][i] * gain);
  }
  return out;
}
// grana d'inchiostro: puntinatura fine (dove la carta resta scoperta) più macchie larghe di densità
function prGrain(al, w, h, k, amount, seed) {
  const T = 256, tile = new Float32Array(T * T), g = amount / 100, fine = Math.max(1, 1.6 * k), cell = Math.max(4, 6 * k);
  for (let i = 0; i < T * T; i++) tile[i] = rnd(i % T + seed * 29, i / T | 0);
  const mw = Math.ceil(w / cell) + 2, mh = Math.ceil(h / cell) + 2, mot = new Float32Array(mw * mh), out = new Float32Array(w * h);
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) mot[j * mw + i] = fbm(i * cell / (70 * k), j * cell / (70 * k), seed * 7, 3);
  for (let y = 0, i = 0; y < h; y++) {
    const ty = ((y / fine | 0) % T) * T, v = y / cell, j = v | 0, fv = v - j;
    for (let x = 0; x < w; x++, i++) {
      if (!al[i]) continue;
      const u = x / cell, m = u | 0, fu = u - m, q = j * mw + m;
      const low = (mot[q] * (1 - fu) + mot[q + 1] * fu) * (1 - fv) + (mot[q + mw] * (1 - fu) + mot[q + mw + 1] * fu) * fv;
      const r = tile[ty + (x / fine | 0) % T];
      out[i] = al[i] * (1 - g * (r * r * .75 + (low - .5) * .5));
      if (out[i] > 1) out[i] = 1; else if (out[i] < 0) out[i] = 0;
    }
  }
  return out;
}

def('risograph', { name: 'Risograph', group: 'Stampa', params: [
  O('ink1', 'Inchiostro 1', RISO, '#ff48b0'), O('ink2', 'Inchiostro 2', [['no', 'Nessuno'], ...RISO], '#0078bf'), O('ink3', 'Inchiostro 3', [['no', 'Nessuno'], ...RISO], 'no'),
  O('shape', 'Retino', [['fm', 'Grana (stocastico)'], ['punti', 'Punti'], ['linee', 'Linee'], ['continuo', 'Continuo']], 'fm'),
  when(R('size', 'Passo', 4, 40, 9), p => p.shape === 'punti' || p.shape === 'linee'),
  when(R('dot', 'Grandezza della grana', 1, 8, 2), p => p.shape === 'fm'),
  R('gain', 'Densità', 40, 180, 100, '%'), R('reg', 'Fuori registro', 0, 30, 4), R('grain', 'Grana d’inchiostro', 0, 100, 35, '%'), R('seed', 'Variante', 1, 99, 1),
  O('view', 'Lastra', [[0, 'Tutte (stampa)'], [1, 'Matrice 1 (nero)'], [2, 'Matrice 2 (nero)'], [3, 'Matrice 3 (nero)']], 0),
  C('paper', 'Carta', '#f3efe4')],
  run(s, p, k) {
    const { w, h } = s, inks = [p.ink1, p.ink2, p.ink3].filter(v => v !== 'no').map(rgb), c = Math.max(3, p.size * k);
    const r = Math.max(p.shape === 'continuo' ? 0 : 1, Math.round((p.shape === 'fm' ? p.dot * k / 2 : c / 4)));
    const plates = prPlates(boxBlur(s, r), inks, rgb(p.paper), p.gain / 100), screen = n => prScreen(s, k, plates[n], p.shape, c, [15, 75, 45][n], p.seed * 3 + n, Math.max(1.5 * k, p.dot * k));
    if (p.view) {                      // matrice da stampare: nero su bianco, a registro
      const o = fill(w, h, '#ffffff');
      if (p.view <= inks.length) prMultiply(o, screen(p.view - 1), [0, 0, 0]);
      return o;
    }
    const o = fill(w, h, p.paper);
    inks.forEach((ink, n) => {
      let al = screen(n);
      if (p.grain) al = prGrain(al, w, h, k, p.grain, p.seed * 5 + n);
      const [dx, dy] = prOffset(n, p.seed, p.reg * k);
      prMultiply(o, al, ink, dx, dy);
    });
    return o;
  } });

/* ---------- Tinta piatta (serigrafia) ---------- */
def('piattatinta', { name: 'Separazione tinta piatta', group: 'Stampa', params: [
  C('pick', 'Colore da separare', '#d0342c'), R('tol', 'Tolleranza', 0, 100, 30, '%'), R('fade', 'Sfumatura', 0, 100, 25, '%'),
  O('shape', 'Retino', [['continuo', 'Continuo'], ['punti', 'Punti'], ['linee', 'Linee'], ['fm', 'Stocastico (FM)']], 'continuo'),
  when(R('size', 'Passo', 4, 60, 10), p => p.shape !== 'continuo'), when(R('angle', 'Angolo', 0, 180, 45, '°'), p => p.shape === 'punti' || p.shape === 'linee'),
  O('out', 'Uscita', [['film', 'Pellicola (nero su bianco)'], ['ink', 'Tinta su carta']], 'film'), when(C('paper', 'Carta', '#f2eee3'), p => p.out === 'ink')],
  run(s, p, k) {
    const c = Math.max(3, p.size * k), soft = p.shape === 'continuo' ? s.data : boxBlur(s, Math.max(1, Math.round(c / 6))).data, n = s.w * s.h, plate = new Float32Array(n);
    const [R0, G0, B0] = rgb(p.pick), tol = p.tol * 2.2, fade = Math.max(1, p.fade * 2.2);
    for (let i = 0, q = 0; i < n; i++, q += 4) {
      const dr = soft[q] - R0, dg = soft[q + 1] - G0, db = soft[q + 2] - B0;
      plate[i] = htClamp1(1 - (Math.sqrt((2 * dr * dr + 4 * dg * dg + 3 * db * db) / 9) - tol) / fade);
    }
    const film = p.out === 'film', o = fill(s.w, s.h, film ? '#ffffff' : p.paper);
    prMultiply(o, prScreen(s, k, plate, p.shape, c, p.angle, 1, Math.max(1.5 * k, PR_FM(c))), film ? [0, 0, 0] : [R0, G0, B0]);
    return o;
  } });

/* ---------- Crocini e abbondanza ---------- */
def('crocini', { name: 'Crocini e abbondanza', group: 'Stampa', params: [
  R('margin', 'Margine', 4, 20, 9, '%'), R('bleed', 'Abbondanza', 0, 40, 12), O('marks', 'Crocini di taglio', YESNO, 1), O('targets', 'Crocini di registro', YESNO, 1), O('bars', 'Barre colore', YESNO, 1), C('paper', 'Carta', '#ffffff')],
  run(s, p, k) {
    const { w, h } = s, o = fill(w, h, p.paper), D = o.data, m = Math.round(Math.min(w, h) * p.margin / 100), bleed = Math.min(Math.round(p.bleed * k), m >> 1);
    // immagine: riempie il formato finito più l'abbondanza, senza deformarsi
    const x0 = m - bleed, y0 = m - bleed, iw = w - 2 * x0, ih = h - 2 * y0, f = Math.max(iw / w, ih / h), sw = Math.max(iw, Math.round(w * f)), sh = Math.max(ih, Math.round(h * f));
    const small = shrink(s, sw, sh), ox = (sw - iw) >> 1, oy = (sh - ih) >> 1;
    for (let y = 0; y < ih; y++) { const from = ((y + oy) * sw + ox) * 4; D.set(small.data.subarray(from, from + iw * 4), ((y + y0) * w + x0) * 4); }
    // segni color "registro": nero su carta chiara, bianco su carta scura
    const paper = rgb(p.paper), mark = .3 * paper[0] + .59 * paper[1] + .11 * paper[2] > 100 ? [0, 0, 0] : [255, 255, 255];
    const t = Math.max(1, Math.round(1.2 * k));
    const box = (x, y, bw, bh, col) => { for (let j = Math.max(0, y); j < Math.min(h, y + bh); j++) for (let i = Math.max(0, x); i < Math.min(w, x + bw); i++) { const q = (j * w + i) * 4; D[q] = col[0]; D[q + 1] = col[1]; D[q + 2] = col[2]; } };
    const gap = bleed + Math.max(2, Math.round(3 * k)), len = m - gap, half = t >> 1;
    if (p.marks && len > 2) for (const tx of [m, w - m]) for (const ty of [m, h - m]) {
      box(tx - half, ty < h / 2 ? ty - m : ty + gap, t, len, mark);
      box(tx < w / 2 ? tx - m : tx + gap, ty - half, len, t, mark);
    }
    if (p.targets) {
      const r = Math.max(3, (m - bleed) * .28), c = (m - bleed) / 2;
      for (const [cx, cy] of [[w / 2, c], [w / 2, h - c], [c, h / 2], [w - c, h / 2]]) {
        const R2 = Math.ceil(r * 1.6);
        for (let y = -R2; y <= R2; y++) for (let x = -R2; x <= R2; x++) {
          const d = Math.hypot(x, y);
          if (Math.abs(d - r) < t * .7 || d < r * .35 || (Math.abs(x) <= half || Math.abs(y) <= half) && d <= R2) box(Math.round(cx) + x, Math.round(cy) + y, 1, 1, d < r * .35 && (Math.abs(x) <= half || Math.abs(y) <= half) ? paper : mark);
        }
      }
    }
    if (p.bars) {
      const q = Math.floor(Math.min((m - bleed) * .5, (w / 2 - m - 40 * k) / 11));
      if (q > 3) {
        const cols = [[0, 174, 239], [236, 0, 140], [255, 242, 0], [35, 31, 32], [237, 28, 36], [0, 166, 81], [46, 49, 146], [64, 64, 64], [128, 128, 128], [191, 191, 191]];
        const y = h - Math.round((m - bleed) / 2 + q / 2);
        cols.forEach((col, i) => box(m + Math.round(8 * k) + i * q, y, q, q, col));
      }
    }
    return o;
  } });

})((id, fx) => { if (['piattatinta', 'crocini'].includes(id)) reg(id, fx); }))(def);
