"use strict";
/* =====================================================================
   JUEGO DE PIANOS — motor de ritmo (Canvas + Web Audio API)
   Las notas se posicionan SIEMPRE desde AudioContext.currentTime
   (reloj maestro de audio), nunca desde frames acumulados.
   ===================================================================== */

/* ---------- Configuración ---------- */
var LANE_COLORS = ["#3dff7a", "#ff4d5e", "#ffd23f", "#3b9dff", "#ff8a2a"];
var LANE_NAMES  = ["Verde", "Rojo", "Amarillo", "Azul", "Naranja"];
var KEYS_4 = ["d", "f", "j", "k"];
var KEYS_5 = ["d", "f", "g", "j", "k"];
var ARROW_MAP = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
var WIN_PERFECT = 0.045, WIN_GOOD = 0.09, WIN_MAX = 0.12;
var MISS_AFTER = 0.32; /* la nota solo se pierde cuando ya salió por abajo sin tocarse */
var APPROACH = 1.7; /* segundos que una nota tarda en caer */
var COUNT_BEAT = 0.85; /* segundos que dura cada número del conteo 3 · 2 · 1 */

var settings = { difficulty: "normal", lanes: 4, calibration: 0 };
