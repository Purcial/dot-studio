/* Effetti aggiunti (texture): si registrano solo quelli elencati, gli altri esistono già nel modulo principale. */
'use strict';
(reg => (def => {
/* Texture */

def('grana', { name: 'Grana', group: 'Texture', params: [R('amount', 'Forza', 0, 100, 30), R('size', 'Grandezza', 1, 8, 2)],
  run(s, p, k) { const c = Math.max(1, p.size * k), o = copy(s); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const n = (rnd(x / c | 0, y / c | 0) - .5) * p.amount * 1.6, q = (y * s.w + x) * 4; for (let ch = 0; ch < 3; ch++) o.data[q + ch] = s.data[q + ch] + n; } return o; } });

def('bagliore', { name: 'Bagliore', group: 'Texture', params: [R('level', 'Soglia', 0, 255, 170), R('radius', 'Raggio', 2, 60, 16), R('amount', 'Forza', 0, 150, 60)],
  run(s, p, k) { const hi = each(copy(s), (d, i) => { if (lum(d, i) < p.level) d[i] = d[i + 1] = d[i + 2] = 0; }), b = boxBlur(hi, Math.max(1, Math.round(p.radius * k))).data, o = copy(s), a = p.amount / 50; for (let i = 0; i < o.data.length; i++) if ((i & 3) !== 3) o.data[i] = 255 - (255 - s.data[i]) * (255 - Math.min(255, b[i] * a)) / 255; return o; } });

/* Automi cellulari, reaction-diffusion, campi di rumore, carta, fotocopia, graffi, vignettatura */
{
  const smooth = (a, b, v) => { let t = (v - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // regole "nati/sopravvivono" come maschere di bit sul numero di vicini
  const bits = str => [...str].reduce((m, c) => m | 1 << +c, 0);
  const RULES = { vita: ['3', '23'], corallo: ['3', '45678'], labirinto: ['3', '12345'], macchie: ['4678', '35678'], repliche: ['1357', '1357'] };
  def('automi', { name: 'Automi cellulari', group: 'Texture', params: [O('rule', 'Regola', [['corallo', 'Corallo'], ['labirinto', 'Labirinto'], ['vita', 'Vita'], ['macchie', 'Macchie'], ['repliche', 'Repliche'], ['r30', 'Triangoli (30)'], ['r90', 'Merletto (90)'], ['ciclico', 'Ciclico']], 'labirinto'),
    R('cell', 'Cella', 2, 30, 5), R('steps', 'Generazioni', 0, 80, 16), R('level', 'Soglia di partenza', 0, 255, 120), O('paint', 'Colore', [['due', 'Due colori'], ['foto', 'Dalla foto'], ['scie', 'Scie']], 'due'), C('ink', 'Segno', '#141413'), C('paper', 'Fondo', '#f1ede3'), R('seed', 'Variante', 1, 50, 2)],
    run(s, p, k) {
      const c = Math.max(2, p.cell * k), w = Math.max(3, Math.round(s.w / c)), h = Math.max(3, Math.round(s.h / c)), t = shrink(s, w, h), n = w * h, L = gray(t);
      let a = new Uint8Array(n), b = new Uint8Array(n); const age = new Float32Array(n);
      const elem = p.rule === 'r30' ? 30 : p.rule === 'r90' ? 90 : 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; a[i] = L[i] + (BAYER[(y & 3) * 4 + (x & 3)] - 7.5) * 9 + (rnd(x + p.seed, y) - .5) * 30 < p.level ? 1 : 0; }
      if (elem) {                                          // automa a una dimensione: ogni fascia riparte dalla foto
        const band = Math.max(2, p.steps * 2 + 2);
        for (let y = 0; y < h; y++) if (y % band) for (let x = 0; x < w; x++) { const i = y * w + x, u = i - w; a[i] = elem >> (a[u - (x ? 1 : -(w - 1))] << 2 | a[u] << 1 | a[u + (x < w - 1 ? 1 : 1 - w)]) & 1; if (L[i] > p.level + 50) a[i] = 0; }
      } else if (p.rule === 'ciclico') {
        const N = 12;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; a[i] = (L[i] / 256 * N + rnd(x + p.seed, y) * 3 | 0) % N; }
        for (let g = 0; g < p.steps; g++) {
          for (let y = 0; y < h; y++) { const up = ((y || h) - 1) * w, row = y * w, dn = (y + 1) % h * w; for (let x = 0; x < w; x++) { const l = (x || w) - 1, r = (x + 1) % w, v = a[row + x], nx = (v + 1) % N; b[row + x] = a[up + x] === nx || a[dn + x] === nx || a[row + l] === nx || a[row + r] === nx ? nx : v; } }
          [a, b] = [b, a];
        }
        for (let i = 0; i < n; i++) age[i] = a[i] / (N - 1);
      } else {
        const born = bits(RULES[p.rule][0]), stay = bits(RULES[p.rule][1]);
        for (let i = 0; i < n; i++) age[i] = a[i];
        for (let g = 0; g < p.steps; g++) {
          for (let y = 0; y < h; y++) { const up = ((y || h) - 1) * w, row = y * w, dn = (y + 1) % h * w; for (let x = 0; x < w; x++) { const l = (x || w) - 1, r = (x + 1) % w, q = a[up + l] + a[up + x] + a[up + r] + a[row + l] + a[row + r] + a[dn + l] + a[dn + x] + a[dn + r]; b[row + x] = (a[row + x] ? stay : born) >> q & 1; } }
          [a, b] = [b, a];
          for (let i = 0; i < n; i++) age[i] = a[i] ? 1 : age[i] * .82;
        }
      }
      const ink = rgb(p.ink), paper = rgb(p.paper), o = img(w, h), D = o.data, cyc = p.rule === 'ciclico';
      for (let i = 0, q = 0; i < n; i++, q += 4) {
        const v = cyc ? age[i] : p.paint === 'scie' && !elem ? age[i] : a[i];
        for (let ch = 0; ch < 3; ch++) D[q + ch] = p.paint === 'foto' ? paper[ch] + (t.data[q + ch] - paper[ch]) * v : paper[ch] + (ink[ch] - paper[ch]) * v;
        D[q + 3] = 255;
      }
      return grow(o, s.w, s.h);
    } });

  // Gray-Scott (diffusioni 1 e 0,5; laplaciano 0,2/0,05 come in karlsims.com/rd.html). La foto modula l'alimentazione.
  const GS = { corallo: [.0545, .062], labirinto: [.029, .057], vermi: [.046, .063], punti: [.03, .062], mitosi: [.0367, .0649] };
  def('reazione', { name: 'Reazione-diffusione', group: 'Texture', params: [O('type', 'Disegno', [['corallo', 'Corallo'], ['labirinto', 'Labirinto'], ['vermi', 'Vermi'], ['punti', 'Punti'], ['mitosi', 'Mitosi']], 'corallo'), R('scale', 'Grandezza', 2, 16, 4), R('steps', 'Crescita', 100, 3000, 600), R('follow', 'Segue la foto', 0, 100, 60, '%'), O('paint', 'Colore', [['due', 'Due colori'], ['foto', 'Segno sulla foto'], ['inchiostro', 'Foto nel segno']], 'due'), C('ink', 'Segno', '#141413'), C('paper', 'Fondo', '#f1ede3'), R('seed', 'Variante', 1, 50, 3)],
    run(s, p, k) {
      const c = Math.max(1.5, p.scale * k), w = Math.max(8, Math.round(s.w / c)), h = Math.max(8, Math.round(s.h / c)), n = w * h, L = gray(boxBlur(shrink(s, w, h), 1));
      let A = new Float32Array(n).fill(1), B = new Float32Array(n), A2 = new Float32Array(n), B2 = new Float32Array(n);
      const F = new Float32Array(n), K = new Float32Array(n), [f0, k0] = GS[p.type], fw = p.follow / 100, sparse = p.type === 'mitosi' || p.type === 'punti', bs = sparse ? 3 : 2;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, dark = 1 - L[i] / 255;
        F[i] = f0 * (1 + (dark - .5) * fw * (sparse ? .08 : .5)); K[i] = F[i] + k0 + (.5 - dark) * fw * (sparse ? .0012 : .006);
        if (rnd((x >> bs) + p.seed * 31, y >> bs) < (sparse ? .25 : .05) + dark * .25 * fw) { B[i] = sparse ? .25 : .5; A[i] = .5; }
      }
      const steps = Math.min(p.steps, Math.round(1e8 / n));       // tetto di calcolo per le esportazioni grandi
      for (let t = 0; t < steps; t++) {
        for (let y = 0; y < h; y++) {
          const row = y * w, up = ((y || h) - 1) * w, dn = (y + 1) % h * w;
          for (let x = 0; x < w; x++) {
            const l = x ? x - 1 : w - 1, r = x < w - 1 ? x + 1 : 0, i = row + x, a = A[i], b = B[i], u = up + x, d = dn + x, lf = row + l, rt = row + r;
            const la = (A[u] + A[d] + A[lf] + A[rt]) * .2 + (A[up + l] + A[up + r] + A[dn + l] + A[dn + r]) * .05 - a;
            const lb = (B[u] + B[d] + B[lf] + B[rt]) * .2 + (B[up + l] + B[up + r] + B[dn + l] + B[dn + r]) * .05 - b;
            const abb = a * b * b;
            A2[i] = a + la - abb + F[i] * (1 - a);
            const nb = b + .5 * lb + abb - K[i] * b;
            B2[i] = nb < 1e-6 ? 0 : nb;                        // niente numeri denormali (lentissimi)
          }
        }
        let tmp = A; A = A2; A2 = tmp; tmp = B; B = B2; B2 = tmp;
      }
      const o = img(s.w, s.h), D = o.data, S = s.data, ink = rgb(p.ink), paper = rgb(p.paper), soft = Math.min(.09, .1 / c + .015);
      for (let y = 0, q = 0; y < s.h; y++) {
        const gy = Math.max(0, Math.min(h - 1.001, (y + .5) * h / s.h - .5)), j = gy | 0, v = gy - j;
        for (let x = 0; x < s.w; x++, q += 4) {
          const gx = Math.max(0, Math.min(w - 1.001, (x + .5) * w / s.w - .5)), i = gx | 0, u = gx - i, m = j * w + i;
          const thr = .2 + (lum(S, q) / 255 - .5) * fw * .48;
          const m1 = smooth(thr - soft, thr + soft, (B[m] * (1 - u) + B[m + 1] * u) * (1 - v) + (B[m + w] * (1 - u) + B[m + w + 1] * u) * v);
          for (let ch = 0; ch < 3; ch++) {
            const bg = p.paint === 'foto' ? S[q + ch] : paper[ch], fg = p.paint === 'inchiostro' ? S[q + ch] : ink[ch];
            D[q + ch] = bg + (fg - bg) * m1;
          }
          D[q + 3] = 255;
        }
      }
      return o;
    } });

  def('campo', { name: 'Campo di sfumature', group: 'Texture', params: [O('type', 'Forma', [['nuvole', 'Nuvole'], ['fluido', 'Fluido'], ['curve', 'Curve di livello'], ['lineare', 'Sfumatura lineare'], ['radiale', 'Sfumatura radiale'], ['conica', 'Sfumatura conica']], 'fluido'), C('c1', 'Colore 1', '#1b1f5e'), C('c2', 'Colore 2', '#e8495f'), C('c3', 'Colore 3', '#ffd27a'),
    O('blend', 'Fusione', [['normale', 'Copre'], ['mappa', 'Mappa sulla foto'], ['moltiplica', 'Moltiplica'], ['schiarisci', 'Scherma'], ['sovrapponi', 'Sovrapponi'], ['colore', 'Solo colore']], 'sovrapponi'), R('amount', 'Forza', 0, 100, 85, '%'), R('size', 'Scala', 50, 1000, 420), R('angle', 'Angolo', 0, 360, 30, '°'), R('grain', 'Grana', 0, 100, 12, '%'), R('seed', 'Variante', 1, 50, 4)],
    run(s, p, k) {
      const { w, h } = s, size = p.size * k, a = p.angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), st = 3, gw = Math.ceil(w / st) + 2, gh = Math.ceil(h / st) + 2, G = new Float32Array(gw * gh);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const x = i * st - w / 2, y = j * st - h / 2, u = (x * ca + y * sa) / size, v = (-x * sa + y * ca) / size;
        let t;
        if (p.type === 'lineare') t = .5 + (x * ca + y * sa) / (Math.abs(w * ca) + Math.abs(h * sa) || 1);
        else if (p.type === 'radiale') t = Math.hypot(x, y) / (size * 1.6);
        else if (p.type === 'conica') { t = (((Math.atan2(y, x) - a) / (2 * Math.PI)) % 1 + 1) % 1; t = 1 - Math.abs(2 * t - 1); }
        else if (p.type === 'nuvole') t = (fbm(u, v, p.seed, 5) - .5) * 1.9 + .5;
        else { const q = fbm(u, v, p.seed, 3), r = fbm(u + 3.1, v + 1.7, p.seed + 5, 3); t = (fbm(u + q * 2.4, v + r * 2.4, p.seed + 11, 3) - .5) * 2.4 + .5; }
        G[j * gw + i] = t;
      }
      const c = [rgb(p.c1), rgb(p.c2), rgb(p.c3)], LUT = new Float32Array(768);
      for (let i = 0; i < 256; i++) { const t = i / 255 * 2, n = t < 1 ? 0 : 1, f = t - n; for (let ch = 0; ch < 3; ch++) LUT[i * 3 + ch] = c[n][ch] + (c[n + 1][ch] - c[n][ch]) * f; }
      const o = img(w, h), S = s.data, D = o.data, am = p.amount / 100, gr = p.grain * .9, mode = p.blend;
      for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
        const gx = x / st, gy = y / st, i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, n = j * gw + i;
        let t = (G[n] * (1 - u) + G[n + 1] * u) * (1 - v) + (G[n + gw] * (1 - u) + G[n + gw + 1] * u) * v;
        if (p.type === 'curve') { const z = t * 9, f = z - Math.floor(z); t = (Math.floor(z) + smooth(.92, 1, f)) / 9; }
        const l = lum(S, q), noise = gr ? (rnd(x / k | 0, y / k | 0) - .5) * gr : 0;
        if (mode === 'mappa') t = l / 255 + (t - .5) * .6;
        const ix = (t < 0 ? 0 : t > 1 ? 255 : t * 255 | 0) * 3;
        const shift = mode === 'colore' ? l - (.299 * LUT[ix] + .587 * LUT[ix + 1] + .114 * LUT[ix + 2]) : 0;
        for (let ch = 0; ch < 3; ch++) {
          const b = S[q + ch], f = LUT[ix + ch];
          const m = mode === 'moltiplica' ? b * f / 255 : mode === 'schiarisci' ? 255 - (255 - b) * (255 - f) / 255 : mode === 'sovrapponi' ? (b < 128 ? 2 * b * f / 255 : 255 - 2 * (255 - b) * (255 - f) / 255) : f + shift;
          D[q + ch] = b + (m - b) * am + noise;
        }
        D[q + 3] = 255;
      }
      return o;
    } });

  def('carta', { name: 'Carta', group: 'Texture', params: [O('type', 'Tipo', [['liscia', 'Ruvida'], ['acquerello', 'Acquerello'], ['kraft', 'Da pacco'], ['stropicciata', 'Stropicciata'], ['piegata', 'Piegata'], ['tela', 'Tela']], 'liscia'), C('tint', 'Colore carta', '#f3eee2'), R('relief', 'Rilievo', 0, 100, 50, '%'), R('fibers', 'Fibre', 0, 100, 40, '%'), R('scale', 'Scala', 20, 300, 100, '%'), R('ink', 'Inchiostro assorbito', 0, 100, 20, '%'), R('seed', 'Variante', 1, 50, 9)],
    run(s, p, k) {
      const { w, h } = s, sc = p.scale / 100 * k, H = new Float32Array(w * h), type = p.type;
      // pieghe a grandi facce: celle di Voronoi, ognuna un piano inclinato
      const facet = (u, v) => { const i = Math.floor(u), j = Math.floor(v); let b1 = 9, b2 = 9, z1 = 0, z2 = 0; for (let n = -1; n < 2; n++) for (let m = -1; m < 2; m++) { const a = i + m, b = j + n, X = a + rnd(a, b + p.seed), Y = b + rnd(a + 17, b + p.seed), dx = u - X, dy = v - Y, d = Math.sqrt(dx * dx + dy * dy), z = (rnd(a, b + 5) - .5) * dx + (rnd(a + 3, b + 5) - .5) * dy; if (d < b1) { b2 = b1; z2 = z1; b1 = d; z1 = z; } else if (d < b2) { b2 = d; z2 = z; } } const m = smooth(0, .4, b2 - b1) * .5 + .5; return z1 * m + z2 * (1 - m); };
      const stp = type === 'stropicciata' ? 2 : 1, gw = Math.ceil(w / stp) + 1;
      let F = null;
      if (type === 'stropicciata') { F = new Float32Array(gw * (Math.ceil(h / stp) + 1)); for (let j = 0; j * stp < h + stp; j++) for (let i = 0; i < gw; i++) { const u = i * stp / (240 * sc), v = j * stp / (240 * sc), wx = (noise2d(u * 2.3, v * 2.3, p.seed + 2) - .5) * .5, wy = (noise2d(u * 2.3, v * 2.3, p.seed + 4) - .5) * .5; F[j * gw + i] = facet(u + wx, v + wy) * 62 + facet((u + wx) * 2.6, (v + wy) * 2.6) * 11; } }
      const g1 = (type === 'acquerello' ? 7 : 2.6) * sc, g2 = (type === 'acquerello' ? 18 : 9) * sc, amp = type === 'acquerello' ? 1.5 : type === 'stropicciata' || type === 'piegata' ? .55 : 1;
      const folds = [[.5 + (rnd(p.seed) - .5) * .06, 1], [.333 + (rnd(p.seed, 2) - .5) * .05, 0], [.667 + (rnd(p.seed, 3) - .5) * .05, 0]];
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        let z = ((noise2d(x / g1, y / g1, p.seed) - .5) * 1.5 + (noise2d(x / g2, y / g2, p.seed + 8) - .5) * 1.8) * amp;
        if (F) { const gx = x / stp, gy = y / stp, a = gx | 0, b = gy | 0, u = gx - a, v = gy - b, n = b * gw + a; z += (F[n] * (1 - u) + F[n + 1] * u) * (1 - v) + (F[n + gw] * (1 - u) + F[n + gw + 1] * u) * v; }
        else if (type === 'piegata') for (const [f, vert] of folds) { const d = ((vert ? x - w * f : y - h * f)) / k; z += Math.max(0, 60 - Math.abs(d)) * (vert ? .13 : f < .5 ? .1 : -.1); }
        else if (type === 'tela') z += (Math.sin(x / (1.6 * sc) + noise2d(x / (9 * sc), y / (30 * sc)) * 3) * Math.sin(y / (1.6 * sc) + noise2d(x / (30 * sc), y / (9 * sc), 3) * 3)) * 1.6;
        H[i] = z;
      }
      // fibre e pagliuzze
      const fib = new Float32Array(w * h), count = Math.round(p.fibers / 100 * w * h / (k * k) / (type === 'kraft' ? 130 : 260));
      for (let n = 0; n < count; n++) {
        let x = rnd(n, p.seed) * w, y = rnd(n, p.seed + 1) * h, a = rnd(n, p.seed + 2) * 6.283;
        const len = (4 + rnd(n, p.seed + 3) * 16) * sc, tone = (rnd(n, p.seed + 4) < (type === 'kraft' ? .65 : .5) ? -1 : .8) * (14 + rnd(n, p.seed + 5) * 30), bend = (rnd(n, p.seed + 6) - .5) * .25 / sc;
        for (let t = 0; t < len; t++, a += bend) { x += Math.cos(a); y += Math.sin(a); if (x >= 0 && y >= 0 && x < w && y < h) fib[(y | 0) * w + (x | 0)] = tone; }
      }
      const tint = rgb(type === 'kraft' && p.tint === '#f3eee2' ? '#c49a6c' : p.tint), o = img(w, h), D = o.data, S = s.data, rel = p.relief / 100 * (type === 'stropicciata' ? 24 : 34), ink = p.ink / 100;
      for (let y = 0, q = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4, i++) {
        const gx = H[i + (x < w - 1 ? 1 : 0)] - H[i - (x ? 1 : 0)], gy = H[i + (y < h - 1 ? w : 0)] - H[i - (y ? w : 0)];
        const light = -(gx + gy) * rel * .5 + fib[i];
        const hole = ink * Math.max(0, H[i] - (F ? (F[((y / stp) | 0) * gw + ((x / stp) | 0)]) : type === 'piegata' ? H[i] - (noise2d(x / g1, y / g1, p.seed) - .5) : 0));
        for (let c = 0; c < 3; c++) {
          let v = S[q + c] * tint[c] / 255;
          if (ink) v += (tint[c] - v) * Math.min(.8, hole * .9 + ink * .12);   // l'inchiostro non prende nei rilievi
          D[q + c] = v + light;
        }
        D[q + 3] = 255;
      }
      return o;
    } });

  def('fotocopia', { name: 'Fotocopia', group: 'Texture', params: [R('contrast', 'Contrasto', 0, 100, 60, '%'), R('level', 'Scurezza', 0, 100, 50, '%'), R('edges', 'Risalto contorni', 0, 100, 55, '%'), R('toner', 'Grana toner', 0, 100, 45, '%'), R('streaks', 'Righe del rullo', 0, 100, 30, '%'), R('gen', 'Copia di copia', 1, 5, 1), C('ink', 'Toner', '#171514'), C('paper', 'Carta', '#f2f0ea'), R('seed', 'Variante', 1, 50, 12)],
    run(s, p, k) {
      const { w, h } = s, n = w * h;
      let g = gray(s);
      const blurGray = (g, r) => { const o = img(w, h); for (let i = 0; i < n; i++) o.data[i * 4] = o.data[i * 4 + 1] = o.data[i * 4 + 2] = g[i]; const b = boxBlur(o, r).data, out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = b[i * 4]; return out; };
      const slope = 1 + p.contrast / 100 * (p.gen > 1 ? 1.6 : 2.6), mid = 70 + p.level * 1.2, grain = p.toner / 100 * 130, cell = Math.max(1, 1.7 * k);
      for (let gen = 0; gen < p.gen; gen++) {
        const soft = blurGray(g, Math.max(1, Math.round(6 * k))), next = new Float32Array(n);
        for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
          let v = g[i] + (g[i] - soft[i]) * p.edges / 100 * 2.6;
          v = (v - mid) * slope + 128;
          const nz = (noise2d(x / cell, y / cell, p.seed + gen * 7) - .5) * 1.4 + (rnd(x / k | 0, (y / k | 0) + gen) - .5) * .7;
          v += nz * grain * (1 - Math.abs(Math.min(255, Math.max(0, v)) - 128) / 190);
          next[i] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
        g = next;
      }
      const ink = rgb(p.ink), paper = rgb(p.paper), o = img(w, h), D = o.data, st = p.streaks / 100;
      const col = new Float32Array(w);
      for (let x = 0; x < w; x++) { const c = x / (2 * k) | 0; col[x] = (noise2d(x / (90 * k), p.seed) - .5) * 55 * st + (rnd(c, p.seed + 1) < .025 * st ? (rnd(c, p.seed + 2) - .55) * 120 : 0); }
      for (let y = 0, q = 0, i = 0; y < h; y++) {
        const band = (noise2d(y / (60 * k), p.seed + 33) - .5) * 30 * st;
        for (let x = 0; x < w; x++, q += 4, i++) {
          let v = g[i] + col[x] + band;
          if (rnd(x / (2 * k) | 0, (y / (2 * k) | 0) + p.seed) < p.toner * .000016) v -= 190;   // granelli di toner
          const t = v < 0 ? 0 : v > 255 ? 1 : v / 255;
          for (let c = 0; c < 3; c++) D[q + c] = ink[c] + (paper[c] - ink[c]) * t;
          D[q + 3] = 255;
        }
      }
      return o;
    } });

  def('graffi', { name: 'Graffi e polvere', group: 'Texture', params: [R('dust', 'Polvere', 0, 100, 45), R('scratches', 'Graffi', 0, 100, 35), R('hairs', 'Peli', 0, 100, 25), R('size', 'Grandezza', 20, 300, 100, '%'), O('tone', 'Tono', [['misto', 'Chiari e scuri'], ['chiaro', 'Chiari'], ['scuro', 'Scuri']], 'misto'), R('amount', 'Forza', 0, 100, 80, '%'), R('seed', 'Variante', 1, 50, 14)],
    run(s, p, k) {
      const { w, h } = s, o = copy(s), D = o.data, sc = p.size / 100 * k, am = p.amount / 100, area = w * h / (k * k) / 1e6;
      const dot = (x, y, r, v, a) => {                    // disco sfumato
        const x0 = Math.max(0, Math.floor(x - r - 1)), x1 = Math.min(w - 1, Math.ceil(x + r + 1)), y0 = Math.max(0, Math.floor(y - r - 1)), y1 = Math.min(h - 1, Math.ceil(y + r + 1));
        for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const m = Math.min(1, r - Math.hypot(i - x, j - y) + .5) * a; if (m <= 0) continue; const q = (j * w + i) * 4; D[q] += (v - D[q]) * m; D[q + 1] += (v - D[q + 1]) * m; D[q + 2] += (v - D[q + 2]) * m; }
      };
      const tone = r => p.tone === 'chiaro' ? 245 : p.tone === 'scuro' ? 14 : r < .6 ? 245 : 14;
      const count = v => Math.round(v * area);
      for (let n = 0, m = count(p.dust * 14); n < m; n++) {
        const x = rnd(n, p.seed) * w, y = rnd(n, p.seed + 1) * h, big = rnd(n, p.seed + 2), r = (.35 + big ** 6 * 5.5) * sc, v = tone(rnd(n, p.seed + 3));
        dot(x, y, r, v, am * (.45 + rnd(n, p.seed + 4) * .55));
        if (big > .9) for (let t = 0; t < 4; t++) dot(x + (rnd(n, t + 5) - .5) * r * 2.6, y + (rnd(n, t + 9) - .5) * r * 2.6, r * .55, v, am * .7);   // macchia irregolare
      }
      for (let n = 0, m = Math.round(p.scratches * .45); n < m; n++) {
        const long = rnd(n, p.seed + 20) < .25, len = (long ? .5 + rnd(n, p.seed + 21) * .6 : .02 + rnd(n, p.seed + 21) * .14) * h, a = Math.PI / 2 + (rnd(n, p.seed + 22) - .5) * (long ? .05 : 1.4);
        let x = rnd(n, p.seed + 23) * w, y = rnd(n, p.seed + 24) * h - len * .3;
        const v = tone(rnd(n, p.seed + 25) * .75), r = (.2 + rnd(n, p.seed + 26) * .55) * sc;
        for (let t = 0; t < len; t += .7) { const f = t / len; dot(x + Math.cos(a) * t + (noise2d(t / (50 * k), n) - .5) * 4 * k, y + Math.sin(a) * t, r, v, am * Math.sin(Math.PI * f) ** .5 * (.35 + .65 * noise2d(t / (14 * k), n + 50))); }
      }
      for (let n = 0, m = Math.round(p.hairs * .3); n < m; n++) {
        let x = rnd(n, p.seed + 40) * w, y = rnd(n, p.seed + 41) * h, a = rnd(n, p.seed + 42) * 6.283;
        const len = (40 + rnd(n, p.seed + 43) * 130) * sc, v = tone(rnd(n, p.seed + 44) + .2), curl = (rnd(n, p.seed + 45) - .5) * .09;
        for (let t = 0; t < len; t += .8) { a += (curl + (noise2d(t / (16 * sc), n + 9) - .5) * .22) / sc; x += Math.cos(a) * .8; y += Math.sin(a) * .8; dot(x, y, (.3 + .6 * Math.sin(Math.PI * t / len)) * sc, v, am * .8); }
      }
      return o;
    } });

  def('vignetta', { name: 'Vignettatura', group: 'Texture', params: [R('amount', 'Forza', 0, 100, 60, '%'), R('size', 'Apertura', 0, 100, 45, '%'), R('soft', 'Sfumatura', 1, 100, 60, '%'), O('shape', 'Forma', [['ovale', 'Ovale'], ['cerchio', 'Cerchio'], ['rettangolo', 'Rettangolo']], 'ovale'), C('color', 'Colore', '#000000'), ...XY],
    run(s, p) {
      const { w, h } = s, o = copy(s), D = o.data, c = rgb(p.color), cx = w * p.x / 100, cy = h * p.y / 100, r0 = .2 + p.size / 100 * .95, soft = p.soft / 100 * 1.1 + .01, am = p.amount / 100;
      const rx = p.shape === 'cerchio' ? Math.min(w, h) / 2 : w / 2, ry = p.shape === 'cerchio' ? rx : h / 2;
      for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) {
        const u = Math.abs(x + .5 - cx) / rx, v = Math.abs(y + .5 - cy) / ry, d = p.shape === 'rettangolo' ? Math.sqrt(Math.sqrt(u ** 4 + v ** 4)) : Math.sqrt(u * u + v * v);
        const m = smooth(r0 - soft / 2, r0 + soft / 2, d) * am;
        if (m) { const n = (rnd(x, y) - .5) * 1.5; D[q] += (c[0] - D[q]) * m + n; D[q + 1] += (c[1] - D[q + 1]) * m + n; D[q + 2] += (c[2] - D[q + 2]) * m + n; }
      }
      return o;
    } });
}

})((id, fx) => { if (['automi', 'reazione', 'campo'].includes(id)) reg(id, fx); }))(def);
