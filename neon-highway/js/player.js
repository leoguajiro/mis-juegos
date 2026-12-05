"use strict";
/* =====================================================================
   Neon Highway — js/player.js
   The hero car: Leonardo's real superdeportivo GLB (loaded directly
   from assets/models/), the procedural fallback body, lanes, jump,
   turbo jets, paint colours, particles and the final explosion.
   Classic scripts (NOT modules): they share one global scope, in the
   load order listed in index.html — exactly like the original single
   inline script. Shared state is declared in js/config.js.
   ===================================================================== */

function heroPart(mesh, parent){
  mesh.parent = parent || hero; heroBody.push(mesh);
  shadows.addShadowCaster(mesh);
  return mesh;
}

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

function loadHeroGlb(){
// Loads Leonardo's real superdeportivo straight from assets/models/.
// If it ever fails to load, the catch returns a promise that never
// resolves, so the procedural hero built above simply stays — the
// game is never left without a car (same behaviour as the old .b64
// loader, minus the base64 round-trip).
return BABYLON.SceneLoader.LoadAssetContainerAsync('assets/models/', 'superdeportivo_blanco.glb', scene, null, '.glb')
.catch(function(){ return new Promise(function(){}); });
}

function initHero(){
  /* ================= Hero: Tesla Roadster ================= */
  /* Hero paint is a StandardMaterial with its own red emissive tint on
     purpose: high-metallic PBR paint renders almost BLACK whenever the
     environment reflections are weak, which is exactly why the car used
     to look invisible against the dark road. This paint always reads
     bright red, in any light, on any GPU. */
  heroPaint = stdMat('heroPaint', { color: '#e02030', specular: '#ffb3ba' });
  heroPaint.emissiveColor = new BABYLON.Color3(0.33, 0.025, 0.04);
  heroPaint.specularPower = 90;
  /* Player choices (in-memory for this session): the track theme and
     the hero car's paint colour. heroPaintMats collects the GLB's own
     'pintura' PBR materials once his superdeportivo finishes loading
     so the colour picker can repaint exactly that paint — and nothing
     else: glass, carbon, lights, stripe and the traffic keep theirs. */
  currentTrack = 'neon';
  currentCarColor = '#cccfd4'; // his original white, as authored in the GLB
  currentCarColorLabel = 'Blanco original';
  heroPaintMats = [];
  heroDark = stdMat('heroDark', { color: '#1a2231', specular: '#5a6c8a' });
  heroCarbon = stdMat('heroCarbon', { color: '#0d1119', specular: '#39445c' });
  heroCarbon.specularPower = 40;
  /* Smoked glass, kept deliberately DARK: the previous pale-blue glass
     caught the key light's specular and bloomed into a white balloon
     that swallowed the whole cabin. Deep tint + a softer, dimmer
     specular keeps it reading as tinted glass with one clean sky
     streak instead of a glowing dome. */
  heroGlass = stdMat('heroGlass', { color: '#101f31', specular: '#6f97bd' });
  heroGlass.emissiveColor = new BABYLON.Color3(0.015, 0.04, 0.065);
  heroGlass.specularPower = 42;
  heroChrome = stdMat('heroChrome', { color: '#9fb4c8', specular: '#ffffff' });
  heroChrome.emissiveColor = new BABYLON.Color3(0.1, 0.13, 0.17);
  heroChrome.specularPower = 110;
  tireMat = stdMat('tire', { color: '#0a0a0c', specular: '#23232e' });
  tireMat.specularPower = 30;
  rimMat = stdMat('rim', { color: '#0a2e38', emissive: '#22d3ee' });
  rimMat.emissiveColor = new BABYLON.Color3(0.04, 0.26, 0.33);
  rimDark = stdMat('rimDark', { color: '#232c3d', specular: '#8fa8c8' });
  rimDark.specularPower = 70;
  headMat = stdMat('headlight', { color: '#d9f6ff', emissive: '#dff6ff' });
  headMat.emissiveColor = new BABYLON.Color3(1.05, 1.25, 1.4);
  tailMatHero = stdMat('heroTail', { color: '#33060a', emissive: '#ff2233' });
  tailMatHero.emissiveColor = new BABYLON.Color3(0.95, 0.09, 0.12);

  hero = new BABYLON.TransformNode('hero', scene);
  hero.scaling.set(1.1, 1.1, 1.1);
  heroBody = []; // meshes toggled for the invincibility blink
  heroWheels = [];
  /* Lofted body builder: sweeps a rounded-rectangle (superellipse)
     cross-section through a list of stations along the car's length,
     so the body gets real curves — tapered nose, wide haunches,
     rounded tail — instead of stacked boxes. exp < 1 fattens the
     section toward a rounded rectangle (car-like); exp near 1 is an
     ellipse (glasshouse-like). End stations are capped with a shallow
     cone fan so the nose and tail close smoothly. */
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

  /* Underglow: gradient disc + cyan point light */
  underglowLight = new BABYLON.PointLight('underglow', new BABYLON.Vector3(0, 0.55, 0), scene);
  underglowLight.diffuse = new BABYLON.Color3(0.1, 0.8, 0.95); underglowLight.intensity = 5; underglowLight.range = 8;
  underglowLight.parent = hero;
  /* Dedicated key light riding above/behind the car so the Roadster is
     always lit and clearly visible, whatever the street lighting does. */
  heroKey = new BABYLON.PointLight('heroKey', new BABYLON.Vector3(0, 3.4, -3.4), scene);
  heroKey.diffuse = new BABYLON.Color3(1.0, 0.96, 0.9); heroKey.specular = new BABYLON.Color3(0.9, 0.9, 0.95);
  heroKey.intensity = 7.5; heroKey.range = 12;
  heroKey.parent = hero;
  (function buildUnderglow(){
    var cv = document.createElement('canvas'); cv.width = cv.height = 128;
    var g = cv.getContext('2d');
    var rg = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    rg.addColorStop(0, 'rgba(80,225,255,.95)'); rg.addColorStop(0.55, 'rgba(40,180,240,.4)'); rg.addColorStop(1, 'rgba(20,120,220,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    var tex = new BABYLON.Texture(cv.toDataURL('image/png'), scene);
    var m = new BABYLON.StandardMaterial('glowDiscMat', scene);
    m.emissiveTexture = tex; m.emissiveColor = new BABYLON.Color3(1, 1, 1); m.opacityTexture = tex; m.disableLighting = true; m.alpha = 0.55;
    var disc = BABYLON.MeshBuilder.CreateGround('glowDisc', { width: 3.3, height: 4.7 }, scene);
    disc.position.y = 0.045; disc.material = m; disc.parent = hero; disc.isPickable = false;
    hero.userDataGlowDisc = disc;
  })();

  /* Headlight spotlights */
  [-0.55, 0.55].forEach(function(x){
    var sp = new BABYLON.SpotLight('beam', new BABYLON.Vector3(x, 0.6, 2.3), new BABYLON.Vector3(0, -0.14, 1), 0.34, 1.1, scene);
    sp.diffuse = new BABYLON.Color3(0.8, 0.92, 1.0); sp.intensity = 3; sp.range = 24;
    sp.parent = hero;
  });

  /* Rear turbo jets + downward jump thrusters */
  jetMatOuter = stdMat('jetOut', { color: '#0b3040', emissive: '#38bdf8', alpha: 0.3, noLight: true });
  jetMatOuter.emissiveColor = new BABYLON.Color3(0.22, 0.55, 0.8);
  jetMatInner = stdMat('jetIn', { color: '#eaf7ff', emissive: '#ffffff', alpha: 0.0, noLight: true });
  jetMatInner.emissiveColor = new BABYLON.Color3(1.15, 1.25, 1.35);
  rearJets = [];
  [-0.63, -0.21, 0.21, 0.63].forEach(function(x){
    var outer = BABYLON.MeshBuilder.CreateCylinder('jet', { diameterTop: 0.03, diameterBottom: 0.15, height: 1, tessellation: 10 }, scene);
    outer.rotation.x = Math.PI / 2; outer.material = jetMatOuter; outer.parent = hero;
    outer.position.set(x, 0.5, -2.26); outer.isPickable = false;
    if(glow) glow.addIncludedOnlyMesh(outer);
    rearJets.push({ mesh: outer, baseZ: -2.26 });
    var core = BABYLON.MeshBuilder.CreateSphere('jetCore', { diameter: 0.13, segments: 8 }, scene);
    core.position.set(x, 0.5, -2.24); core.material = jetMatInner; core.parent = hero;
    if(glow) glow.addIncludedOnlyMesh(core);
  });
  thrustMat = stdMat('thrust', { color: '#0b3040', emissive: '#67e8f9', alpha: 0.0, noLight: true });
  thrustMat.emissiveColor = new BABYLON.Color3(0.3, 0.65, 0.85);
  downJets = [];
  [[-0.8, -1.25], [0.8, -1.25], [-0.8, 1.25], [0.8, 1.25]].forEach(function(p){
    var jet = BABYLON.MeshBuilder.CreateCylinder('djet', { diameterTop: 0.16, diameterBottom: 0.03, height: 1, tessellation: 10 }, scene);
    jet.material = thrustMat; jet.parent = hero; jet.position.set(p[0], 0.1, p[1]); jet.isPickable = false;
    if(glow) glow.addIncludedOnlyMesh(jet);
    downJets.push(jet);
  });

  /* ============ Leonardo's own superdeportivo (GLB) ============
     His model (assets/models/superdeportivo_blanco.glb) replaces the
     procedural bodywork the moment it finishes loading; until then —
     and forever, if the file ever fails to load — the procedural car
     above stays, so the game is never left without a hero. The GLB
     keeps all of its own materials exactly as authored — its glass,
     carbon, lights, stripe and wheels — with no material replacement.
     The one player-controlled exception is the 'pintura' paint: the
     colour picker repaints it (its default is his original white). The
     model is auto-fitted at runtime from its real bounding box:
     scaled to the hero's length, centred on the hero origin and
     planted with its tyres exactly on the road, and turned around if
     its headlights end up facing backwards — so it drops in cleanly
     whatever axis conventions the exporter used. Its four wheel
     groups take over the wheel-spin from the procedural wheels, and
     its meshes take over the invincibility blink. Everything else —
     rear jets, jump thrusters, underglow, headlights beams, exhaust —
     already lives on the hero node and keeps working unchanged. */
      (function loadUserCar(){
    if(!BABYLON.SceneLoader || !BABYLON.SceneLoader.LoadAssetContainerAsync) return;
    loadHeroGlb().then(function(container){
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
      }catch(e){ /* any surprise: the procedural car simply stays */ }
    }).catch(function(){ /* load failed: the procedural car stays */ });
  })();
}

