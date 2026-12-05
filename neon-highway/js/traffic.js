"use strict";
/* =====================================================================
   Neon Highway — js/traffic.js
   Traffic and pickups: the four real sedan GLBs (amarillo, azul,
   gris, rojo) loaded from assets/models/, the 14-car pool, the
   procedural fallback pool (only if no sedan file loads), battery
   cells, and the spawn rules (same-lane gaps so a jump always fits).
   Classic scripts (NOT modules): they share one global scope, in the
   load order listed in index.html — exactly like the original single
   inline script. Shared state is declared in js/config.js.
   ===================================================================== */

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

function initTraffic(){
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
  trafficPool = [];
  obstacles = [];
  SEDAN_FILES = ['sedan_amarillo.glb', 'sedan_azul.glb', 'sedan_gris.glb', 'sedan_rojo.glb'];
  sedanTemplates = [], sedanLoadsDone = 0;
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
  trafficPaints = ['#4a6cf7', '#aebdd1', '#14b8a6', '#9a7fe0', '#f59e0b', '#e8eef7', '#7d8ea8', '#e05252'].map(function(c){
    var m = stdMat('tpaint', { color: c, specular: '#aebdd1' });
    m.emissiveColor = BABYLON.Color3.FromHexString(c).scale(0.16);
    m.specularPower = 48;
    return m;
  });
  trafficGlass = stdMat('tglass', { color: '#2a4258', specular: '#cfe8ff' });
  trafficGlass.emissiveColor = new BABYLON.Color3(0.04, 0.09, 0.13);
  trafficGlass.specularPower = 80;
  trafficTire = stdMat('ttire', { color: '#0a0a0c', specular: '#15151c' });
}

function getFreeCell(){
  for(var i=0;i<cells.length;i++) if(!cells[i].active) return cells[i];
  return null;
}

function initBatteries(){
  /* ================= Battery cells (pooled) ================= */
  cellShell = stdMat('cellShell', { color: '#39424f', specular: '#8fa3bf' });
  cellRingMat = stdMat('cellRing', { color: '#0a2a12', emissive: '#4ade80' });
  cellRingMat.emissiveColor = new BABYLON.Color3(0.22, 0.95, 0.36);
  cells = [];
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
  batteries = [];
}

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
  car.speed = spd || (7 + Math.random() * 2.5);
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
  var x = LANE_X[Math.floor(Math.random() * 3)];
  var n = 3 + Math.floor(Math.random() * 3);
  for(var i=0;i<n;i++){
    var c = getFreeCell();
    if(!c) return;
    c.active = true;
    c.root.position.set(x, c.baseY, 114 + i * 3.2);
    c.root.setEnabled(true);
    batteries.push(c);
  }
}

function releaseCar(car){
  car.active = false; car.root.setEnabled(false);
  var i = obstacles.indexOf(car); if(i >= 0) obstacles.splice(i, 1);
}

function releaseCell(c){
  c.active = false; c.root.setEnabled(false);
  var i = batteries.indexOf(c); if(i >= 0) batteries.splice(i, 1);
}

