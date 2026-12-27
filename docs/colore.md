# Colore, stampa, ASCII

## Effetti
- Colore: Mappa colore (6 mappe pronte, sfumatura Oklab), Posterizza (anche solo luce), Soglia (morbidezza), Livelli e curve, Tinta e saturazione, Cambia colore, Palette (dalla foto o pronta; trama o diffusa; scambia colori).
- Stampa: Risograph (1-4 inchiostri), Quadricromia (angoli 15/75/0/45, lastre singole), Fotocopia.
- Retini: ASCII (10 set; scelta per luce, forma o contorni), Matrix, Mosaico (mattoncini, tessere, cerchi, esagoni, punto croce), Pannello LED.

## Scelte
- Oklab per mappe, tinta e vicinanza dei colori; palette con median cut + fusione di Ward + k-means.
- Inchiostri: tabella 17x17x17 di coperture cercate una volta per combinazione, poi sovrapposizione in luce lineare.
- I colori Riso e CMYK sono valori a schermo indicativi, non profili di stampa.
- Cambiati di poco i risultati di "Mappa colore" (ora Oklab; "Classica" ridà il vecchio) e di "ASCII" (tono scelto sulla copertura vera dei caratteri).

## Da fare
- Esportare i livelli Riso/CMYK come PNG separati tutti insieme (serve l'interfaccia).
- Editor della palette (campioni modificabili e bloccabili), curve disegnabili, caratteri ASCII scritti a mano (servono nuovi tipi di parametro).
- Punteggiatura (stippling).

## Verificato
- `node tools/test-fx.js` sui 14 effetti: 0 errori, sotto 500 ms a 800x1000 (su questo computer).
- Immagini controllate da Node con un carattere DejaVu al posto di quello del browser.
- Non provato: Safari/iPad, velocità reale su iPad ed export a 4096 px.
