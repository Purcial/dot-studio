// Prova ogni effetto senza browser:  node tools/test-fx.js [id ...]
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..');
globalThis.self = globalThis;
const mods = fs.readFileSync(path.join(dir, 'fx.js'), 'utf8').match(/importScripts\(([^)]*)\)/)[1].match(/fx\/[\w-]+\.js/g);
(0, eval)(mods.map(f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/^'use strict';$/m, '')).join('\n'));
const ctx = globalThis;
const w = 800, h = 1000, src = { w, h, data: new Uint8ClampedArray(w * h * 4) };
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, disc = Math.hypot(x - 400, y - 400) < 250; src.data.set([disc ? 230 : x / 3, disc ? 80 : y / 4, disc ? 40 : 160, 255], i); }
const atlas = text => { const n = [...text].length, aw = 24, ah = 38, alpha = new Uint8ClampedArray(n * aw * ah); for (let y = 0; y < ah; y++) for (let x = 0; x < n * aw; x++) alpha[y * n * aw + x] = (x % aw) / aw < (x / aw | 0) / n ? 255 : 0; return { n, aw, ah, alpha }; };
const only = process.argv.slice(2); let fail = 0, count = 0;
const orig = Buffer.from(src.data);
for (const [id, fx] of Object.entries(ctx.FX)) {
  if (only.length && !only.includes(id)) continue;
  count++;
  const base = Object.fromEntries(fx.params.map(d => [d.k, d.def]));
  const cases = [base];
  for (const d of fx.params) if (d.t === 'o') for (const [v] of d.options) cases.push({ ...base, [d.k]: v }); else if (d.t === 'r') cases.push({ ...base, [d.k]: d.min }, { ...base, [d.k]: d.max });
  let worst = 0;
  for (const p of cases) {
    try {
      const t = Date.now(), o = fx.run(src, p, 1, fx.atlas && atlas(fx.atlas(p)));
      worst = Math.max(worst, Date.now() - t);
      if (o.w !== w || o.h !== h || o.data.length !== src.data.length) throw new Error('dimensioni ' + o.w + 'x' + o.h);
      for (let i = 3; i < o.data.length; i += 4003 * 4) if (o.data[i] !== 255) throw new Error('trasparenza');
      if (!orig.equals(Buffer.from(src.data))) throw new Error('modifica la sorgente');
    } catch (e) { fail++; console.log('ERRORE', id, JSON.stringify(p), e.message); break; }
  }
  let vec = '';
  if (fx.svg) try { const t = Date.now(), out = fx.svg(src, base, 1); if (typeof out !== 'string' || !out.startsWith('<') || /NaN|undefined|<svg/.test(out)) throw new Error('svg non valido'); if (out.length > 5e6) throw new Error('svg troppo grande'); vec = `  svg ${(out.length / 1024).toFixed(0)} KB ${Date.now() - t} ms`; } catch (e) { fail++; console.log('ERRORE', id, e.message); }
  console.log(id.padEnd(14), fx.group.padEnd(12), cases.length + ' casi', 'peggiore ' + worst + ' ms', worst > 1500 ? '  LENTO' : '', vec);
}
console.log(count + ' effetti, ' + fail + ' errori'); process.exit(fail ? 1 : 0);
