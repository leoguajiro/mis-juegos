# Neon Highway — versión 2

Juego 3D en Babylon.js: tu superdeportivo esquiva el tráfico en 3 carriles,
salta, usa turbo y recoge baterías (+75 pts). 3 vidas. 3 pistas (Ciudad Neón,
Desierto, Costa Azul), 8 colores para tu carro y barreras de neón que
aparecen cuando la partida se calienta. El tráfico mezcla el sedán original
con 6 carros nuevos (hatchback, taxi, sedán, SUV, pickup y furgoneta de
reparto; la pickup y la furgoneta van un poco más lentas) y hay un
**Top 10 de récords con nombre, ordenado por baterías** recogidas (los
puntos y la distancia solo desempatan), visible desde el menú y al terminar
la partida.

## Árbol de archivos

```text
neon-highway/
├── index.html              # Menú, HUD, tutorial, pausa/ajustes, fin de partida. Todo en español.
├── manifest.webmanifest    # App instalable ("Añadir a pantalla de inicio")
├── sw.js                   # Service worker: el juego funciona sin conexión tras abrirlo una vez
├── css/style.css           # Todos los estilos (+ fuentes propias con @font-face)
├── js/game.js              # Todo el código del juego (un solo archivo)
├── js/traffic-models-data.js # Los 6 carros nuevos del tráfico (GLB en base64: el conector de GitHub solo sube texto)
└── assets/
    ├── vendor/
    │   ├── babylon.custom.min.js   # Babylon.js 9.38.1 recortado a lo que usa el juego (4,3 MB, ~1 MB gzip)
    │   └── meshopt_decoder.js      # Descompresor de los modelos (servido aquí, no desde la CDN)
    ├── models/
    │   ├── superdeportivo.glb      # Tu carro (comprimido con meshopt, ~0,5 MB)
    │   └── sedan.glb               # El sedán del tráfico; se pinta en amarillo/azul/gris/rojo en el código
    ├── fonts/                      # Orbitron y Rajdhani (woff2, licencia OFL)
    └── icons/                      # Icono de la app (svg + png 192/512 + apple-touch-icon)
```

Antes eran ~17,5 MB de motor y modelos (babylon.js 8,6 MB + loaders 0,9 MB +
5 modelos de 1,5 MB). Ahora son ~5,6 MB sin comprimir y ~1,6 MB por la red (GitHub Pages los sirve comprimidos).

## Cómo probarlo en la computadora

Desde la carpeta de arriba (la que tiene el `index.html` con la lista de juegos):

```bash
python3 -m http.server 8000
```

Y abre http://localhost:8000/ (portada) o http://localhost:8000/neon-highway/.
Hay que servirlo por HTTP; abrir el archivo directamente no carga los modelos.

## Controles

- **Carril:** toca la mitad izquierda / derecha de la pantalla, o desliza a los lados. Teclado: ← → (o A / D).
- **Salto:** desliza hacia arriba. Teclado: Espacio, ↑ o W.
- **Caída rápida:** desliza hacia abajo. Teclado: ↓ o S.
- **Turbo:** mantén el dedo (o el mouse) apretado; Shift o T en el teclado. Se corta en el aire.
- **Pausa / ajustes:** botón ⚙ / ⏸ arriba a la derecha, o Esc / P.

## Qué se guarda en el teléfono (localStorage)

Récord, el Top 10 por baterías con nombres (y el último nombre usado),
música, efectos, vibración, calidad gráfica, pista, color del carro y
si ya viste el tutorial. Claves con el prefijo `neonHighway.v2.`.

## Calidad gráfica

En Ajustes: **Auto** (por defecto), **Baja**, **Media** o **Alta**.

| | Baja | Media | Alta |
|---|---|---|---|
| Resolución máx. | 1x | 1,5x | 2x |
| Sombras | no | 1024 | 2048 |
| Antialias (MSAA) | no | 2x | 4x |
| Bloom / glow / nitidez | no | sí | sí |

Además, la resolución se ajusta sola: baja un poco si el juego va a menos de
45 fps y vuelve a subir cuando va fluido. En **Auto**, si aun así sigue lento,
baja un nivel entero (Alta → Media → Baja).

## Dónde cambiar cosas (en `js/game.js`)

| Quiero cambiar… | Qué tocar |
|---|---|
| Pistas (luces, colores, cielo, niebla) | `TRACKS` y `applyTrack()` |
| Color de tu carro | `applyCarColor()`; los 8 colores del menú están en `index.html` (`data-color`) |
| Colores del tráfico | `SEDAN_PAINTS` |
| Velocidad / turbo | `BASE_SPEED` (20), `MAX_SPEED` (52), `TURBO_SPEED` (84) |
| Salto (altura y caída) | `JUMP_VEL` (13.2) y `JUMP_GRAVITY` (33) |
| Dificultad con el tiempo | `difficulty()` y `spawnTraffic()` |
| Barreras de neón | `makeBarrier()`, `placeBarrier()` |
| Tráfico (huecos, frenado detrás de otro carro) | `requiredSameLaneGap()`, `safeSpawnZ()` y el bloque "same-lane following" en `step()` |
| Baterías (dónde salen) | `spawnBatteryRow()` |
| Pista Costa Azul (cielo, mar, puente, barandales, bolardos) | Bloque "Costa Azul scenery" (`ensureCoast()`, `applyCoast()`, `coastScroll()`) y la entrada `coast` de `TRACKS` |
| Pista Desierto (cielo, mesas, arena, cerca, postes, muro, cactus, señales) | Bloque "Desierto scenery" (`ensureDesert()`, `applyDesert()`, `desertScroll()`, filas `desertRow()`) y la entrada `desert` de `TRACKS` |
| Calidad gráfica | `QUALITY`, `applyQuality()`, `adaptScale()` |
| Música / sonidos | La parte de audio (`startMusic`, `sfx`, `duckMusic`) |
| Menús, HUD, textos | `index.html` y `css/style.css` |
| Un modelo 3D | Sustituye el `.glb` en `assets/models/` (mismos nombres de piezas: `carroceria`, `faros`, `pilotos`, `rueda_DI`…) |

## Pruebas automáticas

`?debug=1` en la URL expone `window.__nh` (solo lectura del estado) para las
pruebas con navegador sin pantalla. `?gpu=1` fuerza el camino de GPU aunque
el navegador use un renderizador por software.

Para Costa Azul, `window.__nh` también ofrece `track`, `setTrack(k)`, `scene` y
`coast` (si está construida, nodos, postes, bolardos y capa de brillos) y
`desert` (si está construido, filas de objetos, instancias y nivel de objetos según la calidad).

## Notas

- Si un modelo no carga, el juego sigue: tu carro usa el modelo procedural y el
  tráfico usa carros procedurales de reserva.
- Si el motor no termina de cargar, el juego lo reintenta solo (hasta 3 veces).
- Para regenerar el motor recortado o los modelos comprimidos, ver `../herramientas/README.md`.
- Al publicar una versión nueva, cambia `CACHE` en `sw.js` para que los teléfonos
  descarguen los archivos nuevos.
