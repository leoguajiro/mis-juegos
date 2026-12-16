# Andres Run

Juego de correr sin fin para teléfono e iPad (PWA instalable y jugable offline).

- Toca la pantalla para saltar, toca dos veces para doble salto.
- Desliza hacia abajo o usa el botón RODAR para hacerte bola y rodar como Sonic.
- Recoge monedas, compra gorras, camisetas y zapatillas en la tienda.
- Poderes: escudo, imán, estrella, cámara lenta.
- Misiones con recompensa en monedas.
- Zonas que cambian cada 500 puntos (Atardecer, Noche en la Ciudad, Playa, Parque, Desierto).
- Top 5 con nombre guardado en el dispositivo.

## Sonido

- Audio real en `assets/sounds/` (salto, moneda, choque, poder, música) con respaldo a tonos generados por Web Audio API si un archivo falla.
- Crédito y licencia en `assets/sounds/LICENCIA.md`.

## PWA

- Incluye `manifest.webmanifest`, `sw.js` e iconos en `assets/images/`.
- Instalable como app y jugable sin internet tras la primera carga al servir por HTTP/HTTPS.

## Estructura

```text
andres-run/
├── index.html            La página y estructura del juego
├── css/
│   └── style.css         Estilos y diseño responsive
├── js/
│   └── game.js           Lógica completa del juego
├── manifest.webmanifest  Manifiesto PWA
├── sw.js                 Service Worker para offline
└── assets/
    ├── images/           Iconos y recursos visuales
    └── sounds/           Sonidos WAV y LICENCIA.md
```

## Para jugar

Sirve la carpeta `andres-run/` con un servidor web local (por ejemplo `python3 -m http.server`) o GitHub Pages y abre `index.html`.
