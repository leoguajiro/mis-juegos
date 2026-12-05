"use strict";
/* =====================================================================
   Neon Highway — js/ui.js
   Everything on screen: loading screen, HUD, start / game-over /
   pause cards, track & colour pickers, settings toggles, and all
   input (buttons, keyboard, swipe). initInput() binds the controls;
   it runs inside boot(), once the scene exists.
   Classic scripts (NOT modules): they share one global scope, in the
   load order listed in index.html — exactly like the original single
   inline script. Shared state is declared in js/config.js.
   ===================================================================== */

/* ================= Loading screen =================
   Shown from the very first paint, like a console game's loading
   screen, and held until the Babylon engine has actually booted
   (bootReady) AND a minimum warm-up time has passed — that window
   is what lets the scene, the textures and the GLB hero finish
   activating behind it. Progress eases toward 88% while waiting
   and only completes once the engine is truly up; a hard fallback
   guarantees the screen can never trap the player. */
var loadingDone = false, bootReady = false;
var loadPct = 0, loadStartT = performance.now();
var loadScreenEl = document.getElementById('loadingScreen');
var loadFillEl = document.getElementById('loadFill');
var loadPctEl = document.getElementById('loadPct');
var loadStatusEl = document.getElementById('loadStatus');
var LOAD_STATUSES = [
  [0, 'Cargando…'],
  [12, 'Encendiendo el motor 3D…'],
  [34, 'Cargando tu superdeportivo…'],
  [56, 'Iluminando la ciudad de neón…'],
  [76, 'Calentando los propulsores…'],
  [92, 'Ajustando la pista…'],
  [100, '¡Listo!']
];
function finishLoading(){
  if(loadingDone) return;
  loadingDone = true;
  loadPct = 100;
  if(loadFillEl) loadFillEl.style.width = '100%';
  if(loadPctEl) loadPctEl.textContent = '100%';
  if(loadStatusEl) loadStatusEl.textContent = '¡Listo!';
  setTimeout(function(){
    if(loadScreenEl) loadScreenEl.classList.add('done');
    var sc = document.getElementById('startCard');
    if(sc) sc.classList.remove('hidden');
    setTimeout(function(){ if(loadScreenEl) loadScreenEl.style.display = 'none'; }, 650);
  }, 320);
}
var loadTimer = setInterval(function(){
  var elapsedMs = performance.now() - loadStartT;
  var cap = bootReady ? 100 : 88;
  // Fast at first, easing off as it approaches the cap
  var stepPct = (cap - loadPct) * 0.055 + 0.35;
  loadPct = Math.min(cap, loadPct + stepPct);
  // Never finish before the engine is up and ~1.9 s have passed,
  // so everything behind the screen has time to activate.
  if(bootReady && elapsedMs > 1900 && loadPct > 97){
    clearInterval(loadTimer);
    finishLoading();
    return;
  }
  if(loadFillEl) loadFillEl.style.width = loadPct.toFixed(1) + '%';
  if(loadPctEl) loadPctEl.textContent = Math.floor(loadPct) + '%';
  if(loadStatusEl){
    var txt = LOAD_STATUSES[0][1];
    for(var li=0; li<LOAD_STATUSES.length; li++) if(loadPct >= LOAD_STATUSES[li][0]) txt = LOAD_STATUSES[li][1];
    loadStatusEl.textContent = txt;
  }
}, 90);
setTimeout(function(){
  if(bootReady){ clearInterval(loadTimer); finishLoading(); return; }
  // Engine still booting (slow first download of the 3D engine):
  // keep the loading screen up while the boot retry logic works,
  // instead of revealing the menu over a dead black canvas at 7 s.
  var waitRetry = setInterval(function(){
    if(bootReady || performance.now() - loadStartT > 25000){
      clearInterval(waitRetry); clearInterval(loadTimer); finishLoading();
    }
  }, 400);
}, 7000); // never trap the player


function resetGame(){
  while(obstacles.length) releaseCar(obstacles[0]);
  while(batteries.length) releaseCell(batteries[0]);
  score = 0; batteryCount = 0; lives = 3; distance = 0;
  speed = BASE_SPEED; playerX = 0; targetX = 0; playerY = 0; velY = 0; grounded = true; fastFalling = false;
  laneIndex = 1; spawnTimer = 0.55; batteryTimer = 0.9;
  invincibleUntil = 0; shake = 0; thrusterBoost = 0; energySurge = 0;
  deathTimer = 0; resetExplosion();
  turboOn = false; turboLevel = 0; holdPending = false; turboSoundStop();
  hero.position.set(0, 0, 0); hero.rotation.set(0, 0, 0);
  hero.setEnabled(true);
  updateHUD();
}

function syncBodyState(){ document.body.classList.toggle('is-playing', state === 'playing'); }

function refreshToggles(){
  if(toggleMusicEl){ toggleMusicEl.classList.toggle('on', musicEnabled); toggleMusicEl.setAttribute('aria-checked', musicEnabled ? 'true' : 'false'); }
  if(toggleSfxEl){ toggleSfxEl.classList.toggle('on', sfxEnabled); toggleSfxEl.setAttribute('aria-checked', sfxEnabled ? 'true' : 'false'); }
}

