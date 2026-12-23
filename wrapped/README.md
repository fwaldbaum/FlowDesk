# TikTok Wrapped

Sitio estático: la persona sube el `.zip` o `.json` de sus datos de TikTok y ve su año en historias animadas, con
imágenes para compartir. Sin servidor, sin build y sin dependencias. El archivo se lee en el navegador y nunca se envía.

- `stats.js`: abre el ZIP/JSON (formatos antiguo y nuevo de TikTok) y calcula las cifras.
- `app.js`: portada, historias (`buildSlides`), reproductor e imágenes para compartir (`drawCard`).
- `fx.js`: fondo WebGL, números cromados, confeti y música original sintetizada.
- `art.js`: ilustraciones SVG. `demo.js`: datos inventados para «Ver un ejemplo».

Probar: `python3 -m http.server -d wrapped 8080`. Publicar: copia la carpeta a cualquier hosting estático.
Las tipografías se cargan desde Google Fonts.