function applyCarColor(hex, label){
  if(!hex) return;
  currentCarColor = hex;
  if(label) currentCarColorLabel = label;
  var isOriginal = hex.toLowerCase() === '#cccfd4';
  var isBlack = hex.toLowerCase() === '#17181c';
  var c = hexC(hex);
  heroPaint.diffuseColor.copyFrom(c);
  heroPaint.emissiveColor.copyFrom(c.scale(isOriginal ? 0.1 : 0.2));
  var lin = c.toLinearSpace();
  for(var i=0;i<heroPaintMats.length;i++){
    var m = heroPaintMats[i];
    if(m.albedoColor) m.albedoColor.copyFrom(lin);
    if(m.emissiveColor) m.emissiveColor.copyFrom(isOriginal ? new BABYLON.Color3(0, 0, 0) : lin.scale(0.07));
  }
  if(typeof underglowLight !== 'undefined' && underglowLight){
    if(isOriginal) underglowLight.diffuse.set(0.1, 0.8, 0.95);
    else if(isBlack) underglowLight.diffuse.set(0.35, 0.45, 0.6);
    else underglowLight.diffuse.copyFrom(c);
  }
  syncPickerUI();
}

function fireBurst(x, y, z){
  burst.emitter = new BABYLON.Vector3(x, y, z);
  burst.manualEmitCount = 26;
}

