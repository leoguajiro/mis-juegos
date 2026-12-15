# Andres Run

Juego de correr sin fin para teléfono e iPad.

- Toca la pantalla para saltar, toca dos veces para doble salto.
- Desliza hacia abajo o usa el botón RODAR para hacerte bola y rodar como Sonic.
- Recoge monedas, compra gorras, camisetas y zapatillas en la tienda.
- Poderes: escudo, imán, estrella invencible y cámara lenta.
- Al perder, guarda tu nombre en el Top 5.

## Estructura

El juego está separado por partes, para poder mejorar cada una por su lado:

```text
andres-run/
├── index.html        La página y la estructura del juego
├── css/
│   └── style.css     Todos los estilos y colores
├── js/
│   └── game.js       Toda la lógica del juego
└── assets/
    ├── images/       Imágenes, sprites y fondos
    └── sounds/       Sonidos y música
```

Para jugar, sirve la carpeta con un servidor web (por ejemplo GitHub Pages)
y abre `index.html`. No basta con abrir el HTML suelto en algunos navegadores,
porque carga `css/style.css` y `js/game.js` como archivos aparte.
