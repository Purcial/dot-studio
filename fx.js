/* Worker del Lab: esegue la pila di effetti. */
'use strict';
importScripts('fx/core.js', 'fx/base.js', 'fx/dither.js', 'fx/halftone.js', 'fx/color.js', 'fx/print.js', 'fx/ascii.js', 'fx/glitch.js', 'fx/distort.js', 'fx/texture.js', 'fx/x-color.js', 'fx/x-print.js', 'fx/x-shapes.js', 'fx/x-distort.js', 'fx/x-texture.js');

let sources = {}, caches_ = {}, atlases = {};
onmessage = e => {
  const m = e.data;
  const q = m.q || 'full';
  if (m.source) { sources[q] = m.source; caches_[q] = []; return; }
  const source = sources[q], cache = caches_[q];
  try {
    Object.assign(atlases, m.atlases || {});
    const k = Math.max(source.w, source.h) / 1000;
    let cur = source, key = '', hit = true;
    const stack = m.stack.filter(f => f.on);
    const masks = (m.masks || []).filter((_, i) => m.stack[i].on);
    let svg = null;
    for (let i = 0; i < stack.length; i++) {
      const f = stack[i];
      if (m.svg && i === stack.length - 1) {          // ultimo effetto in vettoriale
        const inner = FX[f.type].svg(cur, f.p, k, atlases[FX[f.type].atlas?.(f.p)]);
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cur.w}" height="${cur.h}" viewBox="0 0 ${cur.w} ${cur.h}">${inner}</svg>`;
        break;
      }
      key += JSON.stringify(f);
      if (hit && cache[i]?.key === key) { cur = cache[i].out; continue; }
      hit = false;
      const out = FX[f.type].run(cur, f.p, k, atlases[FX[f.type].atlas?.(f.p)]);
      cur = mix(cur, out, f.blend, (f.opacity ?? 100) / 100, masks[i]);
      cache[i] = { key, out: cur };
    }
    if (svg) return postMessage({ id: m.id, w: cur.w, h: cur.h, svg });
    cache.length = stack.length;
    const data = cur.data.slice();
    postMessage({ id: m.id, w: cur.w, h: cur.h, data }, [data.buffer]);
  } catch (err) { caches_[q] = []; postMessage({ id: m.id, error: String(err.message || err) }); }
};
