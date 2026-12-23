# «En este pueblo todos vieron su Wrapped» (67)

Segunda historia del pueblo de `../pueblo`, con escuela, parada del bus, espacio y trofeo.

1. `script.txt`: guion con marcas `{escena}` y `*palabra` destacada.
2. `al.py` saca los tiempos de `voz.wav`; `times.py` escribe `web/caps.json` y `web/marks.json`. Las tomas y los efectos siguen esas marcas.
3. `audio.py`: mezcla la voz, los efectos sintetizados y la canción (`s.wav`), que suena de corrido.
4. `node render.mjs cuadros range 0 4 30`.

Fuera de git: los mismos archivos que en `../pueblo`, más `voz.wav` y `s.wav`.
