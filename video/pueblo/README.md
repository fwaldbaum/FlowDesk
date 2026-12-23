# «En este pueblo…» (My Scroll Wrapped)

Historia vertical de 68 s con personajes de bloques, hecha con three.js y renderizada cuadro a cuadro en Chromium.

- `web/kit.js`: bloques, caras, personajes, números y nubes. `web/town.js`: pueblo, tomas, textos y cierre.
- `web/caps.json`: palabras con su segundo exacto. Si cambia la voz, hay que volver a sacar los tiempos.
- `audio.py`: monta la canción (`cancion.wav`: frase en bucle y drop entero al final, en el 60), los efectos sintetizados y la voz (`voz.wav`).
- Fuera de git (copiar a `web/`): `three.module.min.js` y `logo.webp` (de `wrapped/`), `lilita.woff2` (`@fontsource/lilita-one`, OFL). `voz.wav` y `cancion.wav` van junto a `audio.py`.

```bash
node render.mjs pruebas 1.5,20,47            # cuadros sueltos
node render.mjs cuadros range 0 4 30         # proceso 0 de 4, a 30 fps
```
