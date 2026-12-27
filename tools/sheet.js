// Tavola di controllo: node tools/sheet.js uscita.png id[:{"param":valore}] ...   (serve playwright e una foto facoltativa in FOTO=percorso)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const dir = path.join(__dirname, '..'), [out, ...ids] = process.argv.slice(2);
const type = { '.js': 'text/javascript; charset=utf-8', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/foto') return r.end(fs.readFileSync(process.env.FOTO)); if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<body style="margin:0;background:#888;font:14px sans-serif">'); } fs.readFile(f, (e, b) => { r.setHeader('content-type', type[path.extname(f)] || 'text/plain'); r.end(e ? '' : b); }); }).listen(0);
  const base = 'http://localhost:' + srv.address().port, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1560, height: 600 } });
  p.on('pageerror', e => console.log('ERRORE', e.message));
  await p.goto(base + '/');
  const mods = fs.readFileSync(path.join(dir, 'fx.js'), 'utf8').match(/fx\/[\w-]+\.js/g);
  for (const m of mods) await p.addScriptTag({ url: '/' + m });
  await p.evaluate(async ([ids, foto]) => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 750; const x = c.getContext('2d');
    if (foto) { const i = new Image(); i.src = '/foto'; await i.decode(); const s = Math.max(600 / i.width, 750 / i.height); x.drawImage(i, (600 - i.width * s) / 2, (750 - i.height * s) / 2, i.width * s, i.height * s); }
    else { const g = x.createLinearGradient(0, 0, 0, 750); g.addColorStop(0, '#e9e4d8'); g.addColorStop(1, '#3b3f55'); x.fillStyle = g; x.fillRect(0, 0, 600, 750); const ball = (X, Y, r, a, z) => { const s = x.createRadialGradient(X - r / 3, Y - r / 3, r / 10, X, Y, r); s.addColorStop(0, a); s.addColorStop(1, z); x.fillStyle = s; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); }; ball(300, 320, 210, '#ffd9a0', '#7a1f1a'); ball(180, 550, 100, '#bfe3ff', '#12243f'); ball(450, 590, 65, '#fff', '#444'); x.fillStyle = '#141413'; x.font = '800 100px sans-serif'; x.textAlign = 'center'; x.fillText('PROVA', 300, 100); }
    const s = { w: 600, h: 750, data: x.getImageData(0, 0, 600, 750).data };
    const atlas = text => { const ch = [...text], n = ch.length, aw = 24, ah = 38, a = document.createElement('canvas'); a.width = n * aw; a.height = ah; const y = a.getContext('2d'); y.font = '600 34px monospace'; y.textAlign = 'center'; y.textBaseline = 'middle'; ch.forEach((t, i) => y.fillText(t, i * aw + 12, 20)); const d = y.getImageData(0, 0, a.width, ah).data; return { n, aw, ah, alpha: new Uint8ClampedArray(a.width * ah).map((_, i) => d[i * 4 + 3]) }; };
    for (const item of ids) {
      const cut = item.indexOf(':'), id = cut < 0 ? item : item.slice(0, cut), over = cut < 0 ? {} : JSON.parse(item.slice(cut + 1)), fx = FX[id], pr = { ...Object.fromEntries(fx.params.map(d => [d.k, d.def])), ...over };
      const o = fx.run(s, pr, .75, fx.atlas && atlas(fx.atlas(pr))), box = document.createElement('div'), v = document.createElement('canvas');
      box.style = 'display:inline-block;margin:6px;width:376px'; v.width = 600; v.height = 750; v.style.width = '376px'; v.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(o.data), 600, 750), 0, 0); box.append(item.slice(0, 52), v); document.body.append(box);
    }
  }, [ids, !!process.env.FOTO]);
  await p.screenshot({ path: out, fullPage: true }); await b.close(); srv.close();
})();
