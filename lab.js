/* Lab: pila di effetti non distruttivi su un'immagine. */
'use strict';
window.Lab = (api) => {
  const { el, chips, slider, deliver, colorSheet, openSheet, closeSheet, toast, store } = api;
  const DEFS = self.FX;
  const make = (type, over = {}) => ({ type, on: true, open: false, p: { ...Object.fromEntries(DEFS[type].params.map(d => [d.k, d.def])), ...over } });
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

  const clean = list => (Array.isArray(list) ? list : []).filter(f => DEFS[f?.type]).map(f => ({ ...make(f.type, f.p), on: f.on !== false }));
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
      el('button', { class: 'btn', onclick: close }, '‹ Disegno'),
      el('button', { class: 'btn', onclick: () => file.click() }, 'Foto'),
      el('button', { class: 'btn', onclick: () => setSource(api.artwork()) }, 'Dal disegno'),
      el('div', { class: 'grow' }, status), compare,
      el('button', { class: 'btn primary', onclick: exportSheet }, 'Esporta')),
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
  const payload = () => stack.map(f => ({ type: f.type, on: f.on, p: f.p }));
  function job(w) {
    const atlases = {};
    for (const f of stack) { const t = DEFS[f.type].atlas?.(f.p); if (t && !atlasSent.has(t)) { atlases[t] = atlas(t); atlasSent.add(t); } }
    const id = ++jobId;
    return new Promise(res => { waiting.set(id, res); w.postMessage({ id, stack: payload(), atlases }); });
  }
  async function run() {
    store.set('lab', stack.map(({ type, on, p }) => ({ type, on, p })));
    if (!source) return;
    if (busy) { again = true; return; }
    busy = true; status.textContent = '…';
    const r = await job(worker);
    busy = false;
    if (r.error) status.textContent = 'Errore: ' + r.error;
    else { shown = new ImageData(r.data, r.w, r.h); status.textContent = ''; paint(); }
    if (again) { again = false; run(); }
  }
  function paint() {
    const img = before ? source?.preview : shown;
    if (!img) return;
    view.width = img.width; view.height = img.height;
    if (before) view.getContext('2d').drawImage(img, 0, 0); else view.getContext('2d').putImageData(img, 0, 0);
  }
  function setSource(img) {
    const full = canvasOf(img, Math.min(4096, Math.max(1600, Math.max(img.width, img.height))));
    const preview = canvasOf(full, Math.min(1000, Math.max(full.width, full.height)));
    source = { full, preview };
    fresh(); worker.postMessage({ source: pixels(preview) }); shown = null; run();
  }
  function loadFile(f) {
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => { setSource(img); URL.revokeObjectURL(url); };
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
  let liveT, sliding = false;
  function control(f, d) {
    if (d.t === 'r') return slider(d.label, f.p[d.k], d.min, d.max, 1, v => v + d.unit,
      v => { if (!sliding) { push(); sliding = true; } f.p[d.k] = +v; clearTimeout(liveT); liveT = setTimeout(run, 30); }, () => { sliding = false; run(); });
    if (d.t === 'o') return el('label', { class: 'ctl' }, el('span', {}, d.label), d.options.length > 8
      ? el('select', { onchange: e => change(() => f.p[d.k] = d.options[e.target.selectedIndex][0]) }, d.options.map(([v, l]) => el('option', { selected: v === f.p[d.k] }, l)))
      : chips(d.options, f.p[d.k], v => change(() => f.p[d.k] = v)));
    return el('button', { class: 'row', onclick: () => colorSheet(d.label, f.p[d.k], hex => change(() => f.p[d.k] = hex)) }, el('span', {}, d.label), el('i', { class: 'dotc', style: 'background:' + f.p[d.k] }));
  }
  const visible = (f, d) => !d.show || d.show(f.p);
  function card(f, i) {
    const move = to => change(() => stack.splice(to, 0, stack.splice(i, 1)[0]));
    return el('div', { class: 'fx' + (f.open ? ' open' : '') },
      el('div', { class: 'fx-head' },
        el('button', { class: 'fx-name', onclick: () => { const open = !f.open; stack.forEach(g => g.open = false); f.open = open; render(); } }, DEFS[f.type].name),
        el('button', { class: 'sw', role: 'switch', 'aria-checked': String(f.on), 'aria-label': DEFS[f.type].name, onclick: () => change(() => f.on = !f.on) })),
      f.open && el('div', { class: 'fx-body' },
        DEFS[f.type].params.filter(d => visible(f, d)).map(d => control(f, d)),
        el('div', { class: 'fx-acts' },
          el('button', { class: 'btn', disabled: i === 0, onclick: () => move(i - 1) }, '↑'),
          el('button', { class: 'btn', disabled: i === stack.length - 1, onclick: () => move(i + 1) }, '↓'),
          el('button', { class: 'btn', onclick: () => change(() => stack.splice(i + 1, 0, { ...make(f.type, f.p), open: false })) }, 'Duplica'),
          el('button', { class: 'btn danger', onclick: () => change(() => stack.splice(i, 1)) }, 'Elimina'))));
  }
  function addSheet() {
    const order = ['Base', 'Retini', 'Colore', 'Stampa', 'Glitch', 'Distorsioni', 'Texture'];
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
    change(() => { stack = [vary('regola'), ...(Math.random() < .6 ? [vary(pick([...by('Distorsioni'), ...by('Glitch')]))] : []), vary(pick(by('Retini'))), ...(Math.random() < .4 ? [vary(pick(['grana', 'bagliore', 'canali']))] : [])]; });
  }
  function render() {
    const top = pane.scrollTop;
    pane.replaceChildren(
      el('div', { class: 'ctl presets' }, el('span', {}, 'Preset'), chips([...Object.keys(PRESETS).map(n => [n, n]), ...mine.map((m, i) => [i, m.name])], null,
        v => change(() => stack = typeof v === 'number' ? clean(mine[v].stack) : PRESETS[v]()))),
      el('div', { class: 'fx-acts' },
        el('button', { class: 'btn', onclick: random }, 'A caso'),
        el('button', { class: 'btn', disabled: !undoStack.length, onclick: () => { stack = JSON.parse(undoStack.pop()); render(); run(); } }, 'Annulla'),
        el('button', { class: 'btn', onclick: () => { mine = [...mine, { name: 'Mio ' + (mine.length + 1), stack: stack.map(({ type, on, p }) => ({ type, on, p: { ...p } })) }].slice(-12); store.set('labPresets', mine); render(); toast('Preset salvato'); } }, 'Salva'),
        mine.length > 0 && el('button', { class: 'btn', onclick: () => { mine = mine.slice(0, -1); store.set('labPresets', mine); render(); } }, 'Togli ultimo')),
      ...stack.map(card),
      el('button', { class: 'btn full primary', onclick: addSheet }, '+ Effetto'));
    pane.scrollTop = top;
  }
  function exportSheet() {
    if (!source) return;
    const long = Math.max(source.full.width, source.full.height);
    const go = async (size, then) => {
      closeSheet(); toast('Preparo…');
      const c = canvasOf(source.full, size), w = new Worker('fx.js'), sent = atlasSent; atlasSent = new Set();
      w.onmessage = e => waiting.get(e.data.id)?.(e.data);
      w.postMessage({ source: pixels(c) });
      const p = job(w), id = jobId; atlasSent = sent;
      const r = await p; waiting.delete(id); w.terminate();
      if (r.error) return toast('Errore: ' + r.error);
      c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(new ImageData(r.data, r.w, r.h), 0, 0);
      then(c);
    };
    const png = size => go(size, c => c.toBlob(b => b ? deliver(b, 'lab-' + c.width + 'x' + c.height + '.png') : toast('Immagine troppo grande'), 'image/png'));
    openSheet('Esporta',
      el('div', { class: 'ctl' }, el('span', {}, 'PNG, lato lungo'), chips([...new Set([1080, 2048, long, 4096])].sort((a, b) => a - b).map(v => [v, v + ' px']), null, png)),
      el('button', { class: 'btn full', onclick: () => go(Math.min(1600, long), c => { close(); api.underlay(c.toDataURL('image/png')); }) }, 'Usa come ricalco nel disegno'));
  }
  function open() { root.hidden = false; render(); if (!source) setSource(demo()); }
  function close() { root.hidden = true; }
  window.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (f && !root.hidden) loadFile(f); });
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f?.type.startsWith('image/')) loadFile(f); });
  return { open, close, isOpen: () => !root.hidden };
};
