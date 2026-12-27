/* Lab: pila di effetti non distruttivi su un'immagine. */
'use strict';
window.Lab = (api) => {
  const { el, chips, slider, deliver, colorSheet, openSheet, closeSheet, toast, store } = api;
  const R = (k, label, min, max, def, unit = '') => ({ k, label, t: 'r', min, max, def, unit });
  const C = (k, label, def) => ({ k, label, t: 'c', def });
  const O = (k, label, options, def) => ({ k, label, t: 'o', options, def });
  const PALETTES = { gameboy: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'], riso: ['#f4efe3', '#ff48b0', '#0078bf', '#ffe800', '#1d1d1b'], bauhaus: ['#f1ead8', '#d9372b', '#1f4e9b', '#f2b705', '#151515'], stampa: ['#ffffff', '#00aeef', '#ec008c', '#fff200', '#000000'], terra: ['#2b1d16', '#8b5e3c', '#d9a066', '#efe2c6'], notte: ['#0b0c1e', '#2b2d6e', '#d94e8f', '#ffd9a0'] };
  const PAL = { gameboy: 'Game Boy', riso: 'Riso', bauhaus: 'Bauhaus', stampa: 'CMYK', terra: 'Terra', notte: 'Notte' };
  const SETS = { classico: ' .:-=+*#%@', blocchi: ' ░▒▓█', binario: ' 01', lettere: ' .icoaeXWM', punti: ' ·•●' };
  const XY = [R('x', 'Centro orizzontale', 0, 100, 50, '%'), R('y', 'Centro verticale', 0, 100, 50, '%')];

  const DEFS = {
    regola: ['Regolazioni', 'Base', [R('bright', 'Luminosità', -100, 100, 0), R('contrast', 'Contrasto', -100, 100, 15), R('gamma', 'Gamma', 30, 250, 100), O('invert', 'Inverti', [[0, 'No'], [1, 'Sì']], 0)]],
    sfoca: ['Sfocatura', 'Base', [R('radius', 'Raggio', 1, 40, 6)]],
    nitidezza: ['Nitidezza', 'Base', [R('amount', 'Forza', 0, 200, 80), R('radius', 'Raggio', 1, 10, 2)]],
    dither: ['Dithering', 'Retini', [O('algo', 'Algoritmo', [['floyd', 'Floyd'], ['atkinson', 'Atkinson'], ['jarvis', 'Jarvis'], ['stucki', 'Stucki'], ['burkes', 'Burkes'], ['sierra', 'Sierra'], ['bayer2', 'Bayer 2'], ['bayer4', 'Bayer 4'], ['bayer8', 'Bayer 8'], ['cluster', 'Grappolo'], ['rumore', 'Rumore'], ['linee', 'Strisce']], 'atkinson'),
      R('size', 'Grana', 1, 24, 4), O('mode', 'Colore', [['duo', 'Due toni'], ['colore', 'Originale'], ['palette', 'Palette']], 'duo'), C('dark', 'Scuro', '#141413'), C('light', 'Chiaro', '#f2eee3'), O('pal', 'Palette', Object.entries(PAL), 'riso'), R('levels', 'Livelli', 2, 8, 2), R('spread', 'Intensità', 0, 150, 100, '%'), R('bias', 'Esposizione', -100, 100, 0)]],
    retino: ['Retino', 'Retini', [O('shape', 'Forma', [['punti', 'Punti'], ['linee', 'Linee'], ['quadri', 'Quadri'], ['rombi', 'Rombi'], ['croci', 'Croci']], 'punti'), R('size', 'Passo', 4, 60, 12), R('angle', 'Angolo', 0, 180, 45, '°'), R('gain', 'Peso', 40, 180, 100, '%'), O('color', 'Colore', [[0, 'Due toni'], [1, 'Originale']], 0), C('ink', 'Inchiostro', '#141413'), C('paper', 'Carta', '#f2eee3')]],
    ascii: ['ASCII', 'Retini', [O('set', 'Caratteri', Object.keys(SETS).map(k => [k, k[0].toUpperCase() + k.slice(1)]), 'classico'), R('size', 'Grandezza', 5, 40, 11), O('color', 'Colore', [[0, 'Due toni'], [1, 'Originale']], 0), O('invert', 'Inverti', [[0, 'No'], [1, 'Sì']], 0), C('ink', 'Testo', '#f2eee3'), C('paper', 'Sfondo', '#141413')]],
    pixel: ['Pixel', 'Retini', [R('size', 'Grandezza', 2, 60, 12)]],
    duotono: ['Mappa colore', 'Colore', [C('dark', 'Ombre', '#1d2a6d'), C('mid', 'Mezzi toni', '#d9462f'), C('light', 'Luci', '#f6e7b0')]],
    posterizza: ['Posterizza', 'Colore', [R('levels', 'Livelli', 2, 12, 4)]],
    soglia: ['Soglia', 'Colore', [R('level', 'Soglia', 0, 255, 128), C('dark', 'Scuro', '#141413'), C('light', 'Chiaro', '#f2eee3')]],
    sort: ['Pixel sort', 'Glitch', [O('dir', 'Direzione', [['h', 'Orizzontale'], ['v', 'Verticale']], 'v'), R('low', 'Da', 0, 255, 60), R('high', 'A', 0, 255, 200), O('reverse', 'Inverti', [[0, 'No'], [1, 'Sì']], 0)]],
    fette: ['Fette', 'Glitch', [R('height', 'Altezza', 2, 120, 24), R('amount', 'Spostamento', 0, 300, 60), R('density', 'Quante', 0, 100, 45, '%'), R('seed', 'Variante', 1, 50, 3)]],
    canali: ['Canali RGB', 'Glitch', [R('offset', 'Distanza', 0, 80, 10), R('angle', 'Angolo', 0, 360, 0, '°')]],
    scanline: ['Scanline', 'Glitch', [R('size', 'Passo', 2, 30, 6), R('amount', 'Forza', 0, 100, 45, '%')]],
    onde: ['Onde', 'Distorsioni', [O('dir', 'Direzione', [['h', 'Orizzontale'], ['v', 'Verticale']], 'h'), R('amp', 'Ampiezza', 0, 150, 30), R('length', 'Lunghezza', 10, 600, 160), R('phase', 'Fase', 0, 360, 0, '°')]],
    increspa: ['Increspatura', 'Distorsioni', [R('amp', 'Ampiezza', 0, 80, 18), R('length', 'Lunghezza', 10, 300, 70), ...XY]],
    vortice: ['Vortice', 'Distorsioni', [R('angle', 'Rotazione', -720, 720, 180, '°'), R('radius', 'Raggio', 5, 100, 50, '%'), ...XY]],
    bombatura: ['Bombatura', 'Distorsioni', [R('amount', 'Forza', -100, 100, 45), R('radius', 'Raggio', 5, 100, 45, '%'), ...XY]],
    disturbo: ['Liquido', 'Distorsioni', [R('amount', 'Forza', 0, 150, 40), R('size', 'Scala', 5, 300, 80), R('seed', 'Variante', 1, 50, 5)]],
    caleido: ['Caleidoscopio', 'Distorsioni', [R('segments', 'Spicchi', 2, 24, 8), R('angle', 'Rotazione', 0, 360, 0, '°'), ...XY]],
    specchio: ['Specchio', 'Distorsioni', [O('axis', 'Asse', [['h', 'Sinistra'], ['v', 'Alto'], ['q', 'Quattro']], 'h')]],
    grana: ['Grana', 'Texture', [R('amount', 'Forza', 0, 100, 30), R('size', 'Grandezza', 1, 8, 2)]],
    bagliore: ['Bagliore', 'Texture', [R('level', 'Soglia', 0, 255, 170), R('radius', 'Raggio', 2, 60, 16), R('amount', 'Forza', 0, 150, 60)]]
  };
  const make = (type, over = {}) => ({ type, on: true, open: false, p: { ...Object.fromEntries(DEFS[type][2].map(d => [d.k, d.def])), ...over } });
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
  function atlas(name) {                       // caratteri disegnati qui, usati dal worker
    const chars = [...SETS[name]], n = chars.length, aw = 24, ah = 38, c = el('canvas', { width: aw * n, height: ah }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.font = '600 34px ui-monospace, Menlo, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    chars.forEach((ch, i) => { x.save(); x.beginPath(); x.rect(i * aw, 0, aw, ah); x.clip(); x.fillText(ch, i * aw + aw / 2, ah / 2 + 1); x.restore(); });
    const d = x.getImageData(0, 0, c.width, c.height).data, alpha = new Uint8ClampedArray(c.width * ah);
    for (let i = 0; i < alpha.length; i++) alpha[i] = d[i * 4 + 3];
    return { n, aw, ah, alpha };
  }
  const payload = () => stack.map(f => ({ type: f.type, on: f.on, p: f.type === 'dither' ? { ...f.p, palette: PALETTES[f.p.pal] } : f.p }));
  function job(w) {
    const atlases = {};
    for (const f of stack) if (f.type === 'ascii' && !atlasSent.has(f.p.set)) { atlases[f.p.set] = atlas(f.p.set); atlasSent.add(f.p.set); }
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
    if (d.t === 'o') return el('div', { class: 'ctl' }, el('span', {}, d.label), chips(d.options, f.p[d.k], v => change(() => f.p[d.k] = v)));
    return el('button', { class: 'row', onclick: () => colorSheet(d.label, f.p[d.k], hex => change(() => f.p[d.k] = hex)) }, el('span', {}, d.label), el('i', { class: 'dotc', style: 'background:' + f.p[d.k] }));
  }
  const visible = (f, d) => {
    if (f.type === 'dither') { if (d.k === 'dark' || d.k === 'light') return f.p.mode === 'duo'; if (d.k === 'pal') return f.p.mode === 'palette'; if (d.k === 'levels') return f.p.mode !== 'palette'; }
    if (d.k === 'ink') return !f.p.color;
    return true;
  };
  function card(f, i) {
    const move = to => change(() => stack.splice(to, 0, stack.splice(i, 1)[0]));
    return el('div', { class: 'fx' + (f.open ? ' open' : '') },
      el('div', { class: 'fx-head' },
        el('button', { class: 'fx-name', onclick: () => { const open = !f.open; stack.forEach(g => g.open = false); f.open = open; render(); } }, DEFS[f.type][0]),
        el('button', { class: 'sw', role: 'switch', 'aria-checked': String(f.on), 'aria-label': DEFS[f.type][0], onclick: () => change(() => f.on = !f.on) })),
      f.open && el('div', { class: 'fx-body' },
        DEFS[f.type][2].filter(d => visible(f, d)).map(d => control(f, d)),
        el('div', { class: 'fx-acts' },
          el('button', { class: 'btn', disabled: i === 0, onclick: () => move(i - 1) }, '↑'),
          el('button', { class: 'btn', disabled: i === stack.length - 1, onclick: () => move(i + 1) }, '↓'),
          el('button', { class: 'btn', onclick: () => change(() => stack.splice(i + 1, 0, { ...make(f.type, f.p), open: false })) }, 'Duplica'),
          el('button', { class: 'btn danger', onclick: () => change(() => stack.splice(i, 1)) }, 'Elimina'))));
  }
  function addSheet() {
    const groups = [...new Set(Object.values(DEFS).map(d => d[1]))];
    openSheet('Aggiungi effetto', ...groups.map(g => el('div', { class: 'ctl' }, el('span', {}, g),
      chips(Object.entries(DEFS).filter(([, d]) => d[1] === g).map(([k, d]) => [k, d[0]]), null, k => { closeSheet(); change(() => { stack.forEach(f => f.open = false); stack.push({ ...make(k), open: true }); }); }))));
  }
  function random() {
    const pick = a => a[Math.random() * a.length | 0];
    const vary = type => { const f = make(type); for (const d of DEFS[type][2]) { if (d.t === 'r' && !['x', 'y', 'bias', 'gamma', 'bright'].includes(d.k)) f.p[d.k] = Math.round(d.def + (Math.random() - .5) * (d.max - d.min) * .35), f.p[d.k] = Math.max(d.min, Math.min(d.max, f.p[d.k])); if (d.t === 'o' && d.k !== 'invert') f.p[d.k] = pick(d.options)[0]; } return f; };
    const by = g => Object.keys(DEFS).filter(k => DEFS[k][1] === g);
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