function openPause(){
  if(state === 'paused') return;
  pausedFrom = state;
  if(state === 'playing'){
    state = 'paused';
    turboOn = false; holdPending = false; keyTurbo = false; turboSoundStop();
  }
  if(pausedScoreEl) pausedScoreEl.textContent = Math.floor(score).toLocaleString('en-US');
  var resumeBtn = document.getElementById('btnResume');
  if(resumeBtn) resumeBtn.textContent = pausedFrom === 'playing' ? '▶  CONTINUAR' : '✕  CERRAR';
  refreshToggles();
  pauseCard.classList.remove('hidden');
  syncBodyState();
}

function closePause(){
  pauseCard.classList.add('hidden');
  if(state === 'paused'){ state = 'playing'; }
  pausedFrom = null;
  syncBodyState();
}

function togglePause(){
  if(!loadingDone) return; // nothing to pause behind the loading screen
  if(state === 'paused' || !pauseCard.classList.contains('hidden')) closePause();
  else openPause();
}

function quitToMenu(){
  pauseCard.classList.add('hidden');
  overCard.classList.add('hidden');
  turboOn = false; turboSoundStop(); holdPending = false; keyTurbo = false;
  resetGame();
  state = 'ready'; pausedFrom = null;
  startCard.classList.remove('hidden');
  syncBodyState();
}

function startGame(){
  if(!loadingDone) return; // the loading screen owns the first seconds
  audio();
  resetGame();
  state = 'playing'; pausedFrom = null;
  startCard.classList.add('hidden');
  overCard.classList.add('hidden');
  pauseCard.classList.add('hidden');
  syncBodyState();
  sfx('start');
  startMusic();
}

function endGame(){
  state = 'over'; pausedFrom = null;
  syncBodyState();
  turboOn = false; turboSoundStop();
  var isBest = score > sessionBest;
  if(isBest) sessionBest = Math.floor(score);
  document.getElementById('finalScore').textContent = Math.floor(score).toLocaleString('en-US');
  document.getElementById('finalBatteries').textContent = batteryCount;
  document.getElementById('finalDist').innerHTML = Math.floor(distance).toLocaleString('en-US') + '<small> m</small>';
  document.getElementById('newBest').style.display = isBest && score > 0 ? 'block' : 'none';
  overCard.classList.remove('hidden');
  sfx('over');
}

function moveLane(dir){
  if(state !== 'playing') return;
  var next = Math.max(0, Math.min(2, laneIndex + dir));
  if(next === laneIndex) return;
  laneIndex = next;
  targetX = LANE_X[laneIndex];
}

function doJump(){
  if(state !== 'playing' || !grounded) return;
  // Turbo cuts the moment the car leaves the road (see spawn gap rules)
  if(turboOn){ turboOn = false; turboSoundStop(); }
  if(speed > MAX_SPEED) speed = MAX_SPEED;
  velY = JUMP_VEL; grounded = false; fastFalling = false;
  thrusterBoost = 1;
  sfx('jump');
  var jb = document.getElementById('btnJump');
  if(jb){ jb.classList.add('held'); setTimeout(function(){ jb.classList.remove('held'); }, 180); }
}

function doFastFall(){
  if(state !== 'playing' || grounded || fastFalling) return;
  fastFalling = true;
  velY = Math.min(velY, -26);
  thrusterBoost = 0;
  tone(620, .18, 'sine', .10, 140);
}

function onHit(ob){
  ob.hit = true;
  lives--;
  updateHUD();
  sfx('hit');
  flashEl.classList.add('on');
  setTimeout(function(){ flashEl.classList.remove('on'); }, 130);
  if(!REDUCED) shake = 0.45;
  invincibleUntil = elapsed + 1.4;
  ob.root.position.z -= 3.5; // knock it past the player so it can't hit twice
  fireBurst(playerX, 0.8, 0.5);
  if(lives <= 0){
    // Last life: the car explodes and is destroyed. The game-over
    // card waits until the blast has played out (see 'dying' in step).
    state = 'dying'; deathTimer = 0;
    turboOn = false; holdPending = false; keyTurbo = false; turboSoundStop();
    explodeCar();
    hero.setEnabled(false);
    syncBodyState();
  }
}

function bindHold(id, on, off){
  var el = document.getElementById(id);
  function dn(e){ e.preventDefault(); audio(); el.classList.add('held'); on(); }
  function up(e){ if(e) e.preventDefault(); el.classList.remove('held'); off(); }
  el.addEventListener('pointerdown', dn);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointerleave', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', function(e){ e.preventDefault(); });
}

function swipeTargetOk(e){
  var t = e.target;
  return t === canvas;
}

function swipeBegin(x, y, id){
  dragId = id; dragStartX = x; dragStartY = y; dragStartT = performance.now();
  swipedUp = false; swipedDown = false; laneSwiped = false;
  holdPending = true;
}