function initParticles(){
  /* Particles: turbo exhaust + pickup burst */
  exhaust = new BABYLON.ParticleSystem('exhaust', 260, scene);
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

  burst = new BABYLON.ParticleSystem('burst', 200, scene);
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
}

function explodeCar(){
  var cx = hero.position.x, cy = hero.position.y + 0.65, cz = hero.position.z;
  explosionPS.emitter = new BABYLON.Vector3(cx, cy, cz);
  explosionPS.manualEmitCount = 150;
  smokePS.emitter = new BABYLON.Vector3(cx, cy + 0.3, cz);
  smokePS.manualEmitCount = 42;
  fireball.position.set(cx, cy, cz);
  fireball.scaling.set(0.6, 0.6, 0.6);
  fireballMat.alpha = 0.95;
  fireball.setEnabled(true);
  shockwave.position.set(cx, 0.12, cz);
  shockwave.scaling.set(0.5, 0.5, 0.5);
  shockMat.alpha = 0.85;
  shockwave.setEnabled(true);
  explosionLight.position.set(cx, cy + 0.6, cz);
  explosionLight.intensity = 42;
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
  explosionAge = 0;
  shake = REDUCED ? 0.3 : 1.15;
  flashEl.style.background = 'radial-gradient(ellipse at center, rgba(255,190,90,.4) 0%, rgba(239,90,30,.55) 55%, rgba(180,30,10,.6) 100%)';
  flashEl.classList.add('on');
  setTimeout(function(){
    flashEl.classList.remove('on');
    setTimeout(function(){ flashEl.style.background = ''; }, 160);
  }, 240);
  sfx('explosion');
}

