/* Worker del Lab: esegue la pila di effetti. */
'use strict';
importScripts('fx/core.js', 'fx/base.js', 'fx/dither.js', 'fx/halftone.js', 'fx/color.js', 'fx/print.js', 'fx/ascii.js', 'fx/glitch.js', 'fx/distort.js', 'fx/texture.js');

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
      cur = FX[f.type].run(cur, f.p, k, atlases[FX[f.type].atlas?.(f.p)]);
      cache[i] = { key, out: cur };
    }
    cache.length = stack.length;
    const data = cur.data.slice();
    postMessage({ id: m.id, w: cur.w, h: cur.h, data }, [data.buffer]);
  } catch (err) { cache = []; postMessage({ id: m.id, error: String(err.message || err) }); }
};
