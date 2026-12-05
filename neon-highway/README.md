# Neon Highway — estructura del proyecto

Juego 3D en Babylon.js: tu superdeportivo esquiva el tráfico en 3 carriles,
salta, usa turbo y recoge baterías (+75 pts). 3 vidas. 3 pistas (Ciudad Neón,
Desierto, Costa Azul) y 8 colores para tu carro.

> La jugabilidad es la misma de siempre: no se cambió ningún control,
> salto, puntuación ni vida. Esto es solo una reorganización del código
> para poder mejorarlo por partes — con la mejora de vista y velocidad
> del 5 dic ya aplicada: crucero 52, turbo 84, sombras 2048, niebla
> reducida y menos brillo (los mismos valores de la versión mejorada).

## Árbol de archivos

```text
neon-highway/
├── index.html            # Cáscara fina: menú, HUD, canvas y las cargas de css/js. Sin código del juego.
├── css/
│   └── style.css         # Todos los estilos (antes estaban dentro del <style> del HTML).
├── js/
│   ├── config.js         # Constantes y estado compartido: velocidades, salto, turbo,
│   │                     # vidas, puntuación y la declaración de las variables del juego.
│   ├── audio.js          # Música synthwave, efectos (salto, choque, turbo, batería) y silencio.
│   ├── tracks.js         # El mundo y las 3 pistas: carretera, cielo, torres, desierto,
│   │                     # arcos y applyTrack() (cambia luz y colores según la pista).
│   ├── player.js         # Tu superdeportivo (GLB real), carriles, salto, turbo, colores
│   │                     # de pintura, partículas y la explosión final.
│   ├── traffic.js        # Los 4 sedanes del tráfico (GLB reales), la piscina de 14 carros,
│   │                     # las baterías y las reglas de aparición (huecos para saltar).
│   ├── ui.js             # Pantalla de carga, HUD, menús, pausa, ajustes y controles
│   │                     # (botones, teclado y swipe).
│   └── main.js           # Arranque: crea el motor y la escena, llama a cada init en orden
│                         # y enciende el bucle de juego. Incluye el reintento de carga del motor.
├── assets/
│   ├── vendor/
│   │   ├── babylon.js
│   │   └── babylonjs.loaders.min.js
│   └── models/           # Modelos 3D reales (.glb binarios, no base64)
│       ├── superdeportivo_blanco.glb   # Tu carro
│       ├── sedan_amarillo.glb
│       ├── sedan_azul.glb
│       ├── sedan_gris.glb
│       └── sedan_rojo.glb              # Tráfico (antes faltaban: se usaban carros de mentira)
└── _backup-2026-12-05/   # Copia tal cual del juego anterior (index.html + assets/) por si acaso.
```

Los archivos `js/*.js` son scripts clásicos (no módulos): comparten las
variables globales declaradas en `config.js` y se cargan en el orden que
pone `index.html`. No cambies ese orden.

## Cómo probarlo en la computadora

Desde esta carpeta:

```bash
python3 -m http.server 8000
```

Y abre http://localhost:8000/ en el navegador. Hay que servirlo por HTTP;
abrir el archivo directamente no vale (ver abajo).

## Cómo abrirlo en el iPhone

**No abras el archivo HTML desde la app Archivos.** Con `file://` el
navegador bloquea la carga de los modelos `.glb` y el juego se queda en
negro o sin carros. Ábrelo desde el espacio de Muse **Neon Highway**
(como siempre), que ya lo sirve por HTTP con todos sus archivos.

## Dónde cambiar cosas (para mejoras futuras)

| Quiero cambiar… | Archivo y qué tocar |
|---|---|
| Pistas (luces, colores, cielo, niebla) | `js/tracks.js` → `TRACKS` y `applyTrack()` |
| Color de tu carro | `js/player.js` → `applyCarColor()`; los 8 colores del menú están en `index.html` (`data-color`) |
| Velocidad / turbo | `js/config.js` → `BASE_SPEED`, `MAX_SPEED`, `TURBO_SPEED` |
| Salto (altura y caída) | `js/config.js` → `JUMP_VEL` (13.2) y `JUMP_GRAVITY` (33) |
| Vidas / puntos por batería | `js/config.js` → `lives = 3`; la batería da +75 en `js/main.js` (colisión en el bucle principal) |
| Tráfico (cuántos carros, huecos) | `js/traffic.js` → `spawnTraffic()`, `requiredSameLaneGap()` |
| Música / sonidos | `js/audio.js` |
| Menús, HUD, textos | `index.html` (marcas) y `css/style.css` (aspecto), `js/ui.js` (lógica) |
| Un modelo 3D | Sustituye el `.glb` en `assets/models/` por otro con el mismo nombre |

## Notas

- El archivo viejo `superdeportivo_blanco.glb.b64` (base64 del modelo) ya
  no existe: el juego carga el `.glb` directamente, que es más rápido.
- Si un modelo no carga, el juego sigue funcionando: tu carro usa el
  modelo procedural y el tráfico usa carros procedurales de reserva.
- El espacio de Muse `neon-drift` (v18) no se tocó: esto es solo la
  carpeta de archivos en `~/workspace/mis-juegos/neon-highway/`.
