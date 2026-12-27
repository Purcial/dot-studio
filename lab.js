/* Lab: pila di effetti non distruttivi su un'immagine. */
'use strict';
window.Lab = (api) => {
  const { el, chips, slider, deliver, colorSheet, openSheet, closeSheet, toast, store } = api;
  const DEFS = self.FX;
  const make = (type, over = {}) => ({ type, on: true, open: false, opacity: 100, blend: 'normal', mask: null, p: { ...Object.fromEntries(DEFS[type].params.map(d => [d.k, d.def])), ...over } });
  const PRESETS = {
    'Giornale': () => [make('regola', { contrast: 25 }), make('retino', { size: 9 })],
    'Mac 1984': () => [make('dither', { size: 3 })],
    'Riso': () => [make('regola', { contrast: 20 }), make('dither', { mode: 'palette', pal: 'riso', algo: 'bayer4', size: 4 }), make('grana', { amount: 18 })],
    'Terminale': () => [make('ascii', { ink: '#7dff8a', paper: '#07120a' })],
    'Colata': () => [make('sort'), make('canali', { offset: 6 })],
    'Poster 70': () => [make('posterizza', { levels: 5 }), make('duotono'), make('grana')],
    'Segnale rotto': () => [make('fette'), make('canali', { offset: 16 }), make('scanline')],
    'Incisione': () => [make('regola', { contrast: 20 }), make('disturbo', { amount: 8, size: 60 }), make('retino', { shape: 'linee', size: 9, angle: 20 })]
  };

  // effetti uniti: le pile e i preset salvati prima passano al nuovo effetto con gli stessi valori
  const MOVED = {
    tonalita: p => ['tinta', { ...p, hue: -p.hue || 0 }],   // il vecchio effetto ruotava la tinta al contrario
    curve: p => ['livelli', p],
    livelli: p => ['livelli', p.sh === undefined ? p : { ...p, p1: Math.round(25 + p.sh / 5), p2: Math.round(50 + p.md / 5), p3: Math.round(75 + p.hi / 5) }],
    mappagradiente: p => {
      const [dark, mid, light, c4, c5, c6] = [p.s1, p.s2, p.s3, p.s4, p.s5, p.s6], map = p.preset === 'mio' ? 'mia' : p.preset === 'termico' ? 'termica' : p.preset;
      return ['duotono', { map, n: p.n, dark, mid, light, c4, c5, c6, rev: p.invert, hard: p.hard, cycles: p.cycles, amount: p.mix, pos: Math.max(10, Math.min(90, Math.round(100 * .5 ** (2 ** (p.shift / 100))))) }];
    },
    pianeta: p => ['polare', { ...p, mode: p.type }]
  };
  const moved = f => { if (!MOVED[f?.type]) return f; const [type, p] = MOVED[f.type](f.p || {}); return { ...f, type, p }; };
  const clean = list => (Array.isArray(list) ? list : []).map(moved).filter(f => DEFS[f?.type]).map(f => ({ ...make(f.type, f.p), on: f.on !== false, opacity: f.opacity ?? 100, blend: f.blend || 'normal', mask: f.mask || null }));
  const pack = f => ({ type: f.type, on: f.on, p: f.p, opacity: f.opacity, blend: f.blend, mask: f.mask });
  const BLENDS = [['normal', 'Normale'], ['multiply', 'Moltiplica'], ['screen', 'Schermo'], ['overlay', 'Sovrapponi'], ['soft', 'Luce soffusa'], ['darken', 'Scurisci'], ['lighten', 'Schiarisci'], ['add', 'Aggiungi'], ['difference', 'Differenza']];
  let stack = clean(store.get('lab', null)); if (!stack.length) stack = PRESETS.Giornale();
  let mine = store.get('labPresets', []), undoStack = [];
  let source = null, shown = null, worker = null, busy = false, again = false, jobId = 0, waiting = new Map(), before = false, atlasSent = new Set();

  const view = el('canvas'), stage = el('div', { id: 'lab-stage' }, view), pane = el('div', { id: 'lab-pane' }), status = el('span', { id: 'lab-status' });
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadFile(f); } });
  const compare = el('button', { class: 'btn', id: 'lab-compare' }, 'Prima');
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) compare.addEventListener(ev, () => { before = false; paint(); });
  compare.addEventListener('pointerdown', () => { before = true; paint(); });
  const root = el('div', { id: 'lab', hidden: true },
    el('header', { id: 'lab-top' },
      el('div', { class: 'env' }, el('button', { onclick: close }, 'Disegna'), el('button', { onclick: () => { close(); api.gen(); } }, 'Genera'), el('button', { class: 'on', 'aria-current': 'page' }, 'Lab')),
      el('button', { class: 'btn', onclick: () => file.click() }, 'Foto'),
      el('button', { class: 'btn', onclick: () => useDrawing() }, 'Dal disegno'),
      el('div', { class: 'grow' }, status), compare,
      el('button', { class: 'btn', onclick: exportSheet }, 'Esporta'),
      el('button', { class: 'btn primary', onclick: applySheet }, 'Usa in Disegna')),
    stage, pane, file);
  document.body.append(root);

  function fresh() {
    worker?.terminate(); waiting.clear(); atlasSent.clear(); busy = false;
    worker = new Worker('fx.js');
    worker.onmessage = e => { const done = waiting.get(e.data.id); waiting.delete(e.data.id); done?.(e.data); };
    worker.onerror = () => { busy = false; status.textContent = 'Effetti non disponibili'; };
  }
  const canvasOf = (img, long) => {
    const s = long / Math.max(img.width, img.height), c = el('canvas', { width: Math.max(1, Math.round(img.width * s)), height: Math.max(1, Math.round(img.height * s)) }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  };
  const pixels = c => ({ w: c.width, h: c.height, data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data });
  function atlas(text) {                       // caratteri disegnati qui, usati dal worker
    const chars = [...text], n = chars.length, aw = 24, ah = 38, c = el('canvas', { width: aw * n, height: ah }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.font = '600 34px ui-monospace, Menlo, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    chars.forEach((ch, i) => { x.save(); x.beginPath(); x.rect(i * aw, 0, aw, ah); x.clip(); x.fillText(ch, i * aw + aw / 2, ah / 2 + 1); x.restore(); });
    const d = x.getImageData(0, 0, c.width, c.height).data, alpha = new Uint8ClampedArray(c.width * ah);
    for (let i = 0; i < alpha.length; i++) alpha[i] = d[i * 4 + 3];
    return { n, aw, ah, alpha };
  }
  const payload = () => stack.map(pack);
  /* ---------- Maschere: tratti salvati in coordinate relative al lato lungo, ridisegnati alla misura che serve ---------- */
  function maskCanvas(mask, w, h) {
    const c = el('canvas', { width: w, height: h }), x = c.getContext('2d'), long = Math.max(w, h);
    x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
    if (mask.strokes[0]?.erase) x.fillRect(0, 0, w, h);
    for (const s of mask.strokes) drawStroke(x, s, long);
    if (mask.invert) { x.globalCompositeOperation = 'source-out'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
    return c;
  }
  function drawStroke(x, s, long, from = 0) {
    x.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    const P = s.pts;
    for (let i = from; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[i];
      x.lineWidth = Math.max(1, s.size * long * (.25 + .75 * b[2]));
      x.beginPath(); x.moveTo(a[0] * long, a[1] * long); x.lineTo(b[0] * long + .01, b[1] * long); x.stroke();
    }
    x.globalCompositeOperation = 'source-over';
  }
  const hasMask = f => !!f.mask?.strokes.length;
  function masksFor(w, h) {
    return stack.map(f => {
      if (!f.on || !hasMask(f)) return null;
      const d = maskCanvas(f.mask, w, h).getContext('2d').getImageData(0, 0, w, h).data, a = new Uint8ClampedArray(w * h);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
      return a;
    });
  }
  let from = 'demo', photo = '', input = '', small = null, owner = null, fullMs = 0, dragging = false;
  // ciò che serve per ritrovare il Lab di questo disegno
  function remember() {
    if (from === 'demo') return;
    if (from === 'photo') input = '';
    api.remember({ stack: stack.map(pack), from, photo: from === 'photo' ? photo : '', input: from === 'drawing' ? input : '' });
  }
  function job(w, size, extra = {}) {
    const atlases = {};
    for (const f of stack) { const t = DEFS[f.type].atlas?.(f.p); if (t && !atlasSent.has(t)) { atlases[t] = atlas(t); atlasSent.add(t); } }
    const id = ++jobId;
    return new Promise(res => { waiting.set(id, res); w.postMessage({ id, stack: payload(), masks: masksFor(size.width, size.height), atlases, ...extra }); });
  }
  async function run() {
    if (!dragging) { store.set('lab', stack.map(pack)); remember(); }
    if (!source) return;
    if (busy) { again = true; return; }
    busy = true; status.textContent = '…';
    const w = worker;
    // prima una bozza a metà misura se il calcolo pieno è lento (e sempre mentre si trascina)
    if (dragging || fullMs > 250) {
      const d = await job(w, small, { q: 'small' });
      if (w !== worker) return;
      if (!d.error) { shown = new ImageData(d.data, d.w, d.h); paint(); }
    }
    if (!dragging && !again) {
      const t = performance.now(), r = await job(w, source.preview);
      if (w !== worker) return;
      fullMs = performance.now() - t;
      if (r.error) status.textContent = 'Errore: ' + r.error;
      else { shown = new ImageData(r.data, r.w, r.h); status.textContent = ''; paint(); }
    } else status.textContent = '';
    busy = false;
    if (again) { again = false; run(); }
  }
  function paint() {
    const img = before ? source?.preview : shown;
    if (!img) return;
    if (view.width !== img.width || view.height !== img.height) { view.width = img.width; view.height = img.height; }
    const x = view.getContext('2d');
    if (before) return x.drawImage(img, 0, 0);
    x.putImageData(img, 0, 0);
    if (painting?.mask?.strokes.length) {           // velo colorato dove l'effetto agisce
      const tint = maskCanvas(painting.mask, view.width, view.height), t = tint.getContext('2d');
      t.globalCompositeOperation = 'source-in'; t.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent'); t.fillRect(0, 0, tint.width, tint.height);
      x.globalAlpha = .35; x.drawImage(tint, 0, 0); x.globalAlpha = 1;
    }
  }

  /* ---------- Dipingere la maschera con Pencil o dito ---------- */
  let painting = null, erasing = false, brush = .08, live = null, penSeen = false;
  const point = e => { const r = view.getBoundingClientRect(), long = Math.max(r.width, r.height), n = v => Math.round(v * 1e4) / 1e4;
    return [n((e.clientX - r.left) / long), n((e.clientY - r.top) / long), n(e.pointerType === 'pen' ? Math.max(.05, e.pressure) : 1)]; };
  view.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') penSeen = true;
    if (!painting || live || (penSeen && e.pointerType === 'touch')) return;
    e.preventDefault(); view.setPointerCapture(e.pointerId); push();
    live = { id: e.pointerId, stroke: { size: brush, erase: erasing, pts: [point(e)] } };
    painting.mask ||= { invert: false, strokes: [] };
    painting.mask.strokes.push(live.stroke); paint();
  });
  let frame = 0;
  view.addEventListener('pointermove', e => {
    if (!live || e.pointerId !== live.id) return;
    for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) live.stroke.pts.push(point(c));
    frame ||= requestAnimationFrame(() => { frame = 0; paint(); });
  });
  for (const ev of ['pointerup', 'pointercancel']) view.addEventListener(ev, e => { if (live && e.pointerId === live.id) { live = null; render(); run(); } });
  function maskMode(f) { painting = f; live = null; erasing = false; view.classList.toggle('painting', !!f); render(); paint(); }
  function maskPane(f) {
    return [
      el('div', { class: 'fx-acts' }, el('button', { class: 'btn primary', onclick: () => maskMode(null) }, 'Fatto')),
      el('div', { class: 'ctl' }, el('span', {}, 'Maschera: ' + DEFS[f.type].name), chips([[false, 'Pennello'], [true, 'Gomma']], erasing, v => { erasing = v; render(); })),
      slider('Punta', Math.round(brush * 100), 1, 40, 1, v => v + '%', v => { brush = v / 100; }),
      el('div', { class: 'fx-acts' },
        el('button', { class: 'btn' + (f.mask?.invert ? ' on' : ''), disabled: !hasMask(f), onclick: () => change(() => f.mask.invert = !f.mask.invert) }, 'Inverti'),
        el('button', { class: 'btn', disabled: !hasMask(f), onclick: () => change(() => f.mask = null) }, 'Cancella maschera'),
        el('button', { class: 'btn', disabled: !undoStack.length, onclick: undo }, 'Annulla'))];
  }
  function undo() {
    const i = painting ? stack.indexOf(painting) : -1;
    stack = JSON.parse(undoStack.pop());
    if (painting) { painting = stack[i]?.type === painting.type ? stack[i] : null; view.classList.toggle('painting', !!painting); }
    render(); run(); paint();
  }
  function setSource(img) {
    const full = canvasOf(img, Math.min(4096, Math.max(1600, Math.max(img.width, img.height))));
    const preview = canvasOf(full, Math.min(1000, Math.max(full.width, full.height)));
    source = { full, preview };
    small = canvasOf(preview, Math.max(1, Math.round(Math.max(preview.width, preview.height) / 2)));
    fresh(); worker.postMessage({ source: pixels(preview) }); worker.postMessage({ source: pixels(small), q: 'small' }); shown = null; fullMs = 0; run();
  }
  function useDrawing() { const c = api.artwork(); from = 'drawing'; input = c.toDataURL('image/png'); photo = ''; setSource(c); }
  function loadFile(f) {
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const c = canvasOf(img, Math.min(2048, Math.max(img.width, img.height)));
      from = 'photo'; photo = c.toDataURL('image/jpeg', .92);
      setSource(img); URL.revokeObjectURL(url);
    };
    img.onerror = () => toast('Immagine non leggibile');
    img.src = url;
  }
  function demo() {                          // immagine di prova, finché non carichi la tua
    const c = el('canvas', { width: 1200, height: 1500 }), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 1500); g.addColorStop(0, '#e9e4d8'); g.addColorStop(1, '#3b3f55'); x.fillStyle = g; x.fillRect(0, 0, 1200, 1500);
    const ball = (X, Y, r, a, b) => { const s = x.createRadialGradient(X - r / 3, Y - r / 3, r / 10, X, Y, r); s.addColorStop(0, a); s.addColorStop(1, b); x.fillStyle = s; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
    ball(600, 640, 420, '#ffd9a0', '#7a1f1a'); ball(360, 1100, 200, '#bfe3ff', '#12243f'); ball(900, 1180, 130, '#fff', '#444');
    x.fillStyle = '#141413'; x.font = '800 200px system-ui'; x.textAlign = 'center'; x.fillText('PROVA', 600, 230);
    return c;
  }

  const push = () => { undoStack.push(JSON.stringify(stack)); if (undoStack.length > 40) undoStack.shift(); };
  const change = fn => { push(); fn(); render(); run(); };
  let sliding = false;
  const live_ = set => { if (!sliding) { push(); sliding = true; } set(); dragging = true; run(); };
  const settle = () => { sliding = false; dragging = false; run(); };
  function control(f, d) {
    if (d.t === 'r') return slider(d.label, f.p[d.k], d.min, d.max, 1, v => v + d.unit,
      v => live_(() => f.p[d.k] = +v), settle);
    if (d.t === 'o') return el('label', { class: 'ctl' }, el('span', {}, d.label), d.options.length > 8
      ? el('select', { onchange: e => change(() => f.p[d.k] = d.options[e.target.selectedIndex][0]) }, d.options.map(([v, l]) => el('option', { selected: v === f.p[d.k] }, l)))
      : chips(d.options, f.p[d.k], v => change(() => f.p[d.k] = v)));
    return el('button', { class: 'row', onclick: () => colorSheet(d.label, f.p[d.k], hex => change(() => f.p[d.k] = hex)) }, el('span', {}, d.label), el('i', { class: 'dotc', style: 'background:' + f.p[d.k] }));
  }
  const picker = (label, options, value, done) => el('button', { class: 'row', onclick: () => openSheet(label, chips(options, value, v => { closeSheet(); done(v); })) },
    el('span', {}, label), el('span', { class: 'val' }, (options.find(o => o[0] === value)?.[1] ?? '') + ' ›'));
  const visible = (f, d) => !d.show || d.show(f.p);
  const control2 = (f, label, key) => slider(label, f[key], 0, 100, 1, v => v + '%',
    v => live_(() => f[key] = +v), settle);
  function card(f, i) {
    const move = to => change(() => stack.splice(to, 0, stack.splice(i, 1)[0]));
    return el('div', { class: 'fx' + (f.open ? ' open' : '') },
      el('div', { class: 'fx-head' },
        el('button', { class: 'fx-name', onclick: () => { const open = !f.open; stack.forEach(g => g.open = false); f.open = open; render(); } }, DEFS[f.type].name),
        el('button', { class: 'sw', role: 'switch', 'aria-checked': String(f.on), 'aria-label': DEFS[f.type].name, onclick: () => change(() => f.on = !f.on) })),
      f.open && el('div', { class: 'fx-body' },
        el('button', { class: 'row mask-row', onclick: () => maskMode(f) }, el('span', {}, 'Maschera'), el('span', { class: 'val' }, hasMask(f) ? 'Modifica ›' : 'Dipingi dove agisce ›')),
        DEFS[f.type].params.filter(d => visible(f, d)).map(d => control(f, d)),
        control2(f, 'Opacità', 'opacity'),
        picker('Fusione', BLENDS, f.blend, v => change(() => f.blend = v)),
        el('div', { class: 'fx-acts' },
          el('button', { class: 'btn', disabled: i === 0, onclick: () => move(i - 1) }, '↑'),
          el('button', { class: 'btn', disabled: i === stack.length - 1, onclick: () => move(i + 1) }, '↓'),
          el('button', { class: 'btn', onclick: () => change(() => stack.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(f)), open: false })) }, 'Duplica'),
          el('button', { class: 'btn danger', onclick: () => change(() => stack.splice(i, 1)) }, 'Elimina'))));
  }
  function addSheet() {
    const order = ['Base', 'Colore', 'Dithering', 'Retini', 'Stampa', 'Forme', 'Caratteri', 'Glitch', 'Distorsioni', 'Texture'];
    const all = Object.values(DEFS).map(d => d.group), groups = [...new Set([...order.filter(g => all.includes(g)), ...all])];
    const add = k => { closeSheet(); change(() => { stack.forEach(f => f.open = false); stack.push({ ...make(k), open: true }); }); };
    const list = el('div', { id: 'fx-list' });
    const fill = q => list.replaceChildren(...groups.map(g => {
      const found = Object.entries(DEFS).filter(([, d]) => d.group === g && (d.name + ' ' + g).toLowerCase().includes(q));
      return found.length > 0 && el('div', { class: 'ctl' }, el('span', {}, g), chips(found.map(([k, d]) => [k, d.name]), null, add));
    }).filter(Boolean));
    fill('');
    openSheet('Aggiungi effetto', el('input', { type: 'text', placeholder: 'Cerca…', 'aria-label': 'Cerca effetto', oninput: e => fill(e.target.value.trim().toLowerCase()) }), list);
  }
  function random() {
    const pick = a => a[Math.random() * a.length | 0];
    const vary = type => { const f = make(type); for (const d of DEFS[type].params) { if (d.t === 'r' && !['x', 'y', 'bias', 'gamma', 'bright'].includes(d.k)) f.p[d.k] = Math.round(d.def + (Math.random() - .5) * (d.max - d.min) * .35), f.p[d.k] = Math.max(d.min, Math.min(d.max, f.p[d.k])); if (d.t === 'o' && d.k !== 'invert') f.p[d.k] = pick(d.options)[0]; } return f; };
    const by = g => Object.keys(DEFS).filter(k => DEFS[k].group === g);
    change(() => { stack = [vary('regola'), ...(Math.random() < .6 ? [vary(pick([...by('Distorsioni'), ...by('Glitch')]))] : []), vary(pick([...by('Retini'), ...by('Dithering'), ...by('Forme')])), ...(Math.random() < .4 ? [vary(pick(['grana', 'bagliore', 'canali']))] : [])]; });
  }
  function render() {
    const top = pane.scrollTop;
    if (painting && !stack.includes(painting)) { painting = null; view.classList.remove('painting'); }
    if (painting) return pane.replaceChildren(...maskPane(painting));
    pane.replaceChildren(
      el('div', { class: 'ctl presets' }, el('span', {}, 'Preset'), chips([...Object.keys(PRESETS).map(n => [n, n]), ...mine.map((m, i) => [i, m.name])], null,
        v => change(() => stack = typeof v === 'number' ? clean(mine[v].stack) : PRESETS[v]()))),
      el('div', { class: 'fx-acts' },
        el('button', { class: 'btn', onclick: random }, 'A caso'),
        el('button', { class: 'btn', disabled: !undoStack.length, onclick: undo }, 'Annulla'),
        el('button', { class: 'btn', onclick: () => { mine = [...mine, { name: 'Mio ' + (mine.length + 1), stack: stack.map(f => JSON.parse(JSON.stringify({ ...pack(f), mask: null }))) }].slice(-12); store.set('labPresets', mine); render(); toast('Preset salvato'); } }, 'Salva'),
        mine.length > 0 && el('button', { class: 'btn', onclick: () => { mine = mine.slice(0, -1); store.set('labPresets', mine); render(); } }, 'Togli ultimo')),
      ...stack.map(card),
      el('button', { class: 'btn full primary', onclick: addSheet }, '+ Effetto'));
    pane.scrollTop = top;
  }
  async function compute(size) {
    const c = canvasOf(source.full, size), w = new Worker('fx.js'), kept = atlasSent; atlasSent = new Set();
    w.onmessage = e => waiting.get(e.data.id)?.(e.data);
    w.postMessage({ source: pixels(c) });
    const p = job(w, c), id = jobId; atlasSent = kept;
    const r = await p; waiting.delete(id); w.terminate();
    if (r.error) { toast('Errore: ' + r.error); return null; }
    c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(new ImageData(r.data, r.w, r.h), 0, 0);
    return c;
  }
  function exportSheet() {
    if (!source) return;
    const long = Math.max(source.full.width, source.full.height);
    const go = async (size, then) => { closeSheet(); toast('Preparo…'); const c = await compute(size); if (c) then(c); };
    const png = size => go(size, c => c.toBlob(b => b ? deliver(b, 'lab-' + c.width + 'x' + c.height + '.png') : toast('Immagine troppo grande'), 'image/png'));
    const last = stack.filter(f => f.on).at(-1);
    const vector = last && DEFS[last.type].svg && last.opacity === 100 && last.blend === 'normal' && !hasMask(last);
    const svg = async () => {
      closeSheet(); toast('Preparo…');
      const r = await job(worker, source.preview, { svg: true });
      if (r.error) return toast('Errore: ' + r.error);
      deliver(new Blob([r.svg], { type: 'image/svg+xml' }), 'lab-' + r.w + 'x' + r.h + '.svg');
    };
    openSheet('Esporta',
      el('div', { class: 'ctl' }, el('span', {}, 'PNG, lato lungo'), chips([...new Set([1080, 2048, long, 4096])].sort((a, b) => a - b).map(v => [v, v + ' px']), null, png)),
      vector && el('button', { class: 'btn full', onclick: svg }, 'SVG vettoriale'),
      el('button', { class: 'btn full', onclick: () => go(Math.min(1600, long), c => { close(); api.underlay(c.toDataURL('image/png')); }) }, 'Usa come ricalco nel disegno'));
  }
  function applySheet() {
    if (!source) return;
    const go = async newWork => {
      closeSheet(); toast('Preparo…');
      const c = await compute(Math.min(2048, Math.max(source.full.width, source.full.height)));
      if (!c) return;
      remember(); close(); await api.apply(c, newWork);
    };
    openSheet('Usa in Disegna',
      el('button', { class: 'btn full primary', onclick: () => go(false) }, 'Sfondo di questo disegno'),
      el('button', { class: 'btn full', onclick: () => go(true) }, 'Nuova tavola'));
  }
  function open() {
    root.hidden = false;
    const st = api.state(), id = api.workId();
    if (id !== owner) {                          // altro disegno: la sua pila e la sua immagine
      owner = id; undoStack = []; painting = null; view.classList.remove('painting'); source = null; shown = null; from = 'demo'; photo = input = '';
      if (st) { stack = clean(st.stack); from = st.from; photo = st.photo || ''; }
    }
    render();
    if (from === 'drawing' || (from === 'demo' && api.hasDrawing())) {
      const c = api.artwork(), now = c.toDataURL('image/png');
      if (!source || now !== input) { from = 'drawing'; input = now; setSource(c); } else run();
    } else if (!source) {
      if (from === 'photo' && photo) { const img = new Image(); img.onload = () => setSource(img); img.src = photo; }
      else { from = 'demo'; setSource(demo()); }
    } else run();
  }
  function close() { painting = null; view.classList.remove('painting'); root.hidden = true; }
  window.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (f && !root.hidden) loadFile(f); });
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f?.type.startsWith('image/')) loadFile(f); });
  return { open, close, isOpen: () => !root.hidden };
};
