# My Scroll Wrapped

La persona sube el `.zip` o `.json` de sus datos de TikTok, entra con un código por correo y ve su año en historias
animadas en 3D, con imágenes para compartir. En producción: https://myscrollwraped.zerosolutions.cl (cPanel, PHP 8.1+ y
MySQL). Sin build ni dependencias que instalar.

- `stats.js`: abre el ZIP/JSON (formatos antiguo y nuevo de TikTok) y calcula las cifras. `pack`/`unpack` definen lo
  único que se guarda en la cuenta: cifras, nunca el archivo, nombres de chats, búsquedas ni textos.
- `app.js`: portada, historias (`buildSlides`), reproductor e imágenes para compartir (`drawCard`).
- Logo: `img/` tiene el nombre cromado (`logo.webp`; `logo-small.webp` va aclarado para la barra), la «S» con flecha
  (`s.webp`, pantalla de carga) y los íconos. La luz que lo recorre es CSS (`.logo::after`) con la misma forma de máscara.
- Portada: el único lienzo 3D se mueve entre el hero y el recorrido (`follow()` en `app.js`); en la torre, `three.seek`
  ata la subida al scroll. El medidor suma lo que se scrollea en la página. Para subir archivos hay que tener sesión.
- `scenes3d.js`: escenas three.js (`home`, `videos`, `tower`, `hearts`, `moon`) con un solo renderer. Sin WebGL o antes
  de cargar queda la versión plana; con movimiento reducido se muestra la escena final quieta.
- `fx.js`: fondo WebGL, números cromados, confeti y música original sintetizada, que se puede cambiar por
  un audio del dispositivo (`createMusic().use(file)`; no se sube ni se guarda). `art.js`: ilustraciones SVG.
  `demo.js`: datos inventados para «Ver un ejemplo».
- `account.js` + `api.php`: cuentas sin contraseña. Código de 6 números (10 minutos, 5 intentos, guardado con HMAC),
  límites por correo e IP, y sesión en cookie `httpOnly`. Las tablas `wr_*` se crean solas.
- `vendor/`: three.js r170 (MIT).

## Instalar

1. Sube esta carpeta como raíz del subdominio.
2. Copia `config.example.php` a `../<carpeta>_privado/config.php`, **fuera** de la carpeta pública, y complétalo.

## Probar en local

Crea una configuración con `'secure' => false`, `'mail' => 'log'`, un `mail_log` y un `dsn` de `sqlite:`, y sirve con
PHP usando un router que envíe `/api/<ruta>` a `api.php?route=<ruta>`; `WRAPPED_CONFIG` indica dónde está la
configuración. Los códigos aparecen en `mail_log`.
