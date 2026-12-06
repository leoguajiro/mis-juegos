
    (function(){
    "use strict";
    var errBox = document.getElementById('err');
    function showErr(msg){ errBox.style.display='block'; errBox.textContent = 'Something glitched: ' + msg; }
    window.addEventListener('error', function(e){ showErr(e.message || 'unknown error'); });
    window.addEventListener('unhandledrejection', function(e){ showErr(String(e.reason)); });
    var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    var musicEnabled = true, sfxEnabled = true;
    var musicGain = null, sfxGain = null;
    function ensureGains(){
      if(!AC) return;
      if(!musicGain){ try{ musicGain = AC.createGain(); musicGain.gain.value = 0.16; musicGain.connect(AC.destination); }catch(e){} }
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

    /* ============ Babylon engine & scene (booted right after first paint,
       so the menu and HUD are interactive while the engine warms up) ====== */
    function boot(){
    if(typeof BABYLON === 'undefined' || typeof BABYLON.Engine !== 'function'){ showErr('Babylon.js failed to load.'); bootReady = true; return; }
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
    var dprCap = Math.min(window.devicePixelRatio || 1, 2);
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
    if(SOFTWARE_GL) engine.setHardwareScalingLevel(2.2);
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
        if(BABYLON.EquirectangularCubeTexture){
          var env = new BABYLON.EquirectangularCubeTexture(url, scene, 512);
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
    var shadows = new BABYLON.ShadowGenerator(2048, moon);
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
    var skyMatRef = null;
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
      skyMatRef = sm;
    })();

    /* Ground far plane */
    var farGroundMatRef = stdMat('farGroundMat', { color: '#05070f', specular: '#0a1030' });
    var farGround = BABYLON.MeshBuilder.CreateGround('farGround', { width: 500, height: 500 }, scene);
    farGround.position.y = -0.05; farGround.position.z = 90;
    farGround.material = farGroundMatRef;
    farGround.receiveShadows = true;
    var roadMatRef = null, shoulderMatRef = null, edgeMatLRef = null, edgeMatRRef = null;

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

    /* Desert scenery — only visible on the Desierto track. Where the
       other tracks have the city — towers, neon signs, street lamps —
       the desert has smooth sand dunes rolling on both sides of the
       road, flat-topped mesas on the horizon, saguaro cacti and rocks
       scattered along the shoulders. Everything is plain matte
       geometry: no emissive, no glow layer, so the desert reads as a
       real place instead of a recoloured city. The set scrolls and
       recycles with the same spans as the city set, so switching to
       the desert mid-run always finds it already laid out, and
       applyTrack enables/disables the two sets as one swap. */
    var duneMat = stdMat('dune', { color: '#cf9250', specular: '#8a5a26' });
    duneMat.specularPower = 8;
    var duneMat2 = stdMat('dune2', { color: '#bd7f3e', specular: '#7a4c20' });
    duneMat2.specularPower = 8;
    var mesaMat = stdMat('mesa', { color: '#9c5636', specular: '#5f3018' });
    mesaMat.specularPower = 6;
    var mesaBaseMat = stdMat('mesaBase', { color: '#b3814c', specular: '#6e4a24' });
    mesaBaseMat.specularPower = 6;
    var mesaCapMat = stdMat('mesaCap', { color: '#7e4226', specular: '#4a2412' });
    mesaCapMat.specularPower = 6;
    var cactusMat = stdMat('cactus', { color: '#3f7d3c', specular: '#2c5a2a' });
    cactusMat.specularPower = 18;
    var rockMat = stdMat('desertRock', { color: '#7d6a55', specular: '#4a3d2f' });
    rockMat.specularPower = 10;
    var dunes = [], mesas = [], desertNear = [];
    (function buildDesert(){
      // Rolling dunes on both sides, in the towers' positions
      for(var i=0;i<16;i++){
        var side = i % 2 === 0 ? -1 : 1;
        var hw = 8 + Math.random() * 9;
        var d = BABYLON.MeshBuilder.CreateSphere('dune', { diameter: 1, segments: 14 }, scene);
        d.scaling.set(hw * 2, 2.6 + Math.random() * 4.2, 11 + Math.random() * 10);
        d.position.set(side * (10 + hw + Math.random() * 9), -0.7, -24 + Math.floor(i / 2) * 22 + Math.random() * 5);
        d.material = i % 3 === 0 ? duneMat2 : duneMat;
        d.isPickable = false; d.setEnabled(false);
        dunes.push(d);
      }
      // Distant rock formations on the horizon (the mega-towers' slot).
      // NOT plain cones: each one is stacked rock layers — a sandy talus
      // base, a red cliff band and, on the flat-topped ones, a darker
      // caprock slab — and every layer's wall is pushed in and out with
      // sine waves around its circumference (same seed per mesa, so the
      // strata roughly line up) while the rim wobbles up and down. The
      // silhouette comes out irregular, like a real desert butte,
      // instead of a perfect geometric figure.
      function jitterRock(mesh, seed, amp, rimAmp){
        var pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
        var idx = mesh.getIndices();
        if(!pos || !idx) return;
        var maxY = -Infinity, k;
        for(k=1;k<pos.length;k+=3) if(pos[k] > maxY) maxY = pos[k];
        for(k=0;k<pos.length;k+=3){
          var vx = pos[k], vy = pos[k+1], vz = pos[k+2];
          var vr = Math.sqrt(vx * vx + vz * vz);
          if(vr > 0.05){
            var va = Math.atan2(vz, vx);
            var vn = Math.sin(va * 3 + seed) * 0.55 + Math.sin(va * 5 + seed * 1.7) * 0.3 + Math.sin(va * 9 + seed * 2.9) * 0.15;
            var vf = 1 + vn * amp;
            pos[k] = vx * vf; pos[k+2] = vz * vf;
            if(rimAmp && vy > maxY - 0.01) pos[k+1] = vy + (Math.sin(va * 4 + seed * 1.3) * 0.6 + Math.sin(va * 7 + seed * 2.1) * 0.4) * rimAmp;
          }
        }
        var normals = [];
        BABYLON.VertexData.ComputeNormals(pos, idx, normals);
        mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos, false);
        mesh.updateVerticesData(BABYLON.VertexBuffer.NormalKind, normals, false);
      }
      function rockLayer(name, dTop, dBot, h, mat, seed, amp, rimAmp){
        var m = BABYLON.MeshBuilder.CreateCylinder(name, { diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: 26, heightSegments: 3 }, scene);
        jitterRock(m, seed, amp, rimAmp);
        m.material = mat; m.isPickable = false;
        return m;
      }
      function makeMesa(){
        var grp = new BABYLON.TransformNode('mesa', scene);
        var seed = Math.random() * 20;
        var totalH = 12 + Math.random() * 13;
        var rb = 14 + Math.random() * 7; // base radius
        var peak = Math.random() < 0.45; // some end in a rocky point, the rest keep a flat top
        var baseH = totalH * 0.42, cliffH = totalH * 0.58;
        var base = rockLayer('mesaBase', rb * 1.5, rb * 2.1, baseH, mesaBaseMat, seed, 0.13, 0);
        base.position.y = baseH / 2; base.parent = grp;
        var cliff = rockLayer('mesaCliff', peak ? rb * 0.4 : rb * 1.02, rb * 1.45, cliffH, mesaMat, seed + 0.7, 0.15, peak ? 0.9 : 0.55);
        cliff.position.y = baseH + cliffH / 2 - baseH * 0.18; cliff.parent = grp;
        if(!peak){
          var capH = totalH * 0.13;
          var cap = rockLayer('mesaCap', rb * 0.98, rb * 1.1, capH, mesaCapMat, seed + 1.4, 0.12, 0.5);
          cap.position.y = baseH + cliffH - baseH * 0.18 + capH / 2 - 0.25; cap.parent = grp;
        }
        grp.rotation.y = Math.random() * Math.PI * 2;
        return grp;
      }
      for(var j=0;j<6;j++){
        var side2 = j % 2 === 0 ? -1 : 1;
        var mesa = makeMesa();
        mesa.position.set(side2 * (52 + Math.random() * 20), -0.6, -14 + j * 30);
        mesa.setEnabled(false);
        mesas.push(mesa);
      }
      // Saguaro cacti: a trunk plus zero, one or two raised arms
      function makeCactus(){
        var grp = new BABYLON.TransformNode('cactus', scene);
        var h = 2.1 + Math.random() * 1.3;
        var trunk = BABYLON.MeshBuilder.CreateCylinder('ctrunk', { diameterTop: 0.34, diameterBottom: 0.42, height: h, tessellation: 10 }, scene);
        trunk.position.y = h / 2; trunk.material = cactusMat; trunk.parent = grp;
        [-1, 1].forEach(function(sd){
          if(Math.random() < 0.18) return; // some cacti keep just one arm
          var ay = h * (0.45 + Math.random() * 0.2);
          var ah = 0.7 + Math.random() * 0.6;
          var armH = BABYLON.MeshBuilder.CreateCylinder('carmH', { diameter: 0.24, height: 0.55, tessellation: 8 }, scene);
          armH.rotation.z = Math.PI / 2; armH.position.set(sd * 0.42, ay, 0); armH.material = cactusMat; armH.parent = grp;
          var armV = BABYLON.MeshBuilder.CreateCylinder('carmV', { diameterTop: 0.2, diameterBottom: 0.24, height: ah, tessellation: 8 }, scene);
          armV.position.set(sd * 0.68, ay + ah / 2, 0); armV.material = cactusMat; armV.parent = grp;
        });
        return grp;
      }
      for(var cix=0;cix<12;cix++){
        var cside = cix % 2 === 0 ? -1 : 1;
        var cg = makeCactus();
        cg.position.set(cside * (7.6 + Math.random() * 5.5), 0, -14 + cix * 14 + Math.random() * 6);
        cg.rotation.y = Math.random() * Math.PI * 2;
        cg.setEnabled(false);
        desertNear.push(cg);
      }
      // Scattered rocks along the shoulders
      for(var rix=0;rix<10;rix++){
        var rside = rix % 2 === 0 ? 1 : -1;
        var rock = BABYLON.MeshBuilder.CreateIcoSphere('desertRock', { radius: 0.45 + Math.random() * 0.75, subdivisions: 1 }, scene);
        rock.scaling.y = 0.55 + Math.random() * 0.3;
        rock.position.set(rside * (6.8 + Math.random() * 6), 0.1, -10 + rix * 17 + Math.random() * 7);
        rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        rock.material = rockMat; rock.isPickable = false; rock.setEnabled(false);
        desertNear.push(rock);
      }
    })();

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
      BABYLON.SceneLoader.LoadAssetContainerAsync('assets/models/', 'superdeportivo_blanco.glb', scene).then(function(container){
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
    var TRACK_LABELS = { neon: 'Ciudad Neón · Noche', desert: 'Desierto · Atardecer', coast: 'Costa Azul · Día' };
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
        signScale: 1.6, lamp: [1.15, 0.88, 0.48], streak: [0.35, 0.6, 0.72]
      },
      desert: {
        clear: '#1c0d12', fog: '#4a2118', fogDensity: 0.0031, exposure: 1.08, env: 0.72,
        hemiDiff: '#f2b28c', hemiGround: '#4a2a12', hemiInt: 1.08,
        moonDiff: '#ffb27a', moonInt: 1.5,
        fillL: '#ff9a3c', fillLInt: 4.0, fillR: '#ff5a3c', fillRInt: 3.8,
        far: '#6e3f1a', roadTint: '#d8c2ae', shoulder: '#8a5a26',
        edgeL: '#e8c96a', edgeLScale: 0.22, edgeLDiff: '#7d5f36', edgeR: '#f2ead8', edgeRScale: 0.22, edgeRDiff: '#7d5f36',
        dash: '#f5eedd', dashScale: 0.34, ring: [0.55, 0.34, 0.15],
        bldgDiff: [0.5, 0.36, 0.26], bldgEm: [0.34, 0.26, 0.2],
        signScale: 1.2, lamp: [1.2, 0.75, 0.35], streak: [0.8, 0.5, 0.25]
      },
      coast: {
        clear: '#0d3a5c', fog: '#9fd4ee', fogDensity: 0.0021, exposure: 1.06, env: 0.92,
        hemiDiff: '#cfeaff', hemiGround: '#2e6e5a', hemiInt: 1.38,
        moonDiff: '#fff3d6', moonInt: 1.72,
        fillL: '#7cc4ee', fillLInt: 3.0, fillR: '#ffd9a0', fillRInt: 2.8,
        far: '#1f6e52', roadTint: '#e8f0f2', shoulder: '#3f8a68',
        edgeL: '#ffffff', edgeLScale: 0.55, edgeLDiff: '#062a33', edgeR: '#ff7a59', edgeRScale: 0.5, edgeRDiff: '#33062a',
        dash: '#ffffff', dashScale: 0.5, ring: [0.1, 0.55, 0.75],
        bldgDiff: [0.75, 0.8, 0.88], bldgEm: [0.16, 0.16, 0.18],
        signScale: 0.7, lamp: [0.9, 0.85, 0.7], streak: [0.6, 0.8, 0.9]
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
      scene.fogDensity = th.fogDensity;
      scene.environmentIntensity = th.env;
      if(scene.imageProcessingConfiguration) scene.imageProcessingConfiguration.exposure = th.exposure;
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
      var isDesert = key === 'desert';
      for(var bq=0;bq<buildings.length;bq++) buildings[bq].setEnabled(!isDesert);
      for(var sq=0;sq<signs.length;sq++) signs[sq].setEnabled(!isDesert);
      for(var lq=0;lq<lamps.length;lq++) lamps[lq].setEnabled(!isDesert);
      for(var dq=0;dq<dunes.length;dq++) dunes[dq].setEnabled(isDesert);
      for(var mq=0;mq<mesas.length;mq++) mesas[mq].setEnabled(isDesert);
      for(var nq=0;nq<desertNear.length;nq++) desertNear[nq].setEnabled(isDesert);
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
      var isBlack = hex.toLowerCase() === '#17181c';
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
          btn.addEventListener('click', function(){ applyTrack(btn.getAttribute('data-track')); });
        })(tb[i]);
      }
      var cb = document.querySelectorAll('.color-opt');
      for(var j=0;j<cb.length;j++){
        (function(btn){
          btn.addEventListener('click', function(){ applyCarColor(btn.getAttribute('data-color'), btn.getAttribute('data-color-label')); });
        })(cb[j]);
      }
      syncPickerUI();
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
      for(var i=0;i<trafficPool.length;i++) if(!trafficPool[i].active) return trafficPool[i];
      return null;
    }
    function makeSedanTraffic(container, idx){
      var root = new BABYLON.TransformNode('traffic', scene);
      var inst = container.instantiateModelsToScene(function(n){ return 'tsedan' + idx + '_' + n; }, true);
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
    var SEDAN_FILES = ['sedan_amarillo.glb', 'sedan_azul.glb', 'sedan_gris.glb', 'sedan_rojo.glb'];
    var sedanTemplates = [], sedanLoadsDone = 0;
    function sedanSettled(){
      sedanLoadsDone++;
      if(sedanLoadsDone < SEDAN_FILES.length) return;
      if(sedanTemplates.length){
        // 14 pool cars, colours rotating so early spawns already mix
        for(var n=0;n<14;n++) trafficPool.push(makeSedanTraffic(sedanTemplates[n % sedanTemplates.length], n));
      } else {
        buildEmergencyPool();
      }
    }
    if(BABYLON.SceneLoader && BABYLON.SceneLoader.LoadAssetContainerAsync){
      SEDAN_FILES.forEach(function(f){
        BABYLON.SceneLoader.LoadAssetContainerAsync('assets/models/', f, scene).then(function(container){
          sedanTemplates.push(container);
          sedanSettled();
        }, function(){ sedanSettled(); });
      });
    } else {
      setTimeout(buildEmergencyPool, 0);
    }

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
      car.speed = spd || (11 + Math.random() * 3.5);
      car.root.position.set(LANE_X[laneIdx], 0, z);
      car.root.setEnabled(true);
      obstacles.push(car);
      matchSpeedAhead(car);
      return car;
    }
    function spawnTraffic(){
      var laneA = Math.floor(Math.random() * 3);
      var zA = safeSpawnZ(LANE_X[laneA], 110);
      if(zA === null) return;
      var carA = placeCar(laneA, zA);
      if(!carA) return;
      var roll = Math.random();
      if(roll < 0.45){
        var laneB = (laneA + 1 + Math.floor(Math.random() * 2)) % 3;
        var zB = safeSpawnZ(LANE_X[laneB], zA);
        if(zB !== null) placeCar(laneB, zB, carA.speed);
        if(Math.random() < 0.35){
          var laneC = 3 - laneA - laneB;
          var zC = safeSpawnZ(LANE_X[laneC], zA + 18);
          if(zC !== null) placeCar(laneC, zC, carA.speed);
        }
      } else if(roll < 0.65){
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
      deathTimer = 0; resetExplosion();
      turboOn = false; turboLevel = 0; holdPending = false; turboSoundStop();
      hero.position.set(0, 0, 0); hero.rotation.set(0, 0, 0);
      setHeroDestroyed(false);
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
      document.body.classList.add('is-menu');
      syncBodyState();
    }
    function startGame(){
      if(!loadingDone) return; // the loading screen owns the first seconds
      unblockMaterials(); // heal the GLB-load dirty-mechanism race before every run
      audio();
      resetGame();
      state = 'playing'; pausedFrom = null;
      document.body.classList.remove('is-menu');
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
        setHeroDestroyed(true);
        syncBodyState();
      }
    }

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
        if(Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.15) moveLane(dx > 0 ? 1 : -1);
        else if(dy < -44 && Math.abs(dy) > Math.abs(dx) * 1.15) doJump();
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
    window.addEventListener('touchmove', function(e){ if(e.cancelable) e.preventDefault(); }, { passive: false });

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
        if(spawnTimer <= 0){ spawnTraffic(); spawnTimer = Math.max(0.55, 1.05 - (speed - BASE_SPEED) * 0.012) + Math.random() * 0.35; }
        batteryTimer -= dt;
        if(batteryTimer <= 0){ spawnBatteryRow(); batteryTimer = 2.4 + Math.random() * 2.6; }
        updateHUD();
      } else if(state === 'dying'){
        // The wreck: the world brakes hard to a stop around the debris
        // while the explosion plays, then the game-over card comes up.
        deathTimer += dt;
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
      var blink = state === 'playing' && t < invincibleUntil && Math.floor(t * 10) % 2 === 0;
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
      // Desert set scrolls too (hidden on the other tracks) so it is
      // always laid out along the road when the player switches to it
      for(i=0;i<dunes.length;i++){
        dunes[i].position.z -= moveZ;
        if(dunes[i].position.z < -34) dunes[i].position.z += 185;
      }
      for(i=0;i<mesas.length;i++){
        mesas[i].position.z -= moveZ;
        if(mesas[i].position.z < -30) mesas[i].position.z += 185;
      }
      for(i=0;i<desertNear.length;i++){
        desertNear[i].position.z -= moveZ;
        if(desertNear[i].position.z < -16) desertNear[i].position.z += 176;
      }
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

      // Traffic
      for(i=obstacles.length-1;i>=0;i--){
        ob = obstacles[i];
        ob.root.position.z -= state === 'playing' ? (speed - ob.speed) * dt : moveZ;
        if(ob.root.position.z < -13){ releaseCar(ob); continue; }
        var braking = state === 'playing' && Math.abs(ob.root.position.x - playerX) < 1.3 && ob.root.position.z > 1.5 && ob.root.position.z < 18;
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
            if(playerY <= ob.clearY && t >= invincibleUntil) onHit(ob);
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
    var scaleLevel = 1 / dprCap, scaleTimer = 0, scaleFrames = 0;
    function adaptScale(dt){
      if(SOFTWARE_GL) return; // software path already runs at a fixed lean scale
      scaleTimer += dt; scaleFrames++;
      if(scaleTimer < 1.1) return;
      var fps = scaleFrames / scaleTimer;
      scaleTimer = 0; scaleFrames = 0;
      if(fps < 42 && scaleLevel < 1.22){
        scaleLevel = Math.min(1.22, scaleLevel + 0.08);
        engine.setHardwareScalingLevel(scaleLevel);
      } else if(fps > 54 && scaleLevel > 1 / dprCap){
        scaleLevel = Math.max(1 / dprCap, scaleLevel - 0.14);
        engine.setHardwareScalingLevel(scaleLevel);
      }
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
      if(babylonReady()){ bootStarted = true; boot(); return; }
      if(attempt >= 3){
        showErr('El motor 3D no terminó de cargar. Revisa tu conexión y vuelve a abrir el juego.');
        bootReady = true;
        return;
      }
      if(loadStatusEl) loadStatusEl.textContent = 'Reintentando cargar el motor 3D…';
      var bust = '?retry=' + (attempt + 1);
      loadBabylonScript('assets/vendor/babylon.js' + bust).then(function(){
        return loadBabylonScript('assets/vendor/babylonjs.loaders.min.js' + bust);
      }).then(function(){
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
    