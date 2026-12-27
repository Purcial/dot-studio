// Un solo motore di forme: lo stesso tracciato serve a schermo, PNG e SVG.
const Geo = (() => {
  const n = v => +v.toFixed(2);
  const poly = pts => 'M' + pts.map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z';
  const circle = (r, sweep = 1, cx = 0, cy = 0) =>
    `M${n(cx + r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 ${sweep} ${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 ${sweep} ${n(cx + r)} ${n(cy)}Z`;
  const rrect = (w, h, r) => {
    const x = w / 2, y = h / 2, a = `A${n(r)} ${n(r)} 0 0 1 `;
    return `M${n(-x + r)} ${n(-y)}L${n(x - r)} ${n(-y)}${a}${n(x)} ${n(-y + r)}L${n(x)} ${n(y - r)}${a}${n(x - r)} ${n(y)}L${n(-x + r)} ${n(y)}${a}${n(-x)} ${n(y - r)}L${n(-x)} ${n(-y + r)}${a}${n(-x + r)} ${n(-y)}Z`;
  };
  const ngon = (k, r, inner, start = -Math.PI / 2) => {
    const pts = [], m = inner ? k * 2 : k;
    for (let i = 0; i < m; i++) {
      const a = start + i * Math.PI * 2 / m, rr = inner && i % 2 ? r * inner : r;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    return poly(pts);
  };
  const SHAPES = ['circle', 'squircle', 'square', 'diamond', 'triangle', 'hexagon', 'star', 'cross', 'ring', 'capsule', 'quarter', 'half', 'heart', 'line', 'svg'];

  // Deformazione a stella / poligono (cerchio, squircle, rombo)
  const pinched = (r, collapse, k) => {
    const pts = [], steps = k * 16;
    for (let i = 0; i < steps; i++) {
      const a = i / steps * Math.PI * 2, w = Math.cos(k * a);
      const m = collapse < 0 ? r * (1 + collapse * .45 * (1 - w)) : r * (1 + collapse * .25 * w);
      pts.push([Math.cos(a) * m, Math.sin(a) * m]);
    }
    return poly(pts);
  };

  function path(shape, r, collapse, k) {
    if (Math.abs(collapse) > 2 && ['circle', 'squircle', 'diamond'].includes(shape)) return pinched(r, collapse / 100, k);
    switch (shape) {
      case 'squircle': return rrect(r * 2, r * 2, r * .52);
      case 'square': return poly([[-r, -r], [r, -r], [r, r], [-r, r]]);
      case 'diamond': return ngon(4, r * 1.15);
      case 'triangle': return ngon(3, r * 1.2);
      case 'hexagon': return ngon(6, r * 1.05);
      case 'star': return ngon(Math.max(3, k), r * 1.2, Math.min(.85, Math.max(.15, .46 + collapse / 250)));
      case 'cross': { const a = r * .36; return poly([[-a, -r], [a, -r], [a, -a], [r, -a], [r, a], [a, a], [a, r], [-a, r], [-a, a], [-r, a], [-r, -a], [-a, -a]]); }
      case 'ring': return circle(r) + circle(r * .66, 0);
      case 'capsule': return rrect(r * 2.1, r * .95, r * .475);
      case 'quarter': return `M${n(-r)} ${n(-r)}A${n(2 * r)} ${n(2 * r)} 0 0 1 ${n(r)} ${n(r)}L${n(-r)} ${n(r)}Z`;
      case 'half': return `M${n(-r)} ${n(r / 2)}A${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(r / 2)}Z`;
      case 'heart': return `M0 ${n(r)}C${n(-r * 1.6)} ${n(-r * .1)} ${n(-r * .8)} ${n(-r * 1.3)} 0 ${n(-r * .45)}C${n(r * .8)} ${n(-r * 1.3)} ${n(r * 1.6)} ${n(-r * .1)} 0 ${n(r)}Z`;
      case 'line': return rrect(r * 2.4, r * .4, r * .2);
      default: return circle(r);
    }
  }

  // Ponte "liquido" tra due punti (metaball vettoriale)
  function bridge(a, b, r1, r2, amount, step) {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (!r1 || !r2 || d <= Math.abs(r1 - r2) || d > r1 + r2 + amount * step * .9) return null;
    let u1 = 0, u2 = 0;
    if (d < r1 + r2) {
      u1 = Math.acos((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d));
      u2 = Math.acos((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d));
    }
    const ang = Math.atan2(b.y - a.y, b.x - a.x), spread = Math.acos((r1 - r2) / d), v = .25 + amount * .35;
    const a1 = ang + u1 + (spread - u1) * v, a2 = ang - u1 - (spread - u1) * v;
    const a3 = ang + Math.PI - u2 - (Math.PI - u2 - spread) * v, a4 = ang - Math.PI + u2 + (Math.PI - u2 - spread) * v;
    const pt = (c, an, r) => [c.x + Math.cos(an) * r, c.y + Math.sin(an) * r];
    const p1 = pt(a, a1, r1), p2 = pt(a, a2, r1), p3 = pt(b, a3, r2), p4 = pt(b, a4, r2);
    const k = Math.min(v * 2.4, Math.hypot(p1[0] - p3[0], p1[1] - p3[1]) / (r1 + r2)) * Math.min(1, d * 2 / (r1 + r2));
    const h1 = pt({ x: p1[0], y: p1[1] }, a1 - Math.PI / 2, r1 * k), h2 = pt({ x: p2[0], y: p2[1] }, a2 + Math.PI / 2, r1 * k);
    const h3 = pt({ x: p3[0], y: p3[1] }, a3 + Math.PI / 2, r2 * k), h4 = pt({ x: p4[0], y: p4[1] }, a4 - Math.PI / 2, r2 * k);
    const s = p => n(p[0]) + ' ' + n(p[1]);
    return `M${s(p1)}C${s(h1)} ${s(h3)} ${s(p3)}L${s(p4)}C${s(h4)} ${s(h2)} ${s(p2)}Z`;
  }

  // Font 5x7 per il testo a punti
  const F = {};
  ('A:0E11111F111111 B:1E11111E11111E C:0E11101010110E D:1E11111111111E E:1F10101E10101F F:1F10101E101010 G:0E11101713110F ' +
   'H:1111111F111111 I:0E04040404040E J:0702020202120C K:11121418141211 L:1010101010101F M:111B1515111111 N:11111915131111 ' +
   'O:0E11111111110E P:1E11111E101010 Q:0E11111115120D R:1E11111E141211 S:0F10100E01011E T:1F040404040404 U:1111111111110E ' +
   'V:11111111110A04 W:1111111515150A X:11110A040A1111 Y:1111110A040404 Z:1F01020408101F 0:0E11131519110E 1:040C040404040E ' +
   '2:0E11010204081F 3:1F02040201110E 4:02060A121F0202 5:1F101E0101110E 6:0608101E11110E 7:1F010204080808 8:0E11110E11110E ' +
   '9:0E11110F01020C .:00000000000C0C ,:000000000C0408 !:04040404040004 ?:0E110102040004 -:0000001F000000 +:0004041F040400 ' +
   "':04040800000000 ::000C0C000C0C00 /:00010204081000 &:0C12140815120D #:0A0A1F0A1F0A0A <3:000A1F1F0E0400")
    .split(' ').forEach(t => { const i = t.lastIndexOf(':'), key = t.slice(0, i), h = t.slice(i + 1); F[key === '<3' ? '♥' : key] = h.match(/../g).map(x => parseInt(x, 16)); });

  function text(str) {
    const cells = []; let x = 0, y = 0, w = 0;
    for (const raw of str) {
      if (raw === '\n') { x = 0; y += 9; continue; }
      const base = raw.normalize('NFD'), ch = base[0].toUpperCase(), g = F[ch];
      if (g) {
        g.forEach((bits, r) => { for (let c = 0; c < 5; c++) if (bits & (16 >> c)) cells.push([x + c, y + r]); });
        if (base.length > 1) cells.push([x + (base.charCodeAt(1) === 0x300 ? 1 : 3), y - 2]);
      }
      x += raw === ' ' ? 4 : 6; w = Math.max(w, x);
    }
    const top = Math.min(0, ...cells.map(c => c[1]));
    return cells.map(c => [c[0], c[1] - top]);
  }
  return { SHAPES, path, circle, bridge, text };
})();
