# Dithering e retini

## Cosa offrono i programmi di riferimento (ricerca del 27/12/2026, solo pagine pubbliche)
- [Dither Boy](https://studioaaa.com/product/dither-boy/): dichiara 15 algoritmi a diffusione, 5 ordinati, 8 a pattern, palette e CMYK; i nomi non sono elencati.
- [HalftoneLAB](https://halftonelab.samolevsky.com): molte forme, esagoni, onde, puntinato, casualità, export SVG.
- [Tooooools](https://tooooools.app/changelog): Dithering, Dots (griglia Benday), Stippling, Edge, export SVG.
- [Bitgrain](https://stork.ai/en/bitgrain): Floyd, Atkinson, Bayer, palette.
- Grainrad e Ditther: nessuna fonte utile trovata.

## Scelte
- Serpentina di base (meno scie); luce lineare opzionale (grigi corretti; spenta per non cambiare i preset).
- Errore limitato: con le palette la versione vecchia faceva grandi macchie piatte. Cambia leggermente l'aspetto dei preset a palette; due toni e colore originale sono identici a prima.
- Blue noise: void-and-cluster (Ulichney). Riemersma su curva di Hilbert. Knuth: dot diffusion.
- "Variabile": coefficienti che cambiano col tono + soglia modulata. Idea di Ostromoukhov, ma i valori sono nostri (non è la sua tabella).
- Puntinato: Voronoi pesato (rilassamento di Lloyd). Stocastico: punto fisso distribuito a blue noise.
- Retini antialias da distanza dal bordo; quadricromia con angoli 15/75/0/45 e sottrazione del nero.

## Effetti
`dither` (34 algoritmi), `retino` (14 forme, 4 disposizioni), `incisione`, `tratteggio`, `quadricromia`, `stocastico` (nome: Puntinato).

## Da fare
- Export vettoriale SVG di retini, incisione e puntinato.
- Forma personalizzata da SVG/PNG.
- Tabella originale di Ostromoukhov, se presa dalla pubblicazione.


Nota di integrazione: `quadricromia` di questo modulo tolta; resta `cmyk` in fx/print.js.
