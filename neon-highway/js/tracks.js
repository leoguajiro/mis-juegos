"use strict";
/* =====================================================================
   Neon Highway — js/tracks.js
   The world and the 3 tracks (Ciudad Neón / Desierto / Costa Azul).
   initWorld() builds road, sky, towers, desert scenery, rings and
   streaks. initTracks() holds TRACKS / TRACK_LABELS and applyTrack(),
   which relights and recolours the world per track.
   Classic scripts (NOT modules): they share one global scope, in the
   load order listed in index.html — exactly like the original single
   inline script. Shared state is declared in js/config.js.
   ===================================================================== */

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

function buildingTexture(hue){
  var cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
  var g = cv.getContext('2d');
  g.fillStyle = '#070b18'; g.fillRect(0, 0, 128, 256);
  for(var y=8; y<244; y+=14){
    for(var x=8; x<116; x+=13){
      if(Math.random() < 0.46){
        g.fillStyle = hue[Math.floor(Math.random() * hue.length)];
        g.globalAlpha = 0.55 + Math.random() * 0.45;
        g.fillRect(x, y, 8, 9);
      }
    }
  }
  g.globalAlpha = 1;
  return new BABYLON.Texture(cv.toDataURL('image/png'), scene);
}

function initWorld(){
  /* ================= World ================= */

  /* Sky dome painted on a canvas: gradient, stars, moon. One texture
     is generated per track (night / sunset / day) and cached, so
     switching tracks just swaps the texture on the same dome. */
  skyMatRef = null;
  skyTexCache = {};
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
  farGroundMatRef = stdMat('farGroundMat', { color: '#05070f', specular: '#0a1030' });
  farGround = BABYLON.MeshBuilder.CreateGround('farGround', { width: 500, height: 500 }, scene);
  farGround.position.y = -0.05; farGround.position.z = 90;
  farGround.material = farGroundMatRef;
  farGround.receiveShadows = true;
  roadMatRef = null, shoulderMatRef = null, edgeMatLRef = null, edgeMatRRef = null;

  /* Road: asphalt with procedural grain texture */
  (function buildRoad(){
    var dt = new BABYLON.DynamicTexture('asphalt', { width: 256, height: 256 }, scene, true);
    var g = dt.getContext();
    g.fillStyle = '#11182b'; g.fillRect(0, 0, 256, 256);
    for(var i=0;i<2600;i++){
      var v = 14 + Math.random() * 30;
      g.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 14) + ')';
      g.fillRect(Math.random()*256, Math.random()*256, 1.6, 1.6);
    }
    g.fillStyle = 'rgba(0,0,0,.16)';
    g.fillRect(52, 0, 26, 256); g.fillRect(178, 0, 26, 256);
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
  dashMat = stdMat('dash', { color: '#1c2733', emissive: '#cfe8f5' });
  dashMat.emissiveColor = new BABYLON.Color3(0.28, 0.4, 0.48);
  dashes = [];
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
  buildingMats = [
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
  buildings = [];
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
  signBaseColors = ['#22d3ee', '#f472b6', '#a78bfa', '#fb923c'];
  signMats = signBaseColors.map(function(c, i){
    var m = stdMat('sign' + i, { color: '#05070f', emissive: c });
    m.emissiveColor = BABYLON.Color3.FromHexString(c).scale(1.6);
    return m;
  });
  signs = [];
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
  poleMat = stdMat('pole', { color: '#1a2436', specular: '#3b4a66' });
  lampMat = stdMat('lamp', { color: '#201a08', emissive: '#ffd9a0' });
  lampMat.emissiveColor = new BABYLON.Color3(1.15, 0.88, 0.48);
  lamps = [];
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
  duneMat = stdMat('dune', { color: '#cf9250', specular: '#8a5a26' });
  duneMat.specularPower = 8;
  duneMat2 = stdMat('dune2', { color: '#bd7f3e', specular: '#7a4c20' });
  duneMat2.specularPower = 8;
  mesaMat = stdMat('mesa', { color: '#9c5636', specular: '#5f3018' });
  mesaMat.specularPower = 6;
  mesaBaseMat = stdMat('mesaBase', { color: '#b3814c', specular: '#6e4a24' });
  mesaBaseMat.specularPower = 6;
  mesaCapMat = stdMat('mesaCap', { color: '#7e4226', specular: '#4a2412' });
  mesaCapMat.specularPower = 6;
  cactusMat = stdMat('cactus', { color: '#3f7d3c', specular: '#2c5a2a' });
  cactusMat.specularPower = 18;
  rockMat = stdMat('desertRock', { color: '#7d6a55', specular: '#4a3d2f' });
  rockMat.specularPower = 10;
  dunes = [], mesas = [], desertNear = [];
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
  RING_CYAN = new BABYLON.Color3(0.06, 0.52, 0.62), RING_RED = new BABYLON.Color3(0.95, 0.16, 0.07);
  ringMats = [];
  rings = [];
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
  streakMat = stdMat('streak', { color: '#0a2a38', emissive: '#9be8ff', alpha: 0.38, noLight: true });
  streakMat.emissiveColor = new BABYLON.Color3(0.35, 0.6, 0.72);
  streaks = [];
  (function buildStreaks(){
    for(var i=0;i<34;i++){
      var s = BABYLON.MeshBuilder.CreateBox('streak', { width: 0.03, height: 0.03, depth: 2.6 + Math.random() * 2 }, scene);
      var x = (Math.random() * 15 - 7.5);
      if(Math.abs(x) < 2.2) x += x < 0 ? -2.4 : 2.4;
      s.position.set(x, 0.3 + Math.random() * 3.1, Math.random() * 150 - 12);
      s.material = streakMat; s.isPickable = false; s.setEnabled(false);
      streaks.push(s);
    }
  })();
}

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
  fillL.diffuse = hexC(th.fillL); fillL.intensity = th.fillLInt;
  fillR.diffuse = hexC(th.fillR); fillR.intensity = th.fillRInt;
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

function initTracks(){
  /* ================= Tracks & car colour =================
     Three tracks share the same road, traffic and gameplay — a track
     is a full relight + recolour of the world: sky texture, fog,
     sun/moon and neon fills, ground and shoulder colours, road tint,
     edge-line / dash / arch colours, tower windows and lamp glow.
     'Ciudad Neón' reproduces the original night look exactly. The
     Desierto additionally swaps the scenery itself (see applyTrack):
     dunes, mesas, cacti and rocks instead of the city. */
  TRACK_LABELS = { neon: 'Ciudad Neón · Noche', desert: 'Desierto · Atardecer', coast: 'Costa Azul · Día' };
  TRACKS = {
    neon: {
      clear: '#040613', fog: '#07122e', fogDensity: 0.0027, exposure: 1.02, env: 0.5,
      hemiDiff: '#8ca6f2', hemiGround: '#0d1229', hemiInt: 0.95,
      moonDiff: '#bfd1ff', moonInt: 1.15,
      fillL: '#22d3ee', fillLInt: 4, fillR: '#f472b6', fillRInt: 3.5,
      far: '#05070f', roadTint: '#ffffff', shoulder: '#0a0f1e',
      edgeL: '#22d3ee', edgeLScale: 0.62, edgeLDiff: '#062a33', edgeR: '#f472b6', edgeRScale: 0.55, edgeRDiff: '#33062a',
      dash: '#cfe8f5', dashScale: 0.42, ring: [0.06, 0.52, 0.62],
      bldgDiff: [0.42, 0.46, 0.6], bldgEm: [0.5, 0.5, 0.55],
      signScale: 1.6, lamp: [1.15, 0.88, 0.48], streak: [0.35, 0.6, 0.72]
    },
    desert: {
      clear: '#1c0d12', fog: '#4a2118', fogDensity: 0.0031, exposure: 1.0, env: 0.6,
      hemiDiff: '#f2b28c', hemiGround: '#4a2a12', hemiInt: 0.9,
      moonDiff: '#ffb27a', moonInt: 1.25,
      fillL: '#ff9a3c', fillLInt: 3.2, fillR: '#ff5a3c', fillRInt: 3.0,
      far: '#6e3f1a', roadTint: '#d8c2ae', shoulder: '#8a5a26',
      edgeL: '#e8c96a', edgeLScale: 0.22, edgeLDiff: '#7d5f36', edgeR: '#f2ead8', edgeRScale: 0.22, edgeRDiff: '#7d5f36',
      dash: '#f5eedd', dashScale: 0.34, ring: [0.55, 0.34, 0.15],
      bldgDiff: [0.5, 0.36, 0.26], bldgEm: [0.34, 0.26, 0.2],
      signScale: 1.2, lamp: [1.2, 0.75, 0.35], streak: [0.8, 0.5, 0.25]
    },
    coast: {
      clear: '#0d3a5c', fog: '#9fd4ee', fogDensity: 0.0021, exposure: 0.98, env: 0.85,
      hemiDiff: '#cfeaff', hemiGround: '#2e6e5a', hemiInt: 1.25,
      moonDiff: '#fff3d6', moonInt: 1.5,
      fillL: '#7cc4ee', fillLInt: 2.2, fillR: '#ffd9a0', fillRInt: 2.0,
      far: '#1f6e52', roadTint: '#e8f0f2', shoulder: '#3f8a68',
      edgeL: '#ffffff', edgeLScale: 0.55, edgeLDiff: '#062a33', edgeR: '#ff7a59', edgeRScale: 0.5, edgeRDiff: '#33062a',
      dash: '#ffffff', dashScale: 0.5, ring: [0.1, 0.55, 0.75],
      bldgDiff: [0.75, 0.8, 0.88], bldgEm: [0.16, 0.16, 0.18],
      signScale: 0.7, lamp: [0.9, 0.85, 0.7], streak: [0.6, 0.8, 0.9]
    }
  };
  /* Repaint ONLY the hero: the GLB's 'pintura' PBR materials (converted
     to linear space like the glTF loader does, so the chosen colour
     matches the traffic sedans' authored paints) plus the procedural
     fallback body, and the underglow light follows the paint — except
     black paint, which gets a steel-blue glow so the car still reads
     against the asphalt, and the original white, which keeps the
     signature cyan glow and zero emissive, exactly as authored. */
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
}

