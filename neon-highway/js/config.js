"use strict";
/* =====================================================================
   Neon Highway — js/config.js
   Shared constants and shared game state.
   Speeds, jump and turbo tuning, lives and scoring live here (same
   values as the improved version: BASE_SPEED 17, MAX_SPEED 52,
   TURBO 84 — the faster cruise/turbo from the 5 Dec improvement —
   JUMP_VEL 13.2, JUMP_GRAVITY 33 — the faster jump from v17/v18).
   The `var` block below declares every variable the init functions
   and boot() assign; it only declares them, it does not reset them.
   Classic scripts (NOT modules): they share one global scope, in the
   load order listed in index.html — exactly like the original single
   inline script. Shared state is declared in js/config.js.
   ===================================================================== */

var errBox = document.getElementById('err');
function showErr(msg){ errBox.style.display='block'; errBox.textContent = 'Something glitched: ' + msg; }
window.addEventListener('error', function(e){ showErr(e.message || 'unknown error'); });
window.addEventListener('unhandledrejection', function(e){ showErr(String(e.reason)); });
var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;


/* ================= Game state (same tuning as the original) ================= */
var state = 'ready'; // ready | playing | paused | over
var pausedFrom = null;
var score = 0, batteryCount = 0, lives = 3, distance = 0;
var speed = 0, BASE_SPEED = 17, MAX_SPEED = 52, TURBO_SPEED = 84;
var turboOn = false, turboLevel = 0, keyTurbo = false, holdPending = false;
var playerX = 0, targetX = 0, velY = 0, playerY = 0, grounded = true, fastFalling = false;
// Snappy jump: up and straight back down — air time is
// 2*JUMP_VEL/JUMP_GRAVITY = 0.8s, apex ≈ 2.6 (sedans clear at ≤1.92)
var JUMP_VEL = 13.2, JUMP_GRAVITY = 33;
var LANE_X = [-2.4, 0, 2.4];
var laneIndex = 1;
var spawnTimer = 0, batteryTimer = 1.2;
var invincibleUntil = 0, shake = 0, elapsed = 0, energySurge = 0, thrusterBoost = 0;
var deathTimer = 0; // counts up while state === 'dying' (final explosion)
var sessionBest = 0;

var scoreEl = document.getElementById('scoreVal');
var batteryEl = document.getElementById('batteryVal');
var heartsEl = document.getElementById('hearts');
var speedFill = document.getElementById('speedFill');
var turboBadge = document.getElementById('turboBadge');
var flashEl = document.getElementById('flash');
var startCard = document.getElementById('startCard');
var overCard = document.getElementById('overCard');
var pauseCard = document.getElementById('pauseCard');
var pausedScoreEl = document.getElementById('pausedScore');
var toggleMusicEl = document.getElementById('toggleMusic');
var toggleSfxEl = document.getElementById('toggleSfx');
var LIFE_CAR_SVG = '<svg viewBox="0 0 36 18" aria-hidden="true"><path d="M1.5 12.2c3.8-.5 5.8-1 7.6-2.9C10.7 7.6 12.4 6 16.2 6c3.4 0 5.4 1.1 6.9 2.5 1 1 2.3 1.6 4.2 1.9 3 .4 5.2.9 5.2 2v1.4c0 .5-.4.9-.9.9h-2.1a4.6 4.6 0 0 1-9 0H15a4.6 4.6 0 0 1-9 0H2.4c-.5 0-.9-.4-.9-.9v-1.6z"/><circle cx="10.5" cy="14.6" r="2.3" fill="#0b1220"/><circle cx="25.5" cy="14.6" r="2.3" fill="#0b1220"/><path d="M13.2 8.6c.8-.9 1.7-1.3 3-1.3 1.5 0 2.6.5 3.6 1.4l.7.7h-7.9l.6-.8z" fill="#bfe9ff" opacity=".9"/></svg>';
function updateHUD(){
  scoreEl.textContent = Math.floor(score).toLocaleString('en-US');
  batteryEl.textContent = '⚡ ' + batteryCount;
  var h = '';
  for(var i=0;i<3;i++) h += '<span class="life-car' + (i < lives ? '' : ' lost') + '">' + LIFE_CAR_SVG + '</span>';
  heartsEl.innerHTML = h;
  var pct = 12 + ((speed - BASE_SPEED) / (TURBO_SPEED - BASE_SPEED)) * 88;
  speedFill.style.width = Math.max(8, Math.min(100, pct)) + '%';
}
updateHUD(); // populate lives/score even before the engine boots


/* ---- Shared game state -------------------------------------------------
   Declared here so every file can read and write it. Each variable is
   assigned by the init function of its area (tracks.js / player.js /
   traffic.js / ui.js) or by boot() in main.js, in the original order. */
var canvas, engine, dprCap, SOFTWARE_GL, scene, camera, baseFov, hemi, moon, shadows, fillL, fillR, pipeline, glow, softDot;  // boot_open
var skyMatRef, skyTexCache, farGroundMatRef, farGround, roadMatRef, shoulderMatRef, edgeMatLRef, edgeMatRRef, dashMat, dashes, buildingMats, buildings, signBaseColors, signMats, signs, poleMat, lampMat, lamps, duneMat, duneMat2, mesaMat, mesaBaseMat, mesaCapMat, cactusMat, rockMat, dunes, mesas, desertNear, RING_CYAN, RING_RED, ringMats, rings, streakMat, streaks;  // world
var heroPaint, currentTrack, currentCarColor, currentCarColorLabel, heroPaintMats, heroDark, heroCarbon, heroGlass, heroChrome, tireMat, rimMat, rimDark, headMat, tailMatHero, hero, heroBody, heroWheels, underglowLight, heroKey, jetMatOuter, jetMatInner, rearJets, thrustMat, downJets;  // hero
var TRACK_LABELS, TRACKS;  // tracks
var exhaust, burst;  // particles
var explosionPS, smokePS, fireballMat, fireball, shockMat, shockwave, explosionLight, debrisMats, debris, explosionAge;  // explosion
var trafficPool, obstacles, SEDAN_FILES, sedanTemplates, sedanLoadsDone, trafficPaints, trafficGlass, trafficTire;  // traffic
var cellShell, cellRingMat, cells, batteries;  // batteries
var dragId, dragStartX, dragStartY, dragStartT, swipedUp, swipedDown, laneSwiped;  // input
var camPos, scaleLevel, scaleTimer, scaleFrames;  // mainloop

