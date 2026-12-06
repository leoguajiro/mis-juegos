# Neon Highway — estructura del proyecto

Juego 3D en Babylon.js: tu superdeportivo esquiva el tráfico en 3 carriles,
salta, usa turbo y recoge baterías (+75 pts). 3 vidas. 3 pistas (Ciudad Neón,
Desierto, Costa Azul) y 8 colores para tu carro.

Versión actual (6 dic 2026, igual que el espacio de Muse `neon-drift`):
menú nuevo limpio con botón "Cómo jugar", explosión realista de la tercera
vida, sin botones en pantalla (solo swipe/teclado), sin luces de debajo de
la carretera, color del carro que sí cambia, y baterías sin destello que ya
no salen dentro de los autos.

## Árbol de archivos

```text
neon-highway/
├── index.html            # Cáscara fina: menú, HUD, canvas y las cargas de css/js. Sin código del juego.
├── css/
│   └── style.css         # Todos los estilos (antes estaban dentro del <style> del HTML).
├── js/
│   └── game.js           # Todo el código del juego en un solo archivo (extraído del
│                         # espacio de Muse neon-drift). Antes estaba dividido en 7 archivos
│                         # (config/audio/tracks/player/traffic/ui/main); esos viejos están
│                         # guardados en _backup-2026-12-05/js/ y ya no se usan.
├── assets/
│   ├── vendor/
│   │   ├── babylon.js
│   │   └── babylonjs.loaders.min.js
│   └── models/           # Modelos 3D reales (.glb binarios, no base64)
│       ├── superdeportivo_blanco.glb   # Tu carro
│       ├── sedan_amarillo.glb
│       ├── sedan_azul.glb
│       ├── sedan_gris.glb
│       └── sedan_rojo.glb              # Tráfico
└── _backup-2026-12-05/   # Copia del juego anterior (index.html + assets/ + js/ viejos).
```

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
negro o sin carros. Ábrelo desde GitHub Pages
(https://leoguajiro.github.io/mis-juegos/neon-highway/) o desde el espacio
de Muse **Neon Highway**, que ya lo sirven por HTTP con todos sus archivos.

## Dónde cambiar cosas (para mejoras futuras)

Todo el código del juego vive en `js/game.js` (un solo archivo):

| Quiero cambiar… | Qué tocar en `js/game.js` |
|---|---|
| Pistas (luces, colores, cielo, niebla) | `TRACKS` y `applyTrack()` |
| Color de tu carro | `applyCarColor()`; los 8 colores del menú están en `index.html` (`data-color`) |
| Velocidad / turbo | `BASE_SPEED`, `MAX_SPEED`, `TURBO_SPEED` |
| Salto (altura y caída) | `JUMP_VEL` (13.2) y `JUMP_GRAVITY` (33) |
| Vidas / puntos por batería | `lives = 3`; la batería da +75 (colisión en el bucle principal) |
| Tráfico (cuántos carros, huecos) | `spawnTraffic()`, `requiredSameLaneGap()` |
| Baterías (dónde salen) | `spawnBatteryRow()` |
| Música / sonidos | La parte de audio (música synthwave, salto, choque, turbo, batería) |
| Menús, HUD, textos | `index.html` (marcas) y `css/style.css` (aspecto) |
| Un modelo 3D | Sustituye el `.glb` en `assets/models/` por otro con el mismo nombre |

## Notas

- El juego carga los `.glb` directamente desde `assets/models/`, que es
  más rápido que base64. Si un modelo no carga, el juego sigue funcionando:
  tu carro usa el modelo procedural y el tráfico usa carros procedurales
  de reserva.
- Si el motor Babylon no termina de cargar, el juego lo reintenta solo
  desde `assets/vendor/` (hasta 3 veces) antes de mostrar un error.
- Esta carpeta es la misma versión que el espacio de Muse `neon-drift`:
  si se cambia algo en un lado, hay que pasarlo al otro para que no se
  vuelvan a desincronizar.
