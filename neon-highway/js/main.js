"use strict";
/* =====================================================================
   Neon Highway — js/main.js
   Bootstrap: creates the Babylon engine and scene, then runs every
   init function in the original order and starts the render loop.
   The resilient-boot block at the end retries the engine scripts
   (cache-busted, up to 3 times) if Babylon did not finish loading.
   Classic scripts (NOT modules): they share one global scope, in the
   load order listed in index.html — exactly like the original single
   inline script. Shared state is declared in js/config.js.
   ===================================================================== */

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
      var env = new BABYLON.EquirectangularCubeTexture(url, scene, 256);
      scene.environmentTexture = env;
      scene.environmentIntensity = 0.5;
    }
  }catch(e){ /* lights alone still carry the PBR */ }
}

function dotTexture(){
  var cv = document.createElement('canvas'); cv.width = cv.height = 64;
  var g = cv.getContext('2d');
  var rg = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.4, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  return new BABYLON.Texture(cv.toDataURL('image/png'), scene);
}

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
      else speed = Math.min(MAX_SPEED, speed + dt * 0.55);
    } else if(turboOn){
      speed = Math.min(TURBO_SPEED, speed + dt * 26);
    } else if(speed > MAX_SPEED){
      speed = Math.max(MAX_SPEED, speed - dt * 30);
    } else {
      speed = Math.min(MAX_SPEED, speed + dt * 0.55);
    }
    distance += speed * dt;
    score += speed * dt * 1.6;
    if(energySurge > 0){
      energySurge = Math.max(0, energySurge - dt);
      speed = Math.min(grounded ? TURBO_SPEED - 8 : MAX_SPEED, speed + dt * 20);
    }
    playerX += (targetX - playerX) * Math.min(1, dt * 13);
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
  var boostVis = Math.max(turboLevel, energySurge > 0 ? 0.8 : 0);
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
  if(hero.userDataGlowDisc) hero.userDataGlowDisc.material.alpha = 0.28 + thrusterBoost * 0.25 + turboLevel * 0.12;
  underglowLight.intensity = 5 + thrusterBoost * 6 + turboLevel * 3;
  exhaust.emitRate = state === 'playing' ? (turboOn ? 240 : (energySurge > 0 ? 130 : 0)) : 0;
  // invincibility blink
  var blink = state === 'playing' && t < invincibleUntil && Math.floor(t * 10) % 2 === 0;
  for(i=0;i<heroBody.length;i++) heroBody[i].isVisible = !blink;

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
  var showStreaks = state === 'playing' && speed > 30;
  for(i=0;i<streaks.length;i++){
    var st = streaks[i];
    st.setEnabled(showStreaks);
    if(showStreaks){
      st.position.z -= speed * 1.85 * dt;
      if(st.position.z < -12){ st.position.z += 150; st.position.x = (Math.random() * 15 - 7.5); if(Math.abs(st.position.x) < 2.2) st.position.x += st.position.x < 0 ? -2.4 : 2.4; }
    }
  }
  fillL.position.z = 4 + Math.sin(t * 0.7) * 2;
  fillR.position.z = 4 + Math.cos(t * 0.6) * 2;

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
    c.root.rotation.y += dt * c.spin;
    c.root.position.y = c.baseY + Math.sin(t * 3 + c.phase) * 0.09;
    if(c.root.position.z < -12){ releaseCell(c); continue; }
    if(state === 'playing'){
      var cdz = c.root.position.z, cdx = c.root.position.x - playerX;
      var cdy = c.root.position.y - (playerY + 0.45);
      if(Math.abs(cdz) < 0.95 && cdx * cdx + cdy * cdy < 1.2){
        fireBurst(c.root.position.x, c.root.position.y, c.root.position.z);
        releaseCell(c);
        batteryCount++; score += 75;
        energySurge = 0.85; thrusterBoost = 1;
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
  camera.fov = baseFov + turboLevel * 0.19;
}

function adaptScale(dt){
  if(SOFTWARE_GL) return; // software path already runs at a fixed lean scale
  scaleTimer += dt; scaleFrames++;
  if(scaleTimer < 2) return;
  var fps = scaleFrames / scaleTimer;
  scaleTimer = 0; scaleFrames = 0;
  if(fps < 38 && scaleLevel < 1.5){
    scaleLevel = Math.min(1.5, scaleLevel + 0.15);
    engine.setHardwareScalingLevel(scaleLevel);
  } else if(fps > 57 && scaleLevel > 1 / dprCap){
    scaleLevel = Math.max(1 / dprCap, scaleLevel - 0.2);
    engine.setHardwareScalingLevel(scaleLevel);
  }
}

function boot(){
  if(typeof BABYLON === 'undefined' || typeof BABYLON.Engine !== 'function'){ showErr('Babylon.js failed to load.'); bootReady = true; return; }
  canvas = document.getElementById('renderCanvas');
  engine = null;
  try{
    engine = new BABYLON.Engine(canvas, true, { powerPreference: 'high-performance', stencil: true, preserveDrawingBuffer: false }, true);
  }catch(engineErr){
    // One fallback with plain options before giving up — a rejected
    // high-performance / stencil context must not kill the game.
    try{ engine = new BABYLON.Engine(canvas, true); }
    catch(engineErr2){ showErr('WebGL no disponible: ' + (engineErr2.message || engineErr2)); bootReady = true; return; }
  }
  dprCap = Math.min(window.devicePixelRatio || 1, 2);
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
  SOFTWARE_GL = false;
  try{
    var glCtx = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if(glCtx){
      var dbgExt = glCtx.getExtension('WEBGL_debug_renderer_info');
      var rStr = dbgExt ? String(glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL)) : '';
      SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|software/i.test(rStr);
    }
  }catch(e){ SOFTWARE_GL = false; }
  if(SOFTWARE_GL) engine.setHardwareScalingLevel(2.2);
  scene = new BABYLON.Scene(engine);
  scene.clearColor = new BABYLON.Color4(0.016, 0.024, 0.06, 1);
  scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0027;
  scene.fogColor = new BABYLON.Color3(0.027, 0.043, 0.114);
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.02;
  scene.imageProcessingConfiguration.contrast = 1.08;

  camera = new BABYLON.FreeCamera('cam', new BABYLON.Vector3(0, 3.4, -8.4), scene);
  camera.minZ = 0.1; camera.maxZ = 700;
  camera.setTarget(new BABYLON.Vector3(0, 1.1, 10));
  baseFov = 1.15;
  camera.fov = baseFov;

  /* Procedural neon environment → real PBR reflections on the paint */
  makeEnvTexture();

  /* Lights: moonlight key + neon fills + shadow rig */
  hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0, 1, 0.2), scene);
  hemi.intensity = 0.95; hemi.groundColor = new BABYLON.Color3(0.05, 0.07, 0.16);
  hemi.diffuse = new BABYLON.Color3(0.55, 0.65, 0.95); hemi.specular = new BABYLON.Color3(0.4, 0.5, 0.9);
  moon = new BABYLON.DirectionalLight('moon', new BABYLON.Vector3(-0.35, -1, 0.45), scene);
  moon.position = new BABYLON.Vector3(22, 40, 26);
  moon.intensity = 1.15; moon.diffuse = new BABYLON.Color3(0.75, 0.82, 1.0); moon.specular = new BABYLON.Color3(0.9, 0.95, 1.0);
  moon.shadowMinZ = 1; moon.shadowMaxZ = 190;
  moon.orthoLeft = -34; moon.orthoRight = 34; moon.orthoTop = 95; moon.orthoBottom = -25;
  shadows = new BABYLON.ShadowGenerator(2048, moon);
  shadows.useBlurExponentialShadowMap = true; shadows.blurKernel = 24;
  shadows.setDarkness(0.55); shadows.setTransparencyShadow(true);
  if(SOFTWARE_GL) scene.shadowsEnabled = false;
  fillL = new BABYLON.PointLight('fillL', new BABYLON.Vector3(-6, 3.2, 6), scene);
  fillL.diffuse = new BABYLON.Color3(0.13, 0.83, 0.93); fillL.intensity = 4; fillL.range = 12;
  fillR = new BABYLON.PointLight('fillR', new BABYLON.Vector3(6, 3.2, 6), scene);
  fillR.diffuse = new BABYLON.Color3(0.96, 0.45, 0.71); fillR.intensity = 3.5; fillR.range = 12;

  /* Post: HDR bloom pipeline + selective glow layer */
  pipeline = null, glow = null;
  if(!SOFTWARE_GL){
    try{
      pipeline = new BABYLON.DefaultRenderingPipeline('pipe', true, scene, [camera]);
      pipeline.bloomEnabled = true; pipeline.bloomThreshold = 1.0; pipeline.bloomWeight = 0.18; pipeline.bloomKernel = 24; pipeline.bloomScale = 0.5;
      /* Anti-aliasing: FXAA was blurring the ENTIRE frame (it smooths
         by smearing pixels, which is exactly the soft, undefined look
         reported in game). It is replaced by 4x MSAA in the render
         target itself — edges come out crisp instead of smeared —
         plus a gentle sharpen pass to restore edge definition on the
         cars, the road markings and the rings. */
      pipeline.samples = 4;
      pipeline.fxaaEnabled = false;
      pipeline.sharpenEnabled = true; pipeline.sharpen.edgeAmount = 0.32; pipeline.sharpen.colorAmount = 1.0;
      pipeline.imageProcessingEnabled = true;
      pipeline.imageProcessing.vignetteEnabled = true;
      pipeline.imageProcessing.vignetteWeight = 0.9;
      pipeline.imageProcessing.vignetteColor = new BABYLON.Color4(0.01, 0.02, 0.06, 1);
    }catch(e){ pipeline = null; }
    try{
      glow = new BABYLON.GlowLayer('glow', scene, { mainTextureSamples: 4, blurKernelSize: 32 });
      glow.intensity = 0.55;
    }catch(e){ glow = null; }
  }

  /* Soft round sprite texture for particles */
  softDot = dotTexture();
  initWorld();
  initHero();
  initTracks();
  initParticles();
  initExplosion();
  initTraffic();
  initBatteries();
  initInput();
  /* ================= Main loop ================= */
  camPos = new BABYLON.Vector3(0, 3.4, -8.4);

  /* Adaptive resolution: if a device cannot hold frame rate at full
     resolution, step the render scale down (and back up when it can),
     so the game stays smooth everywhere from budget phones to Pro Max.
     The floor is deliberately shallow (never below ~2/3 of full
     resolution, in small steps): the old floor let the scaler fall to
     2.4x — under half resolution — the moment the heavy sedan models
     dipped the frame rate, and at that scale the cars, the road and
     the rings all turned to blur, which is exactly what was reported.
     With the shadow load cut, a Pro Max should simply never step down. */
  scaleLevel = 1 / dprCap, scaleTimer = 0, scaleFrames = 0;

  engine.runRenderLoop(function(){
    if(document.hidden) return;
    if(state === 'paused'){ scene.render(); return; }
    var dt = Math.min(0.05, engine.getDeltaTime() / 1000);
    adaptScale(dt);
    try{ step(dt, performance.now() / 1000); }catch(err){ showErr(err.message || String(err)); }
    scene.render();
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