function updateExplosion(dt){
  if(explosionAge > 3) return;
  explosionAge += dt;
  var t = explosionAge;
  if(fireball.isEnabled()){
    var fs = 0.6 + t * 7.5;
    fireball.scaling.set(fs, fs * 0.82, fs);
    fireballMat.alpha = Math.max(0, 0.95 - t * 1.5);
    if(fireballMat.alpha <= 0) fireball.setEnabled(false);
  }
  if(shockwave.isEnabled()){
    var ss = 0.5 + t * 15;
    shockwave.scaling.set(ss, ss, ss);
    shockMat.alpha = Math.max(0, 0.85 - t * 1.15);
    if(shockMat.alpha <= 0) shockwave.setEnabled(false);
  }
  explosionLight.intensity = Math.max(0, explosionLight.intensity - dt * 55);
  for(var i=0;i<debris.length;i++){
    var d = debris[i];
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
}

function resetExplosion(){
  explosionAge = 99;
  fireball.setEnabled(false);
  shockwave.setEnabled(false);
  explosionLight.intensity = 0;
  for(var i=0;i<debris.length;i++){ debris[i].active = false; debris[i].mesh.setEnabled(false); }
}

function initExplosion(){
  /* ============ Final explosion (third hit = last life) ============
     When the last life is lost the car doesn't just vanish: a fire
     particle blast + grey smoke, an expanding fireball, a shockwave
     ring, an orange light flash and a dozen debris chunks that fly
     out, tumble, bounce once on the asphalt and settle as wreckage
     while the world brakes to a stop around them. */
  explosionPS = new BABYLON.ParticleSystem('explosion', 320, scene);
  explosionPS.particleTexture = softDot;
  explosionPS.emitter = new BABYLON.Vector3(0, -60, 0);
  explosionPS.color1 = new BABYLON.Color4(1.0, 0.82, 0.35, 1);
  explosionPS.color2 = new BABYLON.Color4(1.0, 0.38, 0.08, 0.9);
  explosionPS.colorDead = new BABYLON.Color4(0.45, 0.06, 0.02, 0);
  explosionPS.minSize = 0.22; explosionPS.maxSize = 0.85;
  explosionPS.minLifeTime = 0.45; explosionPS.maxLifeTime = 1.25;
  explosionPS.emitRate = 0;
  explosionPS.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  explosionPS.direction1 = new BABYLON.Vector3(-3.4, 0.4, -3.4);
  explosionPS.direction2 = new BABYLON.Vector3(3.4, 4.6, 3.4);
  explosionPS.minEmitPower = 2.2; explosionPS.maxEmitPower = 6.5;
  explosionPS.gravity = new BABYLON.Vector3(0, -2.2, 0);
  explosionPS.updateSpeed = 0.014;
  explosionPS.start();

  smokePS = new BABYLON.ParticleSystem('smoke', 120, scene);
  smokePS.particleTexture = softDot;
  smokePS.emitter = new BABYLON.Vector3(0, -60, 0);
  smokePS.color1 = new BABYLON.Color4(0.32, 0.32, 0.36, 0.55);
  smokePS.color2 = new BABYLON.Color4(0.16, 0.16, 0.2, 0.4);
  smokePS.colorDead = new BABYLON.Color4(0.08, 0.08, 0.1, 0);
  smokePS.minSize = 0.7; smokePS.maxSize = 1.9;
  smokePS.minLifeTime = 0.9; smokePS.maxLifeTime = 2.1;
  smokePS.emitRate = 0;
  smokePS.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
  smokePS.direction1 = new BABYLON.Vector3(-1.1, 1.4, -1.1);
  smokePS.direction2 = new BABYLON.Vector3(1.1, 3.1, 1.1);
  smokePS.minEmitPower = 0.7; smokePS.maxEmitPower = 1.9;
  smokePS.updateSpeed = 0.01;
  smokePS.start();

  fireballMat = stdMat('fireball', { color: '#3a0d02', emissive: '#ff7a1a', alpha: 0, noLight: true });
  fireballMat.emissiveColor = new BABYLON.Color3(1.5, 0.62, 0.14);
  fireball = BABYLON.MeshBuilder.CreateSphere('fireball', { diameter: 1, segments: 14 }, scene);
  fireball.material = fireballMat; fireball.isPickable = false; fireball.setEnabled(false);
  if(glow) glow.addIncludedOnlyMesh(fireball);
  shockMat = stdMat('shockwave', { color: '#2a1404', emissive: '#ffb066', alpha: 0, noLight: true });
  shockMat.emissiveColor = new BABYLON.Color3(1.2, 0.6, 0.22);
  shockwave = BABYLON.MeshBuilder.CreateTorus('shockwave', { diameter: 1, thickness: 0.07, tessellation: 36 }, scene);
  shockwave.rotation.x = Math.PI / 2; shockwave.material = shockMat; shockwave.isPickable = false; shockwave.setEnabled(false);
  if(glow) glow.addIncludedOnlyMesh(shockwave);
  explosionLight = new BABYLON.PointLight('explosionLight', new BABYLON.Vector3(0, -40, 0), scene);
  explosionLight.diffuse = new BABYLON.Color3(1.0, 0.5, 0.16); explosionLight.intensity = 0; explosionLight.range = 26;

  debrisMats = [
    stdMat('debrisWhite', { color: '#dfe6ee', specular: '#8fa3bf' }),
    stdMat('debrisDark', { color: '#141a26', specular: '#3b4a66' }),
    stdMat('debrisHot', { color: '#2a0d04', emissive: '#ff5a1a' })
  ];
  debrisMats[2].emissiveColor = new BABYLON.Color3(0.85, 0.3, 0.07);
  debris = [];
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
  explosionAge = 99; // seconds since the blast; > 3 means dormant
}

