
    (function(){
    "use strict";
    /* ---- Error overlay (filtered) ----------------------------------
       Only errors that really come from the game itself reach the
       player. Noise from browser extensions, cross-origin scripts
       ("Script error."), ResizeObserver loop warnings and aborted
       fetches is ignored, and the same message is never repeated.
       The box can be tapped to dismiss it. */
    var errBox = document.getElementById('err');
    var errShown = {};
    function showErr(msg){
      msg = String(msg || 'error desconocido');
      if(errShown[msg]) return; errShown[msg] = true;
      errBox.style.display = 'block';
      errBox.textContent = 'Algo falló: ' + msg + ' (toca para cerrar)';
    }
    if(errBox) errBox.addEventListener('click', function(){ errBox.style.display = 'none'; });
    var ERR_NOISE = /^Script error\.?$|ResizeObserver loop|AbortError|The play\(\) request was interrupted|NotAllowedError|chrome-extension:|moz-extension:|safari-extension:/i;
    function ownSource(file){
      if(!file) return true; // inline / unknown: treat as ours
      try{ return new URL(file, location.href).origin === location.origin; }catch(e){ return false; }
    }
    window.addEventListener('error', function(e){
      if(!e || e.target && e.target !== window) return; // resource load errors (handled by the loaders)
      var m = e.message || '';
      if(ERR_NOISE.test(m) || !ownSource(e.filename)) return;
      showErr(m);
    });
    window.addEventListener('unhandledrejection', function(e){
      var r = e && e.reason, m = r && (r.message || String(r)) || '';
      if(ERR_NOISE.test(m) || (r && r.name === 'AbortError')) return;
      // Model / decoder fetch failures already fall back to procedural cars
      if(/\.glb|meshopt|Unable to load|Failed to fetch|LoadFileError|RuntimeError/i.test(m)) return;
      showErr(m);
    });

    /* ---- Reduced motion: live, not just read once at load ---------- */
    var REDUCED = false;
    (function(){
      if(!window.matchMedia) return;
      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      REDUCED = mq.matches;
      var onChange = function(ev){ REDUCED = ev.matches; };
      if(mq.addEventListener) mq.addEventListener('change', onChange);
      else if(mq.addListener) mq.addListener(onChange);
    })();

    /* ---- Saved data (localStorage, never throws) -------------------
       Best score, music / sound / vibration, track, car colour, the
       graphics quality and whether the first-run tutorial was seen. */
    var STORE_PREFIX = 'neonHighway.v2.';
    function loadPref(key, fallback){
      try{
        var v = window.localStorage.getItem(STORE_PREFIX + key);
        if(v === null || v === undefined) return fallback;
        return JSON.parse(v);
      }catch(e){ return fallback; }
    }
    function savePref(key, value){
      try{ window.localStorage.setItem(STORE_PREFIX + key, JSON.stringify(value)); }catch(e){}
    }
    function fmtNum(n){ return Math.floor(n).toLocaleString('es-MX'); }

    /* ---- Screen-reader announcements (aria-live) ------------------- */
    var srLiveEl = document.getElementById('srLive');
    function announce(text){
      if(!srLiveEl) return;
      srLiveEl.textContent = '';
      setTimeout(function(){ srLiveEl.textContent = text; }, 40);
    }

    /* ---- Haptics (Android / browsers that support it; iOS ignores) - */
    var hapticsEnabled = loadPref('haptics', true);
    function buzz(pattern){
      if(!hapticsEnabled || !navigator.vibrate) return;
      try{ navigator.vibrate(pattern); }catch(e){}
    }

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
        if(sc){
          if(window.nhShowDialog) window.nhShowDialog(sc, document.getElementById('btnStart'));
          else sc.classList.remove('hidden');
        }
        document.body.classList.add('is-menu');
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

    /* ================= Audio (Web Audio synth, created on first tap) ================= */
    var AC = null;
    var musicEnabled = loadPref('music', true), sfxEnabled = loadPref('sfx', true);
    var MUSIC_VOL = 0.16, MUSIC_DUCK = 0.035;
    var musicGain = null, sfxGain = null;
    function ensureGains(){
      if(!AC) return;
      if(!musicGain){ try{ musicGain = AC.createGain(); musicGain.gain.value = MUSIC_VOL; musicGain.connect(AC.destination); }catch(e){} }
      if(!sfxGain){ try{ sfxGain = AC.createGain(); sfxGain.gain.value = 1; sfxGain.connect(AC.destination); }catch(e){} }
    }
    function audio(){
      if(!AC){ try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ AC = null; } }
      if(AC && AC.state === 'suspended') AC.resume();
      ensureGains();
      return AC;
    }
    function tone(freq, dur, type, vol, slideTo){
      if(!AC || !sfxEnabled) return;
      try{
        var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
        o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
        if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
        g.gain.setValueAtTime(vol || 0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g); g.connect(sfxGain || AC.destination); o.start(t); o.stop(t + dur + 0.02);
      }catch(e){}
    }
    function noiseBurst(dur, vol, freqFrom, freqTo){
      if(!AC || !sfxEnabled) return;
      try{
        var len = Math.floor(AC.sampleRate * dur), buf = AC.createBuffer(1, len, AC.sampleRate);
        var d = buf.getChannelData(0);
        for(var i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
        var src = AC.createBufferSource(); src.buffer = buf;
        var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
        var t = AC.currentTime;
        f.frequency.setValueAtTime(freqFrom, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + dur);
        var g = AC.createGain(); g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(f); f.connect(g); g.connect(sfxGain || AC.destination); src.start(t);
      }catch(e){}
    }
    var turboNodes = null;
    function turboSoundStart(){
      if(!AC || turboNodes || !sfxEnabled) return;
      try{
        var len = AC.sampleRate * 1.2, buf = AC.createBuffer(1, len, AC.sampleRate);
        var d = buf.getChannelData(0);
        for(var i=0;i<len;i++) d[i] = Math.random()*2-1;
        var noise = AC.createBufferSource(); noise.buffer = buf; noise.loop = true;
        var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.value = 700;
        var g = AC.createGain(); g.gain.value = 0.0;
        g.gain.linearRampToValueAtTime(0.055, AC.currentTime + 0.25);
        var osc = AC.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 68;
        var og = AC.createGain(); og.gain.value = 0.016;
        noise.connect(f); f.connect(g); g.connect(sfxGain || AC.destination);
        osc.connect(og); og.connect(sfxGain || AC.destination);
        noise.start(); osc.start();
        turboNodes = { noise: noise, osc: osc, g: g, f: f };
      }catch(e){ turboNodes = null; }
    }
    function turboSoundStop(){
      if(!turboNodes) return;
      var nodes = turboNodes; turboNodes = null;
      try{
        nodes.g.gain.cancelScheduledValues(AC.currentTime);
        nodes.g.gain.setValueAtTime(nodes.g.gain.value, AC.currentTime);
        nodes.g.gain.linearRampToValueAtTime(0.0, AC.currentTime + 0.18);
        setTimeout(function(){ try{ nodes.noise.stop(); }catch(e){} try{ nodes.osc.stop(); }catch(e){} }, 240);
      }catch(e){}
    }
    /* ================= Background music — synthwave loop (Web Audio) =================
       A 4-bar loop in A minor (Am – F – C – G) at 112 BPM, scheduled
       ahead with a look-ahead timer: soft pad chords, a pulsing bass,
       a square-wave arpeggio and a simple kick/hat. No audio files,
       everything is synthesised, and it runs through its own gain so
       it can be muted independently of the sound effects. */
    var musicOn = false, musicTimer = null, musicStep = 0, nextStepTime = 0;
    function midiHz(n){ return 440 * Math.pow(2, (n - 69) / 12); }
    var MUSIC_CHORDS = [
      { root: 33, tones: [57, 60, 64] },
      { root: 29, tones: [53, 57, 60] },
      { root: 36, tones: [55, 60, 64] },
      { root: 31, tones: [55, 59, 62] }
    ];
    function musicTone(freq, time, dur, type, vol){
      if(!AC || !musicGain) return;
      try{
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, time);
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(vol, time + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, time + dur);
        if(type === 'sawtooth' || type === 'square'){
          var f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = type === 'sawtooth' ? 850 : 2300;
          o.connect(f); f.connect(g);
        } else { o.connect(g); }
        g.connect(musicGain); o.start(time); o.stop(time + dur + 0.05);
      }catch(e){}
    }
    function kickAt(time){
      if(!AC || !musicGain) return;
      try{
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(140, time); o.frequency.exponentialRampToValueAtTime(42, time + 0.14);
        g.gain.setValueAtTime(0.30, time); g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
        o.connect(g); g.connect(musicGain); o.start(time); o.stop(time + 0.18);
      }catch(e){}
    }
    function hatAt(time, vol){
      if(!AC || !musicGain) return;
      try{
        var len = Math.floor(AC.sampleRate * 0.05), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
        for(var i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
        var src = AC.createBufferSource(); src.buffer = buf;
        var f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6800;
        var g = AC.createGain(); g.gain.setValueAtTime(vol, time); g.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
        src.connect(f); f.connect(g); g.connect(musicGain); src.start(time);
      }catch(e){}
    }
    function scheduleMusicStep(step, time){
      var bar = Math.floor(step / 8) % 4, idx = step % 8, chord = MUSIC_CHORDS[bar];
      if(idx === 0){
        for(var i=0;i<chord.tones.length;i++){
          musicTone(midiHz(chord.tones[i]), time, 2.05, 'triangle', 0.055);
          musicTone(midiHz(chord.tones[i] + 12), time, 2.05, 'sine', 0.018);
        }
      }
      var bassMidi = chord.root + ((idx === 2 || idx === 6) ? 12 : 0);
      musicTone(midiHz(bassMidi), time, 0.24, 'sawtooth', idx % 2 === 0 ? 0.10 : 0.06);
      musicTone(midiHz(bassMidi), time, 0.24, 'sine', 0.13);
      var arpSeq = [0, 1, 2, 1, 0, 2, 1, 2];
      var arpMidi = chord.tones[arpSeq[idx]] + 12;
      musicTone(midiHz(arpMidi), time, 0.22, 'square', 0.026);
      musicTone(midiHz(arpMidi + 12), time, 0.16, 'sine', 0.014);
      if(idx % 2 === 0) kickAt(time);
      hatAt(time, idx % 2 === 1 ? 0.032 : 0.012);
    }
    function musicScheduler(){
      if(!musicOn || !AC) return;
      while(nextStepTime < AC.currentTime + 0.35){
        scheduleMusicStep(musicStep, nextStepTime);
        nextStepTime += 60 / 112 / 2;
        musicStep = (musicStep + 1) % 32;
      }
    }
    function startMusic(){
      if(!musicEnabled) return;
      audio(); if(!AC) return; ensureGains();
      if(musicOn) return;
      musicOn = true; musicStep = 0; nextStepTime = AC.currentTime + 0.08;
      if(musicTimer) clearInterval(musicTimer);
      musicTimer = setInterval(musicScheduler, 90);
      musicScheduler();
    }
    function stopMusic(){
      musicOn = false;
      if(musicTimer){ clearInterval(musicTimer); musicTimer = null; }
    }
    /* Pause ducks the music instead of cutting it: it drops to a soft
       background level while the pause card is up and comes back up
       smoothly on resume. */
    function duckMusic(ducked){
      if(!AC || !musicGain) return;
      try{
        var t = AC.currentTime;
        musicGain.gain.cancelScheduledValues(t);
        musicGain.gain.setValueAtTime(musicGain.gain.value, t);
        musicGain.gain.linearRampToValueAtTime(ducked ? MUSIC_DUCK : MUSIC_VOL, t + 0.35);
      }catch(e){}
    }
    function sfx(name){
      if(!sfxEnabled) return;
      if(name==='battery'){ tone(540,.10,'square',.06,1180); setTimeout(function(){ tone(1180,.13,'sine',.12); },50); setTimeout(function(){ tone(1560,.16,'sine',.10); },105); }
      else if(name==='jump'){ noiseBurst(.5,.16,300,2400); tone(160,.45,'sawtooth',.05,520); }
      else if(name==='hit'){ noiseBurst(.35,.22,900,120); tone(140,.3,'square',.14,55); }
      else if(name==='explosion'){ noiseBurst(.9,.5,3200,55); tone(150,.85,'sawtooth',.3,32); tone(72,1.0,'sine',.34,26); setTimeout(function(){ noiseBurst(.5,.2,700,90); },90); setTimeout(function(){ tone(392,.2,'triangle',.1); },420); }
      else if(name==='over'){ tone(392,.25,'triangle',.14); setTimeout(function(){ tone(311,.25,'triangle',.14); },180); setTimeout(function(){ tone(233,.5,'triangle',.14); },360); }
      else if(name==='start'){ tone(523,.12,'triangle',.12); setTimeout(function(){ tone(784,.12,'triangle',.12); },110); setTimeout(function(){ tone(1046,.22,'triangle',.12); },220); }
    }

    /* ================= Game state (same tuning as the original) ================= */
    var state = 'ready'; // ready | playing | paused | over
    var pausedFrom = null;
    var score = 0, batteryCount = 0, lives = 3, distance = 0;
    var speed = 0, BASE_SPEED = 20, MAX_SPEED = 52, TURBO_SPEED = 84;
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
    var heroDestroyed = false; // wreck hidden after the final explosion (see setHeroDestroyed)
    var bestScore = Math.max(0, Math.floor(Number(loadPref('best', 0)) || 0)); // persisted record
    var gameTime = 0;   // seconds of actual play (advances only while playing)
    var runTime = 0;    // seconds since this run started (drives the difficulty ramp)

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
    /* HUD: the DOM is only touched when a shown value actually changes
       (it used to rebuild the three life icons with innerHTML on every
       frame). The life icons are built once and toggled by class. */
    var speedValEl = document.getElementById('speedVal');
    var hudLast = { score: -1, batt: -1, lives: -1, pct: -1, kmh: -1 };
    var lifeEls = [];
    (function buildLives(){
      var h = '';
      for(var i=0;i<3;i++) h += '<span class="life-car">' + LIFE_CAR_SVG + '</span>';
      heartsEl.innerHTML = h;
      lifeEls = heartsEl.querySelectorAll('.life-car');
    })();
    function updateHUD(force){
      var s = Math.floor(score);
      if(force || s !== hudLast.score){ hudLast.score = s; scoreEl.textContent = fmtNum(s); }
      if(force || batteryCount !== hudLast.batt){ hudLast.batt = batteryCount; batteryEl.textContent = '⚡ ' + batteryCount; }
      if(force || lives !== hudLast.lives){
        hudLast.lives = lives;
        for(var i=0;i<lifeEls.length;i++) lifeEls[i].classList.toggle('lost', i >= lives);
      }
      var pct = 12 + ((speed - BASE_SPEED) / (TURBO_SPEED - BASE_SPEED)) * 88;
      pct = Math.round(Math.max(8, Math.min(100, pct)) * 2) / 2;
      if(force || pct !== hudLast.pct){ hudLast.pct = pct; speedFill.style.width = pct + '%'; }
      var kmh = Math.round(speed * 4.2);
      if(speedValEl && (force || kmh !== hudLast.kmh)){ hudLast.kmh = kmh; speedValEl.textContent = kmh; }
    }
    updateHUD(true); // populate lives/score even before the engine boots

    /* ================= Graphics quality =================
       Three presets (Baja / Media / Alta) plus Auto. Auto picks a
       starting preset for the device and, if the frame rate stays low
       even at the lowest render scale, steps down one preset by itself.
       A manual pick is respected and only the render scale adapts. */
    var QUALITY = {
      baja:  { label: 'Baja',  dpr: 1,    maxScale: 1.6,  shadows: false, shadowSize: 512,  msaa: 1, bloom: false, glow: false, glowKernel: 8,  sharpen: false, water: 0, props: 0 },
      media: { label: 'Media', dpr: 1.5,  maxScale: 1.4,  shadows: true,  shadowSize: 1024, msaa: 2, bloom: true,  glow: true,  glowKernel: 12, sharpen: true, water: 1, props: 1 },
      alta:  { label: 'Alta',  dpr: 2,    maxScale: 1.22, shadows: true,  shadowSize: 2048, msaa: 4, bloom: true,  glow: true,  glowKernel: 20, sharpen: true, water: 2, props: 2 }
    };
    var QUALITY_ORDER = ['baja', 'media', 'alta'];
    var qualityChoice = loadPref('quality', 'auto'); // auto | baja | media | alta
    if(qualityChoice !== 'auto' && !QUALITY[qualityChoice]) qualityChoice = 'auto';
    var qualityActive = 'alta';
    function autoQualityGuess(){
      var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      var mem = navigator.deviceMemory || 0, cores = navigator.hardwareConcurrency || 0;
      var ua = navigator.userAgent || '';
      var apple = /iPhone|iPad|Macintosh/.test(ua);
      if(!coarse) return 'alta';                 // desktops / laptops
      if(apple) return 'alta';                   // recent iPhones carry the full look; Auto steps down if not
      if((mem && mem < 4) || (cores && cores <= 4)) return 'baja';
      if(mem && mem < 6) return 'media';
      return 'media';
    }

    /* ============ Babylon engine & scene (booted right after first paint,
       so the menu and HUD are interactive while the engine warms up) ====== */
    function boot(){
    if(typeof BABYLON === 'undefined' || typeof BABYLON.Engine !== 'function'){ showErr('No se pudo cargar el motor 3D (Babylon.js).'); bootReady = true; return; }
    var canvas = document.getElementById('renderCanvas');
    var engine = null;
    try{
      engine = new BABYLON.Engine(canvas, true, { powerPreference: 'high-performance', stencil: true, preserveDrawingBuffer: false }, true);
    }catch(engineErr){
      // One fallback with plain options before giving up — a rejected
      // high-performance / stencil context must not kill the game.
      try{ engine = new BABYLON.Engine(canvas, true); }
      catch(engineErr2){ showErr('WebGL no disponible: ' + (engineErr2.message || engineErr2)); bootReady = true; return; }
    }
    // Self-hosted meshopt decoder for the compressed .glb models (the
    // Babylon default would fetch it from the Babylon CDN).
    try{ if(BABYLON.MeshoptCompression) BABYLON.MeshoptCompression.Configuration = { decoder: { url: 'assets/vendor/meshopt_decoder.js' } }; }catch(e){}
    var dprCap = Math.min(window.devicePixelRatio || 1, 2); // reset by applyQuality()
    engine.setHardwareScalingLevel(1 / dprCap);
    /* Sharpness at grazing angles: the road, the tower windows and the
       cars ahead are mostly seen almost edge-on, where the default 4x
       anisotropic filtering smears textures into blur the further away
       they are. Raise every texture created from here on to the GPU's
       maximum anisotropy (16x on the A17 Pro) so the road ahead, the
       rings and the traffic stay defined at speed. */
    try{ BABYLON.Texture.DEFAULT_ANISOTROPIC_FILTERING_LEVEL = Math.min(16, engine.getCaps().maxAnisotropy || 4); }catch(e){}
    /* Software rasterizers (some emulators / fallback WebGL) cannot carry
       the HDR post stack — detect them and run a leaner pipeline there.
       Real GPUs (A17 Pro included) always take the full path. */
    var SOFTWARE_GL = false;
    try{
      var glCtx = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if(glCtx){
        var dbgExt = glCtx.getExtension('WEBGL_debug_renderer_info');
        var rStr = dbgExt ? String(glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL)) : '';
        SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|software/i.test(rStr);
      }
    }catch(e){ SOFTWARE_GL = false; }
    // ?gpu=1 forces the GPU path (used to test the full presets in a
    // headless browser that only has a software rasterizer).
    if(/[?&]gpu=1\b/.test(location.search)) SOFTWARE_GL = false;
    if(SOFTWARE_GL) engine.setHardwareScalingLevel(2.2);
    qualityActive = SOFTWARE_GL ? 'baja' : (qualityChoice === 'auto' ? autoQualityGuess() : qualityChoice);
    var scene = new BABYLON.Scene(engine);
    scene.clearColor = new BABYLON.Color4(0.016, 0.024, 0.06, 1);
    scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.0027;
    scene.fogColor = new BABYLON.Color3(0.027, 0.043, 0.114);
    scene.imageProcessingConfiguration.toneMappingEnabled = true;
    scene.imageProcessingConfiguration.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure = 1.12;
    scene.imageProcessingConfiguration.contrast = 1.16;
    /* Intermediate priority: Babylon skips redundant state checks and
       freezes static material state — big frame-time win with zero
       visual loss, keeps the render scale at native resolution. */
    try{ scene.performancePriority = BABYLON.ScenePerformancePriority.Intermediate; }catch(e){}

    var camera = new BABYLON.FreeCamera('cam', new BABYLON.Vector3(0, 3.4, -8.4), scene);
    camera.minZ = 0.1; camera.maxZ = 700;
    camera.setTarget(new BABYLON.Vector3(0, 1.1, 10));
    var baseFov = 1.15;
    camera.fov = baseFov;

    /* Procedural neon environment → real PBR reflections on the paint */
    function makeEnvTexture(){
      try{
        var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
        var g = cv.getContext('2d');
        var grad = g.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, '#0a1030'); grad.addColorStop(0.42, '#101c4a');
        grad.addColorStop(0.55, '#3b2d6e'); grad.addColorStop(0.62, '#0e2a4a');
        grad.addColorStop(0.7, '#05070f'); grad.addColorStop(1, '#02030a');
        g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
        // neon horizon strips the car paint can mirror
        var strips = ['#22d3ee', '#f472b6', '#818cf8', '#22d3ee', '#fb923c', '#f472b6', '#22d3ee', '#a78bfa'];
        for(var i=0;i<strips.length;i++){
          g.fillStyle = strips[i]; g.globalAlpha = 0.9;
          g.fillRect(i * 128 + 18, 268, 92, 7);
          g.globalAlpha = 0.35; g.fillRect(i * 128 + 18, 282, 92, 22);
        }
        g.globalAlpha = 1;
        for(var s=0;s<260;s++){
          g.fillStyle = Math.random() < 0.5 ? '#cfe9ff' : '#8fb8ff';
          g.globalAlpha = 0.25 + Math.random() * 0.7;
          var r = Math.random() * 1.4 + 0.3;
          g.beginPath(); g.arc(Math.random()*1024, Math.random()*230, r, 0, 6.283); g.fill();
        }
        g.globalAlpha = 1;
        var url = cv.toDataURL('image/png');
        // (The class is EquiRectangularCubeTexture with a capital R; the
        // old lowercase check never matched, so the paint never got
        // these neon reflections.)
        if(BABYLON.EquiRectangularCubeTexture){
          var env = new BABYLON.EquiRectangularCubeTexture(url, scene, 256);
          scene.environmentTexture = env;
          scene.environmentIntensity = 0.68;
        }
      }catch(e){ /* lights alone still carry the PBR */ }
    }
    makeEnvTexture();

    /* Lights: moonlight key + shadow rig */
    var hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0, 1, 0.2), scene);
    hemi.intensity = 1.18; hemi.groundColor = new BABYLON.Color3(0.05, 0.07, 0.16);
    hemi.diffuse = new BABYLON.Color3(0.62, 0.72, 1.0); hemi.specular = new BABYLON.Color3(0.55, 0.65, 1.0);
    var moon = new BABYLON.DirectionalLight('moon', new BABYLON.Vector3(-0.35, -1, 0.45), scene);
    moon.position = new BABYLON.Vector3(22, 40, 26);
    moon.intensity = 1.42; moon.diffuse = new BABYLON.Color3(0.82, 0.88, 1.0); moon.specular = new BABYLON.Color3(1.0, 1.0, 1.0);
    moon.shadowMinZ = 1; moon.shadowMaxZ = 190;
    moon.orthoLeft = -34; moon.orthoRight = 34; moon.orthoTop = 95; moon.orthoBottom = -25;
    var shadows = new BABYLON.ShadowGenerator(QUALITY[qualityActive].shadowSize, moon);
    shadows.useBlurExponentialShadowMap = true; shadows.blurKernel = 12; shadows.bias = 0.0004; shadows.normalBias = 0.02;
    shadows.setDarkness(0.42); shadows.setTransparencyShadow(true);
    if(SOFTWARE_GL) scene.shadowsEnabled = false;
    /* The two low side fill lights (cyan left / pink right) are GONE:
       riding just ahead of the camera at bumper height, they splashed
       two bright pools of coloured light on the ground at the bottom
       corners of the screen — the exact lights Leonardo marked in red
       on his screenshot and asked to remove. The hemi + moon rig above
       (recoloured per track in applyTrack) carries the scene lighting
       on its own now. */

    /* Post: HDR bloom pipeline + selective glow layer */
    var pipeline = null, glow = null;
    if(!SOFTWARE_GL){
      try{
        pipeline = new BABYLON.DefaultRenderingPipeline('pipe', true, scene, [camera]);
        pipeline.bloomEnabled = true; pipeline.bloomThreshold = 1.0; pipeline.bloomWeight = 0.18; pipeline.bloomKernel = 24; pipeline.bloomScale = 0.5;
        /* Anti-aliasing: FXAA was blurring the ENTIRE frame (it smooths
           by smearing pixels, which is exactly the soft, undefined look
           reported in game). It is replaced by 4x MSAA in the render
           target itself — edges come out crisp instead of smeared —
           plus a strong sharpen pass. Bloom is deliberately LOW now:
           heavy bloom at speed is perceived as blur / vaseline, so
           only true highlights bloom and everything else stays crisp. */
        pipeline.samples = 4;
        pipeline.fxaaEnabled = false;
        pipeline.sharpenEnabled = true; pipeline.sharpen.edgeAmount = 0.62; pipeline.sharpen.colorAmount = 1.0;
        pipeline.imageProcessingEnabled = true;
        pipeline.imageProcessing.vignetteEnabled = true;
        pipeline.imageProcessing.vignetteWeight = 0.55;
        pipeline.imageProcessing.vignetteColor = new BABYLON.Color4(0.01, 0.02, 0.06, 1);
      }catch(e){ pipeline = null; }
      try{
        glow = new BABYLON.GlowLayer('glow', scene, { mainTextureSamples: 4, blurKernelSize: 20 });
        glow.intensity = 0.42;
      }catch(e){ glow = null; }
    }

    /* Apply a quality preset live: render resolution, shadows (on/off
       and map size), MSAA, bloom, glow and sharpen. */
    var scaleLevel = 1 / dprCap, scaleTimer = 0, scaleFrames = 0, slowWindows = 0, fastWindows = 0;
    function applyQuality(key){
      var q = QUALITY[key] || QUALITY.alta;
      qualityActive = key;
      dprCap = Math.min(window.devicePixelRatio || 1, q.dpr);
      if(SOFTWARE_GL){ scaleLevel = 2.2; }
      else { scaleLevel = 1 / dprCap; }
      engine.setHardwareScalingLevel(scaleLevel);
      scaleTimer = 0; scaleFrames = 0; slowWindows = 0; fastWindows = 0;
      scene.shadowsEnabled = q.shadows && !SOFTWARE_GL;
      try{
        var sm = shadows.getShadowMap();
        if(sm && sm.getSize().width !== q.shadowSize) sm.resize(q.shadowSize);
        shadows.blurKernel = q.shadowSize >= 2048 ? 12 : 6;
      }catch(e){}
      if(pipeline){
        try{
          pipeline.samples = q.msaa;
          pipeline.bloomEnabled = q.bloom;
          pipeline.sharpenEnabled = q.sharpen;
        }catch(e){}
      }
      if(glow){
        try{ glow.isEnabled = q.glow; glow.blurKernelSize = q.glowKernel; }catch(e){}
      }
      if(typeof applyCoastQuality === 'function') applyCoastQuality();
      if(typeof applyDesertQuality === 'function') applyDesertQuality();
      syncQualityUI();
    }
    function syncQualityUI(){
      var btns = document.querySelectorAll('.quality-opt');
      for(var i=0;i<btns.length;i++){
        var on = btns[i].getAttribute('data-quality') === qualityChoice;
        btns[i].classList.toggle('active', on);
        btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      var lbl = document.querySelectorAll('[data-quality-name]');
      var txt = qualityChoice === 'auto' ? 'Auto · ' + QUALITY[qualityActive].label : QUALITY[qualityActive].label;
      for(var j=0;j<lbl.length;j++) lbl[j].textContent = txt;
    }
    function setQualityChoice(choice){
      qualityChoice = choice;
      savePref('quality', choice);
      applyQuality(SOFTWARE_GL ? 'baja' : (choice === 'auto' ? autoQualityGuess() : choice));
    }
    (function bindQuality(){
      var btns = document.querySelectorAll('.quality-opt');
      for(var i=0;i<btns.length;i++){
        (function(btn){ btn.addEventListener('click', function(){ setQualityChoice(btn.getAttribute('data-quality')); }); })(btns[i]);
      }
    })();

    /* Soft round sprite texture for particles */
    function dotTexture(){
      var cv = document.createElement('canvas'); cv.width = cv.height = 64;
      var g = cv.getContext('2d');
      var rg = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.4, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
      return new BABYLON.Texture(cv.toDataURL('image/png'), scene);
    }
    var softDot = dotTexture();

    /* Seeded scatter of soft blobs: the sprite set the explosion is
       built from. A single perfect radial circle (softDot) reads as a
       soap bubble; dozens of overlapping off-centre blobs give ragged,
       torn edges — what real fire, smoke and soot actually look like.
       mode 'alpha' paints white with alpha falloff (particle sprites);
       mode 'lum' paints brightness on opaque black (opacity maps,
       which Babylon samples from the green channel). */
    function blobTexture(size, blobs, seed, mode, tint){
      var cv = document.createElement('canvas'); cv.width = cv.height = size;
      var g = cv.getContext('2d');
      var s = seed;
      function rnd(){ s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
      if(mode === 'lum'){ g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.globalCompositeOperation = 'lighter'; }
      var c = size / 2, i, a, rr, x, y, r, al, rg;
      for(i=0;i<blobs;i++){
        a = rnd() * Math.PI * 2; rr = rnd() * size * 0.24;
        x = c + Math.cos(a) * rr; y = c + Math.sin(a) * rr;
        r = size * (0.1 + rnd() * 0.2); al = 0.05 + rnd() * 0.13;
        rg = g.createRadialGradient(x, y, 1, x, y, r);
        if(mode === 'lum'){
          var v = Math.floor(al * 255 * 2.2);
          rg.addColorStop(0, 'rgb(' + v + ',' + v + ',' + v + ')');
          rg.addColorStop(1, 'rgb(0,0,0)');
        } else if(tint){
          rg.addColorStop(0, 'rgba(255,244,205,' + al.toFixed(3) + ')');
          rg.addColorStop(0.55, 'rgba(255,166,66,' + (al * 0.7).toFixed(3) + ')');
          rg.addColorStop(1, 'rgba(205,64,12,0)');
        } else {
          rg.addColorStop(0, 'rgba(255,255,255,' + al.toFixed(3) + ')');
          rg.addColorStop(1, 'rgba(255,255,255,0)');
        }
        g.fillStyle = rg; g.fillRect(0, 0, size, size);
      }
      // dense core so the middle of the sprite is solid, not lace
      rg = g.createRadialGradient(c, c, 1, c, c, size * 0.36);
      if(mode === 'lum'){ rg.addColorStop(0, 'rgb(235,235,235)'); rg.addColorStop(0.6, 'rgb(120,120,120)'); rg.addColorStop(1, 'rgb(0,0,0)'); }
      else if(tint){ rg.addColorStop(0, 'rgba(255,255,240,0.95)'); rg.addColorStop(0.45, 'rgba(255,208,105,0.55)'); rg.addColorStop(1, 'rgba(255,120,30,0)'); }
      else { rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.55, 'rgba(255,255,255,0.42)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); }
      g.fillStyle = rg; g.fillRect(0, 0, size, size);
      return new BABYLON.Texture(cv.toDataURL('image/png'), scene);
    }
    var puffTex = blobTexture(128, 26, 1234567, 'alpha', false);   // smoke / dust sprites
    var flameTex = blobTexture(128, 22, 987654, 'alpha', true);    // fire sprites + fireball skin
    var raggedTex = blobTexture(128, 20, 555111, 'lum', false);    // opacity maps: fireball edge, scorch

    /* Hard tiny dot for sparks and embers: a sharp centre with almost
       no halo, so a flying ember reads as a point of hot metal. */
    function sparkTexture(){
      var cv = document.createElement('canvas'); cv.width = cv.height = 32;
      var g = cv.getContext('2d');
      var rg = g.createRadialGradient(16, 16, 0.5, 16, 16, 15);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,.85)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 32, 32);
      return new BABYLON.Texture(cv.toDataURL('image/png'), scene);
    }
    var sparkTex = sparkTexture();

    /* Random RGB noise: feeds the particle systems' turbulence, so
       smoke and fire churn and curl instead of drifting in straight,
       obviously-computer lines. This MUST be a
       BABYLON.NoiseProceduralTexture: in this Babylon version the
       particle updater reads the noise back on the CPU via
       noiseTexture.getContent(), a method only ProceduralTextures
       have — feeding it a canvas Texture throws
       "getContent is not a function" on the very first frame and
       kills the render loop before the menu can appear. (There is
       no BABYLON.NoiseTexture class in this build at all; calling it
       throws "is not a constructor" at startup.) */
    function makeNoiseTexture(){
      var tex = new BABYLON.NoiseProceduralTexture('turbNoise', 128, scene);
      tex.octaves = 4;
      tex.persistence = 0.8;
      tex.animationSpeedFactor = 0; // static noise: rendered once, then read back
      tex.wrapU = tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
      return tex;
    }
    var turbTex = makeNoiseTexture();

    /* ================= World ================= */
    function stdMat(name, opts){
      var m = new BABYLON.StandardMaterial(name, scene);
      if(opts.color) m.diffuseColor = BABYLON.Color3.FromHexString(opts.color);
      if(opts.emissive) { m.emissiveColor = BABYLON.Color3.FromHexString(opts.emissive); }
      if(opts.specular) m.specularColor = BABYLON.Color3.FromHexString(opts.specular);
      m.specularPower = opts.specPower || 24;
      if(opts.alpha !== undefined){ m.alpha = opts.alpha; m.disableLighting = !!opts.noLight; }
      return m;
    }
    function pbrMat(name, hex, metal, rough){
      var m = new BABYLON.PBRMaterial(name, scene);
      m.albedoColor = BABYLON.Color3.FromHexString(hex);
      m.metallic = metal; m.roughness = rough;
      m.environmentIntensity = 0.9;
      return m;
    }

    /* Sky dome painted on a canvas: gradient, stars, moon. One texture
       is generated per track (night / sunset / day) and cached, so
       switching tracks just swaps the texture on the same dome. */
    var skyMatRef = null, skyMeshRef = null;
    var skyTexCache = {};
    function makeSkyTexture(key){
      if(skyTexCache[key]) return skyTexCache[key];
      var cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024;
      var g = cv.getContext('2d');
      var grad = g.createLinearGradient(0, 0, 0, 1024);
      var i, r;
      if(key === 'desert'){
        grad.addColorStop(0, '#1d0f38'); grad.addColorStop(0.4, '#5a2350');
        grad.addColorStop(0.6, '#b3475a'); grad.addColorStop(0.72, '#ff8a3c');
        grad.addColorStop(0.8, '#4a2410'); grad.addColorStop(1, '#170b06');
        g.fillStyle = grad; g.fillRect(0, 0, 2048, 1024);
        for(i=0;i<220;i++){
          g.fillStyle = '#ffe9d0'; g.globalAlpha = 0.12 + Math.random() * 0.4;
          r = Math.random() * 1.3 + 0.3;
          g.beginPath(); g.arc(Math.random()*2048, Math.random()*300, r, 0, 6.283); g.fill();
        }
        g.globalAlpha = 1;
        var sg = g.createRadialGradient(1300, 690, 10, 1300, 690, 260);
        sg.addColorStop(0, 'rgba(255,214,150,1)'); sg.addColorStop(0.22, 'rgba(255,166,66,.85)');
        sg.addColorStop(0.5, 'rgba(255,110,50,.32)'); sg.addColorStop(1, 'rgba(255,110,50,0)');
        g.fillStyle = sg; g.beginPath(); g.arc(1300, 690, 260, 0, 6.283); g.fill();
        g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(1300, 690, 58, 0, 6.283); g.fill();
      } else if(key === 'coast'){
        grad.addColorStop(0, '#1c5fa8'); grad.addColorStop(0.45, '#3f96d8');
        grad.addColorStop(0.65, '#7cc4ee'); grad.addColorStop(0.78, '#dff3fb');
        grad.addColorStop(0.88, '#7fb8d8'); grad.addColorStop(1, '#0d3a5c');
        g.fillStyle = grad; g.fillRect(0, 0, 2048, 1024);
        var ug = g.createRadialGradient(1500, 165, 8, 1500, 165, 170);
        ug.addColorStop(0, 'rgba(255,252,230,1)'); ug.addColorStop(0.3, 'rgba(255,240,190,.8)');
        ug.addColorStop(1, 'rgba(255,240,190,0)');
        g.fillStyle = ug; g.beginPath(); g.arc(1500, 165, 170, 0, 6.283); g.fill();
        g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(1500, 165, 44, 0, 6.283); g.fill();
        g.fillStyle = 'rgba(255,255,255,.85)';
        var clouds = [[300, 210, 90], [430, 225, 60], [820, 300, 75], [960, 315, 52], [1650, 330, 80], [1780, 345, 55], [120, 380, 62], [1250, 190, 58]];
        for(i=0;i<clouds.length;i++){
          g.globalAlpha = 0.5 + Math.random() * 0.3;
          g.beginPath(); g.ellipse(clouds[i][0], clouds[i][1], clouds[i][2], clouds[i][2] * 0.32, 0, 0, 6.283); g.fill();
        }
        g.globalAlpha = 1;
      } else {
        grad.addColorStop(0, '#02040c'); grad.addColorStop(0.45, '#081233');
        grad.addColorStop(0.62, '#1b2450'); grad.addColorStop(0.72, '#3a2a63');
        grad.addColorStop(0.8, '#0a1430'); grad.addColorStop(1, '#04060f');
        g.fillStyle = grad; g.fillRect(0, 0, 2048, 1024);
        for(i=0;i<900;i++){
          g.fillStyle = Math.random() < 0.6 ? '#dbeafe' : '#93c5fd';
          g.globalAlpha = 0.2 + Math.random() * 0.8;
          r = Math.random() * 1.6 + 0.3;
          g.beginPath(); g.arc(Math.random()*2048, Math.random()*560, r, 0, 6.283); g.fill();
        }
        g.globalAlpha = 1;
        var mg = g.createRadialGradient(1560, 190, 8, 1560, 190, 90);
        mg.addColorStop(0, 'rgba(226,240,255,1)'); mg.addColorStop(0.25, 'rgba(190,215,255,.9)');
        mg.addColorStop(0.4, 'rgba(140,170,255,.28)'); mg.addColorStop(1, 'rgba(140,170,255,0)');
        g.fillStyle = mg; g.beginPath(); g.arc(1560, 190, 90, 0, 6.283); g.fill();
        g.fillStyle = '#e8f1ff'; g.beginPath(); g.arc(1560, 190, 34, 0, 6.283); g.fill();
        g.fillStyle = 'rgba(160,185,230,.5)';
        g.beginPath(); g.arc(1546, 180, 7, 0, 6.283); g.fill();
        g.beginPath(); g.arc(1572, 202, 5, 0, 6.283); g.fill();
      }
      var tex = new BABYLON.Texture(cv.toDataURL('image/png'), scene);
      skyTexCache[key] = tex;
      return tex;
    }
    (function buildSky(){
      var tex = makeSkyTexture('neon');
      var sky = BABYLON.MeshBuilder.CreateSphere('sky', { diameter: 620, segments: 24 }, scene);
      var sm = new BABYLON.StandardMaterial('skyMat', scene);
      sm.emissiveTexture = tex; sm.emissiveColor = new BABYLON.Color3(1, 1, 1); sm.diffuseColor = new BABYLON.Color3(0, 0, 0);
      sm.backFaceCulling = false; sm.disableLighting = true; sm.fog = false;
      sky.material = sm; sky.isPickable = false; sky.infiniteDistance = true;
      skyMatRef = sm; skyMeshRef = sky;
    })();

    /* Ground far plane */
    var farGroundMatRef = stdMat('farGroundMat', { color: '#05070f', specular: '#0a1030' });
    var farGround = BABYLON.MeshBuilder.CreateGround('farGround', { width: 500, height: 500 }, scene);
    farGround.position.y = -0.05; farGround.position.z = 90;
    farGround.material = farGroundMatRef;
    farGround.receiveShadows = true;
    var roadMatRef = null, shoulderMatRef = null, edgeMatLRef = null, edgeMatRRef = null;
    var shoulderMeshes = [];

    /* Road: asphalt with procedural grain texture */
    (function buildRoad(){
      var dt = new BABYLON.DynamicTexture('asphalt', { width: 512, height: 512 }, scene, true);
      dt.hasAlpha = false;
      var g = dt.getContext();
      g.fillStyle = '#141b30'; g.fillRect(0, 0, 512, 512);
      for(var i=0;i<9800;i++){
        var v = 16 + Math.random() * 38;
        g.fillStyle = 'rgb(' + v + ',' + (v + 5) + ',' + (v + 16) + ')';
        g.fillRect(Math.random()*512, Math.random()*512, 1.8, 1.8);
      }
      for(var a=0;a<900;a++){
        var av = 52 + Math.random() * 40;
        g.fillStyle = 'rgba(' + av + ',' + (av+8) + ',' + (av+22) + ',.55)';
        g.fillRect(Math.random()*512, Math.random()*512, 1.1, 1.1);
      }
      g.fillStyle = 'rgba(0,0,0,.20)';
      g.fillRect(104, 0, 52, 512); g.fillRect(356, 0, 52, 512);
      g.fillStyle = 'rgba(255,255,255,.045)';
      g.fillRect(0, 0, 512, 2); g.fillRect(0, 256, 512, 1);
      dt.update();
      dt.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE; dt.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
      dt.uScale = 1; dt.vScale = 26;
      var roadMat = new BABYLON.StandardMaterial('roadMat', scene);
      roadMat.diffuseTexture = dt; roadMat.specularColor = new BABYLON.Color3(0.16, 0.22, 0.32); roadMat.specularPower = 55;
      roadMatRef = roadMat;
      var road = BABYLON.MeshBuilder.CreateGround('road', { width: 9.6, height: 250 }, scene);
      road.position.z = 95; road.material = roadMat; road.receiveShadows = true;
      // shoulders
      var shMat = stdMat('shoulderMat', { color: '#0a0f1e', specular: '#101a33' });
      shoulderMatRef = shMat;
      [-9.9, 9.9].forEach(function(x){
        var s = BABYLON.MeshBuilder.CreateGround('shoulder', { width: 10.6, height: 250 }, scene);
        s.position.set(x, -0.01, 95); s.material = shMat; s.receiveShadows = true;
        shoulderMeshes.push(s);
      });
      // glowing edge lines
      var edgeMatL = stdMat('edgeL', { color: '#062a33', emissive: '#22d3ee' });
      edgeMatL.emissiveColor = new BABYLON.Color3(0.05, 0.48, 0.58);
      edgeMatLRef = edgeMatL;
      var edgeMatR = stdMat('edgeR', { color: '#33062a', emissive: '#f472b6' });
      edgeMatR.emissiveColor = new BABYLON.Color3(0.55, 0.18, 0.38);
      edgeMatRRef = edgeMatR;
      [[-4.85, edgeMatL], [4.85, edgeMatR]].forEach(function(e){
        var strip = BABYLON.MeshBuilder.CreateBox('edge', { width: 0.14, height: 0.03, depth: 250 }, scene);
        strip.position.set(e[0], 0.015, 95); strip.material = e[1];
        if(glow) glow.addIncludedOnlyMesh(strip);
      });
    })();

    /* Scrolling lane dashes */
    var dashMat = stdMat('dash', { color: '#1c2733', emissive: '#cfe8f5' });
    dashMat.emissiveColor = new BABYLON.Color3(0.38, 0.52, 0.62);
    var dashes = [];
    (function buildDashes(){
      var geo = null;
      [-1.2, 1.2].forEach(function(x){
        for(var i=0;i<27;i++){
          var d = BABYLON.MeshBuilder.CreateBox('dash', { width: 0.15, height: 0.025, depth: 2.3 }, scene);
          d.position.set(x, 0.013, -14 + i * 5);
          d.material = dashMat; d.isPickable = false;
          dashes.push(d);
        }
      });
    })();

    /* City towers with lit-window canvas textures, recycled */
    function buildingTexture(hue){
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 512;
      var g = cv.getContext('2d');
      g.fillStyle = '#070b18'; g.fillRect(0, 0, 256, 512);
      for(var y=10; y<492; y+=18){
        for(var x=10; x<238; x+=17){
          g.fillStyle = 'rgba(255,255,255,.06)'; g.globalAlpha = 1; g.fillRect(x, y, 11, 12);
          if(Math.random() < 0.52){
            g.fillStyle = hue[Math.floor(Math.random() * hue.length)];
            g.globalAlpha = 0.65 + Math.random() * 0.35;
            g.fillRect(x, y, 11, 12);
            g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, y, 11, 3);
          }
        }
      }
      g.globalAlpha = 1;
      return new BABYLON.Texture(cv.toDataURL('image/png'), scene);
    }
    var buildingMats = [
      ['#67e8f9', '#fbbf24', '#e0f2fe'], ['#f9a8d4', '#67e8f9', '#fde68a'], ['#a5b4fc', '#f0abfc', '#bae6fd']
    ].map(function(hues, i){
      var t = buildingTexture(hues);
      var m = new BABYLON.StandardMaterial('bldg' + i, scene);
      m.diffuseTexture = t;
      m.diffuseColor = new BABYLON.Color3(0.42, 0.46, 0.6);
      m.emissiveTexture = t; m.emissiveColor = new BABYLON.Color3(0.5, 0.5, 0.55);
      m.specularColor = new BABYLON.Color3(0.02, 0.02, 0.03);
      return m;
    });
    var buildings = [];
    (function buildCity(){
      for(var i=0;i<30;i++){
        var side = i % 2 === 0 ? -1 : 1;
        var w = 6 + Math.random() * 7, h = 10 + Math.random() * 30, dep = 6 + Math.random() * 6;
        var b = BABYLON.MeshBuilder.CreateBox('bldg', { width: w, height: h, depth: dep }, scene);
        b.position.set(side * (15 + Math.random() * 22), h / 2 - 0.1, -20 + Math.floor(i / 2) * 12 + Math.random() * 5);
        b.material = buildingMats[i % 3];
        b.isPickable = false;
        buildings.push(b);
      }
      // distant mega-towers as dark silhouettes
      for(var j=0;j<8;j++){
        var side2 = j % 2 === 0 ? -1 : 1;
        var h2 = 42 + Math.random() * 30;
        var t2 = BABYLON.MeshBuilder.CreateBox('tower', { width: 13, height: h2, depth: 10 }, scene);
        t2.position.set(side2 * (48 + Math.random() * 26), h2 / 2, -10 + j * 22);
        t2.material = buildingMats[j % 3];
        t2.isPickable = false;
        buildings.push(t2);
      }
    })();

    /* Neon signs on some towers */
    var signBaseColors = ['#22d3ee', '#f472b6', '#a78bfa', '#fb923c'];
    var signMats = signBaseColors.map(function(c, i){
      var m = stdMat('sign' + i, { color: '#05070f', emissive: c });
      m.emissiveColor = BABYLON.Color3.FromHexString(c).scale(1.6);
      return m;
    });
    var signs = [];
    (function buildSigns(){
      for(var i=0;i<10;i++){
        var side = i % 2 === 0 ? -1 : 1;
        var s = BABYLON.MeshBuilder.CreateBox('sign', { width: 0.3, height: 3.4 + Math.random() * 3, depth: 1.1 }, scene);
        s.position.set(side * 10.6, 4.5 + Math.random() * 5, -8 + i * 17);
        s.material = signMats[i % 4];
        if(glow) glow.addIncludedOnlyMesh(s);
        signs.push(s);
      }
    })();

    /* Street light poles */
    var poleMat = stdMat('pole', { color: '#1a2436', specular: '#3b4a66' });
    var lampMat = stdMat('lamp', { color: '#201a08', emissive: '#ffd9a0' });
    lampMat.emissiveColor = new BABYLON.Color3(1.15, 0.88, 0.48);
    var lamps = [];
    (function buildLamps(){
      for(var i=0;i<11;i++){
        [-6.4, 6.4].forEach(function(x){
          var grp = new BABYLON.TransformNode('lampGrp', scene);
          var pole = BABYLON.MeshBuilder.CreateCylinder('pole', { diameterTop: 0.09, diameterBottom: 0.13, height: 5.6 }, scene);
          pole.position.y = 2.8; pole.material = poleMat; pole.parent = grp;
          var arm = BABYLON.MeshBuilder.CreateBox('arm', { width: 1.5, height: 0.09, depth: 0.09 }, scene);
          arm.position.set(x < 0 ? 0.7 : -0.7, 5.55, 0); arm.material = poleMat; arm.parent = grp;
          var bulb = BABYLON.MeshBuilder.CreateSphere('bulb', { diameter: 0.34, segments: 10 }, scene);
          bulb.position.set(x < 0 ? 1.4 : -1.4, 5.42, 0); bulb.material = lampMat; bulb.parent = grp;
          if(glow) glow.addIncludedOnlyMesh(bulb);
          grp.position.set(x, 0, -12 + i * 16);
          lamps.push(grp);
        });
      }
    })();

    /* ================= Costa Azul scenery (only on that track) =================
       Daytime causeway over the open sea, built to match the reference
       photo: pale hazy horizon, light-blue sky with soft white clouds,
       deep-blue ocean to the horizon on both sides, a long straight
       bridge with grey metal guardrails and red-and-white striped
       bollards just outside them. Everything is created lazily the
       first time the track is picked, so the other two tracks pay
       nothing for it. Design notes:
       - Sky = one big textured PLANE that follows the camera (a sphere
         dome showed a flat grey under software GL, a plane is robust).
         Its bottom edge is the same pale haze as the linear fog.
       - Ocean = a huge ground plane below the bridge; its tileable wave
         texture scrolls with the road (static world => speed feel) and,
         on Media/Alta, a second transparent shimmer layer drifts across
         it. Linear fog fades it into the horizon haze.
       - Guardrail posts and bollards are THIN INSTANCES (one draw call
         each) inside a mesh that slides back and wraps every spacing, so
         the rows scroll forever without moving hundreds of meshes.
       - Road/edges/dashes/rails are extended out to the fog distance so
         the bridge never visibly ends in the water. */
    var COAST_HAZE = '#eef7fd';
    var coastBuilt = false, coastOn = false;
    var coastNodes = [];            // everything to toggle with the track
    var oceanMat = null, oceanTexRef = null, shimmerMat = null, shimmerNode = null, shimmerTex = null;
    var coastSkyPlane = null, coastSkyTex = null;
    var coastAsphalt = null, originalAsphalt = null;
    var coastPostRow = null, coastBollardRow = null, coastDashRow = null;
    var coastPostS = 0, coastBollS = 0;
    var COAST_TILE = 64, COAST_POST_SP = 4, COAST_BOLL_SP = 8, COAST_FAR = 560;
    function mulberry32(a){
      return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    }
    function coastSkyTexture(){
      var W = 2048, H = 1024, YH = 973; // YH: canvas row of the true horizon
      var dt = new BABYLON.DynamicTexture('coastSky', { width: W, height: H }, scene, false);
      dt.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE; dt.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
      var g = dt.getContext();
      var gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#1d6bcb'); gr.addColorStop(0.30, '#3a8fe0'); gr.addColorStop(0.55, '#5fabf0');
      gr.addColorStop(0.70, '#8cc6f6'); gr.addColorStop(0.82, '#bcddf9'); gr.addColorStop(0.90, '#dcf0fc');
      gr.addColorStop(YH / H - 0.006, '#ecf6fd'); gr.addColorStop(YH / H, COAST_HAZE); gr.addColorStop(1, COAST_HAZE);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      var rnd = mulberry32(20261206);
      function puff(cx, cy, rx, ry, a){
        var xs = [cx]; if(cx < rx) xs.push(cx + W); if(cx > W - rx) xs.push(cx - W);
        for(var q = 0; q < xs.length; q++){
          g.save(); g.translate(xs[q], cy); g.scale(1, ry / rx);
          var rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
          rg.addColorStop(0, 'rgba(255,255,255,' + a + ')');
          rg.addColorStop(0.45, 'rgba(255,255,255,' + (a * 0.55) + ')');
          rg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rx, 0, 6.2832); g.fill(); g.restore();
        }
      }
      var i, j, n, cx, cy, k;
      // wispy streaks: long, very flat strands in loose bands
      for(i = 0; i < 46; i++){
        cx = rnd() * W; cy = 640 + Math.pow(rnd(), 0.8) * 270; n = 4 + Math.floor(rnd() * 6);
        var flat = 0.07 + rnd() * 0.08, sc = 0.5 + (cy - 600) / 380;
        for(j = 0; j < n; j++) puff(cx + j * (50 + rnd() * 40) * sc, cy + (rnd() - 0.5) * 14, (46 + rnd() * 80) * sc, (46 + rnd() * 80) * sc * flat, 0.22 + rnd() * 0.32);
      }
      // low soft banks hugging the horizon (they melt into the haze)
      for(i = 0; i < 34; i++){
        cx = rnd() * W; cy = 890 + rnd() * 70;
        puff(cx, cy, 70 + rnd() * 130, (70 + rnd() * 130) * 0.2, 0.35 + rnd() * 0.35);
      }
      // a few bigger soft cumulus higher up
      for(i = 0; i < 12; i++){
        cx = rnd() * W; cy = 700 + rnd() * 130; n = 3 + Math.floor(rnd() * 3);
        for(j = 0; j < n; j++) puff(cx + j * 46 + rnd() * 20, cy + (rnd() - 0.5) * 16, 60 + rnd() * 50, (60 + rnd() * 50) * 0.3, 0.28 + rnd() * 0.22);
      }
      dt.update();
      return dt;
    }
    function coastOceanTexture(){
      var S = 512;
      var dt = new BABYLON.DynamicTexture('oceanTex', { width: S, height: S }, scene, true);
      dt.wrapU = dt.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
      var g = dt.getContext(), rnd = mulberry32(777), i, x, y, len, a;
      g.fillStyle = '#0f62c4'; g.fillRect(0, 0, S, S);
      for(i = 0; i < 46; i++){ // broad swells: slightly lighter / darker patches
        x = rnd() * S; y = rnd() * S; var rr = 50 + rnd() * 90, lighter = rnd() < 0.5;
        var gg = g.createRadialGradient(x, y, 0, x, y, rr);
        gg.addColorStop(0, lighter ? 'rgba(60,160,240,.26)' : 'rgba(0,40,110,.22)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gg;
        for(var ox = -S; ox <= S; ox += S) for(var oy = -S; oy <= S; oy += S) if(x + ox > -rr && x + ox < S + rr && y + oy > -rr && y + oy < S + rr){ g.save(); g.translate(ox, oy); g.beginPath(); g.arc(x, y, rr, 0, 6.2832); g.fill(); g.restore(); }
      }
      function streak(x, y, len, h, col){
        g.fillStyle = col;
        g.fillRect(x, y, len, h);
        if(x + len > S) g.fillRect(x - S, y, len, h);
      }
      for(i = 0; i < 1500; i++){ // wave crests (light) and troughs (dark)
        x = rnd() * S; y = rnd() * S; len = 8 + rnd() * 30; a = 0.07 + rnd() * 0.2;
        if(rnd() < 0.62) streak(x, y, len, 1 + rnd() * 1.4, 'rgba(150,210,255,' + a + ')');
        else streak(x, y, len, 1 + rnd() * 1.8, 'rgba(0,30,95,' + (a + 0.06) + ')');
      }
      for(i = 0; i < 280; i++){ // sun glints
        x = rnd() * S; y = rnd() * S;
        g.fillStyle = 'rgba(255,255,255,' + (0.3 + rnd() * 0.45) + ')'; g.fillRect(x, y, 1 + rnd() * 1.4, 1);
      }
      dt.update();
      return dt;
    }
    function coastShimmerTexture(){
      var S = 512;
      var dt = new BABYLON.DynamicTexture('shimmerTex', { width: S, height: S }, scene, true);
      dt.hasAlpha = true; dt.wrapU = dt.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
      var g = dt.getContext(), rnd = mulberry32(4242), i, x, y;
      g.clearRect(0, 0, S, S);
      for(i = 0; i < 520; i++){
        x = rnd() * S; y = rnd() * S; var len = 6 + rnd() * 22;
        g.fillStyle = 'rgba(255,255,255,' + (0.1 + rnd() * 0.3) + ')';
        g.fillRect(x, y, len, 1 + rnd());
        if(x + len > S) g.fillRect(x - S, y, len, 1 + rnd());
      }
      for(i = 0; i < 220; i++){
        x = rnd() * S; y = rnd() * S;
        g.fillStyle = 'rgba(255,255,255,' + (0.35 + rnd() * 0.45) + ')'; g.fillRect(x, y, 1.5, 1.2);
      }
      dt.update();
      return dt;
    }
    function coastAsphaltTexture(){
      var dt = new BABYLON.DynamicTexture('coastAsphalt', { width: 512, height: 512 }, scene, true);
      dt.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE; dt.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
      var g = dt.getContext(), rnd = mulberry32(99), i, v;
      g.fillStyle = '#3a3d42'; g.fillRect(0, 0, 512, 512);
      for(i = 0; i < 11000; i++){ v = 40 + rnd() * 40; g.fillStyle = 'rgb(' + v + ',' + (v + 2) + ',' + (v + 6) + ')'; g.fillRect(rnd() * 512, rnd() * 512, 1.8, 1.8); }
      for(i = 0; i < 1100; i++){ v = 120 + rnd() * 90; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 6) + ',.5)'; g.fillRect(rnd() * 512, rnd() * 512, 1.1, 1.1); }
      g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(104, 0, 52, 512); g.fillRect(356, 0, 52, 512);
      dt.update();
      dt.uScale = 1; dt.vScale = 26;
      return dt;
    }
    function coastThin(mesh, matrices){ // matrices: flat array of [x,y,z] triplets
      var n = matrices.length / 3, buf = new Float32Array(n * 16);
      for(var i = 0; i < n; i++){
        var o = i * 16;
        buf[o] = 1; buf[o + 5] = 1; buf[o + 10] = 1; buf[o + 15] = 1;
        buf[o + 12] = matrices[i * 3]; buf[o + 13] = matrices[i * 3 + 1]; buf[o + 14] = matrices[i * 3 + 2];
      }
      mesh.thinInstanceSetBuffer('matrix', buf, 16, true);
      mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false;
    }
    function coastKeepHeroLightsOff(mesh){
      try{
        if(heroKey && heroKey.excludedMeshes) heroKey.excludedMeshes.push(mesh);
        for(var q = 0; q < headlightSpots.length; q++) headlightSpots[q].excludedMeshes.push(mesh);
      }catch(e){}
    }
    function ensureCoast(){
      if(coastBuilt) return;
      coastBuilt = true;
      function add(mesh, noHeroLight){ coastNodes.push(mesh); mesh.isPickable = false; mesh.setEnabled(false); if(noHeroLight !== false) coastKeepHeroLightsOff(mesh); return mesh; }
      // Sky plane (follows the camera each frame, see coastFrame)
      coastSkyTex = coastSkyTexture();
      var skyM = new BABYLON.StandardMaterial('coastSkyMat', scene);
      skyM.diffuseTexture = coastSkyTex; skyM.emissiveColor = new BABYLON.Color3(1, 1, 1); // (unlit via diffuse map + white emissive: an emissive MAP rendered flat white here) skyM.diffuseColor = new BABYLON.Color3(0, 0, 0);
      skyM.specularColor = new BABYLON.Color3(0, 0, 0); skyM.disableLighting = true; skyM.backFaceCulling = false; skyM.fogEnabled = false;
      coastSkyPlane = BABYLON.MeshBuilder.CreatePlane('coastSky', { width: 2800, height: 1200 }, scene);
      coastSkyPlane.material = skyM; add(coastSkyPlane, false);
      // Ocean + shimmer
      oceanTexRef = coastOceanTexture();
      oceanTexRef.uScale = oceanTexRef.vScale = 1800 / COAST_TILE;
      oceanMat = new BABYLON.StandardMaterial('oceanMat', scene);
      oceanMat.diffuseTexture = oceanTexRef; oceanMat.specularColor = new BABYLON.Color3(0.18, 0.26, 0.36); oceanMat.specularPower = 60;
      var ocean = BABYLON.MeshBuilder.CreateGround('ocean', { width: 1800, height: 1800, subdivisions: 1 }, scene);
      ocean.position.set(0, -6, 500); ocean.material = oceanMat; add(ocean);
      shimmerTex = coastShimmerTexture();
      shimmerTex.uScale = shimmerTex.vScale = 1800 / (COAST_TILE * 0.7);
      shimmerMat = new BABYLON.StandardMaterial('shimmerMat', scene);
      shimmerMat.diffuseTexture = shimmerTex; shimmerMat.useAlphaFromDiffuseTexture = true;
      shimmerMat.disableLighting = true; shimmerMat.emissiveColor = new BABYLON.Color3(0, 0, 0); shimmerMat.diffuseColor = new BABYLON.Color3(1, 1, 1);
      shimmerMat.specularColor = new BABYLON.Color3(0, 0, 0); shimmerMat.backFaceCulling = false; shimmerMat.zOffset = -4;
      shimmerNode = BABYLON.MeshBuilder.CreateGround('oceanShimmer', { width: 1800, height: 1800, subdivisions: 1 }, scene);
      shimmerNode.position.set(0, -5.95, 500); shimmerNode.material = shimmerMat; add(shimmerNode);
      // Bridge deck, kerbs, rails
      var concrete = stdMat('coastConcrete', { color: '#8c9298', specular: '#222222' });
      var deck = BABYLON.MeshBuilder.CreateBox('coastDeck', { width: 12.6, height: 2.6, depth: 900 }, scene);
      deck.position.set(0, -1.32, 330); deck.material = concrete; add(deck);
      var underside = stdMat('coastDeckEdge', { color: '#737a82', specular: '#111111' });
      [-1, 1].forEach(function(s){
        var kerb = BABYLON.MeshBuilder.CreateBox('coastKerb', { width: 0.64, height: 0.2, depth: 640 }, scene);
        kerb.position.set(s * 5.3, 0.1, 290); kerb.material = concrete; add(kerb);
        var fascia = BABYLON.MeshBuilder.CreateBox('coastFascia', { width: 0.5, height: 0.35, depth: 640 }, scene);
        fascia.position.set(s * 6.05, 0.0, 290); fascia.material = underside; add(fascia);
        // W-beam + top tube: light galvanised steel
        var steel = stdMat('coastSteel', { color: '#c9ced3', specular: '#d8dde2', specPower: 48 });
        var beam = BABYLON.MeshBuilder.CreateBox('coastRail', { width: 0.07, height: 0.3, depth: 640 }, scene);
        beam.position.set(s * 5.22, 0.55, 290); beam.material = steel; add(beam);
        var tube = BABYLON.MeshBuilder.CreateBox('coastRail', { width: 0.09, height: 0.09, depth: 640 }, scene);
        tube.position.set(s * 5.22, 0.86, 290); tube.material = steel; add(tube);
        // extended edge line beyond the base road's far end (z=220)
        for(var e = 0; e < 2; e++){
          var es = BABYLON.MeshBuilder.CreateBox('coastEdgeExt', { width: 0.14, height: 0.03, depth: 250 }, scene);
          es.position.set(s * 4.85, 0.015, 345 + e * 250); es.material = s < 0 ? edgeMatLRef : edgeMatRRef; add(es);
        }
      });
      // extended asphalt (same material as the road) out to the fog distance
      for(var re = 0; re < 2; re++){
        var rx = BABYLON.MeshBuilder.CreateGround('coastRoadExt', { width: 9.6, height: 250 }, scene);
        rx.position.set(0, 0, 345 + re * 250); rx.material = roadMatRef; add(rx);
      }
      // Guardrail posts (thin instances): one mesh, both sides
      var postMat = stdMat('coastPost', { color: '#b7bdc3', specular: '#c8cdd2', specPower: 40 });
      var posts = BABYLON.MeshBuilder.CreateBox('coastPost', { width: 0.12, height: 0.78, depth: 0.12 }, scene);
      posts.material = postMat; posts.position.y = 0.2 + 0.375;
      var pn = Math.ceil((COAST_FAR + 24) / COAST_POST_SP), parr = [];
      for(var pi = 0; pi < pn; pi++){ var pz = -20 + pi * COAST_POST_SP; parr.push(-5.22, 0, pz, 5.22, 0, pz); }
      coastThin(posts, parr); coastPostRow = add(posts);
      // Red-and-white striped bollards: one merged mesh with vertex colours
      var white = new BABYLON.Color4(0.96, 0.96, 0.96, 1), red = new BABYLON.Color4(0.86, 0.1, 0.1, 1);
      function colBox(name, w, h, d, y, c){
        var b = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d, faceColors: [c, c, c, c, c, c] }, scene);
        b.position.y = y; return b;
      }
      var parts = [colBox('b0', 0.26, 1.0, 0.26, 0.5, white), colBox('b1', 0.275, 0.2, 0.275, 0.2, red), colBox('b2', 0.275, 0.2, 0.275, 0.6, red)];
      var boll = BABYLON.Mesh.MergeMeshes(parts, true, true);
      boll.name = 'coastBollard';
      var bollMat = new BABYLON.StandardMaterial('coastBollardMat', scene);
      bollMat.diffuseColor = new BABYLON.Color3(1, 1, 1); bollMat.specularColor = new BABYLON.Color3(0.25, 0.25, 0.25); bollMat.specularPower = 30;
      boll.material = bollMat; boll.position.y = 0.0;
      var bn = Math.ceil((COAST_FAR + 24) / COAST_BOLL_SP), barr = [];
      for(var bi = 0; bi < bn; bi++){ var bz = -20 + bi * COAST_BOLL_SP; barr.push(-5.95, 0.2, bz, 5.95, 0.2, bz); }
      coastThin(boll, barr); coastBollardRow = add(boll);
      // Extra lane-dash row so the white dashes run on towards the horizon
      var dashExt = BABYLON.MeshBuilder.CreateBox('coastDash', { width: 0.15, height: 0.025, depth: 2.3 }, scene);
      dashExt.material = dashMat; dashExt.position.y = 0.013;
      var darr = [];
      for(var di = 24; di < 105; di++){ darr.push(-1.2, 0, di * 5, 1.2, 0, di * 5); }
      coastThin(dashExt, darr); coastDashRow = add(dashExt);
      // frame hook: keep the sky glued to the camera (before every render)
      scene.onBeforeRenderObservable.add(function(){
        if(!coastOn) return;
        coastSkyPlane.position.set(camera.position.x, camera.position.y + 540, camera.position.z + 560);
      });
    }
    function coastQualityLevel(){ var q = QUALITY[qualityActive] || QUALITY.alta; return q.water || 0; }
    function applyCoastQuality(){
      if(!coastBuilt) return;
      var w = coastQualityLevel();
      shimmerNode.setEnabled(coastOn && w >= 1);
    }
    function applyCoast(on){
      if(on) ensureCoast();
      coastOn = on;
      if(!coastBuilt) return;
      for(var i = 0; i < coastNodes.length; i++) coastNodes[i].setEnabled(on);
      if(on){
        if(!coastAsphalt) coastAsphalt = coastAsphaltTexture();
        if(!originalAsphalt) originalAsphalt = roadMatRef.diffuseTexture;
        roadMatRef.diffuseTexture = coastAsphalt;
        roadMatRef.specularColor.set(0.3, 0.3, 0.32);
      } else if(originalAsphalt){
        roadMatRef.diffuseTexture = originalAsphalt;
        roadMatRef.specularColor.set(0.16, 0.22, 0.32);
      }
      applyCoastQuality();
    }
    /* Per-frame scroll for the coast set (called from step with the road's moveZ) */
    function coastScroll(moveZ, dt){
      var w = coastQualityLevel();
      oceanTexRef.vOffset = (oceanTexRef.vOffset + moveZ / COAST_TILE) % 1;
      oceanTexRef.uOffset = (oceanTexRef.uOffset + dt * 0.0012) % 1;
      if(w >= 1){
        shimmerTex.vOffset = (shimmerTex.vOffset + moveZ / (COAST_TILE * 0.7) * 1.15) % 1;
        shimmerTex.uOffset = (shimmerTex.uOffset - dt * 0.004) % 1;
      }
      if(w >= 1) coastSkyTex.uOffset = (coastSkyTex.uOffset + dt * 0.00035) % 1; // clouds drift
      coastPostS = (coastPostS + moveZ) % COAST_POST_SP;
      coastPostRow.position.z = -coastPostS;
      coastBollS = (coastBollS + moveZ) % COAST_BOLL_SP;
      coastBollardRow.position.z = -coastBollS;
      // keep the extra dashes in phase with the pooled ones (period 5 m)
      var ph = ((dashes[0].position.z % 5) + 5) % 5;
      coastDashRow.position.z = ph;
    }

    /* ================= Desierto scenery (only on that track) =================
       Midday desert highway built to match Leo's reference photo:
       saturated blue sky with a high sun and puffy clouds, warm orange
       sand, red sandstone mesas / buttes / pinnacles with horizontal
       strata fading into a warm haze, a grainy grey asphalt road with
       white lines and dusty edges, a wooden post-and-rail fence and
       wooden power poles with sagging wires on the left, a dry-stacked
       stone wall on the right, saguaros, agaves, dry bushes, rocks and
       triangular warning signs (lizard / cactus).
       Design notes (same approach as Costa Azul):
       - Built lazily the first time the track is picked; the other two
         tracks pay nothing for it.
       - Sky = one textured PLANE glued to the camera (robust under
         software GL, where the sphere dome rendered flat grey). Its
         bottom edge is the same warm haze as the linear fog.
       - Every prop family is ONE merged mesh (vertex colours, one shared
         material) drawn with THIN INSTANCES: one draw call per family.
         Each family is a "row" with a repeat period: the mesh slides
         back by the distance driven modulo the period, so hundreds of
         props scroll forever without moving hundreds of meshes.
       - Quality: Baja drops the 'lod' props (about half), draws no
         shadows and keeps the distance haze; Media/Alta add props and
         let fence, poles, cacti, signs and rocks cast sun shadows. */
    var DESERT_HAZE = '#e7dccd', DESERT_GROUND_HAZE = '#e6c39c'; // fog colour / far sand seen through the haze
    var desertBuilt = false, desertOn = false;
    var desertNodes = [], desertRows = [];
    var desertSkyPlane = null, desertSandTex = null, desertAsphalt = null, desertDashRow = null;
    var DESERT_SAND_TILE = 24;
    /* The sky plane must cover the widest vertical FOV the camera ever
       uses. In portrait, baseFov is 1.36 rad and turbo adds up to 0.36,
       so half-FOV is ~49°; the camera also looks ~7° down. The old
       500-tall plane only reached ~32° above the camera, so turbo
       opened a band of clearColor (the warm haze, #e6c39c) across the
       top of the screen — the “the view drops” bug on iPhone. These
       sizes cover ~67° up and ~16° down, plus landscape width. The
       painted texture is still keyed to elevation in degrees, so the
       sun and clouds stay where they were. */
    var DESERT_SKY_W = 4000, DESERT_SKY_H = 1800, DESERT_SKY_DOWN = 200, DESERT_SKY_DIST = 680;
    function desertPropLevel(){ var q = QUALITY[qualityActive] || QUALITY.alta; return q.props === undefined ? 2 : q.props; }
    function desertSkyTexture(){
      var W = 2048, H = 1024;
      var YH = Math.round((DESERT_SKY_H - DESERT_SKY_DOWN) / DESERT_SKY_H * H); // canvas row of the horizon
      function rowAt(deg){ return Math.round((DESERT_SKY_H - DESERT_SKY_DOWN - Math.tan(deg * Math.PI / 180) * DESERT_SKY_DIST) / DESERT_SKY_H * H); }
      function colAt(x){ return Math.round(W / 2 + x / DESERT_SKY_W * W); }
      var dt = new BABYLON.DynamicTexture('desertSky', { width: W, height: H }, scene, false);
      dt.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE; dt.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
      var g = dt.getContext();
      var gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#3592d8');
      gr.addColorStop(rowAt(28) / H, '#4aa3e0');
      gr.addColorStop(rowAt(18) / H, '#7cbfe8');
      gr.addColorStop(rowAt(10) / H, '#aed8ef');
      gr.addColorStop(rowAt(5) / H, '#cbe4f1');
      gr.addColorStop(rowAt(2) / H, '#d9e9f0');
      gr.addColorStop((YH - 4) / H, '#e6e4de');
      gr.addColorStop(YH / H, DESERT_HAZE); gr.addColorStop((YH + 10) / H, DESERT_GROUND_HAZE); gr.addColorStop(1, DESERT_GROUND_HAZE);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      var rnd = mulberry32(19740612);
      // soft cumulus: clusters of shaded puffs (white tops, slightly grey-blue bellies)
      function puff(cx, cy, r, a){
        var rg = g.createRadialGradient(cx, cy - r * 0.25, r * 0.1, cx, cy, r);
        rg.addColorStop(0, 'rgba(255,255,255,' + a + ')');
        rg.addColorStop(0.55, 'rgba(250,252,255,' + (a * 0.85) + ')');
        rg.addColorStop(0.85, 'rgba(225,236,248,' + (a * 0.4) + ')');
        rg.addColorStop(1, 'rgba(220,232,246,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.fill();
      }
      function cumulus(cx, cy, w, h){
        var n = Math.max(6, Math.round(w / 22)), i;
        // flat grey-blue base
        var bg = g.createLinearGradient(0, cy, 0, cy + h * 0.45);
        bg.addColorStop(0, 'rgba(214,226,240,.55)'); bg.addColorStop(1, 'rgba(214,226,240,0)');
        g.fillStyle = bg; g.beginPath(); g.ellipse(cx, cy + h * 0.12, w * 0.5, h * 0.28, 0, 0, 6.2832); g.fill();
        for(i = 0; i < n; i++){
          var t = i / (n - 1), px = cx - w / 2 + t * w + (rnd() - 0.5) * w * 0.08;
          var bump = Math.sin(t * Math.PI); // taller in the middle
          var r = h * (0.28 + 0.42 * bump) * (0.75 + rnd() * 0.5);
          puff(px, cy - r * 0.35 * bump, r, 0.7 + rnd() * 0.3);
        }
        for(i = 0; i < n / 2; i++) puff(cx + (rnd() - 0.5) * w * 0.6, cy - h * (0.2 + rnd() * 0.35), h * (0.25 + rnd() * 0.2), 0.85);
      }
      function wisp(cx, cy, w, a){
        for(var i = 0; i < 7; i++){
          var px = cx + (rnd() - 0.5) * w, py = cy + (rnd() - 0.5) * 8;
          g.save(); g.translate(px, py); g.scale(1, 0.18);
          var rg = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.3);
          rg.addColorStop(0, 'rgba(255,255,255,' + a + ')'); rg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(0, 0, w * 0.3, 0, 6.2832); g.fill(); g.restore();
        }
      }
      // big puffy cloud upper-left, smaller ones along the middle band,
      // one on the right edge, a few low ones near the haze; wisps everywhere
      cumulus(colAt(-215), rowAt(22), 300, 110);
      cumulus(colAt(-150), rowAt(15), 210, 70);
      cumulus(colAt(-110), rowAt(11.5), 130, 40);
      cumulus(colAt(-30), rowAt(7.5), 120, 34);
      cumulus(colAt(40), rowAt(4.6), 90, 22);
      cumulus(colAt(140), rowAt(7.0), 130, 34);
      cumulus(colAt(235), rowAt(15), 200, 70);
      cumulus(colAt(-420), rowAt(13), 220, 70);
      cumulus(colAt(-600), rowAt(6), 160, 40);
      cumulus(colAt(420), rowAt(10), 200, 60);
      cumulus(colAt(620), rowAt(5), 170, 40);
      cumulus(colAt(-280), rowAt(4), 120, 24);
      cumulus(colAt(320), rowAt(3.5), 140, 24);
      for(var wi = 0; wi < 12; wi++) wisp(rnd() * W, rowAt(3 + rnd() * 18), 120 + rnd() * 200, 0.08 + rnd() * 0.1);
      // the sun: high, centre-right, with a wide glare (bloom is painted in
      // so it shows on every quality level, even without the post pipeline)
      var sx = colAt(100), sy = rowAt(24.5);
      var gl = g.createRadialGradient(sx, sy, 0, sx, sy, 640);
      gl.addColorStop(0, 'rgba(255,255,252,1)'); gl.addColorStop(0.07, 'rgba(255,254,246,.95)');
      gl.addColorStop(0.18, 'rgba(255,250,235,.62)'); gl.addColorStop(0.42, 'rgba(252,246,232,.3)'); gl.addColorStop(0.7, 'rgba(250,244,232,.1)');
      gl.addColorStop(1, 'rgba(255,245,225,0)');
      g.fillStyle = gl; g.fillRect(sx - 640, sy - 640, 1280, 1280);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sx, sy, 34, 0, 6.2832); g.fill();
      dt.update();
      return dt;
    }
    function desertSandTexture(){
      var S = 512;
      var dt = new BABYLON.DynamicTexture('desertSand', { width: S, height: S }, scene, true);
      dt.wrapU = dt.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
      var g = dt.getContext(), rnd = mulberry32(5150), i, x, y, v;
      g.fillStyle = '#e4a15e'; g.fillRect(0, 0, S, S);
      for(i = 0; i < 60; i++){ // broad light / dark patches
        x = rnd() * S; y = rnd() * S; var rr = 40 + rnd() * 90, light = rnd() < 0.5;
        var gg = g.createRadialGradient(x, y, 0, x, y, rr);
        gg.addColorStop(0, light ? 'rgba(245,196,140,.35)' : 'rgba(196,122,70,.28)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gg;
        for(var ox = -S; ox <= S; ox += S) for(var oy = -S; oy <= S; oy += S){ g.save(); g.translate(ox, oy); g.beginPath(); g.arc(x, y, rr, 0, 6.2832); g.fill(); g.restore(); }
      }
      for(i = 0; i < 260; i++){ // wind ripples
        x = rnd() * S; y = rnd() * S; var len = 20 + rnd() * 50;
        g.strokeStyle = rnd() < 0.5 ? 'rgba(170,100,55,.16)' : 'rgba(255,215,165,.22)'; g.lineWidth = 1 + rnd();
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y + (rnd() - 0.5) * 8, x + len, y + (rnd() - 0.5) * 4); g.stroke();
      }
      for(i = 0; i < 9000; i++){ // grains
        v = rnd(); x = rnd() * S; y = rnd() * S;
        g.fillStyle = v < 0.5 ? 'rgba(150,88,48,.35)' : 'rgba(255,225,180,.35)';
        g.fillRect(x, y, 1.2, 1.2);
      }
      for(i = 0; i < 240; i++){ // pebbles
        x = rnd() * S; y = rnd() * S;
        g.fillStyle = 'rgba(' + (120 + rnd() * 60 | 0) + ',' + (70 + rnd() * 40 | 0) + ',' + (45 + rnd() * 25 | 0) + ',.8)';
        g.beginPath(); g.ellipse(x, y, 1.2 + rnd() * 2.2, 1 + rnd() * 1.4, rnd() * 3, 0, 6.2832); g.fill();
      }
      dt.update();
      return dt;
    }
    function desertAsphaltTexture(){
      // u spans the 9.6 m road (53 px per metre), v repeats every ~9.6 m
      var dt = new BABYLON.DynamicTexture('desertAsphalt', { width: 512, height: 512 }, scene, true);
      dt.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE; dt.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
      var g = dt.getContext(), rnd = mulberry32(1977), i, v, x, y;
      g.fillStyle = '#54473d'; g.fillRect(0, 0, 512, 512);
      for(i = 0; i < 16000; i++){ v = 48 + rnd() * 44; g.fillStyle = 'rgb(' + (v + 16 | 0) + ',' + (v + 4 | 0) + ',' + (v - 8 | 0) + ')'; g.fillRect(rnd() * 512, rnd() * 512, 1.7, 1.7); }
      for(i = 0; i < 2600; i++){ v = 130 + rnd() * 90; g.fillStyle = 'rgba(' + (v | 0) + ',' + (v - 4 | 0) + ',' + (v - 10 | 0) + ',.55)'; g.fillRect(rnd() * 512, rnd() * 512, 1.2, 1.2); }
      for(i = 0; i < 2200; i++){ v = 20 + rnd() * 20; g.fillStyle = 'rgba(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ',.5)'; g.fillRect(rnd() * 512, rnd() * 512, 1.4, 1.4); }
      // darker worn wheel tracks in each lane
      g.fillStyle = 'rgba(25,22,20,.08)';
      [85, 256, 427].forEach(function(cx){ g.fillRect(cx - 22, 0, 44, 512); }); // oil-darkened lane centres
      // dusty sand drifting over both road edges (ragged)
      for(var side = 0; side < 2; side++){
        for(y = 0; y < 512; y += 2){
          var w = 26 + Math.sin(y * 0.05 + side) * 10 + Math.sin(y * 0.013 + side * 2) * 14 + rnd() * 6;
          var grd = side === 0 ? g.createLinearGradient(0, 0, w + 14, 0) : g.createLinearGradient(512, 0, 512 - w - 14, 0);
          grd.addColorStop(0, 'rgba(214,160,108,.95)'); grd.addColorStop(0.55, 'rgba(196,148,104,.55)'); grd.addColorStop(1, 'rgba(180,140,100,0)');
          g.fillStyle = grd;
          if(side === 0) g.fillRect(0, y, w + 14, 2); else g.fillRect(512 - w - 14, y, w + 14, 2);
        }
      }
      for(i = 0; i < 900; i++){ // sand grains scattered on the asphalt near the edges
        x = rnd() < 0.5 ? rnd() * 90 : 512 - rnd() * 90; y = rnd() * 512;
        g.fillStyle = 'rgba(222,170,118,' + (0.3 + rnd() * 0.5) + ')'; g.fillRect(x, y, 1.5, 1.5);
      }
      dt.update();
      dt.uScale = 1; dt.vScale = 26;
      return dt;
    }
    function desertStrataTexture(){
      var W = 256, H = 512;
      var dt = new BABYLON.DynamicTexture('desertStrata', { width: W, height: H }, scene, true);
      dt.wrapU = dt.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
      var g = dt.getContext(), rnd = mulberry32(8484), y = 0, i;
      var pal = ['#c25a2c', '#cc6633', '#b9522a', '#d4743e', '#ad4a28', '#c86234', '#d98048', '#bb5a30'];
      while(y < H){
        var h = 8 + rnd() * 34, col = pal[(rnd() * pal.length) | 0];
        g.fillStyle = col; g.beginPath(); g.moveTo(0, y);
        for(var x = 0; x <= W; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 2);
        g.lineTo(W, y + h + 2); g.lineTo(0, y + h + 2); g.fill();
        g.fillStyle = 'rgba(80,30,15,.16)'; g.fillRect(0, y + h - 1, W, 1.5); // ledge shadow line
        y += h;
      }
      for(i = 0; i < 90; i++){ // desert varnish streaks running down the walls
        var sx = rnd() * W, sy = rnd() * H, sh = 30 + rnd() * 160;
        var sg = g.createLinearGradient(0, sy, 0, sy + sh);
        sg.addColorStop(0, 'rgba(70,28,14,' + (0.12 + rnd() * 0.18) + ')'); sg.addColorStop(1, 'rgba(70,28,14,0)');
        g.fillStyle = sg; g.fillRect(sx, sy, 1.5 + rnd() * 4, sh);
      }
      for(i = 0; i < 5000; i++){ g.fillStyle = rnd() < 0.5 ? 'rgba(255,200,150,.18)' : 'rgba(90,35,18,.18)'; g.fillRect(rnd() * W, rnd() * H, 1.5, 1.5); }
      dt.update();
      return dt;
    }
    function desertSignTexture(kind){
      var S = 256;
      var dt = new BABYLON.DynamicTexture('desertSign_' + kind, { width: S, height: S }, scene, true);
      dt.hasAlpha = true;
      var g = dt.getContext();
      g.clearRect(0, 0, S, S);
      g.lineJoin = 'round';
      function tri(inset){ g.beginPath(); g.moveTo(128, 16 + inset * 1.9); g.lineTo(244 - inset * 1.7, 230 - inset); g.lineTo(12 + inset * 1.7, 230 - inset); g.closePath(); }
      g.fillStyle = '#f5f2ea'; tri(0); g.fill();
      g.strokeStyle = '#d0261f'; g.lineWidth = 26; tri(13); g.stroke();
      g.strokeStyle = '#7d1712'; g.lineWidth = 3; tri(0); g.stroke();
      g.fillStyle = '#16130f'; g.strokeStyle = '#16130f';
      if(kind === 'lizard'){
        g.save(); g.translate(128, 158); g.rotate(-0.35);
        g.beginPath(); g.ellipse(0, 0, 34, 11, 0, 0, 6.2832); g.fill();            // body
        g.beginPath(); g.ellipse(38, -4, 14, 8, -0.2, 0, 6.2832); g.fill();        // head
        g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-30, 2); g.quadraticCurveTo(-62, 10, -60, 34); g.stroke(); // tail
        g.lineWidth = 6;
        [[16, -1, 28, -22], [16, 1, 30, 22], [-16, -1, -26, -24], [-16, 1, -28, 22]].forEach(function(l){
          g.beginPath(); g.moveTo(l[0], l[1] * 6); g.lineTo(l[2], l[3]); g.lineTo(l[2] + (l[2] > 0 ? 8 : -8), l[3] + (l[3] > 0 ? 2 : -2)); g.stroke();
        });
        g.restore();
      } else {
        g.lineCap = 'round';
        g.lineWidth = 16; g.beginPath(); g.moveTo(128, 202); g.lineTo(128, 96); g.stroke();
        g.lineWidth = 11;
        g.beginPath(); g.moveTo(122, 160); g.lineTo(98, 160); g.lineTo(98, 124); g.stroke();
        g.beginPath(); g.moveTo(134, 148); g.lineTo(158, 148); g.lineTo(158, 116); g.stroke();
        g.fillRect(96, 200, 64, 6);
      }
      dt.update();
      return dt;
    }
    /* Vertex-colour helpers: every prop family is built from simple
       parts, each painted one colour, then merged into ONE mesh. */
    function dTint(mesh, hex, jitter, rnd){
      var c = BABYLON.Color3.FromHexString(hex);
      var n = mesh.getTotalVertices(), cols = new Array(n * 4);
      var j = jitter ? (rnd() - 0.5) * jitter : 0;
      for(var i = 0; i < n; i++){ cols[i * 4] = Math.min(1, c.r * (1 + j)); cols[i * 4 + 1] = Math.min(1, c.g * (1 + j)); cols[i * 4 + 2] = Math.min(1, c.b * (1 + j)); cols[i * 4 + 3] = 1; }
      mesh.setVerticesData(BABYLON.VertexBuffer.ColorKind, cols, false);
      return mesh;
    }
    /* Knock the corners of a box around (same offset for every copy of a
       corner, so faces stay closed): turns boxes into rough stones. */
    function dLumpy(mesh, rnd, amp){
      var pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind), idx = mesh.getIndices(), seen = {};
      for(var k = 0; k < pos.length; k += 3){
        var key = pos[k].toFixed(3) + ',' + pos[k + 1].toFixed(3) + ',' + pos[k + 2].toFixed(3);
        if(!seen[key]) seen[key] = [(rnd() - 0.5) * amp * 2, (rnd() - 0.5) * amp, (rnd() - 0.5) * amp * 2];
        pos[k] += seen[key][0]; pos[k + 1] += seen[key][1]; pos[k + 2] += seen[key][2];
      }
      var normals = [];
      BABYLON.VertexData.ComputeNormals(pos, idx, normals);
      mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos, false);
      mesh.updateVerticesData(BABYLON.VertexBuffer.NormalKind, normals, false);
    }
    function dMerge(name, parts){
      var m = BABYLON.Mesh.MergeMeshes(parts, true, true);
      m.name = name;
      return m;
    }
    /* Squeeze / bulge the round wall of a cylinder-like mesh with sine
       waves around its circumference (same seed for stacked layers so
       ledges roughly line up) and wobble its top rim. */
    function dJitter(mesh, seed, amp, rimAmp, ribs){
      var pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind), idx = mesh.getIndices();
      if(!pos || !idx) return;
      var maxY = -Infinity, k;
      for(k = 1; k < pos.length; k += 3) if(pos[k] > maxY) maxY = pos[k];
      for(k = 0; k < pos.length; k += 3){
        var vx = pos[k], vy = pos[k + 1], vz = pos[k + 2], vr = Math.sqrt(vx * vx + vz * vz);
        if(vr > 0.0001){
          var va = Math.atan2(vz, vx), vf;
          if(ribs) vf = 1 + Math.cos(va * ribs) * amp;
          else vf = 1 + (Math.sin(va * 3 + seed) * 0.55 + Math.sin(va * 5 + seed * 1.7) * 0.3 + Math.sin(va * 9 + seed * 2.9) * 0.15) * amp;
          pos[k] = vx * vf; pos[k + 2] = vz * vf;
          if(rimAmp && vy > maxY - 0.001) pos[k + 1] = vy + (Math.sin(va * 4 + seed * 1.3) * 0.6 + Math.sin(va * 7 + seed * 2.1) * 0.4) * rimAmp;
        }
      }
      var normals = [];
      BABYLON.VertexData.ComputeNormals(pos, idx, normals);
      mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos, false);
      mesh.updateVerticesData(BABYLON.VertexBuffer.NormalKind, normals, false);
    }
    /* Rock layer for the mesas: UVs are rewritten so the strata texture
       wraps around (u) and its bands follow WORLD height (v), so bands on
       stacked layers continue across them like real sandstone. */
    function dRockLayer(dTop, dBot, h, y0, seed, amp, rimAmp, band){
      var m = BABYLON.MeshBuilder.CreateCylinder('dLayer', { diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: 28, heightSegments: 3 }, scene);
      dJitter(m, seed, amp, rimAmp);
      m.position.y = y0 + h / 2;
      var pos = m.getVerticesData(BABYLON.VertexBuffer.PositionKind), uv = m.getVerticesData(BABYLON.VertexBuffer.UVKind);
      var reps = Math.max(1, Math.round(Math.PI * (dTop + dBot) / 2 / 18));
      for(var k = 0, t = 0; k < pos.length; k += 3, t += 2){ uv[t] = uv[t] * reps; uv[t + 1] = (pos[k + 1] + y0 + h / 2) / band; }
      m.updateVerticesData(BABYLON.VertexBuffer.UVKind, uv, false);
      return m;
    }
    function dMatrix(buf, o, x, y, z, ry, sx, sy, sz){
      var c = Math.cos(ry), s = Math.sin(ry);
      buf[o] = c * sx; buf[o + 1] = 0; buf[o + 2] = -s * sx; buf[o + 3] = 0;
      buf[o + 4] = 0; buf[o + 5] = sy; buf[o + 6] = 0; buf[o + 7] = 0;
      buf[o + 8] = s * sz; buf[o + 9] = 0; buf[o + 10] = c * sz; buf[o + 11] = 0;
      buf[o + 12] = x; buf[o + 13] = y; buf[o + 14] = z; buf[o + 15] = 1;
    }
    /* A scrolling prop row: items laid out over one period [0, period)
       are repeated from zMin out to zMax; the mesh slides back with the
       road and wraps every period (period 0 = static backdrop).
       item = [x, y, z, rotY, sx, sy, sz, lod]; lod > propLevel => skipped. */
    function desertRow(mesh, items, period, zMin, zMax){
      var list = [], reps = period > 0 ? Math.ceil((zMax - zMin) / period) + 1 : 1;
      for(var k = 0; k < reps; k++){
        for(var i = 0; i < items.length; i++){
          var it = items[i], z = (period > 0 ? zMin + k * period : 0) + it[2];
          if(period > 0 && z > zMax + period) continue;
          list.push([it[0], it[1], z, it[3], it[4], it[5], it[6], it[7] || 0]);
        }
      }
      var row = { mesh: mesh, period: period, s: 0, list: list };
      mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true;
      desertRows.push(row);
      desertFillRow(row);
      return row;
    }
    function desertFillRow(row){
      var lvl = desertPropLevel(), keep = [], i;
      for(i = 0; i < row.list.length; i++) if(row.list[i][7] <= lvl) keep.push(row.list[i]);
      var buf = new Float32Array(Math.max(1, keep.length) * 16);
      for(i = 0; i < keep.length; i++){ var e = keep[i]; dMatrix(buf, i * 16, e[0], e[1], e[2], e[3], e[4], e[5], e[6]); }
      if(!keep.length) dMatrix(buf, 0, 0, -500, 0, 0, 0.001, 0.001, 0.001);
      row.mesh.thinInstanceSetBuffer('matrix', buf, 16, true);
      row.count = keep.length;
    }
    function ensureDesert(){
      if(desertBuilt) return;
      desertBuilt = true;
      var rnd = mulberry32(31337);
      function add(mesh, heroLightOff){ desertNodes.push(mesh); mesh.isPickable = false; mesh.setEnabled(false); if(heroLightOff !== false) coastKeepHeroLightsOff(mesh); return mesh; }
      function R(a, b){ return a + rnd() * (b - a); }
      var vcMat = new BABYLON.StandardMaterial('desertProps', scene); // vertex-coloured props
      vcMat.diffuseColor = new BABYLON.Color3(1, 1, 1); vcMat.specularColor = new BABYLON.Color3(0.08, 0.07, 0.06); vcMat.specularPower = 16;
      // Sun shadows (Media/Alta): posts, poles, cacti, rocks and signs cast;
      // the 380 m rails and the low wall don't (cheaper, and not needed).
      var caster = function(m){ try{ shadows.addShadowCaster(m); }catch(e){} return m; };

      // --- Sky plane (glued to the camera in the frame hook below)
      var skyTex = desertSkyTexture();
      var skyM = new BABYLON.StandardMaterial('desertSkyMat', scene);
      skyM.diffuseTexture = skyTex; skyM.emissiveColor = new BABYLON.Color3(1, 1, 1);
      skyM.specularColor = new BABYLON.Color3(0, 0, 0); skyM.disableLighting = true; skyM.backFaceCulling = false; skyM.fogEnabled = false;
      desertSkyPlane = BABYLON.MeshBuilder.CreatePlane('desertSky', { width: DESERT_SKY_W, height: DESERT_SKY_H }, scene);
      desertSkyPlane.material = skyM; add(desertSkyPlane, false);

      // --- Sand ground (scrolls with the road like the Costa Azul ocean)
      desertSandTex = desertSandTexture();
      desertSandTex.uScale = desertSandTex.vScale = 1800 / DESERT_SAND_TILE;
      var sandMat = new BABYLON.StandardMaterial('desertSandMat', scene);
      sandMat.diffuseTexture = desertSandTex; sandMat.specularColor = new BABYLON.Color3(0.05, 0.04, 0.03);
      var sand = BABYLON.MeshBuilder.CreateGround('desertSand', { width: 1800, height: 1800, subdivisions: 1 }, scene);
      sand.position.set(0, -0.04, 500); sand.material = sandMat; sand.receiveShadows = true; add(sand);

      // --- Road out to the haze: extra asphalt, edge lines and dashes
      for(var re = 0; re < 2; re++){
        var rx = BABYLON.MeshBuilder.CreateGround('desertRoadExt', { width: 9.6, height: 250 }, scene);
        rx.position.set(0, 0, 345 + re * 250); rx.material = roadMatRef; rx.receiveShadows = true; add(rx);
      }
      [-1, 1].forEach(function(s){
        for(var e = 0; e < 2; e++){
          var es = BABYLON.MeshBuilder.CreateBox('desertEdgeExt', { width: 0.14, height: 0.03, depth: 250 }, scene);
          es.position.set(s * 4.85, 0.015, 345 + e * 250); es.material = s < 0 ? edgeMatLRef : edgeMatRRef; add(es);
        }
      });
      var dashExt = BABYLON.MeshBuilder.CreateBox('desertDash', { width: 0.15, height: 0.025, depth: 2.3 }, scene);
      dashExt.material = dashMat; dashExt.position.y = 0.013;
      var darr = [];
      for(var di = 24; di < 125; di++) darr.push(-1.2, 0, di * 5, 1.2, 0, di * 5);
      coastThin(dashExt, darr); desertDashRow = add(dashExt);

      // --- Sandstone: one strata material for every mesa, butte, spire and cliff
      var strataMat = new BABYLON.StandardMaterial('desertStrataMat', scene);
      strataMat.diffuseTexture = desertStrataTexture();
      strataMat.specularColor = new BABYLON.Color3(0.04, 0.03, 0.02);
      function butte(seed, flat){ // normalised: radius ~10, height ~22
        var parts = [];
        parts.push(dRockLayer(24, 34, 6, 0, seed, 0.14, 0, 14));                       // talus skirt
        if(flat){
          parts.push(dRockLayer(19, 22, 15, 5, seed + 0.7, 0.13, 0.5, 14));           // cliff
          parts.push(dRockLayer(19.6, 19.2, 2.2, 19.6, seed + 0.7, 0.13, 0.35, 14));  // caprock
        } else {
          parts.push(dRockLayer(12, 19, 11, 5, seed + 0.7, 0.18, 0.6, 14));
          parts.push(dRockLayer(6, 9, 4.5, 15.5, seed + 1.9, 0.22, 0.5, 14));          // small stepped top
        }
        var m = dMerge('desertButte', parts); m.material = strataMat; return m;
      }
      function spire(seed){
        var m = dMerge('desertSpire', [dRockLayer(10, 16, 4, 0, seed, 0.15, 0, 14), dRockLayer(4.2, 6.5, 20, 3.5, seed + 0.4, 0.2, 0.8, 14), dRockLayer(3.4, 4.4, 4, 23.2, seed + 1.1, 0.2, 0.5, 14)]);
        m.material = strataMat; return m;
      }
      var mesaFlat = add(butte(3.1, true)), mesaPeak = add(butte(7.7, false)), mesaSpire = add(spire(5.3));
      // Static backdrop on the horizon (never scrolls: far mountains barely move)
      // (footprint radius: talus 17 m, spire base 8 m, times the instance's
      // largest horizontal scale; |x| is pushed out so nothing ever
      // stands on the road, however it is rotated)
      function clearX(side, x, foot, sx, sz, margin){ var need = foot * Math.max(sx, sz) + margin; return side * Math.max(Math.abs(x), need); }
      var farFlat = [], farPeak = [], farSpire = [];
      for(var fi = 0; fi < 28; fi++){
        var side = fi % 2 ? 1 : -1, fz = R(300, 520);
        var t = rnd(), sc = R(1.2, 2.6), hy = R(0.5, 1.15), fsx = sc * R(1.0, 2.2), fsz = sc * R(0.8, 1.5);
        var kindArr = t < 0.66 ? farFlat : t < 0.93 ? farPeak : farSpire, foot = kindArr === farSpire ? 8 : 17;
        kindArr.push([clearX(side, R(40, 380), foot, fsx, fsz, 12), -1, fz, R(0, 6.28), fsx, sc * hy, fsz, fi % 3 === 2 ? 1 : 0]);
      }
      // a few buttes and spires right beside the vanishing point (as in the photo)
      farSpire.push([clearX(1, 0, 8, 1.4, 1.4, 6), -1, 430, 0.4, 1.4, 1.5, 1.4, 0], [clearX(-1, 0, 8, 1.2, 1.2, 6), -1, 470, 1.2, 1.2, 1.2, 1.2, 0], [clearX(1, 30, 8, 1, 1, 6), -1, 380, 2.0, 1.0, 1.25, 1.0, 1]);
      farFlat.push([clearX(-1, 0, 17, 2.0, 1.6, 8), -1, 360, 0.3, 2.0, 0.8, 1.6, 0], [clearX(1, 0, 17, 2.4, 1.4, 10), -1, 330, 1.1, 2.4, 1.0, 1.4, 0]);
      // Mid-distance canyon walls and buttes that do pass by (big period, so
      // they appear deep in the haze and never pop in close)
      var midFlat = [], midSpire = [];
      for(var mi = 0; mi < 7; mi++){
        var ms = mi % 2 ? 1 : -1, msx = R(0.8, 1.5), msz = R(1.0, 2.2);
        midFlat.push([clearX(ms, R(30, 60), 17, msx, msz, 14), -1, mi * 95 + R(0, 40), R(-0.25, 0.25), msx, R(0.6, 1.1), msz, 0]);
      }
      midFlat.push([clearX(1, 0, 17, 0.9, 2.6, 13), -1, 160, 0.05, 0.9, 1.05, 2.6, 0]); // the close canyon wall on the right
      midSpire.push([clearX(-1, 30, 8, 0.8, 0.8, 12), -1, 250, 0, 0.8, 0.9, 0.8, 0], [clearX(1, 40, 8, 0.9, 0.9, 12), -1, 520, 1, 0.9, 1.1, 0.9, 1]);
      // the scrolling set gets its OWN copies of the shapes (not clones: a
      // clone shares the geometry, and thin-instance buffers live on the
      // geometry, so the two sets would draw each other's matrices)
      var mesaFlatMid = add(butte(3.1, true)), mesaSpireMid = add(spire(5.3));
      desertRow(mesaFlat, farFlat, 0); desertRow(mesaPeak, farPeak, 0); desertRow(mesaSpire, farSpire, 0);
      desertRow(mesaFlatMid, midFlat, 680, -90, 620); desertRow(mesaSpireMid, midSpire, 680, -90, 620);

      // --- Dunes: half-buried squashed spheres in two sand tones
      var duneSrc = BABYLON.MeshBuilder.CreateSphere('desertDune', { diameter: 2, segments: 14, slice: 0.5 }, scene);
      var dunePos = duneSrc.getVerticesData(BABYLON.VertexBuffer.PositionKind), duneCol = [];
      for(var dk = 0; dk < dunePos.length; dk += 3){ var dy = dunePos[dk + 1]; duneCol.push(0.86 - dy * 0.08, 0.5 - dy * 0.02, 0.27, 1); }
      duneSrc.setVerticesData(BABYLON.VertexBuffer.ColorKind, duneCol, false);
      duneSrc.material = vcMat; duneSrc.receiveShadows = true; add(duneSrc);
      var dunes = [];
      for(var dni = 0; dni < 22; dni++){
        var dsd = dni % 2 ? 1 : -1, rad = R(12, 30);
        var dsz = rad * R(0.6, 1.2); dunes.push([dsd * (R(10, 40) + Math.max(rad, dsz)), -0.3, dni * 16 + R(0, 10), R(0, 6.28), rad, R(2.2, 6.5), dsz, dni % 4 === 3 ? 1 : 0]);
      }
      desertRow(duneSrc, dunes, 360, -60, 420);

      // --- Left: wooden post-and-rail fence
      var postSrc = dMerge('desertFencePost', [
        dTint(BABYLON.MeshBuilder.CreateBox('fp', { width: 0.17, height: 1.25, depth: 0.17 }, scene), '#5b3a22'),
        dTint((function(){ var c = BABYLON.MeshBuilder.CreateBox('fc', { width: 0.2, height: 0.06, depth: 0.2 }, scene); c.position.y = 0.64; return c; })(), '#4a2e1a')
      ]);
      postSrc.position.y = 0; postSrc.material = vcMat; add(postSrc); caster(postSrc);
      var posts = [];
      for(var pk = 0; pk < 1; pk++) posts.push([-6.7, 0.6, 0, 0, 1, 1, 1, 0]);
      desertRow(postSrc, posts, 3.0, -20, 360);
      var railMat = stdMat('desertRail', { color: '#6b4528', specular: '#1a120a' });
      [0.42, 0.92].forEach(function(yy){
        var rail = BABYLON.MeshBuilder.CreateBox('desertRail', { width: 0.09, height: 0.15, depth: 380 }, scene);
        rail.position.set(-6.62, yy, 170); rail.material = railMat; add(rail);
      });

      // --- Left: wooden power poles with crossbars and sagging wires to the next pole
      var POLE_SP = 34;
      var poleParts = [];
      var pole = BABYLON.MeshBuilder.CreateCylinder('pp', { diameterTop: 0.22, diameterBottom: 0.3, height: 10, tessellation: 8 }, scene);
      pole.position.y = 5; poleParts.push(dTint(pole, '#4e3524'));
      [[9.2, 2.6], [8.4, 2.0]].forEach(function(cb){
        var bar = BABYLON.MeshBuilder.CreateBox('pb', { width: cb[1], height: 0.16, depth: 0.16 }, scene);
        bar.position.y = cb[0]; poleParts.push(dTint(bar, '#4a3020'));
      });
      var wireX = [[-1.15, 9.3], [-0.4, 9.3], [0.4, 9.3], [1.15, 9.3], [-0.9, 8.5], [0.9, 8.5]];
      wireX.forEach(function(w){
        var ins = BABYLON.MeshBuilder.CreateCylinder('pi', { diameter: 0.09, height: 0.2, tessellation: 6 }, scene);
        ins.position.set(w[0], w[1] + 0.16, 0); poleParts.push(dTint(ins, '#3a3a3a'));
        var path = [];
        for(var q = 0; q <= 12; q++){ var u = q / 12; path.push(new BABYLON.Vector3(w[0], w[1] + 0.25 - Math.sin(u * Math.PI) * 1.5, u * POLE_SP)); }
        poleParts.push(dTint(BABYLON.MeshBuilder.CreateTube('pw', { path: path, radius: 0.028, tessellation: 4 }, scene), '#151515'));
      });
      var poleSrc = dMerge('desertPole', poleParts); poleSrc.material = vcMat; add(poleSrc); caster(poleSrc);
      desertRow(poleSrc, [[-10.2, 0, 0, 0, 1, 1, 1, 0]], POLE_SP, -40, 420);

      // --- Right: dry-stacked stone wall, 4 m segments
      var stones = [], wx, course, stoneCols = ['#b39a80', '#9c8068', '#c4aa8c', '#8a7058', '#a88e74', '#7e6a58'];
      var hs = [0.3, 0.27, 0.24];
      var yAcc = 0;
      for(course = 0; course < 3; course++){
        wx = -2 + (course % 2) * 0.25;
        while(wx < 2){
          var sl = Math.min(R(0.4, 0.8), 2 - wx); if(sl < 0.15) break;
          var st = BABYLON.MeshBuilder.CreateBox('ws', { width: 0.62 - course * 0.06, height: hs[course] * R(0.85, 1.0), depth: sl - 0.04 }, scene);
          st.position.set(R(-0.03, 0.03), yAcc + hs[course] / 2, wx + sl / 2);
          st.rotation.set(R(-0.05, 0.05), R(-0.06, 0.06), R(-0.05, 0.05));
          dLumpy(st, rnd, 0.05);
          stones.push(dTint(st, stoneCols[(rnd() * stoneCols.length) | 0], 0.18, rnd));
          wx += sl;
        }
        yAcc += hs[course];
      }
      var wallSrc = dMerge('desertWall', stones); wallSrc.material = vcMat; add(wallSrc);
      desertRow(wallSrc, [[6.55, 0, 0, 0, 1, 1, 1, 0]], 4, -20, 300);

      // --- Saguaro cacti (three shapes), ribbed trunks
      function ribbed(dTop, dBot, h){
        var c = BABYLON.MeshBuilder.CreateCylinder('sc', { diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: 20, heightSegments: 2 }, scene);
        dJitter(c, 0, 0.09, 0, 10); return c;
      }
      function cap(d, x, y, z){ var s = BABYLON.MeshBuilder.CreateSphere('sk', { diameter: d, segments: 8 }, scene); s.position.set(x, y, z); return s; }
      function saguaro(arms){
        var p = [], h = 5.2;
        var tr = ribbed(0.5, 0.56, h); tr.position.y = h / 2; p.push(tr); p.push(cap(0.5, 0, h, 0));
        arms.forEach(function(a){ // [side, height, up]
          var hz = ribbed(0.34, 0.34, 0.7); hz.rotation.z = Math.PI / 2; hz.position.set(a[0] * 0.5, a[1], 0); p.push(hz);
          p.push(cap(0.34, a[0] * 0.85, a[1], 0));
          var up = ribbed(0.32, 0.36, a[2]); up.position.set(a[0] * 0.85, a[1] + a[2] / 2, 0); p.push(up);
          p.push(cap(0.32, a[0] * 0.85, a[1] + a[2], 0));
        });
        p.forEach(function(m){ dTint(m, '#55963c'); });
        var m = dMerge('desertSaguaro', p); m.material = vcMat; add(m); caster(m);
        return m;
      }
      var sagA = saguaro([[-1, 2.1, 1.7], [1, 2.8, 1.5]]), sagB = saguaro([[1, 2.4, 1.9]]), sagC = saguaro([[-1, 2.9, 1.2], [1, 2.0, 2.0]]);
      var sagItems = [[], [], []];
      for(var si = 0; si < 40; si++){
        var ssd = si % 2 ? 1 : -1, near = rnd() < 0.55;
        var sxp = ssd * (near ? R(8, 14) : R(14, 45));
        var ssc = R(0.65, 1.15);
        sagItems[si % 3].push([sxp, 0, si * 6 + R(0, 4), R(0, 6.28), ssc, ssc * R(0.85, 1.15), ssc, si % 3 === 1 ? 1 : 0]);
      }
      desertRow(sagA, sagItems[0], 240, -20, 380); desertRow(sagB, sagItems[1], 240, -20, 380); desertRow(sagC, sagItems[2], 240, -20, 380);

      // --- Agave / yucca rosettes
      var leaves = [];
      for(var li = 0; li < 16; li++){
        var lf = BABYLON.MeshBuilder.CreateCylinder('al', { diameterTop: 0, diameterBottom: 0.16, height: R(0.7, 1.1), tessellation: 4 }, scene);
        lf.scaling.z = 0.35;
        var la = li / 16 * 6.283 + R(-0.15, 0.15), tilt = li < 5 ? R(0.15, 0.45) : R(0.55, 1.1);
        lf.rotation.set(Math.sin(la) * tilt, 0, -Math.cos(la) * tilt);
        lf.position.set(Math.cos(la) * 0.22 * tilt, 0.35, Math.sin(la) * 0.22 * tilt);
        leaves.push(dTint(lf, li < 5 ? '#8da43e' : '#a8b04a', 0.15, rnd));
      }
      var agave = dMerge('desertAgave', leaves); agave.material = vcMat; add(agave);
      var agItems = [];
      for(var ai = 0; ai < 30; ai++){ var asd = ai % 3 ? 1 : -1; var asc = R(0.8, 1.5); agItems.push([asd * R(7.4, 20), 0, ai * 7 + R(0, 5), R(0, 6.28), asc, asc, asc, ai % 2]); }
      desertRow(agave, agItems, 210, -20, 300);

      // --- Dry dead bushes (bare branches) + small green desert shrubs
      var br = [];
      for(var bi = 0; bi < 11; bi++){
        var b = BABYLON.MeshBuilder.CreateCylinder('db', { diameterTop: 0.025, diameterBottom: 0.06, height: R(0.6, 1.3), tessellation: 4 }, scene);
        var ba = R(0, 6.28), bt = R(0.3, 0.9);
        b.rotation.set(Math.sin(ba) * bt, 0, Math.cos(ba) * bt);
        b.position.set(Math.cos(ba) * 0.2, 0.45, Math.sin(ba) * 0.2);
        br.push(dTint(b, '#6e5140', 0.2, rnd));
      }
      var deadBush = dMerge('desertDeadBush', br); deadBush.material = vcMat; add(deadBush);
      var shrubParts = [];
      for(var shi = 0; shi < 5; shi++){
        var sb = BABYLON.MeshBuilder.CreateIcoSphere('sb', { radius: R(0.25, 0.4), subdivisions: 1 }, scene);
        sb.scaling.y = 0.7; sb.position.set(R(-0.3, 0.3), 0.18, R(-0.3, 0.3));
        shrubParts.push(dTint(sb, shi % 2 ? '#7b8a3f' : '#94984c', 0.2, rnd));
      }
      var shrub = dMerge('desertShrub', shrubParts); shrub.material = vcMat; add(shrub);
      var dbItems = [], shItems = [];
      for(var dbi = 0; dbi < 22; dbi++){ var dbs = dbi % 2 ? -1 : 1, dsc = R(0.8, 1.6); dbItems.push([dbs * R(7.3, 22), 0, dbi * 9 + R(0, 6), R(0, 6.28), dsc, dsc, dsc, dbi % 2]); }
      for(var shj = 0; shj < 40; shj++){ var shs = shj % 2 ? -1 : 1, ssc2 = R(0.7, 1.6); shItems.push([shs * R(7.2, 30), 0, shj * 5 + R(0, 4), R(0, 6.28), ssc2, ssc2, ssc2, shj % 3 === 0 ? 0 : 1]); }
      desertRow(deadBush, dbItems, 200, -20, 300); desertRow(shrub, shItems, 200, -20, 300);

      // --- Rocks: red boulders and stacks of flat slabs
      var rockParts = [];
      var boulder = BABYLON.MeshBuilder.CreateIcoSphere('rb', { radius: 0.7, subdivisions: 1 }, scene);
      boulder.scaling.set(1.2, 0.55, 0.9); boulder.position.y = 0.2; rockParts.push(dTint(boulder, '#a5563a'));
      var boulder2 = BABYLON.MeshBuilder.CreateIcoSphere('rb2', { radius: 0.45, subdivisions: 1 }, scene);
      boulder2.scaling.set(1, 0.6, 1); boulder2.position.set(0.9, 0.12, 0.3); rockParts.push(dTint(boulder2, '#8f4a31'));
      var rocks1 = dMerge('desertRocks', rockParts); rocks1.material = vcMat; add(rocks1); caster(rocks1);
      var slabParts = [], sy2 = 0;
      for(var sk = 0; sk < 4; sk++){
        var sw = 1.8 - sk * 0.32, sh2 = R(0.18, 0.3);
        var slab = BABYLON.MeshBuilder.CreateBox('rs', { width: sw, height: sh2, depth: sw * R(0.6, 0.85) }, scene);
        slab.position.set(R(-0.12, 0.12), sy2 + sh2 / 2, R(-0.1, 0.1)); slab.rotation.y = R(-0.4, 0.4);
        slabParts.push(dTint(slab, ['#b0603c', '#9a5233', '#c0714a', '#a85a38'][sk], 0.1, rnd)); sy2 += sh2;
      }
      var slabs = dMerge('desertSlabs', slabParts); slabs.material = vcMat; add(slabs); caster(slabs);
      var r1 = [], r2 = [];
      for(var rk = 0; rk < 26; rk++){ var rs = rk % 2 ? 1 : -1, rsc = R(0.6, 2.2); r1.push([rs * R(7.2, 35), 0, rk * 8 + R(0, 6), R(0, 6.28), rsc, rsc * R(0.7, 1.3), rsc, rk % 3 === 0 ? 1 : 0]); }
      for(var rk2 = 0; rk2 < 8; rk2++){ var rs2 = rk2 % 2 ? 1 : -1, rsc2 = R(0.8, 1.6); r2.push([rs2 * R(9, 24), 0, rk2 * 27 + R(0, 10), R(0, 6.28), rsc2, rsc2, rsc2, 0]); }
      desertRow(rocks1, r1, 210, -20, 300); desertRow(slabs, r2, 216, -20, 300);

      // --- Triangular warning signs: lizard and cactus pictograms on grey posts
      var signPost = BABYLON.MeshBuilder.CreateCylinder('desertSignPost', { diameter: 0.1, height: 2.8, tessellation: 6 }, scene);
      dTint(signPost, '#9aa0a5'); signPost.position.y = 0; signPost.material = vcMat; add(signPost); caster(signPost);
      var signItems = { lizard: [], cactus: [] }, postItems = [];
      var signLayout = [[7.6, 20, 'lizard', -0.25], [7.7, 52, 'cactus', -0.2], [-7.9, 88, 'cactus', 0.25], [7.6, 118, 'lizard', -0.25], [7.8, 160, 'cactus', -0.2], [-7.9, 196, 'lizard', 0.25], [7.6, 222, 'lizard', -0.25]];
      signLayout.forEach(function(sl2){
        postItems.push([sl2[0], 1.4, sl2[1], 0, 1, 1, 1, 0]);
        signItems[sl2[2]].push([sl2[0], 2.85, sl2[1] - 0.07, sl2[3], 1, 1, 1, 0]);
      });
      desertRow(signPost, postItems, 240, -20, 420);
      ['lizard', 'cactus'].forEach(function(kind){
        var sm = new BABYLON.StandardMaterial('desertSignMat_' + kind, scene);
        sm.diffuseTexture = desertSignTexture(kind); sm.diffuseTexture.hasAlpha = true; sm.useAlphaFromDiffuseTexture = false;
        sm.emissiveColor = new BABYLON.Color3(0.25, 0.25, 0.25); sm.specularColor = new BABYLON.Color3(0.15, 0.15, 0.15); sm.backFaceCulling = false;
        var sp = BABYLON.MeshBuilder.CreatePlane('desertSign_' + kind, { width: 1.6, height: 1.6 }, scene);
        sp.material = sm; add(sp); caster(sp);
        desertRow(sp, signItems[kind], 240, -20, 420);
      });

      // frame hook: keep the sky glued to the camera (before every render)
      scene.onBeforeRenderObservable.add(function(){
        if(!desertOn) return;
        desertSkyPlane.position.set(camera.position.x, camera.position.y + DESERT_SKY_H / 2 - DESERT_SKY_DOWN, camera.position.z + DESERT_SKY_DIST);
      });
    }
    function applyDesertQuality(){
      if(!desertBuilt) return;
      for(var i = 0; i < desertRows.length; i++) desertFillRow(desertRows[i]);
    }
    /* At midday the headlight beams would only paint a bright pool down
       the middle of the asphalt (and leave the edges looking dark), so
       the desert road is excluded from them; other tracks get it back. */
    function desertHeadlightsOffRoad(on){
      var road = scene.getMeshByName('road');
      if(!road) return;
      for(var q = 0; q < headlightSpots.length; q++){
        var ex = headlightSpots[q].excludedMeshes, at = ex.indexOf(road);
        if(on && at < 0) ex.push(road);
        else if(!on && at >= 0) ex.splice(at, 1);
      }
      // the scene runs with frozen material state (performancePriority),
      // so the road's shader must be told its light list changed
      try{ if(road._markSubMeshesAsLightDirty) road._markSubMeshesAsLightDirty(); }catch(e){}
      try{ if(roadMatRef.markDirty) roadMatRef.markDirty(true); }catch(e){}
    }
    function applyDesert(on){
      if(on) ensureDesert();
      desertOn = on;
      if(!desertBuilt) return;
      for(var i = 0; i < desertNodes.length; i++) desertNodes[i].setEnabled(on);
      desertHeadlightsOffRoad(on);
      if(on){
        if(!desertAsphalt) desertAsphalt = desertAsphaltTexture();
        if(!originalAsphalt) originalAsphalt = roadMatRef.diffuseTexture;
        roadMatRef.diffuseTexture = desertAsphalt;
        roadMatRef.specularColor.set(0.03, 0.03, 0.03); roadMatRef.specularPower = 12;
        applyDesertQuality();
      } else if(originalAsphalt && roadMatRef.diffuseTexture === desertAsphalt){
        roadMatRef.diffuseTexture = originalAsphalt;
        roadMatRef.specularColor.set(0.16, 0.22, 0.32); roadMatRef.specularPower = 55;
      }
    }
    /* Per-frame scroll for the desert set (called from step with the road's moveZ) */
    function desertScroll(moveZ){
      desertSandTex.vOffset = (desertSandTex.vOffset + moveZ / DESERT_SAND_TILE) % 1;
      for(var i = 0; i < desertRows.length; i++){
        var r = desertRows[i];
        if(r.period <= 0) continue;
        r.s = (r.s + moveZ) % r.period;
        r.mesh.position.z = -r.s;
      }
      var ph = ((dashes[0].position.z % 5) + 5) % 5;
      desertDashRow.position.z = ph;
    }

    /* Overhead gantry arches — burn cyan → red as turbo spools (signature
       of the original). Each arch is a HALF circle whose diameter is the
       road itself: the road is 9.6 wide, so the arch spans x = −4.8…+4.8
       and its two feet END exactly on the glowing edge lines, planted on
       the surface (y = 0) like in the cover art — never a full circle
       sunk through the asphalt with its bottom half buried in the road.
       Each arch has its own material so it can fade out as it passes
       through the camera instead of flashing the whole frame. */
    var RING_CYAN = new BABYLON.Color3(0.06, 0.52, 0.62), RING_RED = new BABYLON.Color3(0.95, 0.16, 0.07);
    var ringMats = [];
    var rings = [];
    (function buildRings(){
      for(var i=0;i<4;i++){
        var rm = stdMat('ring' + i, { color: '#0b2b33', emissive: '#22d3ee' });
        rm.emissiveColor = RING_CYAN.clone();
        ringMats.push(rm);
        // Semicircle path: starts on the left edge line (x = −4.8, y = 0),
        // rises over the road and comes back down on the right edge line
        // (x = +4.8, y = 0). 33 points keep the curve smooth; the capped
        // tube ends finish the feet cleanly where they meet the road.
        var archPath = [];
        for(var k=0;k<=32;k++){
          var a = Math.PI - (k / 32) * Math.PI;
          archPath.push(new BABYLON.Vector3(Math.cos(a) * 4.8, Math.sin(a) * 4.8, 0));
        }
        var r = BABYLON.MeshBuilder.CreateTube('ring', { path: archPath, radius: 0.085, tessellation: 12, cap: BABYLON.Mesh.CAP_ALL }, scene);
        r.position.set(0, 0, 6 + i * 42);
        r.material = rm;
        if(glow) glow.addIncludedOnlyMesh(r);
        rings.push(r);
      }
    })();

    /* Speed streaks (visible when fast) */
    var streakMat = stdMat('streak', { color: '#0a2a38', emissive: '#9be8ff', alpha: 0.52, noLight: true });
    streakMat.emissiveColor = new BABYLON.Color3(0.45, 0.72, 0.85);
    var streaks = [];
    (function buildStreaks(){
      for(var i=0;i<52;i++){
        var s = BABYLON.MeshBuilder.CreateBox('streak', { width: 0.035, height: 0.035, depth: 3.4 + Math.random() * 3.2 }, scene);
        var x = (Math.random() * 15 - 7.5);
        if(Math.abs(x) < 2.2) x += x < 0 ? -2.4 : 2.4;
        s.position.set(x, 0.3 + Math.random() * 3.1, Math.random() * 150 - 12);
        s.material = streakMat; s.isPickable = false; s.setEnabled(false);
        streaks.push(s);
      }
    })();

    /* ================= Hero: Tesla Roadster ================= */
    /* Hero paint is a StandardMaterial with its own red emissive tint on
       purpose: high-metallic PBR paint renders almost BLACK whenever the
       environment reflections are weak, which is exactly why the car used
       to look invisible against the dark road. This paint always reads
       bright red, in any light, on any GPU. */
    var heroPaint = stdMat('heroPaint', { color: '#e02030', specular: '#ffb3ba' });
    heroPaint.emissiveColor = new BABYLON.Color3(0.33, 0.025, 0.04);
    heroPaint.specularPower = 90;
    /* Player choices (in-memory for this session): the track theme and
       the hero car's paint colour. heroPaintMats collects the GLB's own
       'pintura' PBR materials once his superdeportivo finishes loading
       so the colour picker can repaint exactly that paint — and nothing
       else: glass, carbon, lights, stripe and the traffic keep theirs. */
    var currentTrack = 'neon';
    var currentCarColor = '#cccfd4'; // his original white, as authored in the GLB
    var currentCarColorLabel = 'Blanco original';
    var heroPaintMats = [];
    /* The body mesh of his GLB and its pristine 'pintura' material,
       kept as the clone source for repaints (see applyCarColor). */
    var heroPaintMesh = null;
    var heroPaintSource = null;
    var heroDark = stdMat('heroDark', { color: '#1a2231', specular: '#5a6c8a' });
    var heroCarbon = stdMat('heroCarbon', { color: '#0d1119', specular: '#39445c' });
    heroCarbon.specularPower = 40;
    /* Smoked glass, kept deliberately DARK: the previous pale-blue glass
       caught the key light's specular and bloomed into a white balloon
       that swallowed the whole cabin. Deep tint + a softer, dimmer
       specular keeps it reading as tinted glass with one clean sky
       streak instead of a glowing dome. */
    var heroGlass = stdMat('heroGlass', { color: '#101f31', specular: '#6f97bd' });
    heroGlass.emissiveColor = new BABYLON.Color3(0.015, 0.04, 0.065);
    heroGlass.specularPower = 42;
    var heroChrome = stdMat('heroChrome', { color: '#9fb4c8', specular: '#ffffff' });
    heroChrome.emissiveColor = new BABYLON.Color3(0.1, 0.13, 0.17);
    heroChrome.specularPower = 110;
    var tireMat = stdMat('tire', { color: '#0a0a0c', specular: '#23232e' });
    tireMat.specularPower = 30;
    var rimMat = stdMat('rim', { color: '#0a2e38', emissive: '#22d3ee' });
    rimMat.emissiveColor = new BABYLON.Color3(0.04, 0.26, 0.33);
    var rimDark = stdMat('rimDark', { color: '#232c3d', specular: '#8fa8c8' });
    rimDark.specularPower = 70;
    var headMat = stdMat('headlight', { color: '#d9f6ff', emissive: '#dff6ff' });
    headMat.emissiveColor = new BABYLON.Color3(1.05, 1.25, 1.4);
    var tailMatHero = stdMat('heroTail', { color: '#33060a', emissive: '#ff2233' });
    tailMatHero.emissiveColor = new BABYLON.Color3(0.95, 0.09, 0.12);

    var hero = new BABYLON.TransformNode('hero', scene);
    hero.scaling.set(1.1, 1.1, 1.1);
    var heroBody = []; // meshes toggled for the invincibility blink
    var heroWheels = [];
    function heroPart(mesh, parent){
      mesh.parent = parent || hero; heroBody.push(mesh);
      shadows.addShadowCaster(mesh);
      return mesh;
    }
    /* Lofted body builder: sweeps a rounded-rectangle (superellipse)
       cross-section through a list of stations along the car's length,
       so the body gets real curves — tapered nose, wide haunches,
       rounded tail — instead of stacked boxes. exp < 1 fattens the
       section toward a rounded rectangle (car-like); exp near 1 is an
       ellipse (glasshouse-like). End stations are capped with a shallow
       cone fan so the nose and tail close smoothly. */
    function buildLoft(name, sections, radial, exp){
      var positions = [], indices = [], i, j, j2;
      for(i=0;i<sections.length;i++){
        var sec = sections[i];
        var cy = (sec.y0 + sec.y1) / 2, hh = (sec.y1 - sec.y0) / 2;
        for(j=0;j<radial;j++){
          var t = (j / radial) * Math.PI * 2;
          var c = Math.cos(t), s = Math.sin(t);
          positions.push(
            sec.hw * Math.sign(c) * Math.pow(Math.abs(c), exp),
            cy + hh * Math.sign(s) * Math.pow(Math.abs(s), exp),
            sec.z
          );
        }
      }
      for(i=0;i<sections.length-1;i++){
        for(j=0;j<radial;j++){
          j2 = (j + 1) % radial;
          var a = i * radial + j, b = i * radial + j2, c2 = (i + 1) * radial + j, d = (i + 1) * radial + j2;
          indices.push(a, c2, b, b, c2, d);
        }
      }
      var first = sections[0], last = sections[sections.length - 1];
      var frontC = positions.length / 3;
      positions.push(0, (first.y0 + first.y1) / 2, first.z + 0.07);
      for(j=0;j<radial;j++){ j2 = (j + 1) % radial; indices.push(frontC, j, j2); }
      var backBase = (sections.length - 1) * radial;
      var backC = positions.length / 3;
      positions.push(0, (last.y0 + last.y1) / 2, last.z - 0.07);
      for(j=0;j<radial;j++){ j2 = (j + 1) % radial; indices.push(backC, backBase + j2, backBase + j); }
      var normals = [];
      BABYLON.VertexData.ComputeNormals(positions, indices, normals);
      var vd = new BABYLON.VertexData();
      vd.positions = positions; vd.indices = indices; vd.normals = normals;
      var mesh = new BABYLON.Mesh(name, scene);
      vd.applyToMesh(mesh);
      return mesh;
    }
    (function buildHero(){
      // Main body — one lofted shell: low tapered nose, cabin shoulders,
      // wide rear haunches and a rounded ducktail. All real curves.
      var body = buildLoft('heroBody', [
        { z: 2.25, hw: 0.52, y0: 0.34, y1: 0.54 },
        { z: 2.00, hw: 0.78, y0: 0.27, y1: 0.62 },
        { z: 1.50, hw: 0.88, y0: 0.23, y1: 0.69 },
        { z: 0.90, hw: 0.90, y0: 0.22, y1: 0.72 },
        { z: 0.20, hw: 0.88, y0: 0.22, y1: 0.74 },
        { z: -0.60, hw: 0.90, y0: 0.22, y1: 0.76 },
        { z: -1.30, hw: 0.94, y0: 0.22, y1: 0.79 },
        { z: -1.90, hw: 0.92, y0: 0.24, y1: 0.81 },
        { z: -2.20, hw: 0.84, y0: 0.31, y1: 0.79 }
      ], 28, 0.62);
      body.material = heroPaint; heroPart(body);
      // Glasshouse — a second, narrower loft: raked windshield, arched
      // roof and a fastback tail that melts into the rear deck. Kept LOW
      // (peak 1.12 vs the body's 0.81 shoulder line) so the cabin reads
      // as a sleek coupe teardrop, not a tall bubble sitting on the car.
      var canopy = buildLoft('canopy', [
        { z: 0.85, hw: 0.30, y0: 0.66, y1: 0.74 },
        { z: 0.55, hw: 0.55, y0: 0.64, y1: 0.90 },
        { z: 0.15, hw: 0.65, y0: 0.63, y1: 1.07 },
        { z: -0.35, hw: 0.66, y0: 0.63, y1: 1.12 },
        { z: -0.80, hw: 0.62, y0: 0.63, y1: 1.03 },
        { z: -1.20, hw: 0.50, y0: 0.65, y1: 0.90 },
        { z: -1.50, hw: 0.27, y0: 0.67, y1: 0.80 }
      ], 24, 0.85);
      canopy.material = heroGlass; heroPart(canopy);
      // Painted roof panel laid over the glasshouse crown: from the chase
      // camera the cabin now shows a red roof with glass wrapping its
      // sides — the single strongest "this is a car" cue from behind.
      var roof = buildLoft('roofPanel', [
        { z: 0.52, hw: 0.40, y0: 0.86, y1: 0.94 },
        { z: 0.15, hw: 0.50, y0: 1.03, y1: 1.105 },
        { z: -0.35, hw: 0.51, y0: 1.08, y1: 1.155 },
        { z: -0.78, hw: 0.47, y0: 0.99, y1: 1.065 },
        { z: -1.05, hw: 0.38, y0: 0.90, y1: 0.97 }
      ], 20, 0.7);
      roof.material = heroPaint; heroPart(roof);
      // Headrest fairings sculpted into the rear deck — low and wide so
      // they read as deck sculpture, not pink cones flanking the glass.
      [-0.42, 0.42].forEach(function(x){
        var hump = BABYLON.MeshBuilder.CreateSphere('hump', { diameter: 1, segments: 14 }, scene);
        hump.scaling.set(0.32, 0.11, 0.55); hump.position.set(x, 0.75, -1.42);
        hump.material = heroPaint; heroPart(hump);
      });
      // Rear carbon fascia + full-width tail light + diffuser with fins
      var fascia = BABYLON.MeshBuilder.CreateBox('fascia', { width: 1.68, height: 0.36, depth: 0.06 }, scene);
      fascia.position.set(0, 0.55, -2.2); fascia.material = heroCarbon; heroPart(fascia);
      var tl = BABYLON.MeshBuilder.CreateBox('tl', { width: 1.62, height: 0.065, depth: 0.05 }, scene);
      tl.position.set(0, 0.66, -2.245); tl.material = tailMatHero; heroPart(tl);
      if(glow) glow.addIncludedOnlyMesh(tl);
      var diffuser = BABYLON.MeshBuilder.CreateBox('diffuser', { width: 1.58, height: 0.13, depth: 0.3 }, scene);
      diffuser.position.set(0, 0.17, -2.08); diffuser.rotation.x = 0.28; diffuser.material = heroCarbon; heroPart(diffuser);
      [-0.57, -0.19, 0.19, 0.57].forEach(function(x){
        var fin = BABYLON.MeshBuilder.CreateBox('fin', { width: 0.045, height: 0.15, depth: 0.26 }, scene);
        fin.position.set(x, 0.16, -2.08); fin.rotation.x = 0.28; fin.material = heroCarbon; heroPart(fin);
      });
      // Front splitter + slim headlight bar set into the nose
      var splitter = BABYLON.MeshBuilder.CreateBox('splitter', { width: 1.66, height: 0.07, depth: 0.4 }, scene);
      splitter.position.set(0, 0.2, 2.05); splitter.rotation.x = 0.06; splitter.material = heroCarbon; heroPart(splitter);
      var hl = BABYLON.MeshBuilder.CreateBox('hl', { width: 1.18, height: 0.075, depth: 0.07 }, scene);
      hl.position.set(0, 0.47, 2.2); hl.rotation.x = 0.14; hl.material = headMat; heroPart(hl);
      if(glow) glow.addIncludedOnlyMesh(hl);
      // Ducktail lip spoiler grown out of the tail edge — the tall GT
      // wing on struts read as a black bar slicing the car in half from
      // the chase camera, so the spoiler now hugs the decklid: a painted
      // lip kicked up at the trailing edge over a thin carbon blade.
      var lip = BABYLON.MeshBuilder.CreateBox('lip', { width: 1.8, height: 0.05, depth: 0.36 }, scene);
      lip.position.set(0, 0.83, -2.13); lip.rotation.x = -0.22; lip.material = heroPaint; heroPart(lip);
      var blade = BABYLON.MeshBuilder.CreateBox('blade', { width: 1.84, height: 0.035, depth: 0.3 }, scene);
      blade.position.set(0, 0.79, -2.12); blade.rotation.x = -0.22; blade.material = heroCarbon; heroPart(blade);
      // Mirrors + shark-fin antenna — mirrors sit low on the door line
      // (they used to perch at roof height and read as red flags stuck
      // on the glasshouse corners).
      [-1, 1].forEach(function(side){
        var stalk = BABYLON.MeshBuilder.CreateBox('stalk', { width: 0.17, height: 0.035, depth: 0.05 }, scene);
        stalk.position.set(side * 0.82, 0.9, 0.52); stalk.rotation.z = side * -0.22; stalk.material = heroCarbon; heroPart(stalk);
        var mirror = BABYLON.MeshBuilder.CreateBox('mirror', { width: 0.18, height: 0.09, depth: 0.12 }, scene);
        mirror.position.set(side * 0.94, 0.94, 0.52); mirror.material = heroPaint; heroPart(mirror);
      });
      var finTop = BABYLON.MeshBuilder.CreateBox('sharkfin', { width: 0.045, height: 0.13, depth: 0.34 }, scene);
      finTop.position.set(0, 0.85, -1.55); finTop.rotation.x = -0.15; finTop.material = heroCarbon; heroPart(finTop);
      // Wheels: bigger rubber, dark rim disc, cyan ring, six spokes,
      // chrome hub — plus a painted arch flare swept over each wheel.
      [[-0.88, 1.35, 0.9, 0.52], [0.88, 1.35, 0.9, 0.52], [-0.9, -1.35, 0.93, 0.55], [0.9, -1.35, 0.93, 0.55]].forEach(function(w){
        var node = new BABYLON.TransformNode('wheel', scene);
        node.position.set(w[0], 0.41, w[1]); node.parent = hero;
        var tire = BABYLON.MeshBuilder.CreateCylinder('tire', { diameter: 0.82, height: 0.3, tessellation: 24 }, scene);
        tire.rotation.z = Math.PI / 2; tire.material = tireMat; tire.parent = node; heroBody.push(tire);
        var disc = BABYLON.MeshBuilder.CreateCylinder('rimDisc', { diameter: 0.56, height: 0.31, tessellation: 20 }, scene);
        disc.rotation.z = Math.PI / 2; disc.material = rimDark; disc.parent = node; heroBody.push(disc);
        var rim = BABYLON.MeshBuilder.CreateTorus('rim', { diameter: 0.46, thickness: 0.05, tessellation: 22 }, scene);
        rim.rotation.y = Math.PI / 2; rim.material = rimMat; rim.parent = node; heroBody.push(rim);
        // Rims stay OUT of the glow layer: in it, each wheel bloomed into
        // a featureless cyan blob and the tyres and spokes vanished.
        for(var s=0;s<3;s++){
          var spoke = BABYLON.MeshBuilder.CreateBox('spoke', { width: 0.32, height: 0.46, depth: 0.055 }, scene);
          spoke.rotation.x = s * Math.PI / 3; spoke.material = rimDark; spoke.parent = node; heroBody.push(spoke);
        }
        var hub = BABYLON.MeshBuilder.CreateSphere('hub', { diameter: 0.17, segments: 10 }, scene);
        hub.material = heroChrome; hub.parent = node; heroBody.push(hub);
        heroWheels.push(node);
        // arch flare over the wheel, painted body color (does not spin)
        var archPath = [];
        for(var k=0;k<=12;k++){
          var a = Math.PI - (k / 12) * Math.PI;
          archPath.push(new BABYLON.Vector3(w[2], 0.41 + Math.sin(a) * w[3], w[1] + Math.cos(a) * w[3]));
        }
        var flare = BABYLON.MeshBuilder.CreateTube('flare', { path: archPath, radius: 0.075, tessellation: 10, cap: BABYLON.Mesh.CAP_ALL }, scene);
        flare.material = heroPaint; heroPart(flare);
      });
    })();

    /* The underglow is GONE (gradient disc + cyan point light under the
       car): it painted a bright pool of light on the asphalt under and
       behind the car — one of the lights Leonardo marked in red and
       asked to remove. The car is lit from above by the key light
       below, never from underneath any more. */
    /* Dedicated key light riding above/behind the car so the Roadster is
       always lit and clearly visible, whatever the street lighting does. */
    var heroKey = new BABYLON.PointLight('heroKey', new BABYLON.Vector3(0, 3.4, -3.4), scene);
    heroKey.diffuse = new BABYLON.Color3(1.0, 0.96, 0.9); heroKey.specular = new BABYLON.Color3(0.9, 0.9, 0.95);
    heroKey.intensity = 9.5; heroKey.range = 13;
    heroKey.parent = hero;
    /* The key light exists to keep the CAR readable — never to light
       the road. Riding above/behind the car it splashed a bright
       blue-white pool on the asphalt at the bottom centre of the
       screen, the "light in the middle" Leonardo kept circling.
       Excluding the ground planes keeps the car lit and the road
       clean; the moon + hemi rig still lights the road itself. */
    heroKey.excludedMeshes = scene.meshes.filter(function(m){
      return m.name === 'road' || m.name === 'farGround' || m.name === 'shoulder';
    });
    /* Headlight spotlights (kept in an array so the death sequence can
       switch them off with the rest of the car — see setHeroDestroyed) */
    var headlightSpots = [];
    [-0.55, 0.55].forEach(function(x){
      var sp = new BABYLON.SpotLight('beam', new BABYLON.Vector3(x, 0.6, 2.3), new BABYLON.Vector3(0, -0.14, 1), 0.34, 1.1, scene);
      sp.diffuse = new BABYLON.Color3(0.85, 0.95, 1.0); sp.intensity = 4.2; sp.range = 30;
      sp.parent = hero;
      headlightSpots.push(sp);
    });

    /* Rear turbo jets + downward jump thrusters */
    var jetMatOuter = stdMat('jetOut', { color: '#0b3040', emissive: '#38bdf8', alpha: 0.3, noLight: true });
    jetMatOuter.emissiveColor = new BABYLON.Color3(0.22, 0.55, 0.8);
    var jetMatInner = stdMat('jetIn', { color: '#eaf7ff', emissive: '#ffffff', alpha: 0.0, noLight: true });
    jetMatInner.emissiveColor = new BABYLON.Color3(1.15, 1.25, 1.35);
    var rearJets = [];
    var jetCores = [];
    [-0.63, -0.21, 0.21, 0.63].forEach(function(x){
      var outer = BABYLON.MeshBuilder.CreateCylinder('jet', { diameterTop: 0.03, diameterBottom: 0.15, height: 1, tessellation: 10 }, scene);
      outer.rotation.x = Math.PI / 2; outer.material = jetMatOuter; outer.parent = hero;
      outer.position.set(x, 0.5, -2.26); outer.isPickable = false;
      if(glow) glow.addIncludedOnlyMesh(outer);
      rearJets.push({ mesh: outer, baseZ: -2.26 });
      var core = BABYLON.MeshBuilder.CreateSphere('jetCore', { diameter: 0.13, segments: 8 }, scene);
      core.position.set(x, 0.5, -2.24); core.material = jetMatInner; core.parent = hero;
      if(glow) glow.addIncludedOnlyMesh(core);
      jetCores.push(core);
    });
    var thrustMat = stdMat('thrust', { color: '#0b3040', emissive: '#67e8f9', alpha: 0.0, noLight: true });
    thrustMat.emissiveColor = new BABYLON.Color3(0.3, 0.65, 0.85);
    var downJets = [];
    [[-0.8, -1.25], [0.8, -1.25], [-0.8, 1.25], [0.8, 1.25]].forEach(function(p){
      var jet = BABYLON.MeshBuilder.CreateCylinder('djet', { diameterTop: 0.16, diameterBottom: 0.03, height: 1, tessellation: 10 }, scene);
      jet.material = thrustMat; jet.parent = hero; jet.position.set(p[0], 0.1, p[1]); jet.isPickable = false;
      if(glow) glow.addIncludedOnlyMesh(jet);
      downJets.push(jet);
    });

    
    (function loadUserCar(){
      if(!BABYLON.SceneLoader || !BABYLON.SceneLoader.LoadAssetContainerAsync) return;
      BABYLON.SceneLoader.LoadAssetContainerAsync('assets/models/', 'superdeportivo.glb', scene).then(function(container){
        try{
          container.addAllToScene();
          var orient = new BABYLON.TransformNode('glbOrient', scene);
          orient.parent = hero;
          var i, m;
          for(i=0;i<container.rootNodes.length;i++) container.rootNodes[i].parent = orient;

          function worldCenterZ(mesh){
            mesh.computeWorldMatrix(true);
            return mesh.getBoundingInfo().boundingBox.centerWorld.z;
          }
          function findMesh(name){
            for(var j=0;j<container.meshes.length;j++) if(container.meshes[j].name === name) return container.meshes[j];
            return null;
          }
          // Face the headlights forward (+Z is the direction of travel)
          var faros = findMesh('faros'), pilotos = findMesh('pilotos');
          if(faros && pilotos && worldCenterZ(faros) < worldCenterZ(pilotos)) orient.rotation.y = Math.PI;

          // Auto-fit: uniform scale to the hero's length, then centre
          // X/Z on the hero origin and rest the tyres on y = 0.
          function measure(){
            var mn = new BABYLON.Vector3(Infinity, Infinity, Infinity);
            var mx = new BABYLON.Vector3(-Infinity, -Infinity, -Infinity);
            for(var j=0;j<container.meshes.length;j++){
              var mm = container.meshes[j];
              mm.computeWorldMatrix(true);
              var bb = mm.getBoundingInfo().boundingBox;
              mn = BABYLON.Vector3.Minimize(mn, bb.minimumWorld);
              mx = BABYLON.Vector3.Maximize(mx, bb.maximumWorld);
            }
            return { min: mn, max: mx };
          }
          var b = measure();
          var lenWorld = b.max.z - b.min.z;
          if(!(lenWorld > 0.5)) return; // degenerate model: keep procedural car
          var heroScale = hero.scaling.x || 1;
          var s = (4.62 * heroScale) / lenWorld;
          orient.scaling.set(s, s, s);
          b = measure();
          orient.position.x -= (b.min.x + b.max.x) / 2 / heroScale;
          orient.position.z -= (b.min.z + b.max.z) / 2 / heroScale;
          orient.position.y -= b.min.y / heroScale;

          // Shadows + glow for the model's own lights. Every material
          // renders as authored; the single exception is the 'pintura'
          // paint, which the colour picker repaints at the player's
          // request (default: his original white, applied unchanged).
          var glbMeshes = [];
          for(i=0;i<container.meshes.length;i++) glbMeshes.push(container.meshes[i]);
          heroPaintMats = [];
          for(i=0;i<container.materials.length;i++){
            if(container.materials[i] && container.materials[i].name === 'pintura') heroPaintMats.push(container.materials[i]);
          }
          if(!heroPaintMats.length){
            for(i=0;i<glbMeshes.length;i++){
              if(glbMeshes[i].name === 'carroceria' && glbMeshes[i].material && heroPaintMats.indexOf(glbMeshes[i].material) < 0) heroPaintMats.push(glbMeshes[i].material);
            }
          }
          heroPaintMesh = null; heroPaintSource = null;
          for(i=0;i<glbMeshes.length;i++){
            if(glbMeshes[i].name === 'carroceria' && glbMeshes[i].material){ heroPaintMesh = glbMeshes[i]; heroPaintSource = glbMeshes[i].material; break; }
          }
          applyCarColor(currentCarColor, currentCarColorLabel);
          // Same shadow diet as the traffic: only the bulkiest meshes
          // (body, cabin, wheels) cast — the hero's shadow on the road
          // keeps its full silhouette without re-rendering all 27
          // meshes into the shadow map every frame.
          var heroByVolume = glbMeshes.slice().sort(function(m1, m2){
            function vol(mm){ var sz = mm.getBoundingInfo().boundingBox.maximumWorld.subtract(mm.getBoundingInfo().boundingBox.minimumWorld); return sz.x * sz.y * sz.z; }
            return vol(m2) - vol(m1);
          });
          for(i=0;i<Math.min(4, heroByVolume.length);i++) shadows.addShadowCaster(heroByVolume[i]);
          if(glow){
            if(faros) glow.addIncludedOnlyMesh(faros);
            if(pilotos) glow.addIncludedOnlyMesh(pilotos);
          }

          // Its wheel groups take over the spin (brake calipers are
          // separate nodes in the file, so they correctly stay fixed)
          var glbWheels = [];
          for(i=0;i<container.transformNodes.length;i++){
            var tn = container.transformNodes[i];
            if(/^rueda_(DI|DD|TI|TD)$/.test(tn.name)){
              if(tn.rotationQuaternion){
                tn.rotation = tn.rotationQuaternion.toEulerAngles();
                tn.rotationQuaternion = null;
              }
              glbWheels.push(tn);
            }
          }
          if(glbWheels.length === 4){
            heroWheels.length = 0;
            for(i=0;i<glbWheels.length;i++) heroWheels.push(glbWheels[i]);
          }

          // Swap visibility: procedural bodywork out, his model in —
          // heroBody now drives the invincibility blink on the GLB.
          for(i=0;i<heroBody.length;i++) heroBody[i].isVisible = false;
          heroBody = glbMeshes;
          // If the model lands mid-wreck (death before the file
          // arrived), the destroyed state applies to it too.
          if(heroDestroyed) for(i=0;i<heroBody.length;i++) heroBody[i].isVisible = false;
        }catch(e){ /* any surprise: the procedural car simply stays */ }
      }).catch(function(){ /* load failed: the procedural car stays */ });
    })();

    /* ================= Tracks & car colour =================
       Three tracks share the same road, traffic and gameplay — a track
       is a full relight + recolour of the world: sky texture, fog,
       sun/moon and neon fills, ground and shoulder colours, road tint,
       edge-line / dash / arch colours, tower windows and lamp glow.
       'Ciudad Neón' reproduces the original night look exactly. The
       Desierto additionally swaps the scenery itself (see applyTrack):
       dunes, mesas, cacti and rocks instead of the city. */
    var TRACK_LABELS = { neon: 'Ciudad Neón · Noche', desert: 'Desierto · Mediodía', coast: 'Costa Azul · Día' };
    var TRACKS = {
      neon: {
        clear: '#040613', fog: '#07122e', fogDensity: 0.0027, exposure: 1.12, env: 0.68,
        hemiDiff: '#8ca6f2', hemiGround: '#0d1229', hemiInt: 1.18,
        moonDiff: '#bfd1ff', moonInt: 1.42,
        fillL: '#22d3ee', fillLInt: 5.2, fillR: '#f472b6', fillRInt: 4.6,
        far: '#05070f', roadTint: '#ffffff', shoulder: '#0a0f1e',
        edgeL: '#22d3ee', edgeLScale: 0.62, edgeLDiff: '#062a33', edgeR: '#f472b6', edgeRScale: 0.55, edgeRDiff: '#33062a',
        dash: '#cfe8f5', dashScale: 0.42, ring: [0.06, 0.52, 0.62],
        bldgDiff: [0.42, 0.46, 0.6], bldgEm: [0.5, 0.5, 0.55],
        signScale: 1.6, lamp: [1.15, 0.88, 0.48], streak: [0.35, 0.6, 0.72],
        vig: [0.55, 0.01, 0.02, 0.06], glow: 0.42
      },
      /* Desierto · Mediodía: strong high sun, saturated blue sky, warm
         orange sand and red sandstone fading into a warm haze (linear
         fog matches the sky plane's lower edge). Sun comes from ahead
         and to the right, like in the reference photo. */
      desert: {
        clear: '#e6c39c', fog: '#e7dccd', fogDensity: 0.002, fogLin: [60, 1050], exposure: 1.0, env: 0.85,
        hemiDiff: '#fff0de', hemiGround: '#cf8552', hemiInt: 0.8,
        moonDiff: '#fff2dc', moonInt: 1.1, sunDir: [-0.55, -1, -0.18], sunPos: [33, 60, 46],
        fillL: '#ffb070', fillLInt: 3.0, fillR: '#ffd9a0', fillRInt: 2.8,
        far: '#d99a62', roadTint: '#ffffff', shoulder: '#c98a54',
        edgeL: '#ffffff', edgeLScale: 0.55, edgeLDiff: '#eeece8', edgeR: '#ffffff', edgeRScale: 0.55, edgeRDiff: '#eeece8',
        dash: '#ffffff', dashScale: 0.75, ring: [0.55, 0.34, 0.15],
        bldgDiff: [0.5, 0.36, 0.26], bldgEm: [0.34, 0.26, 0.2],
        signScale: 1.2, lamp: [1.2, 0.75, 0.35], streak: [0.55, 0.5, 0.45],
        vig: [0.22, 0.45, 0.26, 0.12], glow: 0.1, tone: false, contrast: 1.0
      },
      /* Costa Azul · Día: bright, natural daylight over the open sea.
         Clear/fog are the same pale horizon haze as the sky's lower edge;
         fog is LINEAR (fogLin) so the blue ocean stays rich near the
         bridge and only melts into the haze near the horizon. */
      coast: {
        clear: '#eef7fd', fog: '#eef7fd', fogDensity: 0.0021, fogLin: [70, 520], exposure: 1.0, env: 0.9,
        hemiDiff: '#ffffff', hemiGround: '#9ec3df', hemiInt: 1.0,
        moonDiff: '#fff3de', moonInt: 1.45,
        fillL: '#7cc4ee', fillLInt: 3.0, fillR: '#ffd9a0', fillRInt: 2.8,
        far: '#1f6e52', roadTint: '#ffffff', shoulder: '#3f8a68',
        edgeL: '#ffffff', edgeLScale: 0.8, edgeLDiff: '#d5dade', edgeR: '#ffffff', edgeRScale: 0.8, edgeRDiff: '#d5dade',
        dash: '#ffffff', dashScale: 0.9, ring: [0.1, 0.55, 0.75],
        bldgDiff: [0.75, 0.8, 0.88], bldgEm: [0.16, 0.16, 0.18],
        signScale: 0.7, lamp: [0.9, 0.85, 0.7], streak: [0.85, 0.93, 1.0],
        vig: [0.16, 0.55, 0.72, 0.92], glow: 0.2, tone: false, contrast: 1.06
      }
    };
    function hexC(hex){ return BABYLON.Color3.FromHexString(hex); }
    function syncPickerUI(){
      var tb = document.querySelectorAll('.track-opt');
      for(var i=0;i<tb.length;i++) tb[i].classList.toggle('active', tb[i].getAttribute('data-track') === currentTrack);
      var tn = document.querySelectorAll('[data-track-name]');
      for(var j=0;j<tn.length;j++) tn[j].textContent = TRACK_LABELS[currentTrack] || '';
      var cb = document.querySelectorAll('.color-opt');
      for(var k=0;k<cb.length;k++) cb[k].classList.toggle('active', (cb[k].getAttribute('data-color') || '').toLowerCase() === currentCarColor.toLowerCase());
      var cn = document.querySelectorAll('[data-color-name]');
      for(var l=0;l<cn.length;l++) cn[l].textContent = currentCarColorLabel;
    }
    function applyTrack(key){
      var th = TRACKS[key];
      if(!th) return;
      unblockMaterials(); // same stuck-dirty-mechanism heal as applyCarColor
      currentTrack = key;
      var cc = hexC(th.clear);
      scene.clearColor = new BABYLON.Color4(cc.r, cc.g, cc.b, 1);
      scene.fogColor = hexC(th.fog);
      if(th.fogLin){ scene.fogMode = BABYLON.Scene.FOGMODE_LINEAR; scene.fogStart = th.fogLin[0]; scene.fogEnd = th.fogLin[1]; }
      else { scene.fogMode = BABYLON.Scene.FOGMODE_EXP2; scene.fogDensity = th.fogDensity; }
      scene.environmentIntensity = th.env;
      if(scene.imageProcessingConfiguration){
        var ipc = scene.imageProcessingConfiguration;
        ipc.exposure = th.exposure;
        // Night/dusk tracks keep the original ACES filmic look; the daylight
        // coast skips it so the sky stays a clean bright blue (ACES greyed it).
        ipc.toneMappingEnabled = th.tone !== false;
        ipc.contrast = th.contrast || 1.16;
      }
      if(skyMatRef) skyMatRef.emissiveTexture = makeSkyTexture(key);
      hemi.diffuse = hexC(th.hemiDiff); hemi.groundColor = hexC(th.hemiGround); hemi.intensity = th.hemiInt;
      moon.diffuse = hexC(th.moonDiff); moon.intensity = th.moonInt;
      if(farGroundMatRef) farGroundMatRef.diffuseColor = hexC(th.far);
      if(roadMatRef) roadMatRef.diffuseColor = hexC(th.roadTint);
      if(shoulderMatRef) shoulderMatRef.diffuseColor = hexC(th.shoulder);
      if(edgeMatLRef){ edgeMatLRef.emissiveColor = hexC(th.edgeL).scale(th.edgeLScale); edgeMatLRef.diffuseColor = hexC(th.edgeLDiff); }
      if(edgeMatRRef){ edgeMatRRef.emissiveColor = hexC(th.edgeR).scale(th.edgeRScale); edgeMatRRef.diffuseColor = hexC(th.edgeRDiff); }
      dashMat.emissiveColor = hexC(th.dash).scale(th.dashScale);
      RING_CYAN.set(th.ring[0], th.ring[1], th.ring[2]);
      for(var i=0;i<buildingMats.length;i++){
        buildingMats[i].diffuseColor.set(th.bldgDiff[0], th.bldgDiff[1], th.bldgDiff[2]);
        buildingMats[i].emissiveColor.set(th.bldgEm[0], th.bldgEm[1], th.bldgEm[2]);
      }
      for(var s2=0;s2<signMats.length;s2++) signMats[s2].emissiveColor = hexC(signBaseColors[s2 % signBaseColors.length]).scale(th.signScale);
      lampMat.emissiveColor.set(th.lamp[0], th.lamp[1], th.lamp[2]);
      streakMat.emissiveColor.set(th.streak[0], th.streak[1], th.streak[2]);
      // Scenery swap: the three tracks are three different places, not
      // one city in three colours. Ciudad Neón and Costa Azul keep the
      // towers, neon signs and street lamps; the Desierto trades that
      // whole set for dunes, mesas, cacti and rocks — no buildings and
      // no neon anywhere in it. (The desert theme above also drops the
      // glowing edge lines for faded painted ones and turns the arches
      // into sunlit rusty metal instead of neon tubes.)
      var isDesert = key === 'desert', isCoast = key === 'coast';
      var showCity = !isDesert && !isCoast;  // the coast is open sea: no towers, signs or lamps
      for(var bq=0;bq<buildings.length;bq++) buildings[bq].setEnabled(showCity);
      for(var sq=0;sq<signs.length;sq++) signs[sq].setEnabled(showCity);
      for(var lq=0;lq<lamps.length;lq++) lamps[lq].setEnabled(showCity);
      // Costa Azul swaps the whole ground: sea + bridge instead of the
      // dark far plane / shoulders, its own sky plane instead of the dome,
      // and no neon gantry arches.
      // The Desierto does the same with its own midday set: sand ground,
      // sky plane, mesas, fence, poles, wall and plants (see ensureDesert).
      var ownWorld = isCoast || isDesert;
      farGround.setEnabled(!ownWorld);
      for(var shq=0;shq<shoulderMeshes.length;shq++) shoulderMeshes[shq].setEnabled(!ownWorld);
      if(skyMeshRef) skyMeshRef.setEnabled(!ownWorld);
      for(var rgq=0;rgq<rings.length;rgq++) rings[rgq].setEnabled(!ownWorld);
      // leave the desert first so the coast/neon asphalt swap starts clean
      if(!isDesert) applyDesert(false);
      applyCoast(isCoast);
      if(isDesert) applyDesert(true);
      // sun direction: the desert's sun is ahead-right; the others keep the original key light
      var sd = th.sunDir || [-0.35, -1, 0.45], sp = th.sunPos || [22, 40, 26];
      moon.direction = new BABYLON.Vector3(sd[0], sd[1], sd[2]);
      moon.position = new BABYLON.Vector3(sp[0], sp[1], sp[2]);
      document.body.classList.toggle('track-coast', isCoast); // daylight HUD tweaks (see css)
      document.body.classList.toggle('track-desert', isDesert);
      if(pipeline && th.vig){
        try{
          pipeline.imageProcessing.vignetteWeight = th.vig[0];
          pipeline.imageProcessing.vignetteColor = new BABYLON.Color4(th.vig[1], th.vig[2], th.vig[3], 1);
        }catch(e){}
      }
      if(glow && th.glow !== undefined){ try{ glow.intensity = th.glow; }catch(e){} }
      syncPickerUI();
    }
    /* Repaint ONLY the hero: the GLB's 'pintura' PBR materials (converted
       to linear space like the glTF loader does, so the chosen colour
       matches the traffic sedans' authored paints) plus the procedural
       fallback body. The original white keeps zero emissive on the GLB
       paint, exactly as authored. */
    /* Defensive heal: Babylon's glTF loader blocks the scene's
       material-dirty mechanism while each of the five GLB files loads
       and restores afterwards the value it found when IT started;
       with concurrent loads those restores can interleave and leave
       the mechanism blocked, which silently swallows later material
       updates. Unblocking before a repaint (the setter also marks
       every material dirty) costs nothing when it is already clear.
       (The car-colour fix itself is the clone-replace in
       applyCarColor — the loader-compiled original instance never
       re-uploaded its colours at all.) */
    function unblockMaterials(){
      if(scene.blockMaterialDirtyMechanism) scene.blockMaterialDirtyMechanism = false;
    }
    function applyCarColor(hex, label){
      if(!hex) return;
      unblockMaterials();
      currentCarColor = hex;
      if(label) currentCarColorLabel = label;
      var isOriginal = hex.toLowerCase() === '#cccfd4';
      var c = hexC(hex);
      heroPaint.diffuseColor.copyFrom(c);
      heroPaint.emissiveColor.copyFrom(c.scale(isOriginal ? 0.1 : 0.2));
      var lin = c.toLinearSpace();
      if(heroPaintMesh && heroPaintSource){
        /* Repaint by REPLACING the paint material with a fresh clone of
           the pristine GLB original, coloured before its first render.
           Writing the new colour into the loader's own material
           instance never showed on screen: that instance is compiled
           by the glTF loader during loading and, in this Babylon
           build, never re-uploads its colour uniforms afterwards —
           the JS values changed, the rendered car stayed white
           (verified live). A fresh clone renders the picked colour
           correctly, every pick. The previous clone is disposed. */
        var live = heroPaintSource.clone('pinturaLive');
        if(live.albedoColor) live.albedoColor.copyFrom(lin);
        if(live.emissiveColor) live.emissiveColor.copyFrom(isOriginal ? new BABYLON.Color3(0, 0, 0) : lin.scale(0.07));
        var oldPaint = heroPaintMesh.material;
        heroPaintMesh.material = live;
        if(oldPaint && oldPaint !== heroPaintSource) oldPaint.dispose();
        heroPaintMats = [live];
      } else {
        for(var i=0;i<heroPaintMats.length;i++){
          var m = heroPaintMats[i];
          if(m.albedoColor) m.albedoColor.copyFrom(lin);
          if(m.emissiveColor) m.emissiveColor.copyFrom(isOriginal ? new BABYLON.Color3(0, 0, 0) : lin.scale(0.07));
        }
      }
      syncPickerUI();
    }
    (function bindPickers(){
      var tb = document.querySelectorAll('.track-opt');
      for(var i=0;i<tb.length;i++){
        (function(btn){
          btn.addEventListener('click', function(){ var k = btn.getAttribute('data-track'); applyTrack(k); savePref('track', k); });
        })(tb[i]);
      }
      var cb = document.querySelectorAll('.color-opt');
      for(var j=0;j<cb.length;j++){
        (function(btn){
          btn.addEventListener('click', function(){
            var hx = btn.getAttribute('data-color'), lb = btn.getAttribute('data-color-label');
            applyCarColor(hx, lb); savePref('color', { hex: hx, label: lb });
          });
        })(cb[j]);
      }
      syncPickerUI();
    })();
    /* Restore the saved track and car colour (only values the menu offers) */
    (function restorePicks(){
      var t = loadPref('track', null);
      if(t && TRACKS[t] && t !== currentTrack) applyTrack(t);
      var c = loadPref('color', null);
      if(c && c.hex && document.querySelector('.color-opt[data-color="' + String(c.hex).replace(/[^#0-9a-fA-F]/g, '') + '"]')){
        applyCarColor(c.hex, c.label || currentCarColorLabel);
      }
    })();

    /* Particles: turbo exhaust + pickup burst */
    var exhaust = new BABYLON.ParticleSystem('exhaust', 200, scene);
    exhaust.particleTexture = softDot;
    exhaust.emitter = hero;
    exhaust.minEmitBox = new BABYLON.Vector3(-0.7, 0.35, -2.3);
    exhaust.maxEmitBox = new BABYLON.Vector3(0.7, 0.65, -2.1);
    exhaust.color1 = new BABYLON.Color4(0.35, 0.85, 1.0, 0.6);
    exhaust.color2 = new BABYLON.Color4(0.1, 0.45, 1.0, 0.42);
    exhaust.colorDead = new BABYLON.Color4(0.05, 0.1, 0.4, 0);
    exhaust.minSize = 0.14; exhaust.maxSize = 0.5;
    exhaust.minLifeTime = 0.22; exhaust.maxLifeTime = 0.55;
    exhaust.emitRate = 0;
    exhaust.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    exhaust.direction1 = new BABYLON.Vector3(-0.4, -0.1, -9);
    exhaust.direction2 = new BABYLON.Vector3(0.4, 0.25, -6);
    exhaust.minEmitPower = 1; exhaust.maxEmitPower = 2.2;
    exhaust.updateSpeed = 0.012;
    exhaust.start();

    var burst = new BABYLON.ParticleSystem('burst', 200, scene);
    burst.particleTexture = softDot;
    burst.emitter = new BABYLON.Vector3(0, -50, 0);
    burst.color1 = new BABYLON.Color4(0.45, 1.0, 0.55, 1);
    burst.color2 = new BABYLON.Color4(0.1, 0.9, 0.4, 0.8);
    burst.colorDead = new BABYLON.Color4(0.05, 0.4, 0.1, 0);
    burst.minSize = 0.1; burst.maxSize = 0.32;
    burst.minLifeTime = 0.3; burst.maxLifeTime = 0.7;
    burst.emitRate = 0;
    burst.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    burst.direction1 = new BABYLON.Vector3(-2.6, -1.5, -2.6);
    burst.direction2 = new BABYLON.Vector3(2.6, 3.2, 2.6);
    burst.minEmitPower = 1.4; burst.maxEmitPower = 3.4;
    burst.gravity = new BABYLON.Vector3(0, -3.5, 0);
    burst.start();
    function fireBurst(x, y, z){
      burst.emitter = new BABYLON.Vector3(x, y, z);
      burst.manualEmitCount = 26;
    }

    /* ============ Final explosion (third hit = last life) ============
       Rebuilt to read like a real blast instead of a cartoon pop.
       It is layered in time and in kind: a white-hot flash that lives
       for a few frames, fire sprites born white that COOL through
       orange to dark red as they age (colour gradient), swell then
       die back (size gradient) and decelerate hard (drag), sparks
       thrown far and fast that arc down under gravity, a ground ring
       of dust kicked along the asphalt, and dark smoke that billows,
       churns with turbulence and keeps rising off the wreck. A beat
       later the fuel tank pops a second time, the wreck keeps burning
       with a flickering light, a soot stain is left on the road, and
       the debris chunks fly out, tumble, bounce and settle while the
       world brakes to a stop around them. */
    var blastVec = new BABYLON.Vector3(0, -60, 0); // blast origin (rides with the wreck)
    var wreckVec = new BABYLON.Vector3(0, -60, 0); // ground point of the wreckage
    var dustVec = new BABYLON.Vector3(0, -60, 0);  // ground ring origin

    var explosionPS = new BABYLON.ParticleSystem('explosion', 340, scene);
    explosionPS.particleTexture = flameTex;
    explosionPS.emitter = blastVec;
    explosionPS.createSphereEmitter(0.55, 1);
    explosionPS.addColorGradient(0, new BABYLON.Color4(1.0, 0.97, 0.88, 1));
    explosionPS.addColorGradient(0.18, new BABYLON.Color4(1.0, 0.8, 0.38, 1));
    explosionPS.addColorGradient(0.45, new BABYLON.Color4(1.0, 0.45, 0.1, 0.95));
    explosionPS.addColorGradient(0.75, new BABYLON.Color4(0.72, 0.16, 0.03, 0.6));
    explosionPS.addColorGradient(1, new BABYLON.Color4(0.3, 0.05, 0.02, 0));
    explosionPS.addSizeGradient(0, 0.35);
    explosionPS.addSizeGradient(0.3, 1.15);
    explosionPS.addSizeGradient(0.7, 0.95);
    explosionPS.addSizeGradient(1, 0.3);
    explosionPS.addDragGradient(0, 0);
    explosionPS.addDragGradient(0.25, 2.2);
    explosionPS.addDragGradient(1, 3.4);
    explosionPS.minLifeTime = 0.4; explosionPS.maxLifeTime = 1.05;
    explosionPS.emitRate = 0;
    explosionPS.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    explosionPS.minEmitPower = 3.2; explosionPS.maxEmitPower = 9.5;
    explosionPS.gravity = new BABYLON.Vector3(0, 1.6, 0); // hot gas rises
    explosionPS.minAngularSpeed = -1.6; explosionPS.maxAngularSpeed = 1.6;
    explosionPS.noiseTexture = turbTex;
    explosionPS.noiseStrength = new BABYLON.Vector3(3.5, 2.5, 3.5);
    explosionPS.updateSpeed = 0.015;
    explosionPS.start();

    /* The first-frame flash: a few huge white-hot sprites that live
       a tenth of a second — the blinding core before the fire has a
       shape. */
    var flashPS = new BABYLON.ParticleSystem('blastFlash', 24, scene);
    flashPS.particleTexture = flameTex;
    flashPS.emitter = blastVec;
    flashPS.createSphereEmitter(0.3, 1);
    flashPS.addColorGradient(0, new BABYLON.Color4(1, 1, 0.98, 1));
    flashPS.addColorGradient(0.5, new BABYLON.Color4(1, 0.9, 0.6, 0.85));
    flashPS.addColorGradient(1, new BABYLON.Color4(1, 0.55, 0.15, 0));
    flashPS.addSizeGradient(0, 1.4);
    flashPS.addSizeGradient(1, 3.2);
    flashPS.minLifeTime = 0.07; flashPS.maxLifeTime = 0.16;
    flashPS.emitRate = 0;
    flashPS.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    flashPS.minEmitPower = 0.4; flashPS.maxEmitPower = 1.4;
    flashPS.updateSpeed = 0.02;
    flashPS.start();

    /* Sparks / embers: tiny hard points thrown much faster and
       farther than the fire, arcing down under real gravity and
       winking out — the streaks every real car fire throws off. */
    var sparkPS = new BABYLON.ParticleSystem('sparks', 170, scene);
    sparkPS.particleTexture = sparkTex;
    sparkPS.emitter = blastVec;
    sparkPS.createSphereEmitter(0.4, 1);
    sparkPS.addColorGradient(0, new BABYLON.Color4(1, 0.95, 0.75, 1));
    sparkPS.addColorGradient(0.4, new BABYLON.Color4(1, 0.62, 0.18, 1));
    sparkPS.addColorGradient(1, new BABYLON.Color4(0.8, 0.2, 0.02, 0));
    sparkPS.addSizeGradient(0, 0.14);
    sparkPS.addSizeGradient(1, 0.03);
    sparkPS.minLifeTime = 0.5; sparkPS.maxLifeTime = 1.35;
    sparkPS.emitRate = 0;
    sparkPS.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    sparkPS.minEmitPower = 7; sparkPS.maxEmitPower = 19;
    sparkPS.gravity = new BABYLON.Vector3(0, -15, 0);
    sparkPS.updateSpeed = 0.012;
    sparkPS.start();

    /* Smoke: near-black at birth, lightening as it thins; the puffs
       keep GROWING for their whole life (billowing), churn with
       turbulence and drift up slowly. Emitted as a rolling wave at
       the blast, then as a thin column off the burning wreck. */
    var smokePS = new BABYLON.ParticleSystem('smoke', 170, scene);
    smokePS.particleTexture = puffTex;
    smokePS.emitter = blastVec;
    smokePS.addColorGradient(0, new BABYLON.Color4(0.05, 0.045, 0.05, 0.62));
    smokePS.addColorGradient(0.35, new BABYLON.Color4(0.13, 0.12, 0.13, 0.55));
    smokePS.addColorGradient(0.7, new BABYLON.Color4(0.24, 0.23, 0.25, 0.38));
    smokePS.addColorGradient(1, new BABYLON.Color4(0.3, 0.29, 0.3, 0));
    smokePS.addSizeGradient(0, 0.9);
    smokePS.addSizeGradient(0.5, 2.6);
    smokePS.addSizeGradient(1, 4.6);
    smokePS.addDragGradient(0, 0.4);
    smokePS.addDragGradient(1, 1.6);
    smokePS.minLifeTime = 1.5; smokePS.maxLifeTime = 3.1;
    smokePS.emitRate = 0;
    smokePS.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    smokePS.direction1 = new BABYLON.Vector3(-1.3, 1.2, -1.3);
    smokePS.direction2 = new BABYLON.Vector3(1.3, 3.4, 1.3);
    smokePS.minEmitPower = 0.8; smokePS.maxEmitPower = 2.4;
    smokePS.gravity = new BABYLON.Vector3(0, 0.9, 0);
    smokePS.minAngularSpeed = -0.9; smokePS.maxAngularSpeed = 0.9;
    smokePS.noiseTexture = turbTex;
    smokePS.noiseStrength = new BABYLON.Vector3(5, 3, 5);
    smokePS.updateSpeed = 0.009;
    smokePS.start();

    /* Dust kicked sideways along the asphalt by the pressure wave:
       low, flat and fast — the ground ring a real blast throws out. */
    var dustPS = new BABYLON.ParticleSystem('blastDust', 70, scene);
    dustPS.particleTexture = puffTex;
    dustPS.emitter = dustVec;
    dustPS.addColorGradient(0, new BABYLON.Color4(0.42, 0.36, 0.3, 0.4));
    dustPS.addColorGradient(1, new BABYLON.Color4(0.4, 0.36, 0.3, 0));
    dustPS.addSizeGradient(0, 0.8);
    dustPS.addSizeGradient(1, 3.4);
    dustPS.minLifeTime = 0.5; dustPS.maxLifeTime = 1.1;
    dustPS.emitRate = 0;
    dustPS.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    dustPS.direction1 = new BABYLON.Vector3(-1, 0.02, -1);
    dustPS.direction2 = new BABYLON.Vector3(1, 0.16, 1);
    dustPS.minEmitPower = 5.5; dustPS.maxEmitPower = 11;
    dustPS.gravity = new BABYLON.Vector3(0, -0.6, 0);
    dustPS.minAngularSpeed = -1.2; dustPS.maxAngularSpeed = 1.2;
    dustPS.updateSpeed = 0.011;
    dustPS.start();

    /* The fire that keeps burning on the wreckage once the blast is
       over: small flames licking up out of the debris while it
       smoulders, fed for a few seconds by updateExplosion. */
    var wreckFirePS = new BABYLON.ParticleSystem('wreckFire', 90, scene);
    wreckFirePS.particleTexture = flameTex;
    wreckFirePS.emitter = wreckVec;
    wreckFirePS.addColorGradient(0, new BABYLON.Color4(1, 0.85, 0.45, 0.95));
    wreckFirePS.addColorGradient(0.5, new BABYLON.Color4(1, 0.45, 0.1, 0.85));
    wreckFirePS.addColorGradient(1, new BABYLON.Color4(0.6, 0.12, 0.02, 0));
    wreckFirePS.addSizeGradient(0, 0.28);
    wreckFirePS.addSizeGradient(0.4, 0.62);
    wreckFirePS.addSizeGradient(1, 0.18);
    wreckFirePS.minLifeTime = 0.35; wreckFirePS.maxLifeTime = 0.8;
    wreckFirePS.emitRate = 0;
    wreckFirePS.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    wreckFirePS.direction1 = new BABYLON.Vector3(-0.5, 1.6, -0.5);
    wreckFirePS.direction2 = new BABYLON.Vector3(0.5, 3.0, 0.5);
    wreckFirePS.minEmitPower = 0.5; wreckFirePS.maxEmitPower = 1.3;
    wreckFirePS.minEmitBox = new BABYLON.Vector3(-0.85, 0, -1.5);
    wreckFirePS.maxEmitBox = new BABYLON.Vector3(0.85, 0.25, 1.5);
    wreckFirePS.minAngularSpeed = -2.4; wreckFirePS.maxAngularSpeed = 2.4;
    wreckFirePS.noiseTexture = turbTex;
    wreckFirePS.noiseStrength = new BABYLON.Vector3(2.5, 1.5, 2.5);
    wreckFirePS.updateSpeed = 0.013;
    wreckFirePS.start();

    /* The fireball is no longer a smooth balloon inflating: it is
       two spheres whose vertices were pushed in and out by layered
       sine noise (a lumpy, turbulent mass), skinned with the ragged
       flame texture and cut by a ragged opacity map so the silhouette
       tears instead of ending in a clean circle. A small white-hot
       core dies within a quarter second; the bigger orange ball
       churns, mushrooms upward and burns out over half a second. */
    function lumpyBall(name, diameter, seed, mat){
      var m = BABYLON.MeshBuilder.CreateSphere(name, { diameter: diameter, segments: 18 }, scene);
      var pos = m.getVerticesData(BABYLON.VertexBuffer.PositionKind);
      var idx = m.getIndices();
      var nrm = m.getVerticesData(BABYLON.VertexBuffer.NormalKind);
      for(var i=0;i<pos.length;i+=3){
        var x = pos[i], y = pos[i+1], z = pos[i+2];
        var len = Math.sqrt(x*x + y*y + z*z) || 1;
        var dx = x/len, dy = y/len, dz = z/len;
        var n = Math.sin(dx*5.3 + seed) * Math.sin(dy*4.1 + seed*1.7) * 0.6
              + Math.sin(dz*6.7 + seed*2.3) * Math.sin(dx*3.9 + seed*0.6) * 0.4;
        var f = 1 + n * 0.17;
        pos[i] = x * f; pos[i+1] = y * f; pos[i+2] = z * f;
      }
      m.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);
      BABYLON.VertexData.ComputeNormals(pos, idx, nrm);
      m.updateVerticesData(BABYLON.VertexBuffer.NormalKind, nrm);
      m.material = mat; m.isPickable = false; m.setEnabled(false);
      return m;
    }
    var fireballMat = new BABYLON.StandardMaterial('fireball', scene);
    fireballMat.diffuseColor = new BABYLON.Color3(0.23, 0.05, 0.01);
    fireballMat.emissiveColor = new BABYLON.Color3(1.45, 0.55, 0.12);
    fireballMat.emissiveTexture = flameTex;
    fireballMat.opacityTexture = raggedTex;
    fireballMat.alpha = 0;
    fireballMat.disableLighting = true;
    var fireball = lumpyBall('fireball', 1, 1.3, fireballMat);
    if(glow) glow.addIncludedOnlyMesh(fireball);
    var fireCoreMat = new BABYLON.StandardMaterial('fireCore', scene);
    fireCoreMat.diffuseColor = new BABYLON.Color3(0.4, 0.2, 0.05);
    fireCoreMat.emissiveColor = new BABYLON.Color3(2.4, 1.9, 1.2);
    fireCoreMat.emissiveTexture = flameTex;
    fireCoreMat.opacityTexture = raggedTex;
    fireCoreMat.alpha = 0;
    fireCoreMat.disableLighting = true;
    var fireCore = lumpyBall('fireCore', 1, 4.1, fireCoreMat);
    if(glow) glow.addIncludedOnlyMesh(fireCore);
    var shockMat = stdMat('shockwave', { color: '#2a1404', emissive: '#ffb066', alpha: 0, noLight: true });
    shockMat.emissiveColor = new BABYLON.Color3(1.2, 0.6, 0.22);
    var shockwave = BABYLON.MeshBuilder.CreateTorus('shockwave', { diameter: 1, thickness: 0.07, tessellation: 36 }, scene);
    shockwave.rotation.x = Math.PI / 2; shockwave.material = shockMat; shockwave.isPickable = false; shockwave.setEnabled(false);
    if(glow) glow.addIncludedOnlyMesh(shockwave);
    var explosionLight = new BABYLON.PointLight('explosionLight', new BABYLON.Vector3(0, -40, 0), scene);
    explosionLight.diffuse = new BABYLON.Color3(1.0, 0.5, 0.16); explosionLight.intensity = 0; explosionLight.range = 26;

    /* Soot: the burnt patch the blast stamps onto the asphalt under
       the wreck — a black ragged-edged stain that stays behind and
       fades out over a few seconds once the fire is done. */
    var scorchMat = new BABYLON.StandardMaterial('scorch', scene);
    scorchMat.diffuseColor = new BABYLON.Color3(0.01, 0.01, 0.01);
    scorchMat.opacityTexture = raggedTex;
    scorchMat.alpha = 0;
    scorchMat.disableLighting = true;
    var scorch = BABYLON.MeshBuilder.CreateGround('scorch', { width: 6.4, height: 8.6 }, scene);
    scorch.material = scorchMat; scorch.isPickable = false; scorch.setEnabled(false);

    var debrisMats = [
      stdMat('debrisWhite', { color: '#dfe6ee', specular: '#8fa3bf' }),
      stdMat('debrisDark', { color: '#141a26', specular: '#3b4a66' }),
      stdMat('debrisHot', { color: '#2a0d04', emissive: '#ff5a1a' })
    ];
    debrisMats[2].emissiveColor = new BABYLON.Color3(0.85, 0.3, 0.07);
    var debris = [];
    (function buildDebris(){
      for(var i=0;i<14;i++){
        var big = i < 4;
        var d = BABYLON.MeshBuilder.CreateBox('debris', {
          width: big ? 0.55 + Math.random() * 0.3 : 0.16 + Math.random() * 0.24,
          height: 0.1 + Math.random() * 0.16,
          depth: big ? 0.7 + Math.random() * 0.4 : 0.2 + Math.random() * 0.3
        }, scene);
        d.material = debrisMats[i % 3];
        d.isPickable = false; d.setEnabled(false);
        shadows.addShadowCaster(d);
        debris.push({ mesh: d, active: false, vel: new BABYLON.Vector3(), rot: new BABYLON.Vector3(), restY: 0.12, bounced: false });
      }
    })();
    var explosionAge = 99; // seconds since the blast; > 5.2 means dormant
    var secondaryDone = false; // the delayed fuel-tank pop
    function explodeCar(){
      var cx = hero.position.x, cy = hero.position.y + 0.65, cz = hero.position.z;
      blastVec.set(cx, cy, cz);
      wreckVec.set(cx, 0.5, cz);
      dustVec.set(cx, 0.25, cz);
      smokePS.emitter = blastVec;
      // Layered like a real blast: the white-hot flash and the sparks
      // go in the same instant as the fire, the dust ring kicks out
      // along the ground, and the dark smoke rolls out over the top
      // and keeps coming (emitRate is thinned by updateExplosion).
      flashPS.manualEmitCount = 14;
      explosionPS.manualEmitCount = 170;
      sparkPS.manualEmitCount = 110;
      dustPS.manualEmitCount = 34;
      smokePS.manualEmitCount = 40;
      smokePS.emitRate = 34;
      fireball.position.set(cx, cy, cz);
      fireball.scaling.set(0.5, 0.45, 0.5);
      fireballMat.alpha = 0.95;
      fireball.setEnabled(true);
      fireCore.position.set(cx, cy, cz);
      fireCore.scaling.set(0.4, 0.36, 0.4);
      fireCoreMat.alpha = 1;
      fireCore.setEnabled(true);
      shockwave.position.set(cx, 0.12, cz);
      shockwave.scaling.set(0.5, 0.5, 0.5);
      shockMat.alpha = 0.8;
      shockwave.setEnabled(true);
      scorch.position.set(cx, 0.05, cz);
      scorchMat.alpha = 0.88;
      scorch.setEnabled(true);
      explosionLight.position.set(cx, cy + 0.6, cz);
      explosionLight.intensity = 46;
      for(var i=0;i<debris.length;i++){
        var d = debris[i];
        d.active = true; d.bounced = false;
        d.mesh.position.set(cx + (Math.random() - 0.5) * 1.1, cy + Math.random() * 0.5, cz + (Math.random() - 0.5) * 1.6);
        d.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        d.mesh.setEnabled(true);
        var ang = Math.random() * Math.PI * 2, pow = 2.2 + Math.random() * 4.6;
        d.vel.set(Math.cos(ang) * pow, 3.4 + Math.random() * 4.4, Math.sin(ang) * pow - 1.2);
        d.rot.set((Math.random() - 0.5) * 11, (Math.random() - 0.5) * 11, (Math.random() - 0.5) * 11);
      }
      explosionAge = 0; secondaryDone = false;
      shake = REDUCED ? 0.3 : 1.15;
      flashEl.style.background = 'radial-gradient(ellipse at center, rgba(255,246,225,.75) 0%, rgba(255,190,90,.45) 42%, rgba(239,90,30,.5) 68%, rgba(160,30,10,.55) 100%)';
      flashEl.classList.add('on');
      setTimeout(function(){
        flashEl.classList.remove('on');
        setTimeout(function(){ flashEl.style.background = ''; }, 160);
      }, 240);
      sfx('explosion');
    }
    function updateExplosion(dt){
      var i, d;
      // Debris physics + world scroll run whenever wreckage is out,
      // even after the blast itself has gone dormant.
      for(i=0;i<debris.length;i++){
        d = debris[i];
        if(!d.active) continue;
        // Debris shares the road's scroll while the world brakes
        d.mesh.position.z -= speed * dt;
        if(d.bounced){
          d.mesh.position.x += d.vel.x * dt;
          d.mesh.position.z += d.vel.z * dt;
          d.vel.x *= (1 - dt * 2.4); d.vel.z *= (1 - dt * 2.4);
          d.mesh.rotation.x += d.rot.x * dt * 0.25;
          d.mesh.rotation.z += d.rot.z * dt * 0.25;
        } else {
          d.vel.y -= 13.5 * dt;
          d.mesh.position.x += d.vel.x * dt;
          d.mesh.position.y += d.vel.y * dt;
          d.mesh.position.z += d.vel.z * dt;
          d.mesh.rotation.x += d.rot.x * dt;
          d.mesh.rotation.y += d.rot.y * dt;
          d.mesh.rotation.z += d.rot.z * dt;
          if(d.mesh.position.y <= d.restY){
            d.mesh.position.y = d.restY;
            if(Math.abs(d.vel.y) > 1.6){ d.vel.y = -d.vel.y * 0.32; d.vel.x *= 0.6; d.vel.z *= 0.6; }
            else d.bounced = true;
          }
        }
      }
      if(explosionAge > 5.2) return;
      explosionAge += dt;
      var t = explosionAge;
      // The blast origin rides with the wreckage as the world brakes
      blastVec.z -= speed * dt;
      wreckVec.z -= speed * dt;
      if(t > 0.25 && smokePS.emitter !== wreckVec) smokePS.emitter = wreckVec;
      // Smoke: a thick rolling wave first, then a thin column
      smokePS.emitRate = t < 1.15 ? 34 : (t < 3.6 ? 8 : 0);
      // The wreck keeps burning for a few seconds after the blast
      wreckFirePS.emitRate = (t > 0.5 && t < 3.1) ? 60 : 0;
      // Secondary pop: the fuel tank goes up a beat after the crash
      if(!secondaryDone && t >= 0.42){
        secondaryDone = true;
        explosionPS.manualEmitCount = 46;
        sparkPS.manualEmitCount = 34;
        smokePS.manualEmitCount = 10;
        explosionLight.intensity = Math.max(explosionLight.intensity, 20);
        if(!REDUCED) shake = Math.max(shake, 0.38);
        if(sfxEnabled){ noiseBurst(.45, .22, 900, 70); tone(96, .5, 'sine', .22, 30); }
      }
      if(fireball.isEnabled()){
        var fp = Math.min(1, t / 0.55);
        var fe = 1 - Math.pow(1 - fp, 3); // ease-out: violent birth, slow churn
        var fs = 0.5 + fe * 4.6;
        fireball.scaling.set(fs, fs * (0.8 + fe * 0.35), fs); // mushrooms upward as it grows
        fireball.rotation.y += dt * 0.7;
        var flick = 0.84 + 0.16 * Math.sin(t * 43) * Math.sin(t * 27.3);
        fireballMat.alpha = 0.95 * (1 - fp) * flick;
        if(fp >= 1) fireball.setEnabled(false);
      }
      if(fireCore.isEnabled()){
        var cp = Math.min(1, t / 0.26);
        var cs = 0.4 + (1 - Math.pow(1 - cp, 3)) * 2.1;
        fireCore.scaling.set(cs, cs * 0.85, cs);
        fireCore.rotation.y -= dt * 1.1;
        fireCoreMat.alpha = Math.max(0, 1 - cp);
        if(cp >= 1) fireCore.setEnabled(false);
      }
      if(shockwave.isEnabled()){
        var sp = Math.min(1, t / 0.6);
        var ss = 0.5 + (1 - Math.pow(1 - sp, 2.4)) * 13;
        shockwave.scaling.set(ss, ss, ss);
        shockMat.alpha = Math.max(0, 0.8 * (1 - sp));
        if(sp >= 1) shockwave.setEnabled(false);
      }
      // Light: the flash dies fast, then the burning wreck flickers
      var burn = t < 3.1 ? (3.1 - t) * 2.6 * (0.72 + 0.28 * Math.abs(Math.sin(t * 39.7) * Math.sin(t * 15.9))) : 0;
      explosionLight.intensity = Math.max(burn, explosionLight.intensity - dt * 85);
      explosionLight.position.set(wreckVec.x, 1.1, wreckVec.z);
      // The soot stain stays on the road, then fades once the fire is out
      if(scorch.isEnabled()){
        scorch.position.z = wreckVec.z;
        if(t > 3.4) scorchMat.alpha = Math.max(0, 0.88 - (t - 3.4) * 0.55);
        if(scorchMat.alpha <= 0) scorch.setEnabled(false);
      }
    }
    function resetExplosion(){
      explosionAge = 99; secondaryDone = false;
      fireball.setEnabled(false);
      fireCore.setEnabled(false);
      shockwave.setEnabled(false);
      scorch.setEnabled(false);
      explosionLight.intensity = 0;
      smokePS.emitRate = 0; smokePS.emitter = blastVec;
      wreckFirePS.emitRate = 0;
      for(var i=0;i<debris.length;i++){ debris[i].active = false; debris[i].mesh.setEnabled(false); }
    }

    /* ================= Traffic (pooled) — Leonardo's sedans =================
       The procedural traffic cars are gone from the road: traffic is
       now built only from the four sedan GLBs Leonardo supplied —
       sedan_amarillo, sedan_azul, sedan_gris y sedan_rojo — each one
       keeping its own authored PBR paint and materials exactly as it
       came (amarillo, azul, gris, rojo); nothing is recoloured. Each
       file loads once as an asset container and the 14 pool cars are
       instances of those containers, auto-fitted exactly like his
       hero car: uniform scale to traffic length, centred on the car
       origin, tyres resting on the road, headlights facing forward
       (+Z, the direction of travel). Their wheel groups spin with
       each car's own road speed and their rear 'pilotos' brighten
       when the car brakes for the player, like the old traffic did.
       The pool is built the moment the files land (during the loading
       screen / menu); a spawn that finds no free car yet just skips.
       Only if every single file failed to load does the old procedural
       builder below stand in as an emergency pool, so the road can
       never end up empty by accident. */
    var trafficPool = [];
    var obstacles = [];
    function getFreeCar(){
      // Random free car, so the sedan and the six new models mix on
      // the road instead of always spawning in pool order.
      var free = [];
      for(var i=0;i<trafficPool.length;i++) if(!trafficPool[i].active) free.push(trafficPool[i]);
      if(!free.length) return null;
      return free[Math.floor(Math.random() * free.length)];
    }
    /* One sedan model, four paints: the four original files were the
       same car with only the 'pintura' colour changed (6.3 MB). Now one
       compressed sedan.glb is loaded once and every pool car gets its
       own cloned paint in one of the four original colours (linear
       values taken from the old files). */
    var SEDAN_PAINTS = [
      [0.851, 0.502, 0.012], // amarillo
      [0.016, 0.090, 0.349], // azul
      [0.220, 0.231, 0.251], // gris
      [0.451, 0.012, 0.012]  // rojo
    ];
    function makeSedanTraffic(container, idx){
      var root = new BABYLON.TransformNode('traffic', scene);
      var inst = container.instantiateModelsToScene(function(n){ return 'tsedan' + idx + '_' + n; }, true);
      (function paint(){
        var pc = SEDAN_PAINTS[idx % SEDAN_PAINTS.length], seen = [];
        var ms = [];
        for(var r=0;r<inst.rootNodes.length;r++) ms = ms.concat(inst.rootNodes[r].getChildMeshes(false));
        for(var q=0;q<ms.length;q++){
          var mat = ms[q].material;
          if(!mat || seen.indexOf(mat) >= 0 || !/pintura/.test(mat.name)) continue;
          seen.push(mat);
          if(mat.albedoColor) mat.albedoColor.set(pc[0], pc[1], pc[2]);
          else if(mat.diffuseColor) mat.diffuseColor.set(pc[0], pc[1], pc[2]);
        }
      })();
      var orient = new BABYLON.TransformNode('tsedanOrient' + idx, scene);
      orient.parent = root;
      var i, j;
      for(i=0;i<inst.rootNodes.length;i++) inst.rootNodes[i].parent = orient;
      var meshes = orient.getChildMeshes(false);
      function findMesh(suffix){
        for(var k=0;k<meshes.length;k++) if(meshes[k].name.slice(-suffix.length) === suffix) return meshes[k];
        return null;
      }
      function worldCenterZ(mesh){
        mesh.computeWorldMatrix(true);
        return mesh.getBoundingInfo().boundingBox.centerWorld.z;
      }
      // Face the headlights forward (+Z is the direction of travel)
      var faros = findMesh('faros'), pilotos = findMesh('pilotos');
      if(faros && pilotos && worldCenterZ(faros) < worldCenterZ(pilotos)) orient.rotation.y = Math.PI;
      // Auto-fit: uniform scale to traffic length, centre X/Z on the
      // car origin and rest the tyres on y = 0 (same recipe as the hero).
      function measure(){
        var mn = new BABYLON.Vector3(Infinity, Infinity, Infinity);
        var mx = new BABYLON.Vector3(-Infinity, -Infinity, -Infinity);
        for(j=0;j<meshes.length;j++){
          meshes[j].computeWorldMatrix(true);
          var bb = meshes[j].getBoundingInfo().boundingBox;
          mn = BABYLON.Vector3.Minimize(mn, bb.minimumWorld);
          mx = BABYLON.Vector3.Maximize(mx, bb.maximumWorld);
        }
        return { min: mn, max: mx };
      }
      var b = measure();
      var lenWorld = b.max.z - b.min.z;
      var s = lenWorld > 0.5 ? 4.62 / lenWorld : 1;
      orient.scaling.set(s, s, s);
      b = measure();
      orient.position.x -= (b.min.x + b.max.x) / 2;
      orient.position.z -= (b.min.z + b.max.z) / 2;
      orient.position.y -= b.min.y;
      b = measure();
      // Its wheel groups spin with the car's speed (brake calipers are
      // separate nodes in the file, so they correctly stay fixed)
      var wheels = [];
      var childNodes = orient.getChildTransformNodes(false);
      for(i=0;i<childNodes.length;i++){
        var tn = childNodes[i];
        if(/rueda_(DI|DD|TI|TD)$/.test(tn.name)){
          if(tn.rotationQuaternion){
            tn.rotation = tn.rotationQuaternion.toEulerAngles();
            tn.rotationQuaternion = null;
          }
          wheels.push(tn);
        }
      }
      for(i=0;i<meshes.length;i++) meshes[i].isPickable = false;
      /* Shadow cost control: each sedan has 27 meshes, and adding ALL
         of them as shadow casters made the shadow map re-render ~380
         car meshes every frame on top of the main render. That was the
         biggest frame-rate sink once the sedans arrived — and low frame
         rate is what pushed the adaptive scaler down and turned the
         whole scene blurry. Only the two bulkiest meshes (body + cabin)
         cast now: their silhouette is the shadow you actually see on
         the asphalt, at a fraction of the cost. */
      var byVolume = meshes.slice().sort(function(m1, m2){
        function vol(mm){ var sz = mm.getBoundingInfo().boundingBox.maximumWorld.subtract(mm.getBoundingInfo().boundingBox.minimumWorld); return sz.x * sz.y * sz.z; }
        return vol(m2) - vol(m1);
      });
      for(i=0;i<Math.min(2, byVolume.length);i++) shadows.addShadowCaster(byVolume[i]);
      if(glow){
        if(faros) glow.addIncludedOnlyMesh(faros);
        if(pilotos) glow.addIncludedOnlyMesh(pilotos);
      }
      // Materials stay exactly as authored — the cloned 'piloto'
      // material is only kept so braking can raise its emissive level.
      var tailMats = [];
      if(pilotos && pilotos.material) tailMats.push(pilotos.material);
      root.setEnabled(false);
      return { root: root, active: false, hit: false, speed: 8, len: b.max.z - b.min.z, clearY: b.max.y - b.min.y, tailMat: null, tailMats: tailMats, wheels: wheels, kind: 'sedan' };
    }
    var sedanTemplates = [];
    /* Pool building is settled-counted: the original sedan plus the
       six new models below each report once, and the procedural
       emergency pool only stands in if EVERY model failed. */
    var trafficLoadsExpected = 7, trafficLoadsSettled = 0;
    function trafficLoadSettled(){
      trafficLoadsSettled++;
      if(trafficLoadsSettled >= trafficLoadsExpected && !trafficPool.length) buildEmergencyPool();
    }
    function sedanSettled(container){
      if(container){
        sedanTemplates.push(container);
        // 6 pool cars, colours rotating so early spawns already mix
        for(var n=0;n<6;n++) trafficPool.push(makeSedanTraffic(container, n));
      }
      trafficLoadSettled();
    }
    if(BABYLON.SceneLoader && BABYLON.SceneLoader.LoadAssetContainerAsync){
      BABYLON.SceneLoader.LoadAssetContainerAsync('assets/models/', 'sedan.glb', scene).then(function(container){
        try{ sedanSettled(container); }catch(e){ trafficLoadSettled(); }
      }, function(){ sedanSettled(null); });
    } else {
      setTimeout(function(){ sedanSettled(null); }, 0);
    }

    /* ---- Leonardo's six new traffic cars ---------------------------
       Hatchback, taxi, sedan, SUV, pickup and delivery van, mixed
       into the same pool as the original sedan. The GLBs travel
       embedded in base64 (js/traffic-models-data.js) because the
       GitHub connector only uploads UTF-8 text; here each one is
       decoded to a Blob and Babylon loads it as a normal GLB. The
       models are authored front = +Z (front wheels at +Z), in
       metres, tyres on y = 0; each pool car is auto-fitted to its
       own length and centred, its Wheel_* nodes spin with its road
       speed, its Taillight material brightens under braking, and
       the big ones (pickup, van) drive a little slower. clearY is
       capped so a normal jump still clears even the van. */
    var NEW_TRAFFIC = [
      { key: 'hatchback', kind: 'hatchback', len: 4.14, speedFactor: 1 },
      { key: 'taxi',      kind: 'taxi',      len: 4.70, speedFactor: 1 },
      { key: 'sedan01',   kind: 'sedan01',   len: 4.70, speedFactor: 1 },
      { key: 'suv',       kind: 'suv',       len: 4.86, speedFactor: 0.95 },
      { key: 'pickup',    kind: 'pickup',    len: 5.35, speedFactor: 0.85 },
      { key: 'van',       kind: 'van',       len: 5.48, speedFactor: 0.82 }
    ];
    function makeModelTraffic(container, def, idx){
      var root = new BABYLON.TransformNode('traffic', scene);
      var inst = container.instantiateModelsToScene(function(n){ return 't' + def.kind + idx + '_' + n; }, true);
      var orient = new BABYLON.TransformNode('t' + def.kind + 'Orient' + idx, scene);
      orient.parent = root;
      var i, j;
      for(i=0;i<inst.rootNodes.length;i++) inst.rootNodes[i].parent = orient;
      var meshes = orient.getChildMeshes(false);
      function measure(){
        var mn = new BABYLON.Vector3(Infinity, Infinity, Infinity);
        var mx = new BABYLON.Vector3(-Infinity, -Infinity, -Infinity);
        for(j=0;j<meshes.length;j++){
          meshes[j].computeWorldMatrix(true);
          var bb = meshes[j].getBoundingInfo().boundingBox;
          mn = BABYLON.Vector3.Minimize(mn, bb.minimumWorld);
          mx = BABYLON.Vector3.Maximize(mx, bb.maximumWorld);
        }
        return { min: mn, max: mx };
      }
      var b = measure();
      var lenWorld = b.max.z - b.min.z;
      var s = lenWorld > 0.5 ? def.len / lenWorld : 1;
      orient.scaling.set(s, s, s);
      b = measure();
      orient.position.x -= (b.min.x + b.max.x) / 2;
      orient.position.z -= (b.min.z + b.max.z) / 2;
      orient.position.y -= b.min.y;
      b = measure();
      var wheels = [];
      var childNodes = orient.getChildTransformNodes(false);
      for(i=0;i<childNodes.length;i++){
        var tn = childNodes[i];
        if(/Wheel_(FL|FR|RL|RR)$/.test(tn.name)){
          if(tn.rotationQuaternion){
            tn.rotation = tn.rotationQuaternion.toEulerAngles();
            tn.rotationQuaternion = null;
          }
          wheels.push(tn);
        }
      }
      var tailMats = [], seenMats = [];
      for(i=0;i<meshes.length;i++){
        meshes[i].isPickable = false;
        var mat = meshes[i].material;
        if(mat && /Taillight/.test(mat.name) && seenMats.indexOf(mat) < 0){ seenMats.push(mat); tailMats.push(mat); }
      }
      // Only the body casts a shadow (same diet as the sedans)
      var byVolume = meshes.slice().sort(function(m1, m2){
        function vol(mm){ var sz = mm.getBoundingInfo().boundingBox.maximumWorld.subtract(mm.getBoundingInfo().boundingBox.minimumWorld); return sz.x * sz.y * sz.z; }
        return vol(m2) - vol(m1);
      });
      if(byVolume.length) shadows.addShadowCaster(byVolume[0]);
      root.setEnabled(false);
      return { root: root, active: false, hit: false, speed: 8, speedFactor: def.speedFactor,
               len: b.max.z - b.min.z, clearY: Math.min(b.max.y - b.min.y, 1.92),
               tailMat: null, tailMats: tailMats, wheels: wheels, kind: def.kind };
    }
    function loadEmbeddedModel(b64){
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
      return BABYLON.SceneLoader.LoadAssetContainerAsync('', url, scene, null, '.glb');
    }
    NEW_TRAFFIC.forEach(function(def){
      var b64 = window.NH_TRAFFIC_MODELS && window.NH_TRAFFIC_MODELS[def.key];
      if(!b64 || !BABYLON.SceneLoader || !BABYLON.SceneLoader.LoadAssetContainerAsync){
        setTimeout(trafficLoadSettled, 0);
        return;
      }
      loadEmbeddedModel(b64).then(function(container){
        try{
          for(var n=0;n<3;n++) trafficPool.push(makeModelTraffic(container, def, n));
        }catch(e){}
        trafficLoadSettled();
      }, function(){ trafficLoadSettled(); });
    });

    /* Emergency fallback only — used solely if none of Leonardo's
       sedan files could be loaded at all. */
    var trafficPaints = ['#4a6cf7', '#aebdd1', '#14b8a6', '#9a7fe0', '#f59e0b', '#e8eef7', '#7d8ea8', '#e05252'].map(function(c){
      var m = stdMat('tpaint', { color: c, specular: '#aebdd1' });
      m.emissiveColor = BABYLON.Color3.FromHexString(c).scale(0.16);
      m.specularPower = 48;
      return m;
    });
    var trafficGlass = stdMat('tglass', { color: '#2a4258', specular: '#cfe8ff' });
    trafficGlass.emissiveColor = new BABYLON.Color3(0.04, 0.09, 0.13);
    trafficGlass.specularPower = 80;
    var trafficTire = stdMat('ttire', { color: '#0a0a0c', specular: '#15151c' });
    function makeEmergencyTrafficCar(kind){
      var root = new BABYLON.TransformNode('traffic', scene);
      var paint = trafficPaints[Math.floor(Math.random() * trafficPaints.length)];
      var tailMat = stdMat('ttail', { color: '#2a0508', emissive: '#ff2a33' });
      tailMat.emissiveColor = new BABYLON.Color3(1.05, 0.11, 0.14);
      var headMatT = stdMat('thead', { color: '#cfe8ff', emissive: '#cfe8ff' });
      headMatT.emissiveColor = new BABYLON.Color3(0.75, 0.9, 1.05);
      var L, clearY;
      function part(mesh){ mesh.parent = root; shadows.addShadowCaster(mesh); return mesh; }
      if(kind === 'van'){
        L = 4.5; clearY = 1.92;
        var body = BABYLON.MeshBuilder.CreateBox('vbody', { width: 1.98, height: 1.62, depth: L }, scene);
        body.position.y = 1.08; body.material = paint; part(body);
        var shield = BABYLON.MeshBuilder.CreateBox('vshield', { width: 1.8, height: 0.62, depth: 0.08 }, scene);
        shield.position.set(0, 1.42, L / 2 + 0.01); shield.rotation.x = -0.16; shield.material = trafficGlass; part(shield);
        var band = BABYLON.MeshBuilder.CreateBox('vband', { width: 1.99, height: 0.2, depth: L * 0.7 }, scene);
        band.position.y = 1.32; band.material = trafficGlass; part(band);
      } else if(kind === 'hatch'){
        L = 3.5; clearY = 1.34;
        var hb = BABYLON.MeshBuilder.CreateBox('hbody', { width: 1.76, height: 0.52, depth: L }, scene);
        hb.position.y = 0.52; hb.material = paint; part(hb);
        var hc = BABYLON.MeshBuilder.CreateBox('hcab', { width: 1.52, height: 0.56, depth: 1.7 }, scene);
        hc.position.set(0, 1.03, -0.25); hc.material = trafficGlass; part(hc);
        var hr = BABYLON.MeshBuilder.CreateBox('hroof', { width: 1.56, height: 0.07, depth: 1.5 }, scene);
        hr.position.set(0, 1.34, -0.25); hr.material = paint; part(hr);
      } else {
        L = 4.25; clearY = 1.38;
        var sb = BABYLON.MeshBuilder.CreateBox('sbody', { width: 1.82, height: 0.55, depth: L }, scene);
        sb.position.y = 0.55; sb.material = paint; part(sb);
        var sc = BABYLON.MeshBuilder.CreateBox('scab', { width: 1.56, height: 0.52, depth: 2.0 }, scene);
        sc.position.set(0, 1.06, -0.2); sc.material = trafficGlass; part(sc);
        var sr = BABYLON.MeshBuilder.CreateBox('sroof', { width: 1.6, height: 0.07, depth: 1.8 }, scene);
        sr.position.set(0, 1.35, -0.2); sr.material = paint; part(sr);
      }
      var tl = BABYLON.MeshBuilder.CreateBox('ttl', { width: 1.5, height: 0.1, depth: 0.06 }, scene);
      tl.position.set(0, 0.72, -L / 2 - 0.02); tl.material = tailMat; part(tl);
      if(glow) glow.addIncludedOnlyMesh(tl);
      var hl = BABYLON.MeshBuilder.CreateBox('thl', { width: 1.4, height: 0.09, depth: 0.06 }, scene);
      hl.position.set(0, 0.62, L / 2 + 0.02); hl.material = headMatT; part(hl);
      var hw = kind === 'van' ? 0.92 : 0.84, hl2 = L / 2 - 0.85;
      [[-hw, hl2], [hw, hl2], [-hw, -hl2], [hw, -hl2]].forEach(function(w){
        var tire = BABYLON.MeshBuilder.CreateCylinder('tt', { diameter: 0.66, height: 0.24, tessellation: 16 }, scene);
        tire.rotation.z = Math.PI / 2; tire.position.set(w[0], 0.34, w[1]); tire.material = trafficTire; part(tire);
      });
      root.setEnabled(false);
      return { root: root, active: false, hit: false, speed: 8, len: L, clearY: clearY, tailMat: tailMat, tailMats: null, wheels: null, kind: kind };
    }
    function buildEmergencyPool(){
      var kinds = ['sedan', 'sedan', 'hatch', 'sedan', 'hatch', 'van', 'sedan', 'hatch', 'sedan', 'van', 'sedan', 'hatch', 'sedan', 'van'];
      for(var i=0;i<kinds.length;i++) trafficPool.push(makeEmergencyTrafficCar(kinds[i]));
    }

    /* ================= Neon barriers (new obstacle) =================
       A low road-works barrier that stands still on the road, so it
       closes in at the player's full speed. It is lower than a car
       (one normal jump clears it with room to spare) and only appears
       once the run warms up (see the difficulty ramp in spawnTraffic). */
    var barrierPool = [];
    var barrierPostMat = stdMat('barrierPost', { color: '#1b2030', specular: '#3a4258' });
    var barrierStripeA = stdMat('barrierStripeA', { color: '#3a1404', emissive: '#fb923c' });
    barrierStripeA.emissiveColor = new BABYLON.Color3(1.25, 0.5, 0.12);
    var barrierStripeB = stdMat('barrierStripeB', { color: '#2a0418', emissive: '#f472b6' });
    barrierStripeB.emissiveColor = new BABYLON.Color3(1.15, 0.28, 0.72);
    function makeBarrier(n){
      var root = new BABYLON.TransformNode('barrier' + n, scene);
      var W = 2.05, H = 0.95;
      [-W / 2 + 0.08, W / 2 - 0.08].forEach(function(x){
        var post = BABYLON.MeshBuilder.CreateBox('bpost', { width: 0.14, height: H, depth: 0.3 }, scene);
        post.position.set(x, H / 2, 0); post.material = barrierPostMat; post.parent = root;
        shadows.addShadowCaster(post);
        var foot = BABYLON.MeshBuilder.CreateBox('bfoot', { width: 0.34, height: 0.08, depth: 0.7 }, scene);
        foot.position.set(x, 0.04, 0); foot.material = barrierPostMat; foot.parent = root;
      });
      for(var k=0;k<2;k++){
        var board = BABYLON.MeshBuilder.CreateBox('bboard', { width: W - 0.1, height: 0.22, depth: 0.12 }, scene);
        board.position.set(0, H - 0.16 - k * 0.36, 0);
        board.material = k === 0 ? barrierStripeA : barrierStripeB;
        board.parent = root;
        if(glow) glow.addIncludedOnlyMesh(board);
        if(k === 0) shadows.addShadowCaster(board);
      }
      root.setEnabled(false);
      return { root: root, active: false, hit: false, speed: 0, len: 0.5, clearY: H + 0.05, tailMat: null, tailMats: null, wheels: null, kind: 'barrier' };
    }
    for(var bpi=0;bpi<4;bpi++) barrierPool.push(makeBarrier(bpi));
    function getFreeBarrier(){
      for(var i=0;i<barrierPool.length;i++) if(!barrierPool[i].active) return barrierPool[i];
      return null;
    }

    /* ================= Battery cells (pooled) ================= */
    var cellShell = stdMat('cellShell', { color: '#39424f', specular: '#8fa3bf' });
    var cellRingMat = stdMat('cellRing', { color: '#0a2a12', emissive: '#4ade80' });
    cellRingMat.emissiveColor = new BABYLON.Color3(0.22, 0.95, 0.36);
    var cells = [];
    (function buildCells(){
      for(var i=0;i<18;i++){
        var root = new BABYLON.TransformNode('cell', scene);
        var body = BABYLON.MeshBuilder.CreateCylinder('cellBody', { diameter: 0.34, height: 0.56, tessellation: 18 }, scene);
        body.material = cellShell; body.parent = root;
        [-0.19, 0, 0.19].forEach(function(y){
          var ring = BABYLON.MeshBuilder.CreateTorus('cellRing', { diameter: 0.36, thickness: 0.045, tessellation: 18 }, scene);
          ring.rotation.x = Math.PI / 2; ring.position.y = y; ring.material = cellRingMat; ring.parent = root;
          if(glow) glow.addIncludedOnlyMesh(ring);
        });
        var cap = BABYLON.MeshBuilder.CreateCylinder('cellCap', { diameter: 0.14, height: 0.08, tessellation: 12 }, scene);
        cap.position.y = 0.32; cap.material = cellRingMat; cap.parent = root;
        root.setEnabled(false);
        cells.push({ root: root, active: false, baseY: 0.85, spin: 2 + Math.random() * 2, phase: Math.random() * 6 });
      }
    })();
    var batteries = [];
    function getFreeCell(){
      for(var i=0;i<cells.length;i++) if(!cells[i].active) return cells[i];
      return null;
    }

    /* ============ Spawning — same fairness rules as the original ============ */
    // Jump air time is 2*JUMP_VEL/JUMP_GRAVITY = 0.8s; turbo is OFF while
    // airborne, so the fastest closing speed in a jump is cruise max.
    // Same-lane cars always keep that gap, so a jump always lands clear.
    function requiredSameLaneGap(){
      var rel = Math.max(10, MAX_SPEED - 7);
      return rel * (2 * JUMP_VEL / JUMP_GRAVITY) + 7;
    }
    /* Difficulty 0 → 1 over the first ~2.5 minutes of a run (and keeps
       creeping up slowly after that, capped). It shortens the gap
       between spawns, makes two- and three-lane blocks more common and
       brings in the neon barriers. The same-lane gap above never
       shrinks, so every jump still lands clear. */
    function difficulty(){
      return Math.min(1.25, runTime / 150);
    }
    function safeSpawnZ(laneX, desiredZ){
      var gap = requiredSameLaneGap();
      var z = desiredZ, changed = true, guard = 0;
      while(changed && guard++ < 24){
        changed = false;
        for(var i=0;i<obstacles.length;i++){
          var ob = obstacles[i];
          if(Math.abs(ob.root.position.x - laneX) > 0.1) continue;
          if(Math.abs(z - ob.root.position.z) < gap){
            z = Math.max(z, ob.root.position.z + gap);
            changed = true;
          }
        }
        // Never drop a car on top of a battery row either: a cell
        // buried inside a sedan can never be collected.
        for(var j=0;j<batteries.length;j++){
          var bc = batteries[j];
          if(Math.abs(bc.root.position.x - laneX) > 0.1) continue;
          if(Math.abs(z - bc.root.position.z) < 4.2){
            z = Math.max(z, bc.root.position.z + 4.2);
            changed = true;
          }
        }
      }
      return z > 150 ? null : z;
    }
    function matchSpeedAhead(car){
      for(var i=0;i<obstacles.length;i++){
        var ob = obstacles[i];
        if(ob === car) continue;
        if(Math.abs(ob.root.position.x - car.root.position.x) > 0.1) continue;
        if(ob.root.position.z > car.root.position.z && ob.speed > car.speed) car.speed = ob.speed;
      }
    }
    function placeCar(laneIdx, z, spd){
      var car = getFreeCar();
      if(!car) return null;
      car.active = true; car.hit = false;
      car.speed = spd || (11 + Math.random() * 3.5) * (car.speedFactor || 1);
      car.baseSpeed = car.speed;
      car.root.position.set(LANE_X[laneIdx], 0, z);
      car.root.setEnabled(true);
      obstacles.push(car);
      matchSpeedAhead(car);
      return car;
    }
    /* A barrier stands still on the road while the cars drive on, so a
       car between the player and the barrier drives towards it. Only
       place one where every such car will have left the screen behind
       the player before the barrier could reach it (with margin); cars
       spawned later start beyond it and pull away. If timing ever goes
       wrong anyway, the following logic in step() makes that car brake
       and stop behind the barrier instead of driving through it. */
    function placeBarrier(laneIdx, z){
      var x = LANE_X[laneIdx];
      var v = Math.max(speed, BASE_SPEED);
      for(var i=0;i<obstacles.length;i++){
        var ob = obstacles[i];
        if(Math.abs(ob.root.position.x - x) > 0.1) continue;
        var c = ob.root.position.z;
        if(c >= z - requiredSameLaneGap() && c <= z + requiredSameLaneGap()) return null;
        if(c < z && ob.speed > 0){
          var tMeet = (z - c - 6) / ob.speed;                    // barrier reaches the car
          var tGone = (c + 13) / Math.max(1, v - ob.speed);     // car leaves behind the player
          if(tMeet < tGone * 1.4) return null;
        }
      }
      for(var j=0;j<batteries.length;j++){
        var bc = batteries[j];
        if(Math.abs(bc.root.position.x - x) < 0.1 && Math.abs(bc.root.position.z - z) < 4.5) return null;
      }
      var b = getFreeBarrier();
      if(!b) return null;
      b.active = true; b.hit = false;
      b.root.position.set(x, 0, z);
      b.root.setEnabled(true);
      obstacles.push(b);
      return b;
    }
    function spawnTraffic(){
      var d = difficulty();
      // Barrier: from ~25 s in, more often as the run goes on
      var bl = -1;
      if(d > 0.17 && Math.random() < 0.10 + d * 0.16){
        var bStart = Math.floor(Math.random() * 3);
        for(var bt=0;bt<3 && bl < 0;bt++){ if(placeBarrier((bStart + bt) % 3, 112)) bl = (bStart + bt) % 3; }
      }
      if(bl >= 0){
          // Late in a run: cars in the other two lanes level with it, so
          // the player has to commit early (switch lanes) or jump it
          if(d > 0.6 && Math.random() < 0.35){
            var o1 = (bl + 1) % 3, o2 = (bl + 2) % 3;
            var z1 = safeSpawnZ(LANE_X[o1], 110), z2 = safeSpawnZ(LANE_X[o2], 110);
            if(z1 !== null && z2 !== null && Math.abs(z1 - 110) < 4 && Math.abs(z2 - 110) < 4){
              var w1 = placeCar(o1, z1); if(w1) placeCar(o2, z2, w1.speed);
            }
          }
          return;
      }
      var laneA = Math.floor(Math.random() * 3);
      var zA = safeSpawnZ(LANE_X[laneA], 110);
      if(zA === null) return;
      var carA = placeCar(laneA, zA);
      if(!carA) return;
      var roll = Math.random();
      if(roll < 0.45 + d * 0.15){
        var laneB = (laneA + 1 + Math.floor(Math.random() * 2)) % 3;
        var zB = safeSpawnZ(LANE_X[laneB], zA);
        if(zB !== null) placeCar(laneB, zB, carA.speed);
        if(Math.random() < 0.35 + d * 0.2){
          var laneC = 3 - laneA - laneB;
          var zC = safeSpawnZ(LANE_X[laneC], zA + 18);
          if(zC !== null) placeCar(laneC, zC, carA.speed);
        }
      } else if(roll < 0.65 + d * 0.1){
        var laneD = (laneA + 1 + Math.floor(Math.random() * 2)) % 3;
        var zD = safeSpawnZ(LANE_X[laneD], zA + 14 + Math.random() * 6);
        if(zD !== null) placeCar(laneD, zD, carA.speed);
      }
    }
    function spawnBatteryRow(){
      var n = 3 + Math.floor(Math.random() * 3);
      var span = (n - 1) * 3.2;
      // Try the lanes in random order and, in each lane, slide the
      // whole row forward past any traffic already there. The old code
      // dropped the row at a fixed depth in a random lane with no
      // check at all, so cells regularly appeared INSIDE sedans —
      // visible but impossible to collect (Leonardo's report).
      var order = [0, 1, 2];
      for(var s=order.length-1;s>0;s--){
        var r = Math.floor(Math.random() * (s + 1));
        var tmp = order[s]; order[s] = order[r]; order[r] = tmp;
      }
      for(var li=0;li<3;li++){
        var x = LANE_X[order[li]];
        var z = 114, ok = false, guard = 0;
        while(!ok && guard++ < 24){
          ok = true;
          for(var i=0;i<obstacles.length;i++){
            var ob = obstacles[i];
            if(Math.abs(ob.root.position.x - x) > 0.1) continue;
            var m = ob.len / 2 + 1.8;
            if(z < ob.root.position.z + m && z + span > ob.root.position.z - m){
              z = ob.root.position.z + m + 0.1;
              ok = false;
            }
          }
        }
        if(!ok || z + span > 152) continue;
        for(var k=0;k<n;k++){
          var c = getFreeCell();
          if(!c) return;
          c.active = true;
          c.root.position.set(x, c.baseY, z + k * 3.2);
          c.root.setEnabled(true);
          batteries.push(c);
        }
        return;
      }
      // Every lane is blocked by traffic at spawn depth: skip this
      // row rather than bury cells inside a car. The battery timer
      // tries again in a few seconds.
    }
    function releaseCar(car){
      car.active = false; car.root.setEnabled(false);
      var i = obstacles.indexOf(car); if(i >= 0) obstacles.splice(i, 1);
    }
    function releaseCell(c){
      c.active = false; c.root.setEnabled(false);
      var i = batteries.indexOf(c); if(i >= 0) batteries.splice(i, 1);
    }

    /* ================= Game flow ================= */
    /* Hide / restore the wreck after the final explosion. This used to
       be hero.setEnabled(false) at death and hero.setEnabled(true) on
       restart — and the GLB body never came back: in this Babylon
       build, disabling the hero node leaves the loaded model's meshes
       (reparented under 'glbOrient') stuck out of the render list even
       after the node is re-enabled, so every run after the first death
       played with an INVISIBLE car (only its jets and lights showed —
       Leonardo's "the second part doesn't load well"). The hero node
       now stays enabled forever; the wreck is hidden with isVisible on
       exactly the parts that draw the car (body list, jets, thrusters)
       plus its two lights, and restored the same way. The per-frame
       blink in step() also honours heroDestroyed, so nothing can
       resurrect the body mid-explosion. */
    function setHeroDestroyed(d){
      heroDestroyed = d;
      var i;
      for(i=0;i<heroBody.length;i++) heroBody[i].isVisible = !d;
      for(i=0;i<rearJets.length;i++) rearJets[i].mesh.isVisible = !d;
      for(i=0;i<jetCores.length;i++) jetCores[i].isVisible = !d;
      for(i=0;i<downJets.length;i++) downJets[i].isVisible = !d;
      heroKey.intensity = d ? 0 : 9.5;
      for(i=0;i<headlightSpots.length;i++) headlightSpots[i].intensity = d ? 0 : 4.2;
    }
    function resetGame(){
      while(obstacles.length) releaseCar(obstacles[0]);
      while(batteries.length) releaseCell(batteries[0]);
      score = 0; batteryCount = 0; lives = 3; distance = 0;
      speed = BASE_SPEED; playerX = 0; targetX = 0; playerY = 0; velY = 0; grounded = true; fastFalling = false;
      laneIndex = 1; spawnTimer = 0.55; batteryTimer = 0.9;
      invincibleUntil = 0; shake = 0; thrusterBoost = 0; energySurge = 0;
      gameTime = 0; runTime = 0;
      deathTimer = 0; resetExplosion();
      turboOn = false; turboLevel = 0; holdPending = false; turboSoundStop();
      hero.position.set(0, 0, 0); hero.rotation.set(0, 0, 0);
      setHeroDestroyed(false);
      updateHUD(true);
    }
    function syncBodyState(){ document.body.classList.toggle('is-playing', state === 'playing'); }
    function refreshToggles(){
      if(toggleMusicEl){ toggleMusicEl.classList.toggle('on', musicEnabled); toggleMusicEl.setAttribute('aria-checked', musicEnabled ? 'true' : 'false'); }
      if(toggleSfxEl){ toggleSfxEl.classList.toggle('on', sfxEnabled); toggleSfxEl.setAttribute('aria-checked', sfxEnabled ? 'true' : 'false'); }
      var th = document.getElementById('toggleHaptics');
      if(th){ th.classList.toggle('on', hapticsEnabled); th.setAttribute('aria-checked', hapticsEnabled ? 'true' : 'false'); }
    }
    /* ---- Dialogs: focus goes into the card that opens, Tab stays
       inside it, and closing it returns focus where it was. --------- */
    var dialogStack = [];
    function focusables(el){
      var list = el.querySelectorAll('button:not([disabled]), summary, [href], [tabindex]:not([tabindex="-1"])');
      var out = [];
      for(var i=0;i<list.length;i++){ if(list[i].offsetParent !== null || list[i] === document.activeElement) out.push(list[i]); }
      return out;
    }
    function showDialog(el, focusEl){
      if(!el) return;
      for(var i=0;i<dialogStack.length;i++) if(dialogStack[i].el === el){ dialogStack.splice(i, 1); break; }
      dialogStack.push({ el: el, ret: document.activeElement });
      el.classList.remove('hidden');
      el.removeAttribute('aria-hidden');
      syncDialogBody();
      setTimeout(function(){
        var f = focusEl || focusables(el)[0];
        if(f && f.focus) try{ f.focus({ preventScroll: true }); }catch(e){ f.focus(); }
      }, 30);
    }
    function hideDialog(el, restore){
      if(!el) return;
      el.classList.add('hidden');
      el.setAttribute('aria-hidden', 'true');
      syncDialogBody();
      for(var i=dialogStack.length-1;i>=0;i--){
        if(dialogStack[i].el === el){
          var ret = dialogStack[i].ret; dialogStack.splice(i, 1);
          if(restore !== false && ret && ret.focus && document.contains(ret)) try{ ret.focus({ preventScroll: true }); }catch(e){}
          break;
        }
      }
    }
    // The ⚙ button hides while the pause / tutorial card is up (it sat
    // on top of the card's corner) — the card has its own buttons.
    function syncDialogBody(){
      var p = document.getElementById('pauseCard'), t = document.getElementById('tutorialCard');
      document.body.classList.toggle('dlg-open', !!((p && !p.classList.contains('hidden')) || (t && !t.classList.contains('hidden'))));
    }
    function topDialog(){
      for(var i=dialogStack.length-1;i>=0;i--) if(!dialogStack[i].el.classList.contains('hidden')) return dialogStack[i].el;
      return null;
    }
    document.addEventListener('keydown', function(e){
      if(e.key !== 'Tab') return;
      var d = topDialog(); if(!d) return;
      var f = focusables(d); if(!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if(!d.contains(document.activeElement)){ e.preventDefault(); first.focus(); return; }
      if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    }, true);
    function updateBestUI(){
      var els = document.querySelectorAll('[data-best]');
      for(var i=0;i<els.length;i++) els[i].textContent = fmtNum(bestScore);
      var wraps = document.querySelectorAll('[data-best-wrap]');
      for(var j=0;j<wraps.length;j++) wraps[j].hidden = !(bestScore > 0);
      updateLeaderUI();
    }

    /* ---- Top 10 de récords con nombre, por baterías ----------------
       Leonardo's call: the family leaderboard ranks by batteries
       collected, not metres or points (those only break ties and
       show small). Saved in localStorage under the same prefix;
       the last name used is remembered for the next run. */
    function sortTop10(list){
      return list.sort(function(a, b){
        return (b.batteries - a.batteries) || (b.score - a.score) ||
               (b.distance - a.distance) || ((a.date || 0) - (b.date || 0));
      });
    }
    function loadTop10(){
      var list = loadPref('top10', []);
      if(!Array.isArray(list)) return [];
      return sortTop10(list.filter(function(r){ return r && typeof r.name === 'string'; })).slice(0, 10);
    }
    function renderTopList(el, highlightId){
      if(!el) return;
      var list = loadTop10();
      el.innerHTML = '';
      el.hidden = !list.length;
      list.forEach(function(r, i){
        var li = document.createElement('li');
        if(highlightId && r.id === highlightId) li.className = 'me';
        var pos = document.createElement('span'); pos.className = 'pos'; pos.textContent = (i + 1) + 'º';
        var who = document.createElement('span'); who.className = 'who'; who.textContent = r.name;
        var batt = document.createElement('span'); batt.className = 'batt'; batt.textContent = '⚡ ' + r.batteries;
        var extra = document.createElement('span'); extra.className = 'extra';
        extra.textContent = fmtNum(r.score) + ' pts · ' + fmtNum(r.distance) + ' m';
        li.appendChild(pos); li.appendChild(who); li.appendChild(batt); li.appendChild(extra);
        el.appendChild(li);
      });
    }
    function updateLeaderUI(){
      var el = document.getElementById('menuLeader');
      if(!el) return;
      var list = loadTop10();
      if(list.length){
        el.textContent = '🏆 Líder del Top 10: ' + list[0].name + ' · ⚡ ' + list[0].batteries;
        el.hidden = false;
      } else el.hidden = true;
    }
    var pendingRecord = null, recordSaved = false;
    function prepareRecordSave(){
      pendingRecord = { batteries: batteryCount, score: Math.floor(score), distance: Math.floor(distance) };
      recordSaved = false;
      var saveBox = document.getElementById('recordSave');
      var msg = document.getElementById('recordMsg');
      var listEl = document.getElementById('topListOver');
      if(msg) msg.hidden = true;
      if(listEl){ listEl.hidden = true; listEl.innerHTML = ''; }
      var list = loadTop10();
      var qualifies = list.length < 10 || sortTop10(list.concat([pendingRecord]))[9] === pendingRecord;
      if(saveBox) saveBox.hidden = !qualifies;
      if(!qualifies){
        if(msg){ msg.textContent = 'No entró en el Top 10 esta vez. ¡Otra partida!'; msg.hidden = false; }
        renderTopList(listEl, null);
      }
      var nameEl = document.getElementById('recordName');
      if(nameEl) nameEl.value = loadPref('lastName', '') || '';
    }
    function saveRecord(){
      if(!pendingRecord || recordSaved) return;
      recordSaved = true;
      var nameEl = document.getElementById('recordName');
      var name = (nameEl && nameEl.value || '').trim().slice(0, 16) || 'Jugador';
      savePref('lastName', name);
      var entry = { id: Date.now() + '-' + Math.floor(Math.random() * 1e6), name: name,
                    batteries: pendingRecord.batteries, score: pendingRecord.score,
                    distance: pendingRecord.distance, date: Date.now() };
      var list = sortTop10(loadTop10().concat([entry])).slice(0, 10);
      savePref('top10', list);
      var saveBox = document.getElementById('recordSave');
      if(saveBox) saveBox.hidden = true;
      var msg = document.getElementById('recordMsg');
      var pos = list.indexOf(entry);
      if(msg){
        msg.textContent = pos >= 0
          ? '🏆 ¡Guardado! Quedaste en el puesto ' + (pos + 1) + 'º del Top 10.'
          : 'No entró en el Top 10 esta vez. ¡Otra partida!';
        msg.hidden = false;
      }
      renderTopList(document.getElementById('topListOver'), entry.id);
      updateLeaderUI();
      announce(msg ? msg.textContent : 'Récord guardado.');
    }
    (function wireRecords(){
      var btn = document.getElementById('btnRecords');
      var card = document.getElementById('recordsCard');
      if(btn && card) btn.addEventListener('click', function(){
        renderTopList(document.getElementById('topListMenu'), null);
        var empty = document.getElementById('topEmpty');
        if(empty) empty.hidden = loadTop10().length > 0;
        showDialog(card, document.getElementById('btnCloseRecords'));
      });
      var close = document.getElementById('btnCloseRecords');
      if(close && card) close.addEventListener('click', function(){ hideDialog(card); });
      var save = document.getElementById('btnSaveRecord');
      if(save) save.addEventListener('click', saveRecord);
      var nameEl = document.getElementById('recordName');
      if(nameEl) nameEl.addEventListener('keydown', function(e){
        if(e.key === 'Enter'){ e.preventDefault(); saveRecord(); }
        e.stopPropagation();
      });
    })();
    updateBestUI();

    function openPause(){
      if(state === 'paused') return;
      pausedFrom = state;
      if(state === 'playing'){
        state = 'paused';
        turboOn = false; holdPending = false; keyTurbo = false; turboSoundStop();
      }
      if(pausedScoreEl) pausedScoreEl.textContent = fmtNum(score);
      var resumeBtn = document.getElementById('btnResume');
      if(resumeBtn) resumeBtn.textContent = pausedFrom === 'playing' ? '▶  CONTINUAR' : '✕  CERRAR';
      var restartBtn = document.getElementById('btnRestartPause');
      var quitBtn = document.getElementById('btnQuitMenu');
      var inRun = pausedFrom === 'playing';
      if(restartBtn) restartBtn.hidden = !inRun;
      if(quitBtn) quitBtn.hidden = !inRun;
      var pausedLine = document.getElementById('pausedLine');
      if(pausedLine) pausedLine.hidden = !inRun;
      document.getElementById('pauseTitle').textContent = inRun ? 'PAUSA' : 'AJUSTES';
      refreshToggles();
      syncQualityUI();
      showDialog(pauseCard, resumeBtn);
      syncBodyState();
      duckMusic(true);
      if(inRun) announce('Juego en pausa. Puntuación ' + fmtNum(score) + '.');
    }
    function closePause(){
      hideDialog(pauseCard);
      var wasRun = state === 'paused';
      if(state === 'paused'){ state = 'playing'; }
      pausedFrom = null;
      syncBodyState();
      duckMusic(false);
      if(wasRun) announce('Continúa la partida.');
    }
    function togglePause(){
      if(!loadingDone) return; // nothing to pause behind the loading screen
      if(state === 'paused' || !pauseCard.classList.contains('hidden')) closePause();
      else openPause();
    }
    function quitToMenu(){
      hideDialog(pauseCard, false);
      hideDialog(overCard, false);
      turboOn = false; turboSoundStop(); holdPending = false; keyTurbo = false;
      stopMusic(); duckMusic(false);
      resetGame();
      state = 'ready'; pausedFrom = null;
      updateBestUI();
      showDialog(startCard, document.getElementById('btnStart'));
      document.body.classList.add('is-menu');
      syncBodyState();
    }
    var tutorialCard = document.getElementById('tutorialCard');
    function startGame(){
      if(!loadingDone) return; // the loading screen owns the first seconds
      // First run ever: a short "how to drive" card before the start
      if(!loadPref('tutorialDone', false) && tutorialCard){
        if(tutorialCard.classList.contains('hidden')) showDialog(tutorialCard, document.getElementById('btnTutorialOk'));
        return;
      }
      unblockMaterials(); // heal the GLB-load dirty-mechanism race before every run
      audio();
      resetGame();
      state = 'playing'; pausedFrom = null;
      document.body.classList.remove('is-menu');
      hideDialog(startCard, false);
      hideDialog(overCard, false);
      hideDialog(pauseCard, false);
      hideDialog(tutorialCard, false);
      hideDialog(document.getElementById('recordsCard'), false);
      var cv = document.getElementById('renderCanvas');
      if(cv && cv.focus) try{ cv.focus({ preventScroll: true }); }catch(e){}
      syncBodyState();
      sfx('start');
      stopMusic(); duckMusic(false); startMusic();
      announce('¡Arranca la partida! Tienes 3 vidas.');
    }
    function endGame(){
      state = 'over'; pausedFrom = null;
      syncBodyState();
      turboOn = false; turboSoundStop();
      stopMusic(); // the synthwave loop used to keep playing on the game-over card and the menu
      var final = Math.floor(score);
      var isBest = final > bestScore && final > 0;
      if(isBest){ bestScore = final; savePref('best', bestScore); }
      updateBestUI();
      document.getElementById('finalScore').textContent = fmtNum(final);
      document.getElementById('finalBatteries').textContent = batteryCount;
      document.getElementById('finalDist').innerHTML = fmtNum(distance) + '<small> m</small>';
      document.getElementById('newBest').style.display = isBest ? 'block' : 'none';
      prepareRecordSave();
      showDialog(overCard, document.getElementById('btnAgain'));
      sfx('over');
      announce('Fin de la partida. ' + fmtNum(final) + ' puntos, ' + batteryCount + ' baterías.' + (isBest ? ' ¡Nuevo récord!' : ' Récord: ' + fmtNum(bestScore) + '.'));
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
      if(lives > 0){ buzz(70); announce('¡Choque! Te ' + (lives === 1 ? 'queda 1 vida.' : 'quedan ' + lives + ' vidas.')); }
      else buzz([90, 50, 160]);
      flashEl.classList.add('on');
      setTimeout(function(){ flashEl.classList.remove('on'); }, 130);
      if(!REDUCED) shake = 0.45;
      invincibleUntil = gameTime + 1.4; // game time: pausing no longer eats the i-frames
      ob.root.position.z -= 3.5; // knock it past the player so it can't hit twice
      fireBurst(playerX, 0.8, 0.5);
      if(lives <= 0){
        // Last life: the car explodes and is destroyed. The game-over
        // card waits until the blast has played out (see 'dying' in step).
        state = 'dying'; deathTimer = 0;
        turboOn = false; holdPending = false; keyTurbo = false; turboSoundStop();
        explodeCar();
        setHeroDestroyed(true);
        syncBodyState();
      }
    }

    /* ================= Input ================= */
    document.getElementById('btnStart').addEventListener('click', startGame);
    document.getElementById('btnAgain').addEventListener('click', startGame);
    window.nhShowDialog = showDialog;
    document.getElementById('btnSettings').addEventListener('click', function(e){ e.stopPropagation(); audio(); togglePause(); });
    document.getElementById('btnResume').addEventListener('click', function(){ closePause(); });
    document.getElementById('btnRestartPause').addEventListener('click', function(){ startGame(); });
    document.getElementById('btnQuitMenu').addEventListener('click', function(){ quitToMenu(); });
    document.getElementById('btnOverMenu').addEventListener('click', function(){ quitToMenu(); });
    document.getElementById('btnTutorialOk').addEventListener('click', function(){
      savePref('tutorialDone', true);
      hideDialog(tutorialCard, false);
      startGame();
    });
    var btnHowtoTutorial = document.getElementById('btnShowTutorial');
    if(btnHowtoTutorial) btnHowtoTutorial.addEventListener('click', function(){ savePref('tutorialDone', false); showDialog(tutorialCard, document.getElementById('btnTutorialOk')); });
    toggleMusicEl.addEventListener('click', function(){
      musicEnabled = !musicEnabled; refreshToggles(); savePref('music', musicEnabled);
      // Music plays during a run; turning it on from the menu just arms it
      if(musicEnabled){ audio(); if(state === 'playing' || state === 'paused'){ startMusic(); if(state === 'paused') duckMusic(true); } }
      else { stopMusic(); }
    });
    toggleSfxEl.addEventListener('click', function(){
      sfxEnabled = !sfxEnabled; refreshToggles(); savePref('sfx', sfxEnabled);
      if(!sfxEnabled) turboSoundStop();
      else { audio(); tone(880, .08, 'sine', .08); }
    });
    var toggleHapticsEl = document.getElementById('toggleHaptics');
    if(toggleHapticsEl){
      if(!navigator.vibrate){ var hr = toggleHapticsEl.closest('.setting-row'); if(hr) hr.hidden = true; }
      toggleHapticsEl.addEventListener('click', function(){
        hapticsEnabled = !hapticsEnabled; refreshToggles(); savePref('haptics', hapticsEnabled);
        if(hapticsEnabled) buzz(30);
      });
    }
    refreshToggles();
    document.addEventListener('visibilitychange', function(){ if(document.hidden && state === 'playing') openPause(); });
    window.addEventListener('keydown', function(e){
      if(e.key === 'Escape' && tutorialCard && !tutorialCard.classList.contains('hidden')){ hideDialog(tutorialCard); e.preventDefault(); return; }
      if(e.key === 'Escape' || e.key === 'p' || e.key === 'P'){ togglePause(); e.preventDefault(); return; }
      if(e.repeat) { if(e.code === 'Space') e.preventDefault(); return; }
      audio();
      if(state === 'paused'){ return; }
      if(state !== 'playing' && (e.key === ' ' || e.key === 'Enter')){
        // Let a focused button / summary handle its own key (no double
        // start), and never start a run behind the open "Cómo jugar"
        // panel or the tutorial card.
        var tg = e.target, tag = tg && tg.tagName;
        if(tag === 'BUTTON' || tag === 'SUMMARY' || tag === 'A' || tag === 'INPUT') return;
        var howto = document.querySelector('.howto-details[open]');
        if(howto && state === 'ready'){ e.preventDefault(); return; }
        if(tutorialCard && !tutorialCard.classList.contains('hidden')){ e.preventDefault(); return; }
        if(!pauseCard.classList.contains('hidden')){ return; }
      }
      if(state === 'playing'){
        if(e.key === 'ArrowLeft' || e.key === 'a') moveLane(-1);
        else if(e.key === 'ArrowRight' || e.key === 'd') moveLane(1);
        else if(e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w'){ doJump(); e.preventDefault(); }
        else if(e.key === 'ArrowDown' || e.key === 's') doFastFall();
        else if(e.key === 'Shift' || e.key === 't') keyTurbo = true;
      } else if((e.key === ' ' || e.key === 'Enter') && state !== 'dying'){
        startGame(); e.preventDefault();
      }
    });
    window.addEventListener('keyup', function(e){
      if(e.key === 'Shift' || e.key === 't') keyTurbo = false;
    });
    window.addEventListener('blur', function(){ keyTurbo = false; holdPending = false; dragId = null; if(state === 'playing') openPause(); });

    // Swipe anywhere: sideways = one lane, up = jump, down = fast fall,
    // press-and-hold (140 ms, no swipe) = turbo.
    var dragId = null, dragStartX = 0, dragStartY = 0, dragStartT = 0;
    var swipedUp = false, swipedDown = false, laneSwiped = false;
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
        var held = performance.now() - dragStartT;
        if(Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.15) moveLane(dx > 0 ? 1 : -1);
        else if(dy < -44 && Math.abs(dy) > Math.abs(dx) * 1.15) doJump();
        else if(Math.abs(dx) < 14 && Math.abs(dy) < 14 && held < 220 && !turboOn){
          // Quick tap: left half of the screen = lane left, right half = lane right
          moveLane(x < window.innerWidth / 2 ? -1 : 1);
        }
      }
      dragId = null; holdPending = false;
    }
    window.addEventListener('pointerdown', function(e){
      audio();
      if(swipeTargetOk(e)) swipeBegin(e.clientX, e.clientY, e.pointerId);
    }, { passive: true });
    window.addEventListener('pointermove', function(e){ swipeMove(e.clientX, e.clientY, e.pointerId); }, { passive: true });
    window.addEventListener('pointerup', function(e){ swipeEnd(e.clientX, e.clientY, e.pointerId); }, { passive: true });
    window.addEventListener('pointercancel', function(e){ swipeEnd(e.clientX, e.clientY, e.pointerId); }, { passive: true });
    // Block page bounce / pinch on the game itself, but let the menu,
    // pause, tutorial and game-over cards scroll on small phones.
    window.addEventListener('touchmove', function(e){
      var t = e.target;
      if(t && t.closest && t.closest('.overlay:not(.hidden)')) return;
      if(e.cancelable) e.preventDefault();
    }, { passive: false });

    function onResize(){
      var w = window.innerWidth, h = window.innerHeight;
      var aspect = w / Math.max(1, h);
      baseFov = aspect < 0.7 ? 1.36 : 1.15;
    }
    window.addEventListener('resize', onResize);
    onResize();

    /* ================= Main loop ================= */
    var camPos = new BABYLON.Vector3(0, 3.4, -8.4);
    function step(dt, t){
      elapsed = t;
      var i, ob, c;

      if(state === 'playing'){
        gameTime += dt; runTime += dt;
        var holdMs = dragId !== null ? performance.now() - dragStartT : 0;
        // No turbo while airborne — the spawn-gap guarantee depends on it
        var wantTurbo = grounded && (keyTurbo || (holdPending && !swipedUp && !swipedDown && !laneSwiped && holdMs > 140));
        if(wantTurbo && !turboOn){ turboOn = true; turboSoundStart(); }
        if(!wantTurbo && turboOn){ turboOn = false; turboSoundStop(); }
        if(!grounded){
          if(speed > MAX_SPEED) speed = MAX_SPEED;
          else speed = Math.min(MAX_SPEED, speed + dt * 1.4);
        } else if(turboOn){
          // Smooth, powerful turbo: fast spool at first, easing into top
          // speed — no jerky jump, feels like a real surge.
          var spool = 18 + (1 - (speed - MAX_SPEED) / Math.max(1, TURBO_SPEED - MAX_SPEED)) * 30;
          speed = Math.min(TURBO_SPEED, speed + dt * spool);
        } else if(speed > MAX_SPEED){
          speed = Math.max(MAX_SPEED, speed - dt * 22);
        } else {
          // Fluid cruise acceleration: quick off the line, gentle near max
          var cruiseAccel = 2.2 + (1 - speed / MAX_SPEED) * 3.2;
          speed = Math.min(MAX_SPEED, speed + dt * cruiseAccel);
        }
        distance += speed * dt;
        score += speed * dt * 1.6;
        if(energySurge > 0){
          energySurge = Math.max(0, energySurge - dt);
          speed = Math.min(grounded ? TURBO_SPEED - 10 : MAX_SPEED, speed + dt * 28);
        }
        playerX += (targetX - playerX) * Math.min(1, dt * 15);
        if(!grounded){
          velY -= (fastFalling ? 68 : JUMP_GRAVITY) * dt;
          playerY += velY * dt;
          if(playerY <= 0){ playerY = 0; velY = 0; grounded = true; fastFalling = false; }
        }
        spawnTimer -= dt;
        if(spawnTimer <= 0){
          var dd = difficulty();
          spawnTraffic();
          spawnTimer = Math.max(0.42, 1.05 - (speed - BASE_SPEED) * 0.012 - dd * 0.3) + Math.random() * 0.35 * (1 - Math.min(1, dd) * 0.4);
        }
        batteryTimer -= dt;
        if(batteryTimer <= 0){ spawnBatteryRow(); batteryTimer = 2.4 + Math.random() * 2.6; }
        updateHUD();
      } else if(state === 'dying'){
        // The wreck: the world brakes hard to a stop around the debris
        // while the explosion plays, then the game-over card comes up.
        deathTimer += dt; gameTime += dt;
        speed = Math.max(0, speed - dt * 30);
        if(deathTimer > 1.7) endGame();
      } else {
        speed = 7;
        if(turboOn){ turboOn = false; turboSoundStop(); }
      }
      updateExplosion(dt);

      turboLevel += ((turboOn && state === 'playing' ? 1 : 0) - turboLevel) * Math.min(1, dt * 6);
      if(turboLevel < 0.002) turboLevel = 0;
      // Jet visuals follow the TURBO only. The battery surge still
      // adds speed (see energySurge in the speed block) but must not
      // flare the jets — that flare was the pickup "destello".
      var boostVis = turboLevel;
      turboBadge.classList.toggle('on', turboLevel > 0.3);
      for(i=0;i<ringMats.length;i++) BABYLON.Color3.LerpToRef(RING_CYAN, RING_RED, turboLevel, ringMats[i].emissiveColor);
      if(pipeline) pipeline.bloomWeight = 0.18 + turboLevel * 0.14;

      var moveZ = speed * dt;

      // Hero pose: hover bob, lane-change roll, jump pitch
      var hover = Math.sin(t * 2.4) * 0.045;
      hero.position.x = playerX;
      hero.position.y = playerY + hover;
      var tiltTarget = (targetX - playerX) * 0.14;
      hero.rotation.z += (tiltTarget - hero.rotation.z) * Math.min(1, dt * 8);
      hero.rotation.x = (grounded ? 0 : Math.min(0.22, Math.max(-0.22, velY * 0.02))) + turboLevel * 0.03;
      if(!grounded && velY > 1.5 && thrusterBoost < 0.55) thrusterBoost = 0.55;
      thrusterBoost = Math.max(0, thrusterBoost - dt * 1.15);
      // wheels spin with road speed
      var spin = (speed * dt) / 0.41;
      for(i=0;i<heroWheels.length;i++) heroWheels[i].rotation.x -= spin;
      // rear jets stretch with boost
      jetMatOuter.alpha = 0.12 + boostVis * 0.45;
      jetMatInner.alpha = boostVis * 0.95;
      for(i=0;i<rearJets.length;i++){
        var rj = rearJets[i];
        var rLen = 0.34 + boostVis * 2.6 + Math.sin(t * 49 + i * 2.1) * 0.07 * (1 + boostVis * 2.5);
        if(rLen < 0.12) rLen = 0.12;
        rj.mesh.scaling.set(1 + boostVis * 0.6, rLen, 1 + boostVis * 0.6);
        rj.mesh.position.z = rj.baseZ - rLen / 2 + 0.5;
      }
      // jump thrusters fire downward while boosting off the ground
      thrustMat.alpha = thrusterBoost * 0.85;
      for(i=0;i<downJets.length;i++){
        var dj = downJets[i];
        var dLen = 0.25 + thrusterBoost * 1.5;
        dj.scaling.set(1, dLen, 1);
        dj.position.y = 0.12 - dLen / 2;
      }
      exhaust.emitRate = state === 'playing' && turboOn ? 240 : 0;
      // invincibility blink (never resurrects the destroyed wreck)
      var blink = state === 'playing' && gameTime < invincibleUntil && Math.floor(gameTime * 10) % 2 === 0;
      for(i=0;i<heroBody.length;i++) heroBody[i].isVisible = !blink && !heroDestroyed;

      // World scroll (player stays at z=0; the world streams past)
      for(i=0;i<dashes.length;i++){
        dashes[i].position.z -= moveZ;
        if(dashes[i].position.z < -16) dashes[i].position.z += 135;
      }
      for(i=0;i<buildings.length;i++){
        buildings[i].position.z -= moveZ;
        if(buildings[i].position.z < -26) buildings[i].position.z += 185;
      }
      for(i=0;i<signs.length;i++){
        signs[i].position.z -= moveZ;
        if(signs[i].position.z < -16) signs[i].position.z += 170;
      }
      for(i=0;i<lamps.length;i++){
        lamps[i].position.z -= moveZ;
        if(lamps[i].position.z < -16) lamps[i].position.z += 176;
      }
      if(desertOn) desertScroll(moveZ);
      if(coastOn) coastScroll(moveZ, dt);
      for(i=0;i<rings.length;i++){
        rings[i].position.z -= moveZ;
        var rz = rings[i].position.z;
        // Fade the arch down as it closes on the camera so the nearest
        // one never blooms into a white wall filling the frame, then
        // keep fading it out as it passes behind the camera.
        var ringAlpha = 1;
        if(rz < 3) ringAlpha = Math.max(0.45, Math.min(1, 0.45 + (rz + 2) / 5 * 0.55));
        if(rz < -2) ringAlpha = Math.max(0, Math.min(ringAlpha, (rz + 9.4) / 6));
        ringMats[i].alpha = ringAlpha;
        if(rz < -9.4) rings[i].position.z += 168;
      }
      var showStreaks = state === 'playing' && speed > 38;
      for(i=0;i<streaks.length;i++){
        var st = streaks[i];
        st.setEnabled(showStreaks);
        if(showStreaks){
          st.position.z -= speed * 2.25 * dt;
          if(st.position.z < -12){ st.position.z += 150; st.position.x = (Math.random() * 15 - 7.5); if(Math.abs(st.position.x) < 2.2) st.position.x += st.position.x < 0 ? -2.4 : 2.4; }
        }
      }

      // Traffic: same-lane following. A car that closes on a slower car
      // in its lane brakes to its speed (and gets back to its own pace
      // once the road ahead is clear) — cars never drive into each other.
      if(state === 'playing'){
        for(i=0;i<obstacles.length;i++){
          ob = obstacles[i];
          if(ob.kind === 'barrier') continue;
          var ahead = null, aheadGap = Infinity;
          for(var ai=0;ai<obstacles.length;ai++){
            var oa = obstacles[ai];
            if(oa === ob) continue;
            if(Math.abs(oa.root.position.x - ob.root.position.x) > 0.1) continue;
            var g = oa.root.position.z - ob.root.position.z;
            if(g > 0 && g < aheadGap){ aheadGap = g; ahead = oa; }
          }
          var base = ob.baseSpeed || ob.speed;
          ob.following = false;
          if(ahead){
            var minGap = (ahead.len + ob.len) / 2 + 1.2;
            var isWall = ahead.kind === 'barrier' || ahead.speed < 1;
            if(aheadGap < minGap + (isWall ? 16 : 6) && ob.speed >= ahead.speed){
              ob.speed = Math.max(ahead.speed, ob.speed - dt * (isWall ? 14 : 6));
              ob.following = true;
            } else if(aheadGap > minGap + 10 && ob.speed < base){
              ob.speed = Math.min(base, ob.speed + dt * 2);
            }
            if(aheadGap < minGap){ ob.root.position.z = ahead.root.position.z - minGap; ob.speed = Math.min(ob.speed, ahead.speed); }
          } else if(ob.speed < base){
            ob.speed = Math.min(base, ob.speed + dt * 2);
          }
        }
      }
      for(i=obstacles.length-1;i>=0;i--){
        ob = obstacles[i];
        ob.root.position.z -= state === 'playing' ? (speed - ob.speed) * dt : moveZ;
        if(ob.root.position.z < -13){ releaseCar(ob); continue; }
        var braking = state === 'playing' && (ob.following || (Math.abs(ob.root.position.x - playerX) < 1.3 && ob.root.position.z > 1.5 && ob.root.position.z < 18));
        if(ob.tailMat) ob.tailMat.emissiveColor.set(braking ? 1.7 : 1.05, 0.12, 0.15);
        if(ob.tailMats) for(var ti=0;ti<ob.tailMats.length;ti++) ob.tailMats[ti].emissiveIntensity = braking ? 2.1 : 1.15;
        if(ob.wheels){
          var wspin = ((state === 'playing' ? ob.speed : speed) * dt) / 0.38;
          for(var wi=0;wi<ob.wheels.length;wi++) ob.wheels[wi].rotation.x -= wspin;
        }
        if(state === 'playing' && !ob.hit){
          var dz = ob.root.position.z;
          var dzMax = ob.len / 2 + 1.05;
          if(Math.abs(dz) < dzMax && Math.abs(ob.root.position.x - playerX) < 1.25){
            if(playerY <= ob.clearY && gameTime >= invincibleUntil) onHit(ob);
          }
        }
      }

      // Battery cells
      for(i=batteries.length-1;i>=0;i--){
        c = batteries[i];
        c.root.position.z -= moveZ;
        // Cells stream at full scroll speed but traffic drives slower,
        // so a cell coming up behind a car in its own lane would drift
        // INTO the car and sit there uncollectable. Trail it behind
        // the car's rear bumper instead, the way traffic queues, until
        // the car has passed and the cell is free to be collected.
        for(var bj=0;bj<obstacles.length;bj++){
          var bo = obstacles[bj];
          if(Math.abs(bo.root.position.x - c.root.position.x) > 0.1) continue;
          var bmin = bo.root.position.z + bo.len / 2 + 1.3;
          if(c.root.position.z > bo.root.position.z && c.root.position.z < bmin) c.root.position.z = bmin;
        }
        c.root.rotation.y += dt * c.spin;
        c.root.position.y = c.baseY + Math.sin(t * 3 + c.phase) * 0.09;
        if(c.root.position.z < -12){ releaseCell(c); continue; }
        if(state === 'playing'){
          var cdz = c.root.position.z, cdx = c.root.position.x - playerX;
          var cdy = c.root.position.y - (playerY + 0.45);
          if(Math.abs(cdz) < 0.95 && cdx * cdx + cdy * cdy < 1.2){
            // Pickup is SOUND ONLY (Leonardo's call): no particle burst,
            // no thruster flare, no flash of any kind when a cell is
            // collected — just the chime, the points and the quiet
            // speed surge below. fireBurst still exists for crashes.
            releaseCell(c);
            batteryCount++; score += 75;
            energySurge = 0.85;
            sfx('battery');
            buzz(15);
            updateHUD();
          }
        }
      }

      // Camera: lagged chase + hit shake + turbo shudder and FOV kick
      var camX = playerX * 0.45, camY = 3.4 + playerY * 0.35;
      camPos.x += (camX - camPos.x) * Math.min(1, dt * 5);
      camPos.y += (camY - camPos.y) * Math.min(1, dt * 5);
      var shX = 0, shY = 0;
      if(shake > 0){
        shake -= dt;
        shX = (Math.random() - 0.5) * shake * 0.5;
        shY = (Math.random() - 0.5) * shake * 0.4;
      }
      camera.position.set(camPos.x + shX, camPos.y + shY, -8.4);
      if(turboLevel > 0.05 && !REDUCED){
        camera.position.x += (Math.random() - 0.5) * 0.035 * turboLevel;
        camera.position.y += (Math.random() - 0.5) * 0.028 * turboLevel;
      }
      camera.setTarget(new BABYLON.Vector3(playerX * 0.7, 1.1 + playerY * 0.3, 10));
      camera.fov = baseFov + turboLevel * 0.30 + Math.max(0, (speed - MAX_SPEED)) / (TURBO_SPEED - MAX_SPEED) * 0.06;
    }

    /* Adaptive resolution — REWORKED for sharpness at speed: the old
       scaler dropped resolution aggressively and stayed low, which is
       exactly why the game looked blurry when going fast. Now it only
       steps down when truly needed (<42 fps sustained), in tiny 0.08
       steps, never below 1.22 (≈82% of native — still crisp), checks
       every 1.1 s, and climbs back to full native resolution fast as
       soon as fps recovers. On a Pro Max it should never step down. */
    /* Adaptive resolution v2: measured over 1 s windows. Below 45 fps
       the render scale steps down (0.1 per window) until the preset's
       floor; above 57 fps for two windows in a row it climbs back to
       native. In Auto, three slow windows in a row at the floor drop
       one whole preset (Alta → Media → Baja) — that frees far more GPU
       time than resolution alone (shadows, MSAA, glow). */
    function adaptScale(dt){
      if(SOFTWARE_GL) return; // software path already runs at a fixed lean scale
      if(state !== 'playing' && state !== 'ready') return;
      scaleTimer += dt; scaleFrames++;
      if(scaleTimer < 1.0) return;
      var fps = scaleFrames / scaleTimer;
      scaleTimer = 0; scaleFrames = 0;
      var q = QUALITY[qualityActive];
      var native = 1 / dprCap;
      if(fps < 45){
        fastWindows = 0;
        if(scaleLevel < q.maxScale - 0.001){
          scaleLevel = Math.min(q.maxScale, scaleLevel + 0.1);
          engine.setHardwareScalingLevel(scaleLevel);
          slowWindows = 0;
        } else if(fps < 40 && qualityChoice === 'auto'){
          slowWindows++;
          var idx = QUALITY_ORDER.indexOf(qualityActive);
          if(slowWindows >= 3 && idx > 0){ applyQuality(QUALITY_ORDER[idx - 1]); }
        }
      } else if(fps > 57){
        slowWindows = 0;
        fastWindows++;
        if(fastWindows >= 2 && scaleLevel > native + 0.001){
          scaleLevel = Math.max(native, scaleLevel - 0.1);
          engine.setHardwareScalingLevel(scaleLevel);
          fastWindows = 0;
        }
      } else { slowWindows = 0; fastWindows = 0; }
    }

    applyQuality(qualityActive);
    // Read-only state for automated tests: only with ?debug=1 in the URL
    if(/[?&]debug=1\b/.test(location.search)){
      window.__nh = {
        get state(){ return state; }, get lane(){ return laneIndex; }, get lives(){ return lives; },
        get score(){ return score; }, get best(){ return bestScore; }, get speed(){ return speed; },
        get obstacles(){ return obstacles.map(function(o){ return { kind: o.kind, x: o.root.position.x, z: +o.root.position.z.toFixed(2), speed: +o.speed.toFixed(2) }; }); },
        get quality(){ return { choice: qualityChoice, active: qualityActive, scale: scaleLevel, software: SOFTWARE_GL }; },
        get musicOn(){ return musicOn; }, get gameTime(){ return gameTime; }, get invincibleUntil(){ return invincibleUntil; },
        get fps(){ return engine.getFps(); }, get scene(){ return scene; }, get track(){ return currentTrack; }, get coast(){ return { built: coastBuilt, on: coastOn, nodes: coastNodes.length, posts: coastPostRow ? coastPostRow.thinInstanceCount : 0, bollards: coastBollardRow ? coastBollardRow.thinInstanceCount : 0, shimmer: shimmerNode ? shimmerNode.isEnabled() : false }; }, get desert(){ var n = 0; for(var di = 0; di < desertRows.length; di++) n += desertRows[di].count || 0; return { built: desertBuilt, on: desertOn, rows: desertRows.length, instances: n, nodes: desertNodes.length, props: desertPropLevel() }; }, setTrack: function(k){ applyTrack(k); }, get pool(){ return trafficPool.length; },
        get poolKinds(){ var c = {}; trafficPool.forEach(function(car){ c[car.kind] = (c[car.kind] || 0) + 1; }); return c; },
        get top10(){ return loadTop10(); },
        setRunTime: function(t){ runTime = t; }
      };
    }
    engine.runRenderLoop(function(){
      if(document.hidden) return;
      if(state === 'paused'){ scene.render(); return; }
      var dt = Math.min(0.05, engine.getDeltaTime() / 1000);
      adaptScale(dt);
      try{ step(dt, performance.now() / 1000); }catch(err){ showErr(err.message || String(err)); }
      try{ scene.render(); }catch(err){ showErr(err.message || String(err)); }
    });
    window.addEventListener('resize', function(){ engine.resize(); });
    updateHUD();
    bootReady = true; // engine + scene are live: the loading screen may finish
    }
    /* ---- Resilient boot ------------------------------------------------
       Reported failure (first open on the phone): black screen for a few
       seconds, then "undefined is not a constructor (evaluating
       'new BABYLON.Engine(...)')", yet the game played fine afterwards.
       Cause: the 8.6 MB babylon.js did not finish loading/executing on
       that first download, while the smaller babylon-loaders.js did —
       and the loaders bundle creates a partial BABYLON namespace with
       NO Engine in it. The old guard only tested `typeof BABYLON`, so
       it passed and the constructor call exploded. Fix: require
       BABYLON.Engine itself, wait briefly for it, and if it is still
       missing reload both engine scripts (cache-busted) up to 3 times
       before showing any error. */
    var bootStarted = false;
    function babylonReady(){
      return typeof BABYLON !== 'undefined' && typeof BABYLON.Engine === 'function' && typeof BABYLON.Scene === 'function';
    }
    function loadBabylonScript(src){
      return new Promise(function(resolve){
        var s = document.createElement('script');
        s.src = src; s.async = false;
        s.onload = function(){ resolve(true); };
        s.onerror = function(){ resolve(false); };
        document.body.appendChild(s);
      });
    }
    function tryBoot(attempt){
      if(bootStarted) return;
      if(babylonReady()){ bootStarted = true; try{ boot(); }catch(err){ showErr(err && err.message || String(err)); bootReady = true; } return; }
      if(attempt >= 3){
        showErr('El motor 3D no terminó de cargar. Revisa tu conexión y vuelve a abrir el juego.');
        bootReady = true;
        return;
      }
      if(loadStatusEl) loadStatusEl.textContent = 'Reintentando cargar el motor 3D…';
      var bust = '?retry=' + (attempt + 1);
      loadBabylonScript('assets/vendor/babylon.custom.min.js' + bust).then(function(){
        setTimeout(function(){ tryBoot(attempt + 1); }, 60);
      });
    }
    var bootPolls = 0;
    function scheduleBoot(){
      if(babylonReady()){ tryBoot(0); return; }
      bootPolls++;
      if(bootPolls < 20){ setTimeout(scheduleBoot, 150); return; }
      tryBoot(0);
    }
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(scheduleBoot, 10); });
    else setTimeout(scheduleBoot, 10);
    })();
    