# Come si aggiunge un effetto

Un modulo per famiglia in `fx/`. Ogni effetto:

    def('nome', { name: 'Nome in italiano', group: 'Retini', params: [R(...), O(...), C(...)],
      run(src, p, k) { ... return { w, h, data }; } });

- `src` = { w, h, data: Uint8ClampedArray RGBA }. Non va modificata. Uscita stessa misura, opaca.
- `k` = lato lungo / 1000: ogni misura in pixel va moltiplicata per k (anteprima e export uguali).
- Caso: solo `rnd(a, b)` e un parametro "Variante" (mai Math.random).
- Aiuti in `fx/core.js`: R, C, O, when, XY, YESNO, lum, rgb, rnd, img, shrink, grow, remap, each, copy, boxBlur.
- Gira in un Web Worker: niente DOM. `atlas: p => 'caratteri'` se servono lettere disegnate (arrivano come 4° argomento).
- Prova: `node tools/test-fx.js nome`. Obiettivo: sotto 500 ms a 800x1000.
- Nessuna dipendenza, nessun codice copiato da altri programmi: algoritmi pubblici riscritti da noi.
