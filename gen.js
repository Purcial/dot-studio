// Griglie generative: moduli che ruotano, si dividono e cambiano colore secondo regole.
// Il risultato è un normale disegno di Dot Studio (punti sulla griglia), quindi resta modificabile.
window.Gen = api => {
  const { el, chips, slider, openSheet, closeSheet, toast, store, base } = api;
  const FULL = 1.096;                                  // riempie la casella, con un filo di sovrapposizione: niente righine tra vicini
  const svg = d => ({ shape: 'svg', svgPath: d, svgBox: [0, 0, 10], scale: FULL });
  const form = (shape, scale, more) => ({ shape, scale, ...more });
  const ARCS = svg('M2.5 -10A12.5 12.5 0 0 1 -10 2.5L-10 -2.5A7.5 7.5 0 0 0 -2.5 -10ZM-2.5 10A12.5 12.5 0 0 1 10 -2.5L10 2.5A7.5 7.5 0 0 0 2.5 10Z');
  const MODULES = {
    tasselli: [form('quarter', FULL), svg('M-10 -10L10 10L-10 10Z'), form('square', FULL), form('circle', 1)],
    archi: [ARCS, ARCS, form('quarter', FULL)],
    forme: [form('circle', .92), form('ring', .95), form('half', FULL), form('diamond', .92), form('cross', .95)],
    segni: [form('line', 1.05), form('capsule', .95), svg('M-10 6L6 -10L10 -10L10 -6L-6 10L-10 10Z'), form('cross', .8)]
  };
  const PALETTES = {
    nero: ['#F5F4F0', '#141413'], bauhaus: ['#EAE5D9', '#D7402B', '#1F4E9B', '#E9B21E', '#141413'], riso: ['#F5F4F0', '#FF48B0', '#0078BF', '#141413'],
    notte: ['#132238', '#F5F4F0', '#E5A93B', '#5B8DB8'], terra: ['#EAE5D9', '#B5502F', '#2F4A3A', '#D99A2B', '#3A2E2A'], giallo: ['#FFF3B0', '#141413', '#D7402B']
  };
  const DEF = { mod: 'sorpresa', pal: 'sorpresa', rule: 'sorpresa', rot: '90', n: 5, split: 50, empty: 8 };
  const saved = store.get('gen', {});
  let opts = { ...DEF, ...saved.opts }, tiles = Array.isArray(saved.tiles) ? saved.tiles.slice(0, 12) : [], frame = 0;
  const keep = () => store.set('gen', { opts, tiles });
  const newSeed = () => Math.floor(Math.random() * 1e9) + 1;
  const rnd = (seed, a, b, c) => {                     // numero stabile 0..1 per (seme, casella, scopo)
    let h = seed ^ Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(c + 1, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 1911520717);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  };
  const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

  // Fissa le regole di una variante: le voci "sorpresa" le sceglie il suo seme
  function snapshot(seed) {
    const [w, h, paper] = api.sheet(), o = { ...opts, w, h };
    if (o.mod === 'sorpresa') o.mod = pick(Object.keys(MODULES), rnd(seed, 0, 0, 90));
    if (o.pal === 'sorpresa') o.pal = pick(Object.keys(PALETTES), rnd(seed, 0, 0, 91));
    if (o.rule === 'sorpresa') o.rule = pick(['caso', 'specchio', 'fasce', 'centro'], rnd(seed, 0, 0, 92));
    if (o.mod === 'mio') { const b = api.brush(); o.brush = { shape: b.shape, collapse: b.collapse, points: b.points, aspect: b.aspect, svgPath: b.svgPath, svgBox: b.svgBox, scale: Math.min(1.1, b.scale) }; }
    if (o.pal === 'mio') o.colors = [paper, ...new Set([api.brush().color, ...api.recent()])].slice(0, 5);
    return o;
  }

  // Le regole diventano un elenco di punti sulla griglia: caselle a blocchi 3×3, intere o divise in nove
  function compose({ seed, o }) {
    const n = o.n, m = Math.max(2, Math.min(53, Math.round(n * o.h / o.w))), cols = n * 3, rows = m * 3;
    const [paper, ...colors] = o.colors || PALETTES[o.pal] || PALETTES.nero;
    const modules = o.brush ? [o.brush] : MODULES[o.mod] || MODULES.tasselli;
    const mirror = o.rule === 'specchio' || o.rule === 'centro';
    const styles = new Map(), dots = [];
    function add(c, r, x, y, W, H, level, bx, by) {
      const fx = mirror && x > (W - 1) / 2, fy = mirror && y > (H - 1) / 2;
      const a = fx ? W - 1 - x : x, b = fy ? H - 1 - y : y, q = level * 16;
      if (rnd(seed, a, b, q + 2) * 100 < o.empty) return;
      let u = a, v = b;
      if (o.rule === 'fasce') { u = x % 2; v = y; }
      const mod = pick(modules, rnd(seed, u, v, q + 3));
      const ring = Math.floor(Math.max(Math.abs(bx - (n - 1) / 2), Math.abs(by - (m - 1) / 2)));
      const color = o.rule === 'fasce' ? colors[(by + Math.floor(rnd(seed, 0, 0, 93) * colors.length)) % colors.length]
        : o.rule === 'centro' ? colors[ring % colors.length] : pick(colors, rnd(seed, a, b, q + 5));
      let turn = 0;
      const t = rnd(seed, u, v, q + 4);
      if (o.rot === '90') {
        let k = Math.floor(t * 4);
        if (fx) k = (7 - k) % 4;
        if (fy) k = (5 - k) % 4;
        turn = k * 90;
      } else if (o.rot !== 'none') {
        turn = o.rot === '45' ? Math.floor(t * 8) * 45 : Math.round(t * 36) * 10;
        if (fx) turn = -turn;
        if (fy) turn = 180 - turn;
      }
      turn = ((turn % 360) + 360) % 360;
      if (turn > 180) turn -= 360;                       // Disegna accetta da -180 a 180
      const cfg = { ...base, ...mod, scale: +(mod.scale * (level ? 1 : 3)).toFixed(3), rotation: turn, color };
      const key = JSON.stringify(cfg);
      if (!styles.has(key)) styles.set(key, cfg);
      dots.push([c, r, styles.get(key)]);
    }
    for (let by = 0; by < m; by++) for (let bx = 0; bx < n; bx++) {
      const a = mirror ? Math.min(bx, n - 1 - bx) : bx, b = mirror ? Math.min(by, m - 1 - by) : by;
      if (rnd(seed, o.rule === 'fasce' ? bx % 2 : a, b, 1) * 100 < o.split) {
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) add(bx * 3 + i, by * 3 + j, bx * 3 + i, by * 3 + j, cols, rows, 1, bx, by);
      } else add(bx * 3 + 1, by * 3 + 1, bx, by, n, m, 0, bx, by);
    }
    const margin = Math.min(200, Math.round(Math.min(o.w, o.h) * .05));
    const iw = o.w - margin * 2, ih = o.h - margin * 2, side = Math.min(iw / cols, ih / rows);
    return { paper, cols, rows, margin, side, iw, ih, w: o.w, h: o.h, dots };
  }

  function paint(canvas, tile, long) {
    const g = compose(tile), f = long / Math.max(g.w, g.h);
    canvas.width = Math.round(g.w * f); canvas.height = Math.round(g.h * f);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = g.paper; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const paths = new Map();
    for (const [c, r, cfg] of g.dots) {
      let p = paths.get(cfg);
      const size = g.side * .46 * cfg.scale, sq = Math.sqrt(cfg.aspect);
      const own = cfg.shape === 'svg' && cfg.svgPath, [cx, cy, half] = cfg.svgBox || [0, 0, 10];
      if (!p) paths.set(cfg, p = new Path2D(own ? cfg.svgPath : Geo.path(cfg.shape, size, cfg.collapse, cfg.points)));
      ctx.save();
      ctx.scale(f, f); ctx.translate(g.w / 2 + (c - (g.cols - 1) / 2) * g.side, g.h / 2 + (r - (g.rows - 1) / 2) * g.side);
      ctx.rotate(cfg.rotation * Math.PI / 180);
      if (own) { ctx.scale(sq * size / half, size / half / sq); ctx.translate(-cx, -cy); } else ctx.scale(sq, 1 / sq);
      ctx.fillStyle = cfg.color; ctx.fill(p); ctx.restore();
    }
  }

  // Il disegno vero, da aprire in Disegna
  function toDoc(tile) {
    const g = compose(tile), bx = g.iw / (g.cols - 1), by = g.ih / (g.rows - 1), min = Math.min(bx, by);
    return { sheetW: g.w, sheetH: g.h, margin: g.margin, paper: g.paper, cols: g.cols, rows: g.rows, topology: 'ortho', gapX: min / bx, gapY: min / by,
      gridAngle: 0, gridScale: g.side / min, layers: [{ id: 1, name: 'Livello 1', visible: true, opacity: 1, dots: new Map(g.dots.map(([c, r, cfg]) => [c + ',' + r, cfg])) }], activeId: 1 };
  }

  const LOCK = on => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="${on ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V8a4 4 0 0 1 7.5-2'}"/></svg>`;
  const wall = el('div', { id: 'gen-wall' }), pane = el('div', { id: 'gen-pane' });
  const cells = Array.from({ length: 12 }, (_, i) => {
    const canvas = el('canvas', {}), lock = el('button', { class: 'gen-lock', 'aria-label': 'Blocca variante' });
    lock.onclick = () => toggle(i);
    const cell = el('div', { class: 'gen-cell' }, el('button', { class: 'gen-tile', 'aria-label': 'Variante ' + (i + 1), onclick: () => detail(i) }, canvas), lock);
    wall.append(cell);
    return { cell, canvas, lock };
  });
  const root = el('div', { id: 'gen', hidden: true },
    el('div', { id: 'gen-top' },
      el('div', { class: 'env' }, el('button', { onclick: () => close() }, 'Disegna'), el('button', { class: 'on', 'aria-current': 'page' }, 'Genera'), el('button', { onclick: () => { close(); api.toLab(); } }, 'Lab')),
      el('div', { class: 'grow' }),
      el('button', { class: 'btn primary', onclick: () => regenerate() }, 'Rigenera')),
    el('div', { id: 'gen-stage' }, wall), pane);
  document.body.append(root);

  function mark(i) {
    const on = !!tiles[i].lock;
    cells[i].cell.classList.toggle('on', on);
    cells[i].lock.innerHTML = LOCK(on); cells[i].lock.setAttribute('aria-pressed', on);
  }
  function draw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const long = Math.min(520, Math.round((cells[0].cell.clientWidth || 260) * (window.devicePixelRatio || 1)));
      tiles.forEach((t, i) => { paint(cells[i].canvas, t, long); mark(i); });
    });
  }
  // rifà le varianti non bloccate: con semi nuovi, oppure con gli stessi e le regole cambiate
  function refresh(fresh) {
    tiles = Array.from({ length: 12 }, (_, i) => {
      const t = tiles[i];
      if (t?.lock) return t;
      const seed = fresh || !t ? newSeed() : t.seed;
      return { seed, o: snapshot(seed), lock: false };
    });
    keep(); draw();
  }
  function regenerate() {
    if (tiles.every(t => t.lock)) return toast('Sono tutte bloccate');
    refresh(true);
  }
  function toggle(i) { tiles[i].lock = !tiles[i].lock; keep(); mark(i); }
  function set(k, v) { opts[k] = v; refresh(false); }
  function controls() {
    const choice = (title, k, list) => el('div', { class: 'ctl' }, el('span', {}, title), chips(list, opts[k], v => { set(k, v); controls(); }));
    pane.replaceChildren(
      choice('Moduli', 'mod', [['sorpresa', 'Sorpresa'], ['tasselli', 'Tasselli'], ['archi', 'Archi'], ['forme', 'Forme'], ['segni', 'Segni'], ['mio', 'Il mio punto']]),
      choice('Colori', 'pal', [['sorpresa', 'Sorpresa'], ['nero', 'Nero'], ['bauhaus', 'Bauhaus'], ['riso', 'Riso'], ['notte', 'Notte'], ['terra', 'Terra'], ['giallo', 'Giallo'], ['mio', 'I miei']]),
      choice('Regola', 'rule', [['sorpresa', 'Sorpresa'], ['caso', 'A caso'], ['specchio', 'Specchio'], ['fasce', 'Fasce'], ['centro', 'Dal centro']]),
      choice('Rotazione', 'rot', [['90', '90°'], ['45', '45°'], ['free', 'Libera'], ['none', 'Ferma']]),
      slider('Moduli per lato', opts.n, 2, 12, 1, String, v => set('n', v)),
      slider('Divisioni', opts.split, 0, 100, 1, v => v + '%', v => set('split', v)),
      slider('Vuoti', opts.empty, 0, 60, 1, v => v + '%', v => set('empty', v)));
  }
  function detail(i) {
    const t = tiles[i], big = el('canvas', { class: 'gen-big' });
    paint(big, t, 900);
    const open = async then => {
      closeSheet(); close();
      await api.create('Generativo', toDoc(t));
      then?.();
    };
    openSheet('Variante ' + (i + 1), big,
      el('button', { class: 'btn full primary', onclick: () => open() }, 'Apri in Disegna'),
      el('button', { class: 'btn full', onclick: () => open(api.toLab) }, 'Apri nel Lab'),
      el('button', { class: 'btn full', onclick: () => {
        const { mod, pal, rule, rot, n, split, empty } = t.o;
        opts = { mod, pal, rule, rot, n, split, empty }; t.lock = true; closeSheet(); controls(); refresh(true);
      } }, 'Simili a questa'),
      el('button', { class: 'btn full', onclick: () => { toggle(i); closeSheet(); } }, t.lock ? 'Sblocca' : 'Blocca'));
  }
  function open() {
    root.hidden = false; controls();
    const [w, h] = api.sheet();
    if (tiles.length < 12) refresh(false);
    else if (tiles.some(t => !t.lock && (t.o.w !== w || t.o.h !== h))) refresh(false);
    else draw();
  }
  function close() { root.hidden = true; }
  window.addEventListener('resize', () => { if (!root.hidden) draw(); });
  return { open, close, isOpen: () => !root.hidden };
};