function swipeMove(x, y, id){
  if(dragId === null || id !== dragId || state !== 'playing') return;
  var dx = x - dragStartX, dy = y - dragStartY;
  if(!swipedUp && !swipedDown && dy < -38 && Math.abs(dy) > Math.abs(dx) * 1.15){
    swipedUp = true; holdPending = false; doJump();
  } else if(!swipedDown && !swipedUp && dy > 38 && Math.abs(dy) > Math.abs(dx) * 1.15){
    swipedDown = true; holdPending = false; doFastFall();
  }
  if(!laneSwiped && !swipedUp && !swipedDown && Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.15){
    laneSwiped = true; holdPending = false;
    moveLane(dx > 0 ? 1 : -1);
  }
}

function swipeEnd(x, y, id){
  if(dragId === null || id !== dragId) return;
  if(state === 'playing' && !laneSwiped && !swipedUp && !swipedDown){
    var dx = x - dragStartX, dy = y - dragStartY;
    if(Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.15) moveLane(dx > 0 ? 1 : -1);
    else if(dy < -44 && Math.abs(dy) > Math.abs(dx) * 1.15) doJump();
  }
  dragId = null; holdPending = false;
}

function onResize(){
  var w = window.innerWidth, h = window.innerHeight;
  var aspect = w / Math.max(1, h);
  baseFov = aspect < 0.7 ? 1.36 : 1.15;
}

function initInput(){
  /* ================= Input ================= */
  document.getElementById('btnStart').addEventListener('click', startGame);
  document.getElementById('btnAgain').addEventListener('click', startGame);
  document.getElementById('btnSettings').addEventListener('click', function(e){ e.stopPropagation(); audio(); togglePause(); });
  document.getElementById('btnResume').addEventListener('click', function(){ closePause(); });
  document.getElementById('btnRestartPause').addEventListener('click', function(){ startGame(); });
  document.getElementById('btnQuitMenu').addEventListener('click', function(){ quitToMenu(); });
  toggleMusicEl.addEventListener('click', function(){
    musicEnabled = !musicEnabled; refreshToggles();
    if(musicEnabled){ audio(); startMusic(); } else { stopMusic(); }
  });
  toggleSfxEl.addEventListener('click', function(){
    sfxEnabled = !sfxEnabled; refreshToggles();
    if(!sfxEnabled) turboSoundStop();
    else { audio(); tone(880, .08, 'sine', .08); }
  });
  refreshToggles();
  document.addEventListener('visibilitychange', function(){ if(document.hidden && state === 'playing') openPause(); });
  bindHold('btnLeft', function(){ moveLane(-1); }, function(){});
  bindHold('btnRight', function(){ moveLane(1); }, function(){});
  bindHold('btnJump', function(){ doJump(); }, function(){});

  window.addEventListener('keydown', function(e){
    if(e.key === 'Escape' || e.key === 'p' || e.key === 'P'){ togglePause(); e.preventDefault(); return; }
    if(e.repeat) { if(e.code === 'Space') e.preventDefault(); return; }
    audio();
    if(state === 'paused'){ return; }
    if(state === 'playing'){
      if(e.key === 'ArrowLeft' || e.key === 'a') moveLane(-1);
      else if(e.key === 'ArrowRight' || e.key === 'd') moveLane(1);
      else if(e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w'){ doJump(); e.preventDefault(); }
      else if(e.key === 'ArrowDown' || e.key === 's') doFastFall();
      else if(e.key === 'Shift' || e.key === 't') keyTurbo = true;
    } else if(e.key === ' ' || e.key === 'Enter'){
      startGame(); e.preventDefault();
    }
  });
  window.addEventListener('keyup', function(e){
    if(e.key === 'Shift' || e.key === 't') keyTurbo = false;
  });
  window.addEventListener('blur', function(){ keyTurbo = false; holdPending = false; dragId = null; if(state === 'playing') openPause(); });

  // Swipe anywhere: sideways = one lane, up = jump, down = fast fall,
  // press-and-hold (140 ms, no swipe) = turbo.
  dragId = null, dragStartX = 0, dragStartY = 0, dragStartT = 0;
  swipedUp = false, swipedDown = false, laneSwiped = false;
  window.addEventListener('pointerdown', function(e){
    audio();
    if(swipeTargetOk(e)) swipeBegin(e.clientX, e.clientY, e.pointerId);
  }, { passive: true });
  window.addEventListener('pointermove', function(e){ swipeMove(e.clientX, e.clientY, e.pointerId); }, { passive: true });
  window.addEventListener('pointerup', function(e){ swipeEnd(e.clientX, e.clientY, e.pointerId); }, { passive: true });
  window.addEventListener('pointercancel', function(e){ swipeEnd(e.clientX, e.clientY, e.pointerId); }, { passive: true });
  window.addEventListener('touchmove', function(e){ if(e.cancelable) e.preventDefault(); }, { passive: false });

  window.addEventListener('resize', onResize);
  onResize();
}

