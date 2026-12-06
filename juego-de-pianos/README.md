# Juego de Pianos — estructura del proyecto

Juego de ritmo estilo Piano Tiles para niños: las teclas cuadraditas 3D
bajan por una pista de 4 carriles (o 5), se tocan en orden en cuanto
salen, las largas se mantienen apretadas y su luz se desliza hasta el
final. Conteo 3 · 2 · 1 que arranca la música al llegar al "1", puntaje
con combo y multiplicador, estrellas y coronas de progreso, Modo
Arcoíris y dos idiomas (español / inglés).

> La jugabilidad es la misma de siempre: no se cambió ningún toque,
> puntaje ni canción. Esto es solo una reorganización del código para
> poder mejorarlo por partes, igual que se hizo con Neon Highway.
> Incluye el arreglo del 5 dic: la tarjeta de **Ajustes** volvió al menú
> (dificultad, carriles 4 o 5 y calibración de audio), conectada al
> código que ya existía pero no tenía botones en pantalla.

## Árbol de archivos

```text
juego-de-pianos/
├── index.html            # Cáscara fina: menú, HUD, canvas y las cargas de css/js. Sin código del juego.
├── css/
│   └── style.css         # Todos los estilos (antes estaban dentro del <style> del HTML).
├── js/
│   ├── config.js         # Constantes del motor: colores de carril, teclas, ventanas de
│   │                     # acierto (PERFECTO/BIEN), velocidad de caída y `settings`
│   │                     # (dificultad, carriles y calibración, con sus valores por defecto).
│   ├── i18n.js           # Los textos en español e inglés y el cambio de idioma.
│   ├── audio.js          # El AudioContext compartido (reloj maestro del juego).
│   ├── songs.js          # Las 2 melodías sintetizadas, el generador automático de notas
│   │                     # para MP3/OGG y la decodificación de audio sin frizar el iPhone.
│   ├── game.js           # Estado de la partida, filtro de dificultad, juicio de toques
│   │                     # (aciertos, fallos, sostenidas), combo, multiplicador y Arcoíris.
│   ├── render.js         # Todo el dibujo en Canvas: fondo pastel, pista, las teclas 3D,
│   │                     # la luz que se desliza en las largas, partículas y el bucle.
│   └── main.js           # Flujo de partida (conteo, pausa, resultados), controles de
│                         # tacto y teclado, la carga de las canciones incluidas y de tu
│                         # MP3, y el arranque inicial.
├── assets/               # Las canciones incluidas (MP3 reales, no base64)
│   ├── techno-duck.mp3
│   ├── shrek-funkytown.mp3
│   └── holly-dolly.mp3
└── _backup-2026-12-05/   # Copia tal cual del index.html anterior (un solo archivo), por si acaso.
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
navegador bloquea la carga de los MP3 de `assets/` y las canciones
incluidas no suenan. Ábrelo desde el espacio de Muse **Juego de
Pianos** (como siempre), que ya lo sirve por HTTP con todos sus
archivos.

## Dónde cambiar cosas (para mejoras futuras)

| Quiero cambiar… | Archivo y qué tocar |
|---|---|
| Dificultad (qué tan juntas van las notas) | `js/game.js` → `applyDifficulty()`; los valores elegidos viven en `settings` (`js/config.js`) |
| Carriles (4 o 5) y sus colores | `js/config.js` → `settings.lanes`, `LANE_COLORS`, `KEYS_4` / `KEYS_5` |
| Calibración de audio | `js/config.js` → `settings.calibration`; se aplica en `judgeTime()` (`js/game.js`) |
| Velocidad de caída de las teclas | `js/config.js` → `APPROACH` (1.7 s) |
| Ventanas de acierto | `js/config.js` → `WIN_PERFECT`, `WIN_GOOD`, `WIN_MAX` |
| Las teclas 3D y la luz de las largas | `js/render.js` → `draw()` |
| Una canción incluida | Sustituye el `.mp3` en `assets/` por otro con el mismo nombre |
| Textos / idiomas | `js/i18n.js` → `I18N` |
| Menús, HUD, aspecto | `index.html` (marcas) y `css/style.css` (aspecto), `js/main.js` (lógica) |

## Notas

- El espacio de Muse `juego-de-pianos` no se separó: ahí el juego sigue
  en un solo `index.html`, porque así es como se sirven esos espacios.
  Esta carpeta es la copia separada en archivos, lista para subir al
  repo `mis-juegos` de GitHub igual que Neon Highway.
- Los ajustes (dificultad, carriles, calibración) se eligen en el menú
  antes de jugar; cambiar los carriles regenera las notas de las
  canciones incluidas sin volver a descargar el MP3.
