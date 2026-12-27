# Glitch, distorsioni, texture

## Effetti
- Glitch: Pixel sort, Fette, Canali RGB, Scanline (ampliati); Aberrazione, JPEG rotto, Datamosh, Dati corrotti, VHS, Tubo CRT, Slit scan.
- Distorsioni: Onde, Increspatura, Vortice, Bombatura, Liquido, Caleidoscopio, Specchio (ampliati); Polare, Displacement, Vetro, Gocciolamento, Piastrelle.
- Texture: Grana, Bagliore (ampliati); Vignettatura, Carta, Pieghe, Stampa consumata, Polvere e graffi, Luce sfuggita.

## Scelte
- Distorsioni con campionamento bilineare (prima era a pixel più vicino): bordi più morbidi anche nei preset già salvati.
- JPEG: DCT 8x8 vera, tabelle standard, colore 4:2:0, errori simulati sui blocchi.
- Datamosh: vettori di movimento per macroblocco accumulati (un'immagine sola, niente video).
- Nessun id o parametro rinominato; i nuovi parametri hanno predefiniti che mantengono il comportamento di prima.
- "Fotocopia" è nella famiglia Stampa, qui non è duplicata.

## Da fare
- Datamosh tra due immagini o su video; displacement con un'immagine esterna (serve un secondo ingresso nel motore).
- Carta e sporco da scansioni vere (serve caricare texture).
- Fusione e opacità per livello di effetto (nel motore, non nei moduli).

## Non verificato
- Prova su iPad/Safari e tempi reali nel browser (misurati solo con node).
