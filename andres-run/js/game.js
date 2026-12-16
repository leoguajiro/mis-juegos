(function(){
  "use strict";

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var wrap = document.getElementById('stageWrap');
  var flashEl = document.getElementById('flash');
  var popLayer = document.getElementById('popLayer');
  var powerHud = document.getElementById('powerHud');
  var comboHud = document.getElementById('comboHud');
  var zoneBanner = document.getElementById('zoneBanner');

  var scoreVal = document.getElementById('scoreVal');
  var bestVal = document.getElementById('bestVal');
  var levelVal = document.getElementById('levelVal');
  var coinVal = document.getElementById('coinVal');
  var zoneFill = document.getElementById('zoneFill');
  var zoneLab = document.getElementById('zoneLab');
  var speedVal = document.getElementById('speedVal');
  var startOverlay = document.getElementById('startOverlay');
  var shopOverlay = document.getElementById('shopOverlay');
  var pauseOverlay = document.getElementById('pauseOverlay');
  var overOverlay = document.getElementById('overOverlay');

  var reducedMotion = false;
  try { reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e) {}

  function lsGet(k, d){ try { var v = localStorage.getItem(k); return v === null ? d : v; } catch(e){ return d; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); } catch(e) {} }
  function vibrate(ms){ try { if (navigator.vibrate) navigator.vibrate(ms); } catch(e) {} }

  /* ---------- best + top 5 (saved on this device) ---------- */
  var best = parseInt(lsGet('andresRunBest', '0'), 10) || 0;
  var scores = [], lastName = lsGet('andresRunName', '');
  try {
    var rawScores = JSON.parse(lsGet('andresRunScores', '[]'));
    if (Array.isArray(rawScores)) {
      scores = rawScores.filter(function(s){
        return s && typeof s.name === 'string' && typeof s.score === 'number';
      }).sort(function(a, b){ return b.score - a.score; }).slice(0, 5);
    }
  } catch(e) {}
  function saveScores(){
    lsSet('andresRunScores', JSON.stringify(scores));
    lsSet('andresRunName', lastName);
  }
  var boardList = document.getElementById('boardList');
  function renderBoard(highlightId){
    boardList.textContent = '';
    if (!scores.length) {
      var empty = document.createElement('li');
      empty.className = 'board-empty';
      empty.textContent = 'Todavía no hay puntuaciones. ¡Sé el primero!';
      boardList.appendChild(empty);
      return;
    }
    scores.forEach(function(s, i){
      var row = document.createElement('li');
      row.className = 'board-row p' + (i + 1) + (s.id === highlightId ? ' me' : '');
      var place = document.createElement('span');
      place.className = 'place'; place.textContent = i + 1;
      var name = document.createElement('span');
      name.className = 'bname'; name.textContent = s.name;
      row.appendChild(place); row.appendChild(name);
      if (s.id === highlightId) {
        var tag = document.createElement('span');
        tag.className = 'bnew'; tag.textContent = 'NUEVO';
        row.appendChild(tag);
      }
      var pts = document.createElement('span');
      pts.className = 'bscore'; pts.textContent = s.score;
      row.appendChild(pts);
      boardList.appendChild(row);
    });
  }

  /* ---------- shop: coins, owned, equipped ---------- */
  var SHOP = [
    { cat: 'cap', title: 'GORRAS', items: [
      { id: 'cap-red',   name: 'Roja',   price: 0,   color: '#E93323' },
      { id: 'cap-blue',  name: 'Azul',   price: 25,  color: '#2563EB' },
      { id: 'cap-green', name: 'Verde',  price: 45,  color: '#16A34A' },
      { id: 'cap-black', name: 'Negra',  price: 60,  color: '#1E293B' },
      { id: 'cap-white', name: 'Blanca', price: 60,  color: '#F8FAFC' },
      { id: 'cap-gold',  name: 'Dorada', price: 120, color: '#FFC400' }
    ]},
    { cat: 'shirt', title: 'CAMISETAS', items: [
      { id: 'shirt-blue',   name: 'Azul',   price: 0,  color: '#53B5F9', light: '#7CC8FF', stripe: '#FFDD46' },
      { id: 'shirt-red',    name: 'Roja',   price: 35, color: '#E93323', light: '#FF6A5A', stripe: '#FFFFFF' },
      { id: 'shirt-green',  name: 'Verde',  price: 55, color: '#22C55E', light: '#6EE7A0', stripe: '#FFDD46' },
      { id: 'shirt-purple', name: 'Morada', price: 85, color: '#8B5CF6', light: '#B79CFF', stripe: '#FFDD46' },
      { id: 'shirt-gold',   name: 'Dorada', price: 150, color: '#FFC400', light: '#FFE566', stripe: '#FFFFFF' }
    ]},
    { cat: 'shoes', title: 'ZAPATILLAS', items: [
      { id: 'shoes-red',   name: 'Rojas',   price: 0,   color: '#E93323' },
      { id: 'shoes-blue',  name: 'Azules',  price: 25,  color: '#2563EB' },
      { id: 'shoes-green', name: 'Verdes',  price: 45,  color: '#16A34A' },
      { id: 'shoes-purple', name: 'Moradas', price: 65,  color: '#8B5CF6' },
      { id: 'shoes-gold',  name: 'Doradas', price: 100, color: '#FFC400' }
    ]}
  ];
  var wallet = { coins: 0, owned: ['cap-red', 'shirt-blue', 'shoes-red'],
                 equip: { cap: 'cap-red', shirt: 'shirt-blue', shoes: 'shoes-red' } };
  try {
    var rawWallet = JSON.parse(lsGet('andresRunWallet', 'null'));
    if (rawWallet && typeof rawWallet.coins === 'number' && Array.isArray(rawWallet.owned) && rawWallet.equip) {
      wallet.coins = Math.max(0, Math.floor(rawWallet.coins));
      wallet.owned = rawWallet.owned;
      ['cap', 'shirt', 'shoes'].forEach(function(c){
        if (typeof rawWallet.equip[c] === 'string') wallet.equip[c] = rawWallet.equip[c];
      });
    }
  } catch(e) {}
  ['cap-red', 'shirt-blue', 'shoes-red'].forEach(function(id){
    if (wallet.owned.indexOf(id) < 0) wallet.owned.push(id);
  });
  function saveWallet(){ lsSet('andresRunWallet', JSON.stringify(wallet)); }
  function findItem(cat, id){
    for (var i = 0; i < SHOP.length; i++) if (SHOP[i].cat === cat)
      for (var j = 0; j < SHOP[i].items.length; j++)
        if (SHOP[i].items[j].id === id) return SHOP[i].items[j];
    return SHOP[0].items[0];
  }
  function equipColors(){
    return {
      cap: findItem('cap', wallet.equip.cap),
      shirt: findItem('shirt', wallet.equip.shirt),
      shoes: findItem('shoes', wallet.equip.shoes)
    };
  }
  function updateCoins(){
    coinVal.textContent = wallet.coins;
    document.getElementById('shopCoins').textContent = wallet.coins;
    document.getElementById('startCoins').textContent = wallet.coins;
  }
  function applyEquip(){
    var c = equipColors();
    var caps = document.querySelectorAll('.cap-fill');
    for (var i = 0; i < caps.length; i++) caps[i].setAttribute('fill', c.cap.color);
    var shirts = document.querySelectorAll('.shirt-fill');
    for (var j = 0; j < shirts.length; j++) shirts[j].setAttribute('fill', c.shirt.color);
    var shoes = document.querySelectorAll('.shoe-fill');
    for (var k = 0; k < shoes.length; k++) shoes[k].setAttribute('fill', c.shoes.color);
  }

  /* ---------- missions ---------- */
  var MISSIONS = [
    { key: 'coins',  base: 30,  reward: 50, label: function(t){ return 'Recoge ' + t + ' monedas'; } },
    { key: 'jumps',  base: 20,  reward: 30, label: function(t){ return 'Salta ' + t + ' veces'; } },
    { key: 'double', base: 10,  reward: 40, label: function(t){ return 'Haz ' + t + ' dobles saltos'; } },
    { key: 'duck',   base: 10,  reward: 30, label: function(t){ return 'Rueda hecho bola ' + t + ' veces'; } },
    { key: 'near',   base: 5,   reward: 60, label: function(t){ return 'Pasa cerquita ' + t + ' veces'; } },
    { key: 'clear',  base: 25,  reward: 50, label: function(t){ return 'Supera ' + t + ' obstáculos'; } },
    { key: 'power',  base: 3,   reward: 60, label: function(t){ return 'Usa ' + t + ' poderes'; } },
    { key: 'score',  base: 500, reward: 80, label: function(t){ return 'Llega a ' + t + ' puntos'; } },
    { key: 'runs',   base: 5,   reward: 40, label: function(t){ return 'Juega ' + t + ' partidas'; } }
  ];
  var mstate = { stats: {}, offset: {}, tier: {} };
  try {
    var rawM = JSON.parse(lsGet('andresRunMissions', 'null'));
    if (rawM && rawM.stats && rawM.offset && rawM.tier) mstate = rawM;
  } catch(e) {}
  MISSIONS.forEach(function(m){
    if (typeof mstate.stats[m.key] !== 'number') mstate.stats[m.key] = 0;
    if (typeof mstate.offset[m.key] !== 'number') mstate.offset[m.key] = 0;
    if (typeof mstate.tier[m.key] !== 'number') mstate.tier[m.key] = 0;
  });
  function saveMissions(){ lsSet('andresRunMissions', JSON.stringify(mstate)); }
  function missionTarget(m){ return m.base * Math.pow(2, mstate.tier[m.key]); }
  function missionReward(m){ return m.reward * (mstate.tier[m.key] + 1); }
  function missionProgress(m){ return Math.max(0, mstate.stats[m.key] - mstate.offset[m.key]); }

  var runMissionRewards = [];
  function checkMissions(){
    var awarded = false;
    MISSIONS.forEach(function(m){
      var guard = 0;
      while (missionProgress(m) >= missionTarget(m) && guard < 10) {
        guard++;
        var reward = missionReward(m);
        var text = m.label(missionTarget(m));
        mstate.offset[m.key] += missionTarget(m);
        mstate.tier[m.key]++;
        wallet.coins += reward;
        runMissionRewards.push({ text: text, reward: reward });
        awarded = true;
        if (state === 'run') popWord('¡MISIÓN! +' + reward, 50, 22, '#75F94C');
      }
    });
    if (awarded) { saveWallet(); updateCoins(); sCheer(); }
    saveMissions();
    renderMissions();
  }
  function addStat(key, amt){
    mstate.stats[key] += (amt || 1);
    checkMissions();
  }
  function renderMissions(){
    var list = document.getElementById('missionList');
    if (!list) return;
    var sorted = MISSIONS.slice().sort(function(a, b){
      return (missionProgress(b) / missionTarget(b)) - (missionProgress(a) / missionTarget(a));
    }).slice(0, 4);
    list.textContent = '';
    sorted.forEach(function(m){
      var target = missionTarget(m), prog = Math.min(missionProgress(m), target);
      var card = document.createElement('div'); card.className = 'mission';
      var top = document.createElement('div'); top.className = 'mtop';
      var name = document.createElement('span'); name.textContent = m.label(target);
      var rew = document.createElement('span'); rew.className = 'mreward';
      var dot = document.createElement('span'); dot.className = 'coin-dot';
      rew.appendChild(dot);
      rew.appendChild(document.createTextNode('+' + missionReward(m)));
      top.appendChild(name); top.appendChild(rew);
      var bar = document.createElement('div'); bar.className = 'mbar';
      var fill = document.createElement('div'); fill.className = 'mfill';
      fill.style.width = Math.round((prog / target) * 100) + '%';
      bar.appendChild(fill);
      var progEl = document.createElement('div'); progEl.className = 'mprog';
      progEl.textContent = prog + ' / ' + target;
      card.appendChild(top); card.appendChild(bar); card.appendChild(progEl);
      list.appendChild(card);
    });
  }

  /* ---------- audio ---------- */
  var AC = null, muted = lsGet('andresRunMuted', '0') === '1';
  var SAMPLES = {}, musicEl = null;
  ["salto", "moneda", "choque", "poder"].forEach(function(name){
    try { var src = (window.ANDRES_SOUNDS && window.ANDRES_SOUNDS[name]) || ("assets/sounds/" + name + ".wav"); var a = new Audio(src); a.preload = "auto"; SAMPLES[name] = a; } catch(e) {}
  });
  function playSample(name, fallback){
    if (muted) return;
    var a = SAMPLES[name];
    if (!a) { fallback(); return; }
    try {
      var c = a.cloneNode();
      var p = c.play();
      if (p && p.catch) p.catch(function(){ fallback(); });
    } catch(e) { fallback(); }
  }
  function startMusic(){
    if (muted || musicEl) return;
    try {
      musicEl = new Audio((window.ANDRES_SOUNDS && window.ANDRES_SOUNDS.musica) || "assets/sounds/musica.wav");
      musicEl.loop = true; musicEl.volume = 0.25;
      var p = musicEl.play();
      if (p && p.catch) p.catch(function(){ musicEl = null; });
    } catch(e) { musicEl = null; }
  }
  function audio(){
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {} }
    if (AC && AC.state === 'suspended') AC.resume();
    startMusic();
    return AC;
  }
  function tone(freqA, freqB, dur, type, vol, delay){
    if (muted) return; var ac = audio(); if (!ac) return;
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freqA, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(freqB, 1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noiseBurst(dur, freqA, freqB, vol){
    if (muted) return; var ac = audio(); if (!ac) return;
    var t = ac.currentTime, len = Math.floor(ac.sampleRate * dur);
    var buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource(); src.buffer = buf;
    var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(freqA, t);
    f.frequency.exponentialRampToValueAtTime(freqB, t + dur);
    var g = ac.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t);
  }
  function sJump(){ playSample('salto', function(){ noiseBurst(0.18, 500, 1800, 0.22); tone(280, 640, 0.16, 'sine', 0.12); }); }
  function sDouble(){ noiseBurst(0.16, 800, 2400, 0.2); tone(520, 1040, 0.18, 'sine', 0.14); }
  function sDuck(){ noiseBurst(0.22, 420, 1700, 0.18); tone(300, 720, 0.18, 'sine', 0.09); }
  function sLand(){ tone(130, 55, 0.12, 'sine', 0.28); noiseBurst(0.07, 300, 120, 0.12); }
  function sCoin(){ playSample('moneda', function(){ tone(988, 988, 0.07, 'square', 0.08); tone(1319, 1319, 0.16, 'square', 0.08, 0.07); }); }
  function sPower(){ playSample('poder', function(){ var n = [659, 880, 1175]; for (var i = 0; i < n.length; i++) tone(n[i], n[i], 0.13, 'triangle', 0.18, i * 0.08); }); }
  function sNear(combo){ tone(700 + combo * 90, 1050 + combo * 120, 0.12, 'triangle', 0.16); }
  function sShield(){ tone(392, 784, 0.22, 'triangle', 0.2); noiseBurst(0.2, 600, 1600, 0.18); }
  function sSmash(){ noiseBurst(0.22, 700, 150, 0.32); tone(220, 70, 0.2, 'square', 0.16); }
  function sCrash(){ playSample('choque', function(){ noiseBurst(0.35, 900, 120, 0.4); tone(300, 55, 0.4, 'square', 0.2); }); }
  function sGo(){ tone(880, 880, 0.28, 'square', 0.13); }
  function sCheer(){ var n = [523, 659, 784, 1047]; for (var i = 0; i < n.length; i++) tone(n[i], n[i], 0.16, 'triangle', 0.18, i * 0.11); }
  function sClear(){ tone(740, 990, 0.09, 'triangle', 0.09); }
  function sBuy(){ tone(784, 784, 0.1, 'square', 0.1); tone(1047, 1047, 0.1, 'square', 0.1, 0.09); tone(1319, 1319, 0.2, 'square', 0.1, 0.18); }
  function sError(){ tone(220, 160, 0.18, 'square', 0.12); }

  /* ---------- zones ---------- */
  var ZONES = [
    { name: 'ATARDECER', short: 'ATARDECER', type: 'sunset', skyTop: '#241557', skyMid: '#4A2A7D', skyLow: '#8A3D7D', horizon: '#E2703A',
      hill: '#2C1C58', groundTop: '#221D42', groundBot: '#0E0C22', curb: '#FFDD46', stars: 0.7 },
    { name: 'NOCHE EN LA CIUDAD', short: 'NOCHE', type: 'night', skyTop: '#050818', skyMid: '#101736', skyLow: '#1D2A5E', horizon: '#2E447E',
      hill: '#0D1230', groundTop: '#181C36', groundBot: '#080A1C', curb: '#53B5F9', stars: 1 },
    { name: 'PLAYA', short: 'PLAYA', type: 'beach', skyTop: '#2FA8E8', skyMid: '#6FCBF5', skyLow: '#BDEBFF', horizon: '#FFF0BE',
      hill: '#1E9BB8', groundTop: '#F2D492', groundBot: '#D9AE5F', curb: '#FFFFFF', stars: 0 },
    { name: 'PARQUE', short: 'PARQUE', type: 'park', skyTop: '#2E9BE6', skyMid: '#74C7F2', skyLow: '#C4ECFF', horizon: '#E8FFD9',
      hill: '#3E9B4F', groundTop: '#57B84A', groundBot: '#2F7A33', curb: '#FFDD46', stars: 0 },
    { name: 'DESIERTO', short: 'DESIERTO', type: 'sunset', skyTop: '#D97706', skyMid: '#F59E0B', skyLow: '#FDE68A', horizon: '#FCD34D',
      hill: '#B45309', groundTop: '#D97706', groundBot: '#92400E', curb: '#F59E0B', stars: 0.2 }
  ];
  function hexRgb(hex){
    var n = parseInt(hex.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function mixColor(a, b, t){
    var ca = hexRgb(a), cb = hexRgb(b);
    return 'rgb(' + Math.round(ca[0] + (cb[0] - ca[0]) * t) + ',' +
           Math.round(ca[1] + (cb[1] - ca[1]) * t) + ',' +
           Math.round(ca[2] + (cb[2] - ca[2]) * t) + ')';
  }
  var zoneIdx = 0, prevZoneIdx = 0, zoneMix = 1;
  function zoneColor(key){
    if (zoneMix >= 1) return ZONES[zoneIdx][key];
    return mixColor(ZONES[prevZoneIdx][key], ZONES[zoneIdx][key], zoneMix);
  }

  /* ---------- game state ---------- */
  var W = 720, H = 400, DPR = 1;
  var GROUND_H = 64;
  var state = 'menu'; /* menu | run | pause | over */
  var shopOpen = false;
  var raf = null, lastTs = 0, runId = 0;
  var distPx = 0, score = 0, bonusScore = 0, cleared = 0, level = 1;
  var speed = 305, runTime = 0, runCoins = 0;
  var obstacles = [], coins = [], pickups = [], particles = [];
  var spawnIn = 1, coinIn = 1.4, powerIn = 8;
  var scrollFar = 0, scrollNear = 0, scrollGround = 0, scrollHills = 0, cloudT = 0;
  var wasBest = false, pendingScore = 0, scoreSaved = false, fellInGap = false;
  var combo = 0, maxCombo = 0;
  var powers = { shield: false, magnetT: 0, starT: 0, slowT: 0, invulnT: 0 };
  var duckHeld = false, duckTimer = 0, ducking = false, lastJumpAt = 0;
  var rollAngle = 0, rollT = 0; /* Sonic-style ball: spin angle + curl transition 0..1 */

  var runner = { x: 110, y: 0, vy: 0, jumping: false, jumpsLeft: 1, squash: 0, rot: 0, flipT: 0, bobT: 0 };
  function groundY(){ return H - GROUND_H; }
  function runnerH(){ return Math.max(74, H * 0.235); }
  function runnerW(){ return runnerH() * (180 / 174); }

  function resize(){
    var r = wrap.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(300, r.width); H = canvas.clientHeight || 400;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    runner.x = Math.max(64, W * 0.16);
    if (state !== 'run') draw(0);
  }

  /* ---------- skylines, stars, clouds ---------- */
  function makeSkyline(seed, color, winColor){
    var c = document.createElement('canvas'); c.width = 900; c.height = 220;
    var g = c.getContext('2d'); var x = 0; var rnd = seed;
    function rand(){ rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }
    while (x < 900) {
      var bw = 46 + rand() * 70, bh = 70 + rand() * 130;
      g.fillStyle = color; g.fillRect(x, 220 - bh, bw, bh);
      if (rand() > 0.6) g.fillRect(x + bw * 0.3, 220 - bh - 12, bw * 0.4, 12);
      g.fillStyle = winColor;
      for (var wy = 220 - bh + 12; wy < 208; wy += 16)
        for (var wx = x + 7; wx < x + bw - 9; wx += 14)
          if (rand() > 0.55) g.fillRect(wx, wy, 6, 8);
      x += bw + 4 + rand() * 16;
    }
    return c;
  }
  var skyFar = makeSkyline(12345, '#372A6E', 'rgba(255,221,70,.55)');
  var skyNear = makeSkyline(987, '#1D1750', 'rgba(120,200,255,.6)');
  var stars = [];
  for (var si = 0; si < 64; si++) stars.push({ x: Math.random(), y: Math.random() * 0.5, r: Math.random() * 1.7 + 0.5, tw: Math.random() * 6.28 });
  var clouds = [];
  for (var ci = 0; ci < 5; ci++) clouds.push({ x: Math.random(), y: 0.05 + Math.random() * 0.2, s: 0.6 + Math.random() * 0.9, v: 4 + Math.random() * 7 });

  function popWord(txt, xPct, yPct, color){
    var d = document.createElement('div');
    d.className = 'pop'; d.textContent = txt;
    if (color) d.style.color = color;
    d.style.left = xPct + '%'; d.style.top = yPct + '%';
    popLayer.appendChild(d);
    setTimeout(function(){ d.remove(); }, 880);
  }
  function burst(x, y, cols, n){
    cols = cols || ['255,221,70', '255,255,255', '233,51,35'];
    n = n || 16;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      particles.push({ x: x, y: y, vx: Math.cos(a) * (90 + Math.random() * 130),
        vy: Math.sin(a) * (90 + Math.random() * 130) - 40, life: 0.55, max: 0.55,
        r: 3 + Math.random() * 4, col: cols[i % cols.length] });
    }
  }

  /* ---------- drawing: background ---------- */
  function drawSkyline(img, off, yBase, hgt){
    var scale = hgt / 220, wScaled = 900 * scale;
    var start = -(off % wScaled);
    for (var x = start; x < W; x += wScaled) ctx.drawImage(img, x, yBase - hgt, wScaled, hgt);
  }
  function drawPalm(x, gy, s){
    ctx.strokeStyle = '#7A4A21'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, gy + 2);
    ctx.quadraticCurveTo(x + 8 * s, gy - 52 * s, x + 26 * s, gy - 88 * s); ctx.stroke();
    ctx.strokeStyle = '#1E9B4A'; ctx.lineWidth = 5 * s;
    var tx = x + 26 * s, ty = gy - 88 * s;
    var fronds = [[-44, -14], [-30, -30], [0, -38], [32, -28], [46, -8], [20, 6]];
    for (var i = 0; i < fronds.length; i++) {
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + fronds[i][0] * s * 0.6, ty + fronds[i][1] * s - 8 * s,
                           tx + fronds[i][0] * s, ty + fronds[i][1] * s + 14 * s);
      ctx.stroke();
    }
    ctx.fillStyle = '#7A4A21';
    ctx.beginPath(); ctx.arc(tx - 4 * s, ty + 5 * s, 5 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + 6 * s, ty + 6 * s, 5 * s, 0, 7); ctx.fill();
  }
  function drawTree(x, gy, s){
    ctx.fillStyle = '#7A4A21';
    ctx.fillRect(x - 4 * s, gy - 46 * s, 8 * s, 46 * s);
    ctx.lineWidth = 3; ctx.strokeStyle = '#000';
    ctx.strokeRect(x - 4 * s, gy - 46 * s, 8 * s, 46 * s);
    var blobs = [[0, -78, 34], [-26, -58, 24], [26, -58, 24], [0, -52, 26]];
    for (var i = 0; i < blobs.length; i++) {
      ctx.beginPath(); ctx.arc(x + blobs[i][0] * s, gy + blobs[i][1] * s, blobs[i][2] * s, 0, 7);
      ctx.fillStyle = i % 2 ? '#2F9E44' : '#3CB54F'; ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#E93323';
    ctx.beginPath(); ctx.arc(x - 14 * s, gy - 66 * s, 4 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 16 * s, gy - 80 * s, 4 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 4 * s, gy - 50 * s, 4 * s, 0, 7); ctx.fill();
  }

  function drawBackground(){
    var gy = groundY();
    var zone = ZONES[zoneIdx];
    var grad = ctx.createLinearGradient(0, 0, 0, gy);
    grad.addColorStop(0, zoneColor('skyTop')); grad.addColorStop(0.45, zoneColor('skyMid'));
    grad.addColorStop(0.78, zoneColor('skyLow')); grad.addColorStop(1, zoneColor('horizon'));
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, gy + 2);
    ctx.fillStyle = zoneColor('groundBot'); ctx.fillRect(0, gy, W, H - gy);

    /* stars */
    var starA = zone.stars;
    if (zoneMix < 1) starA = ZONES[prevZoneIdx].stars + (zone.stars - ZONES[prevZoneIdx].stars) * zoneMix;
    if (starA > 0.03) {
      var nowS = performance.now() / 1000;
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(nowS * 2 + st.tw))) * (1 - st.y * 1.1) * starA;
        if (a <= 0.03) continue;
        ctx.beginPath(); ctx.arc(st.x * W, st.y * H, st.r, 0, 7);
        ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; ctx.fill();
      }
    }

    /* sun or moon */
    var mx = W - 66, my = 54;
    if (zone.type === 'beach' || zone.type === 'park') {
      var sunHalo = ctx.createRadialGradient(mx, my, 10, mx, my, 62);
      sunHalo.addColorStop(0, 'rgba(255,236,140,.75)'); sunHalo.addColorStop(1, 'rgba(255,236,140,0)');
      ctx.fillStyle = sunHalo; ctx.beginPath(); ctx.arc(mx, my, 62, 0, 7); ctx.fill();
      ctx.fillStyle = '#FFDD46'; ctx.beginPath(); ctx.arc(mx, my, 25, 0, 7); ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#000'; ctx.stroke();
      ctx.strokeStyle = '#FFB800'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (var r = 0; r < 8; r++) {
        var ang = r * Math.PI / 4 + cloudT * 0.15;
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(ang) * 32, my + Math.sin(ang) * 32);
        ctx.lineTo(mx + Math.cos(ang) * 41, my + Math.sin(ang) * 41);
        ctx.stroke();
      }
    } else {
      var halo = ctx.createRadialGradient(mx, my, 10, mx, my, 58);
      halo.addColorStop(0, 'rgba(255,236,170,.5)'); halo.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, my, 58, 0, 7); ctx.fill();
      ctx.fillStyle = '#FFE98A'; ctx.beginPath(); ctx.arc(mx, my, 23, 0, 7); ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#000'; ctx.stroke();
      ctx.fillStyle = 'rgba(214,178,60,.55)';
      ctx.beginPath(); ctx.arc(mx - 7, my - 5, 4.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 8, my + 7, 3.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 4, my - 11, 2.4, 0, 7); ctx.fill();
    }

    /* clouds */
    ctx.fillStyle = (zone.type === 'beach' || zone.type === 'park') ? 'rgba(255,255,255,.9)' : 'rgba(30,20,70,.55)';
    for (var c = 0; c < clouds.length; c++) {
      var cl = clouds[c];
      var cxp = ((cl.x * (W + 260) - cloudT * cl.v - scrollFar * 0.06) % (W + 260) + W + 260) % (W + 260) - 130;
      var cyp = cl.y * H, cs = cl.s;
      ctx.beginPath();
      ctx.arc(cxp, cyp, 16 * cs, 0, 7); ctx.arc(cxp + 18 * cs, cyp + 3 * cs, 12 * cs, 0, 7);
      ctx.arc(cxp - 18 * cs, cyp + 4 * cs, 11 * cs, 0, 7); ctx.arc(cxp + 4 * cs, cyp - 7 * cs, 12 * cs, 0, 7);
      ctx.fill();
    }

    /* distant rolling hills layer */
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = zoneColor('hill');
    ctx.beginPath();
    ctx.moveTo(0, gy);
    var hxOff = - (scrollHills % 360);
    for (var hx = hxOff - 360; hx < W + 360; hx += 360) {
      ctx.quadraticCurveTo(hx + 90, gy - 130, hx + 180, gy - 110);
      ctx.quadraticCurveTo(hx + 270, gy - 95, hx + 360, gy - 125);
    }
    ctx.lineTo(W, gy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (zone.type === 'beach') {
      /* sea band with waves */
      var sea = ctx.createLinearGradient(0, gy - 62, 0, gy);
      sea.addColorStop(0, '#1593C7'); sea.addColorStop(1, '#3FC1D8');
      ctx.fillStyle = sea; ctx.fillRect(0, gy - 62, W, 62);
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      var waveOff = scrollNear % 72;
      for (var wx = -waveOff; wx < W + 72; wx += 72) {
        ctx.beginPath(); ctx.arc(wx + 18, gy - 44, 13, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        ctx.beginPath(); ctx.arc(wx + 52, gy - 22, 11, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(0, gy - 5, W, 5);
      var palmOff = scrollNear % 300;
      for (var px = -palmOff; px < W + 300; px += 300) drawPalm(px + 90, gy, 1);
    } else if (zone.type === 'park') {
      ctx.fillStyle = zoneColor('hill');
      ctx.beginPath(); ctx.moveTo(0, gy);
      var hillOff2 = scrollHills % 240;
      for (var hx2 = -hillOff2; hx2 < W + 240; hx2 += 240) {
        ctx.quadraticCurveTo(hx2 + 60, gy - 74, hx2 + 120, gy - 30);
        ctx.quadraticCurveTo(hx2 + 180, gy - 88, hx2 + 240, gy - 18);
      }
      ctx.lineTo(W, gy); ctx.closePath(); ctx.fill();
      var treeOff = scrollNear % 260;
      for (var tx = -treeOff; tx < W + 260; tx += 260) drawTree(tx + 110, gy, 1);
      for (var tx2 = -treeOff - 130; tx2 < W + 260; tx2 += 260) drawTree(tx2 + 110, gy, 0.7);
    } else {
      ctx.fillStyle = zoneColor('hill');
      ctx.beginPath(); ctx.moveTo(0, gy);
      var hillOff = scrollHills % 240;
      for (var hx = -hillOff; hx < W + 240; hx += 240) {
        ctx.quadraticCurveTo(hx + 60, gy - 74, hx + 120, gy - 30);
        ctx.quadraticCurveTo(hx + 180, gy - 88, hx + 240, gy - 18);
      }
      ctx.lineTo(W, gy); ctx.closePath(); ctx.fill();
      drawSkyline(skyFar, scrollFar, gy, 148);
      drawSkyline(skyNear, scrollNear, gy, 104);
    }

    /* ground */
    var gg = ctx.createLinearGradient(0, gy, 0, H);
    gg.addColorStop(0, zoneColor('groundTop')); gg.addColorStop(1, zoneColor('groundBot'));
    ctx.fillStyle = gg; ctx.fillRect(0, gy, W, GROUND_H);

    if (zone.type === 'sunset' || zone.type === 'night') {
      var lampOff = scrollGround % 190;
      for (var lx = -lampOff; lx < W + 190; lx += 190) {
        var pool = ctx.createRadialGradient(lx + 40, gy + 16, 4, lx + 40, gy + 16, 62);
        pool.addColorStop(0, 'rgba(255,205,90,.20)'); pool.addColorStop(1, 'rgba(255,205,90,0)');
        ctx.fillStyle = pool; ctx.beginPath(); ctx.ellipse(lx + 40, gy + 16, 62, 15, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#0A0820'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(lx + 40, gy + 2); ctx.lineTo(lx + 40, gy - 52); ctx.lineTo(lx + 58, gy - 52); ctx.stroke();
        ctx.fillStyle = '#FFD75E'; ctx.beginPath(); ctx.arc(lx + 60, gy - 50, 5, 0, 7); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
      }
    }
    ctx.fillStyle = zoneColor('curb'); ctx.fillRect(0, gy, W, 5);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, gy, W, 1.5);
    ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.strokeRect(-2, gy, W + 4, 5);

    if (zone.type === 'beach') {
      ctx.fillStyle = 'rgba(160,110,40,.35)';
      var sandOff = scrollGround % 84;
      for (var sx = -sandOff; sx < W; sx += 84) {
        ctx.beginPath(); ctx.ellipse(sx + 24, gy + 24, 13, 3.5, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(sx + 62, gy + 44, 16, 4, 0, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#FF9DB1';
      var shellOff = scrollGround % 150;
      for (var shx = -shellOff; shx < W; shx += 150) {
        ctx.beginPath(); ctx.arc(shx + 40, gy + 34, 5, Math.PI, 0); ctx.fill();
        ctx.lineWidth = 1.8; ctx.strokeStyle = '#000'; ctx.stroke();
      }
    } else if (zone.type === 'park') {
      /* dirt path the runner uses */
      ctx.fillStyle = '#C99A5B'; ctx.fillRect(0, gy + 8, W, 30);
      ctx.fillStyle = 'rgba(120,80,35,.4)';
      var dirtOff = scrollGround % 76;
      for (var ddx = -dirtOff; ddx < W; ddx += 76) {
        ctx.beginPath(); ctx.ellipse(ddx + 20, gy + 20, 11, 3, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(ddx + 56, gy + 31, 13, 3, 0, 0, 7); ctx.fill();
      }
      var flowerCols = ['#FF6B9D', '#FFDD46', '#FFFFFF', '#B79CFF'];
      var flOff = scrollGround % 110;
      for (var fx = -flOff; fx < W + 110; fx += 110) {
        for (var fi = 0; fi < 3; fi++) {
          ctx.fillStyle = flowerCols[(fi + Math.floor(fx / 110)) & 3];
          ctx.beginPath(); ctx.arc(fx + 18 + fi * 34, gy + 50 + (fi % 2) * 7, 3.6, 0, 7); ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      var dashOff = scrollGround % 56;
      for (var dx = -dashOff; dx < W; dx += 56) ctx.fillRect(dx, gy + 34, 30, 5);
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      var speckOff = scrollGround % 90;
      for (var spx = -speckOff; spx < W; spx += 90) { ctx.fillRect(spx + 20, gy + 16, 14, 3); ctx.fillRect(spx + 58, gy + 48, 18, 3); }
    }

    /* speed lines (or slow-motion streaks) */
    if (state === 'run' && (speed > 430 || powers.slowT > 0)) {
      ctx.strokeStyle = powers.slowT > 0 ? 'rgba(150,180,255,.4)' : 'rgba(255,255,255,.20)';
      ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      var nLines = powers.slowT > 0 ? 7 : Math.min(6, Math.floor((speed - 430) / 70) + 2);
      for (var li = 0; li < nLines; li++) {
        var ly = 40 + ((li * 67 + Math.floor(scrollGround / 3)) % Math.max(40, gy - 70));
        var llen = 34 + (li % 3) * 16;
        var lx2 = W - ((scrollGround * (1.6 + li * 0.13) + li * 173) % (W + 160)) + 60;
        ctx.beginPath(); ctx.moveTo(lx2, ly); ctx.lineTo(lx2 + llen, ly); ctx.stroke();
      }
    }
  }

  /* ---------- drawing: obstacles, coins, powers ---------- */
  function rr(x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  function obstacleBottom(o){
    if (o.type === 'bird') return o.bottom + Math.sin(performance.now() / 160 + o.phase) * 5;
    if (o.type === 'sign') return o.bottom;
    return 0;
  }
  function obstacleTop(o){
    if (o.type === 'bird' || o.type === 'sign') return obstacleBottom(o) + o.h;
    return o.h;
  }
  function drawCrate(x, topY, w, h){
    ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
    var kg = ctx.createLinearGradient(x, 0, x + w, 0);
    kg.addColorStop(0, '#6EC2FF'); kg.addColorStop(1, '#3D97E0');
    ctx.fillStyle = kg; ctx.fillRect(x, topY, w, h); ctx.strokeRect(x, topY, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x + w, topY + h);
    ctx.moveTo(x + w, topY); ctx.lineTo(x, topY + h); ctx.stroke();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeRect(x, topY, w, h);
    ctx.fillStyle = '#FFC400'; ctx.beginPath(); ctx.arc(x + w / 2, topY + h / 2, 5.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 4, topY + 4, w * 0.4, 5);
  }
  function drawObstacle(o){
    var gy = groundY(), x = o.x, w = o.w, h = o.h;
    ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
    if (o.type === 'gap') {
      var pit = ctx.createLinearGradient(0, gy, 0, H);
      pit.addColorStop(0, '#05030F'); pit.addColorStop(1, '#000000');
      ctx.fillStyle = pit; ctx.fillRect(x, gy, w, GROUND_H);
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(x, gy, 4, GROUND_H); ctx.fillRect(x + w - 4, gy, 4, GROUND_H);
      /* cracked lips + warning stripes on both edges */
      ctx.fillStyle = '#E93323';
      ctx.fillRect(x - 7, gy - 2, 7, 7); ctx.fillRect(x + w, gy - 2, 7, 7);
      ctx.fillStyle = '#FFDD46';
      ctx.fillRect(x - 7, gy + 5, 7, 5); ctx.fillRect(x + w, gy + 5, 7, 5);
      ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
      ctx.strokeRect(x - 7, gy - 2, 7, 12); ctx.strokeRect(x + w, gy - 2, 7, 12);
      return;
    }
    if (o.type !== 'bird' && o.type !== 'sign') {
      ctx.beginPath(); ctx.ellipse(x + w / 2, gy + 7, w * 0.55, 5, 0, 0, 7);
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fill();
    }
    if (o.type === 'cone') {
      var cg = ctx.createLinearGradient(x, 0, x + w, 0);
      cg.addColorStop(0, '#FF6A3D'); cg.addColorStop(0.45, '#E93323'); cg.addColorStop(1, '#B81F14');
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, gy - h); ctx.lineTo(x + w * 0.86, gy); ctx.lineTo(x + w * 0.14, gy); ctx.closePath();
      ctx.fillStyle = cg; ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w * 0.36, gy - h * 0.52); ctx.lineTo(x + w * 0.64, gy - h * 0.52);
      ctx.lineTo(x + w * 0.70, gy - h * 0.30); ctx.lineTo(x + w * 0.30, gy - h * 0.30); ctx.closePath();
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFDD46'; ctx.fillRect(x + 2, gy - 7, w - 4, 7); ctx.strokeRect(x + 2, gy - 7, w - 4, 7);
    } else if (o.type === 'barrier') {
      var bg = ctx.createLinearGradient(0, gy - h, 0, gy);
      bg.addColorStop(0, '#FFE970'); bg.addColorStop(1, '#F5B800');
      ctx.fillStyle = bg; ctx.fillRect(x, gy - h, w, h * 0.52); ctx.strokeRect(x, gy - h, w, h * 0.52);
      ctx.save(); ctx.beginPath(); ctx.rect(x, gy - h, w, h * 0.52); ctx.clip();
      ctx.fillStyle = '#141433';
      for (var sx = x - h; sx < x + w + h; sx += 22) {
        ctx.beginPath(); ctx.moveTo(sx, gy); ctx.lineTo(sx + 11, gy);
        ctx.lineTo(sx + 11 + h * 0.52, gy - h * 0.52); ctx.lineTo(sx + h * 0.52, gy - h * 0.52);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      var blink = (Math.floor(performance.now() / 380) % 2 === 0);
      ctx.fillStyle = blink ? '#FF5A3C' : '#7A1D12';
      ctx.beginPath(); ctx.arc(x + 9, gy - h - 4, 4.5, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(x + w - 9, gy - h - 4, 4.5, 0, 7); ctx.fill(); ctx.stroke();
      if (blink) {
        ctx.fillStyle = 'rgba(255,90,60,.25)';
        ctx.beginPath(); ctx.arc(x + 9, gy - h - 4, 9, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(x + w - 9, gy - h - 4, 9, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#53B5F9'; ctx.lineWidth = 3;
      ctx.fillRect(x + 5, gy - 6, 8, 6); ctx.strokeRect(x + 5, gy - 6, 8, 6);
      ctx.fillRect(x + w - 13, gy - 6, 8, 6); ctx.strokeRect(x + w - 13, gy - 6, 8, 6);
    } else if (o.type === 'block') {
      ctx.fillStyle = '#2F7FC4'; ctx.beginPath();
      ctx.moveTo(x, gy - h); ctx.lineTo(x + 7, gy - h - 7); ctx.lineTo(x + w + 7, gy - h - 7); ctx.lineTo(x + w, gy - h);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1F5C92'; ctx.beginPath();
      ctx.moveTo(x + w, gy - h); ctx.lineTo(x + w + 7, gy - h - 7); ctx.lineTo(x + w + 7, gy - 7); ctx.lineTo(x + w, gy);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      drawCrate(x, gy - h, w, h);
    } else if (o.type === 'tall') {
      /* tower of three crates: needs the double jump */
      var ch = h / 3;
      for (var ti = 0; ti < 3; ti++) drawCrate(x, gy - ch * (ti + 1), w, ch);
      ctx.fillStyle = '#E93323'; ctx.fillRect(x - 3, gy - h - 9, w + 6, 9);
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#000'; ctx.strokeRect(x - 3, gy - h - 9, w + 6, 9);
      ctx.fillStyle = '#fff';
      for (var wi = 0; wi < 4; wi++) ctx.fillRect(x + 3 + wi * (w / 4), gy - h - 9, w / 8, 9);
      ctx.fillStyle = '#FFDD46';
      ctx.font = '700 15px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('x2', x + w / 2, gy - h - 15);
      ctx.textAlign = 'left';
    } else if (o.type === 'bird') {
      var by = gy - obstacleBottom(o) - h / 2;
      var flap = Math.sin(performance.now() / 70 + o.phase) * 0.7;
      ctx.save(); ctx.translate(x + w / 2, by);
      /* tail */
      ctx.fillStyle = '#2F7FC4';
      ctx.beginPath(); ctx.moveTo(w * 0.32, 0); ctx.lineTo(w * 0.55, -9); ctx.lineTo(w * 0.52, 3); ctx.lineTo(w * 0.55, 11);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      /* wing */
      ctx.save(); ctx.rotate(-0.5 - flap * 0.55);
      ctx.fillStyle = '#53B5F9';
      ctx.beginPath(); ctx.ellipse(w * 0.08, -h * 0.34, w * 0.30, h * 0.20, -0.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
      /* body + head (flying left, toward the runner) */
      var bodyG = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      bodyG.addColorStop(0, '#8FD4FF'); bodyG.addColorStop(1, '#3D97E0');
      ctx.beginPath(); ctx.ellipse(0, 0, w * 0.42, h * 0.46, 0, 0, 7);
      ctx.fillStyle = bodyG; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-w * 0.08, h * 0.18, w * 0.26, h * 0.26, 0, 0, 7);
      ctx.fillStyle = '#FFF3D6'; ctx.fill();
      ctx.beginPath(); ctx.arc(-w * 0.36, -h * 0.22, h * 0.34, 0, 7);
      ctx.fillStyle = '#53B5F9'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath(); ctx.moveTo(-w * 0.36 - h * 0.30, -h * 0.26); ctx.lineTo(-w * 0.36 - h * 0.62, -h * 0.12);
      ctx.lineTo(-w * 0.36 - h * 0.28, -h * 0.02); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-w * 0.42, -h * 0.30, 3.4, 0, 7); ctx.fillStyle = '#000'; ctx.fill();
      ctx.beginPath(); ctx.arc(-w * 0.44, -h * 0.36, 1.3, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.restore();
    } else if (o.type === 'sign') {
      var sway = Math.sin(performance.now() / 420 + o.phase) * 3;
      var topY = gy - o.bottom - h;
      ctx.strokeStyle = '#141433'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x + 10 + sway, 0); ctx.lineTo(x + 10, topY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w - 10 + sway, 0); ctx.lineTo(x + w - 10, topY); ctx.stroke();
      var sg = ctx.createLinearGradient(0, topY, 0, topY + h);
      sg.addColorStop(0, '#FFE970'); sg.addColorStop(1, '#F5B800');
      rr(x, topY, w, h, 8); ctx.fillStyle = sg; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
      ctx.fillStyle = '#141433';
      ctx.font = '400 17px "Luckiest Guy", cursive'; ctx.textAlign = 'center';
      ctx.fillText('¡RUEDA!', x + w / 2, topY + h / 2 - 1);
      ctx.beginPath();
      ctx.moveTo(x + w / 2 - 8, topY + h / 2 + 4); ctx.lineTo(x + w / 2 + 8, topY + h / 2 + 4);
      ctx.lineTo(x + w / 2, topY + h - 5); ctx.closePath();
      ctx.fillStyle = '#E93323'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = 'left';
    }
  }

  function drawCoin(c){
    var gy = groundY();
    var y = gy - c.h;
    var squish = Math.abs(Math.cos(performance.now() / 180 + c.phase)) * 0.75 + 0.25;
    ctx.save(); ctx.translate(c.x, y); ctx.scale(squish, 1);
    var cg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14);
    cg.addColorStop(0, '#FFF3B0'); cg.addColorStop(0.5, '#FFC400'); cg.addColorStop(1, '#D99300');
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fillStyle = cg; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7);
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(140,90,0,.8)'; ctx.stroke();
    ctx.fillStyle = '#8C5A00'; ctx.font = '400 13px "Luckiest Guy", cursive'; ctx.textAlign = 'center';
    ctx.fillText('$', 0, 4.5);
    ctx.restore(); ctx.textAlign = 'left';
  }

  var POWER_STYLE = {
    shield: { bg: '#7CE7FF', label: '¡ESCUDO!' },
    magnet: { bg: '#FF9DB1', label: '¡IMÁN!' },
    star:   { bg: '#FFDD46', label: '¡ESTRELLA!' },
    slow:   { bg: '#C4B5FD', label: '¡CÁMARA LENTA!' }
  };
  function drawStarShape(cx, cy, r, fill){
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 === 0 ? r : r * 0.48;
      var px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function drawPickup(p){
    var gy = groundY();
    var bob = Math.sin(performance.now() / 260 + p.phase) * 5;
    var cx = p.x, cy = gy - p.h + bob;
    var glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    glow.addColorStop(0, 'rgba(255,255,255,.55)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 21, 0, 7);
    ctx.fillStyle = POWER_STYLE[p.kind].bg; ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#000'; ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (p.kind === 'shield') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 12); ctx.lineTo(cx + 10, cy - 8); ctx.lineTo(cx + 10, cy + 2);
      ctx.quadraticCurveTo(cx + 10, cy + 10, cx, cy + 14);
      ctx.quadraticCurveTo(cx - 10, cy + 10, cx - 10, cy + 2);
      ctx.lineTo(cx - 10, cy - 8); ctx.closePath();
      ctx.fillStyle = '#2563EB'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, 7); ctx.fill();
    } else if (p.kind === 'magnet') {
      ctx.beginPath();
      ctx.arc(cx, cy - 1, 10, Math.PI, 0);
      ctx.lineTo(cx + 10, cy + 11); ctx.lineTo(cx + 3.5, cy + 11); ctx.lineTo(cx + 3.5, cy - 1);
      ctx.arc(cx, cy - 1, 3.5, 0, Math.PI, true);
      ctx.lineTo(cx - 3.5, cy + 11); ctx.lineTo(cx - 10, cy + 11); ctx.closePath();
      ctx.fillStyle = '#E93323'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx - 10, cy + 5, 6.5, 6); ctx.strokeRect(cx - 10, cy + 5, 6.5, 6);
      ctx.fillRect(cx + 3.5, cy + 5, 6.5, 6); ctx.strokeRect(cx + 3.5, cy + 5, 6.5, 6);
    } else if (p.kind === 'star') {
      drawStarShape(cx, cy, 14, '#FFC400');
    } else { /* slow clock */
      ctx.beginPath(); ctx.arc(cx, cy, 12, 0, 7);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 6, cy + 3); ctx.stroke();
    }
  }

  /* ---------- drawing: runner ---------- */
  function drawRunner(){
    var rh = runnerH(), rw = runnerW();
    var gy = groundY();
    var bob = (!runner.jumping && !ducking && state === 'run') ? Math.sin(runner.bobT * 16) * 3 : 0;
    var baseY = gy - runner.y + bob;
    var sq = runner.squash > 0 ? 0.84 : 1;
    var sy = sq;
    var sx = 1 / Math.sqrt(sq);
    var cx = runner.x + rw / 2;
    var cols = equipColors();
    /* Sonic ball: diameter fits under birds/signs (collision top stays forgiving) */
    var isBall = ducking || rollT > 0.01;
    var ballR = rh * 0.26;
    var bt = Math.min(1, rollT), bu = bt - 1;
    var ballPop = 0.55 + 0.45 * (1 + 2.7 * bu * bu * bu + 1.7 * bu * bu); /* ease-out-back curl */

    if (state === 'run' && !runner.jumping && Math.random() < (isBall ? 0.85 : 0.35))
      particles.push({ x: runner.x + 8, y: gy - 4, vx: -60 - Math.random() * 60, vy: -20 - Math.random() * 30,
        life: 0.45, max: 0.45, r: 3 + Math.random() * 4, col: '210,205,235' });
    if (state === 'run' && powers.starT > 0 && Math.random() < 0.7)
      particles.push({ x: cx - rw * 0.3, y: baseY - rh * (0.2 + Math.random() * 0.6),
        vx: -120 - Math.random() * 80, vy: (Math.random() - 0.5) * 60,
        life: 0.4, max: 0.4, r: 2.5 + Math.random() * 3,
        col: ['255,221,70', '255,120,180', '120,220,255', '140,255,140'][Math.floor(Math.random() * 4)] });

    var ph = runner.jumping ? 0.9 : (state === 'run' && !ducking ? Math.sin(runner.bobT * 16) : 0.25);
    var hipY = rh * 0.24, footY = rh * 0.5;
    var hipL = -rw * 0.11, hipR = rw * 0.11;
    var fLx = hipL + ph * rw * 0.13, fRx = hipR - ph * rw * 0.13;
    var fLy = runner.jumping ? footY - rh * 0.10 : footY - Math.max(0, ph) * rh * 0.05;
    var fRy = runner.jumping ? footY - rh * 0.03 : footY - Math.max(0, -ph) * rh * 0.05;
    if (ducking) { fLx = -rw * 0.22; fRx = rw * 0.20; fLy = footY; fRy = footY; }

    ctx.save();
    if (powers.invulnT > 0 && powers.starT <= 0 && state === 'run')
      ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(performance.now() / 70));
    ctx.translate(cx, isBall ? baseY - ballR * ballPop : baseY - rh * 0.5 * sy);
    if (state === 'over') ctx.rotate(runner.rot);
    else if (!isBall && runner.flipT > 0 && !reducedMotion) ctx.rotate(-(1 - runner.flipT / 0.45) * Math.PI * 2);
    ctx.scale(sx, sy);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    if (isBall) {
      /* ---- curled into a rolling ball, equipped colors on show ---- */
      ctx.scale(ballPop, ballPop);
      /* dashed spin ring, offset by the roll so the spin reads clearly */
      ctx.save();
      ctx.setLineDash([16, 13]);
      ctx.lineDashOffset = -rollAngle * ballR;
      ctx.beginPath(); ctx.arc(0, 0, ballR + 6, 0, 7);
      ctx.lineWidth = 4; ctx.strokeStyle = cols.cap.color;
      ctx.globalAlpha = ctx.globalAlpha * 0.55; ctx.stroke();
      ctx.restore();
      /* speed lines trailing behind */
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3.5;
      var trail = [[-0.55, 26], [0, 34], [0.55, 22]];
      for (var ti2 = 0; ti2 < trail.length; ti2++) {
        ctx.beginPath();
        ctx.moveTo(-ballR - 10 - trail[ti2][1], ballR * trail[ti2][0]);
        ctx.lineTo(-ballR - 10, ballR * trail[ti2][0]);
        ctx.stroke();
      }
      /* ball body, clipped to the circle, contents rotating with the roll */
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, ballR, 0, 7); ctx.clip();
      var bg2 = ctx.createLinearGradient(0, -ballR, 0, ballR);
      bg2.addColorStop(0, cols.shirt.light || cols.shirt.color);
      bg2.addColorStop(1, cols.shirt.color);
      ctx.fillStyle = bg2; ctx.fillRect(-ballR, -ballR, ballR * 2, ballR * 2);
      ctx.rotate(rollAngle);
      /* shirt stripe */
      ctx.fillStyle = cols.shirt.stripe || '#FFDD46';
      ctx.fillRect(-ballR, ballR * 0.22, ballR * 2, ballR * 0.30);
      /* wedges: cap on top, face at the front, shorts at the back */
      var wedge = function(a1, a2, col){
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.arc(0, 0, ballR + 2, a1, a2); ctx.closePath();
        ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke();
      };
      wedge(-2.4, -0.9, cols.cap.color);
      wedge(-0.9, 0.35, '#F2B880');
      wedge(2.0, 3.5, '#141433');
      /* cap brim at the front edge of the cap */
      ctx.save();
      ctx.translate(Math.cos(-0.78) * ballR * 0.74, Math.sin(-0.78) * ballR * 0.74);
      ctx.rotate(-0.78 + Math.PI / 2);
      ctx.beginPath(); ctx.ellipse(0, 0, ballR * 0.36, ballR * 0.15, 0, 0, 7);
      ctx.fillStyle = cols.cap.color; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#000'; ctx.stroke();
      ctx.restore();
      /* face hint on the skin wedge */
      ctx.beginPath();
      ctx.arc(Math.cos(-0.28) * ballR * 0.60, Math.sin(-0.28) * ballR * 0.60, ballR * 0.10, 0, 7);
      ctx.fillStyle = '#000'; ctx.fill();
      ctx.beginPath();
      ctx.arc(Math.cos(0.08) * ballR * 0.72, Math.sin(0.08) * ballR * 0.72, ballR * 0.15, 0, 7);
      ctx.fillStyle = 'rgba(255,120,100,.8)'; ctx.fill();
      /* both shoes riding around the ball */
      var shoeAt = function(a){
        ctx.save();
        ctx.translate(Math.cos(a) * ballR * 0.68, Math.sin(a) * ballR * 0.68);
        ctx.rotate(a - Math.PI / 2);
        ctx.beginPath(); ctx.ellipse(0, 0, ballR * 0.40, ballR * 0.26, 0, 0, 7);
        ctx.fillStyle = cols.shoes.color; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#000'; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, ballR * 0.15, ballR * 0.36, ballR * 0.10, 0, 0, 7);
        ctx.fillStyle = '#fff'; ctx.fill();
        ctx.restore();
      };
      shoeAt(1.15);
      shoeAt(2.75);
      /* inner spin streaks */
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, ballR * 0.52, 0.4, 1.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, ballR * 0.80, 3.7, 4.7); ctx.stroke();
      ctx.restore();
      /* outline + fixed highlight (light does not rotate) */
      ctx.beginPath(); ctx.arc(0, 0, ballR, 0, 7);
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#000'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, ballR * 0.76, Math.PI * 1.12, Math.PI * 1.42);
      ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
    } else {

    /* far arm */
    ctx.lineWidth = rh * 0.075; ctx.strokeStyle = '#F2B880';
    ctx.beginPath(); ctx.moveTo(-rw * 0.16, -rh * 0.10); ctx.lineTo(-rw * 0.16 + ph * rw * 0.14, rh * 0.08); ctx.stroke();
    ctx.lineWidth = rh * 0.095; ctx.strokeStyle = cols.shirt.color;
    ctx.beginPath(); ctx.moveTo(-rw * 0.16, -rh * 0.13); ctx.lineTo(-rw * 0.20, -rh * 0.02); ctx.stroke();

    /* legs + shoes */
    ctx.lineWidth = rh * 0.085; ctx.strokeStyle = '#141433';
    ctx.beginPath(); ctx.moveTo(hipL, hipY - rh * 0.04); ctx.lineTo(fLx, fLy - rh * 0.03); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hipR, hipY - rh * 0.04); ctx.lineTo(fRx, fRy - rh * 0.03); ctx.stroke();
    ctx.fillStyle = cols.shoes.color; ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(fLx + 3, fLy, rw * 0.105, rh * 0.055, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(fRx + 3, fRy, rw * 0.105, rh * 0.055, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(fLx + 3, fLy + rh * 0.032, rw * 0.10, rh * 0.02, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(fRx + 3, fRy + rh * 0.032, rw * 0.10, rh * 0.02, 0, 0, 7); ctx.fill();

    /* shorts */
    rr(-rw * 0.21, rh * 0.10, rw * 0.42, rh * 0.17, 6);
    ctx.fillStyle = '#141433'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();

    /* torso (shirt from the shop) */
    rr(-rw * 0.23, -rh * 0.16, rw * 0.46, rh * 0.30, 10);
    var tg = ctx.createLinearGradient(0, -rh * 0.16, 0, rh * 0.14);
    tg.addColorStop(0, cols.shirt.light || cols.shirt.color);
    tg.addColorStop(1, cols.shirt.color);
    ctx.fillStyle = tg; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
    ctx.fillStyle = cols.shirt.stripe || '#FFDD46';
    ctx.fillRect(-rw * 0.23 + 3, rh * 0.02, rw * 0.46 - 6, rh * 0.07);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(rw * 0.08, -rh * 0.045, rh * 0.045, 0, 7); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();

    /* near arm */
    ctx.lineWidth = rh * 0.095; ctx.strokeStyle = cols.shirt.color;
    ctx.beginPath(); ctx.moveTo(rw * 0.16, -rh * 0.13); ctx.lineTo(rw * 0.21, -rh * 0.02); ctx.stroke();
    ctx.lineWidth = rh * 0.075; ctx.strokeStyle = '#F2B880';
    ctx.beginPath(); ctx.moveTo(rw * 0.16, -rh * 0.10); ctx.lineTo(rw * 0.16 - ph * rw * 0.14, rh * 0.08); ctx.stroke();

    /* head */
    var hr = rh * 0.205, hcy = -rh * 0.335;
    ctx.beginPath(); ctx.arc(0, hcy, hr, 0, 7);
    ctx.fillStyle = '#F2B880'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#000'; ctx.stroke();
    ctx.beginPath(); ctx.arc(-hr * 0.92, hcy + hr * 0.1, hr * 0.28, 0, 7);
    ctx.fillStyle = '#F2B880'; ctx.fill(); ctx.stroke();
    /* cap from the shop */
    ctx.beginPath(); ctx.arc(0, hcy - hr * 0.18, hr * 1.02, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath(); ctx.fillStyle = cols.cap.color; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
    rr(hr * 0.25, hcy - hr * 0.32, hr * 1.25, hr * 0.34, hr * 0.17);
    ctx.fillStyle = cols.cap.color; ctx.fill(); ctx.stroke();
    if (cols.cap.id === 'cap-gold') {
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      ctx.beginPath(); ctx.ellipse(-hr * 0.35, hcy - hr * 0.78, hr * 0.34, hr * 0.13, -0.5, 0, 7); ctx.fill();
    }
    /* face */
    ctx.beginPath(); ctx.arc(hr * 0.38, hcy + hr * 0.08, hr * 0.13, 0, 7); ctx.fillStyle = '#000'; ctx.fill();
    ctx.beginPath(); ctx.arc(hr * 0.30, hcy + hr * 0.42, hr * 0.42, 0.25, 1.25);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(hr * 0.62, hcy + hr * 0.38, hr * 0.20, 0, 7);
    ctx.fillStyle = 'rgba(255,120,100,.75)'; ctx.fill();
    }
    ctx.restore();

    /* power auras */
    var auraCy = isBall ? baseY - ballR : baseY - rh * 0.48;
    if (powers.shield && state === 'run') {
      var pulse = 1 + Math.sin(performance.now() / 200) * 0.04;
      ctx.beginPath(); ctx.arc(cx, auraCy, (isBall ? ballR + 14 : rh * 0.64) * pulse, 0, 7);
      ctx.fillStyle = 'rgba(124,231,255,.16)'; ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(124,231,255,.9)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, auraCy, (isBall ? ballR + 14 : rh * 0.64) * pulse, Math.PI * 1.15, Math.PI * 1.55);
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    }
    if (powers.starT > 0 && state === 'run') {
      ctx.beginPath(); ctx.arc(cx, auraCy, isBall ? ballR + 10 : rh * 0.60, 0, 7);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,196,0,.85)'; ctx.stroke();
    }
    if (powers.magnetT > 0 && state === 'run') {
      var mr = (isBall ? ballR + 22 : rh * 0.75) + rh * 0.18 * Math.sin(performance.now() / 180);
      ctx.beginPath(); ctx.arc(cx, auraCy, mr, 0, 7);
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,120,160,.55)'; ctx.stroke();
    }

    /* shadow (not over a gap) */
    var overGap = false;
    for (var gi = 0; gi < obstacles.length; gi++) {
      var go = obstacles[gi];
      if (go.type === 'gap' && cx > go.x && cx < go.x + go.w) overGap = true;
    }
    if (!overGap && runner.y > -10) {
      var shScale = Math.max(0.35, 1 - Math.max(0, runner.y) / 320);
      ctx.beginPath(); ctx.ellipse(cx, gy + 10, (isBall ? ballR * 1.15 : rw * 0.42) * shScale, 6 * shScale, 0, 0, 7);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
    }
  }

  function draw(){
    drawBackground();
    var i;
    for (i = 0; i < obstacles.length; i++) if (obstacles[i].type === 'gap') drawObstacle(obstacles[i]);
    for (i = 0; i < coins.length; i++) drawCoin(coins[i]);
    for (i = 0; i < pickups.length; i++) drawPickup(pickups[i]);
    for (i = 0; i < obstacles.length; i++) if (obstacles[i].type !== 'gap') drawObstacle(obstacles[i]);
    drawRunner();

    if (ZONES[zoneIdx].type === 'park') {
      ctx.strokeStyle = 'rgba(30,120,50,.65)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      var tuftOff = scrollGround % 130;
      for (var tx = -tuftOff; tx < W + 130; tx += 130) {
        var bx = tx + 46;
        ctx.beginPath();
        ctx.moveTo(bx, H - 2); ctx.quadraticCurveTo(bx - 3, H - 12, bx - 7, H - 15);
        ctx.moveTo(bx + 5, H - 2); ctx.quadraticCurveTo(bx + 5, H - 13, bx + 3, H - 18);
        ctx.moveTo(bx + 10, H - 2); ctx.quadraticCurveTo(bx + 12, H - 11, bx + 16, H - 14);
        ctx.stroke();
      }
    }
    for (var k = particles.length - 1; k >= 0; k--) {
      var p = particles[k];
      if (p.ring) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(' + p.col + ',' + (0.8 * (p.life / p.max)).toFixed(3) + ')';
        ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
        ctx.fillStyle = 'rgba(' + p.col + ',' + (0.55 * (p.life / p.max)).toFixed(3) + ')';
        ctx.fill();
      }
    }
    if (powers.slowT > 0 && state === 'run') {
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
      vg.addColorStop(0, 'rgba(80,110,255,0)'); vg.addColorStop(1, 'rgba(80,110,255,.28)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
  }

  /* ---------- HUD ---------- */
  var lastPowerHud = '';
  function updatePowerHud(){
    var chips = [];
    if (powers.shield) chips.push('<span class="power-chip shield">ESCUDO</span>');
    if (powers.magnetT > 0) chips.push('<span class="power-chip magnet">IMÁN <b>' + Math.ceil(powers.magnetT) + '</b></span>');
    if (powers.starT > 0) chips.push('<span class="power-chip star">ESTRELLA <b>' + Math.ceil(powers.starT) + '</b></span>');
    if (powers.slowT > 0) chips.push('<span class="power-chip slow">CÁMARA LENTA <b>' + Math.ceil(powers.slowT) + '</b></span>');
    var html = chips.join('');
    if (html !== lastPowerHud) { powerHud.innerHTML = html; lastPowerHud = html; }
  }
  function updateHud(){
    scoreVal.textContent = score;
    bestVal.textContent = Math.max(best, score);
    levelVal.textContent = level;
    speedVal.textContent = (speed / 305).toFixed(1) + 'x';
    zoneFill.style.width = Math.round(((score % 500) / 500) * 100) + '%';
    zoneLab.textContent = 'ZONA: ' + ZONES[zoneIdx].short + ' · FALTAN ' + (500 - (score % 500));
    if (combo >= 1) {
      comboHud.textContent = 'COMBO x' + Math.min(8, combo + 1);
      comboHud.classList.add('show');
    } else {
      comboHud.classList.remove('show');
    }
    updatePowerHud();
  }

  /* ---------- spawning ---------- */
  function spawnObstacle(){
    var pool = [
      { type: 'cone', w: 40, h: 52, weight: 3 },
      { type: 'barrier', w: 78, h: 46, weight: 3 },
      { type: 'block', w: 50, h: 50, weight: 3 }
    ];
    if (runTime > 6) {
      pool.push({ type: 'bird', w: 58, h: 34, bottom: 48, weight: 3 });
      pool.push({ type: 'sign', w: 92, h: 42, bottom: 54, weight: 2 });
    }
    if (runTime > 13) pool.push({ type: 'tall', w: 54, h: 165, weight: 2.4 });
    if (runTime > 19) pool.push({ type: 'gap', w: 100 + Math.random() * 38, h: 0, weight: 2.2 });
    var total = 0, i;
    for (i = 0; i < pool.length; i++) total += pool[i].weight;
    var pick = Math.random() * total, t = pool[0];
    for (i = 0; i < pool.length; i++) { pick -= pool[i].weight; if (pick <= 0) { t = pool[i]; break; } }
    obstacles.push({ type: t.type, w: t.w, h: t.h, bottom: t.bottom || 0,
      x: W + 60, passed: false, minClear: Infinity, phase: Math.random() * 6.28 });
    var gapPx = 360 + Math.random() * 300 - Math.min(90, runTime * 2);
    if (t.type === 'tall' || t.type === 'gap') gapPx += 130;
    spawnIn = Math.max(0.62, gapPx / speed);
  }
  function spawnCoins(){
    var pattern = Math.floor(Math.random() * 4);
    var startX = W + 60, i, n;
    if (pattern === 0) { /* low line: run through it */
      n = 6;
      for (i = 0; i < n; i++) coins.push({ x: startX + i * 44, h: 36, phase: i * 0.6 });
    } else if (pattern === 1) { /* arc: jump through it */
      n = 7;
      for (i = 0; i < n; i++) {
        var t = i / (n - 1);
        coins.push({ x: startX + i * 44, h: 40 + Math.sin(t * Math.PI) * 105, phase: i * 0.6 });
      }
    } else if (pattern === 2) { /* high line: double jump */
      n = 5;
      for (i = 0; i < n; i++) coins.push({ x: startX + i * 44, h: 185, phase: i * 0.6 });
    } else { /* stairs up and down */
      var hs = [36, 80, 125, 170, 125, 80, 36];
      for (i = 0; i < hs.length; i++) coins.push({ x: startX + i * 44, h: hs[i], phase: i * 0.6 });
    }
    coinIn = 2.4 + Math.random() * 1.8;
  }
  function spawnPower(){
    for (var i = 0; i < obstacles.length; i++)
      if (obstacles[i].x > W - 90) { powerIn = 0.6; return; }
    var kinds = ['shield', 'magnet', 'star', 'slow'];
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    pickups.push({ kind: kind, x: W + 60, h: Math.random() < 0.5 ? 58 : 138, phase: Math.random() * 6.28 });
    powerIn = 12 + Math.random() * 7;
  }

  /* ---------- powers / combo / level ---------- */
  function activatePower(kind){
    addStat('power', 1);
    bonusScore += 5;
    var cxPct = Math.round(((runner.x + runnerW() / 2) / W) * 100);
    popWord(POWER_STYLE[kind].label, Math.max(18, Math.min(82, cxPct)), 24, POWER_STYLE[kind].bg);
    sPower(); vibrate(35);
    if (kind === 'shield') powers.shield = true;
    else if (kind === 'magnet') powers.magnetT = 8;
    else if (kind === 'star') powers.starT = 6;
    else if (kind === 'slow') powers.slowT = 5;
    burst(runner.x + runnerW() / 2, groundY() - runner.y - runnerH() * 0.5,
          ['255,255,255', '255,221,70'], 12);
  }
  function nearMiss(){
    combo++;
    if (combo > maxCombo) maxCombo = combo;
    var mult = Math.min(8, combo + 1);
    bonusScore += 5 * mult;
    addStat('near', 1);
    var cxPct = Math.round(((runner.x + runnerW() / 2) / W) * 100);
    popWord('¡CERCA! x' + mult, Math.max(20, Math.min(80, cxPct)), 30, '#FF8A5C');
    sNear(combo); vibrate(20);
    comboHud.classList.remove('show'); void comboHud.offsetWidth;
  }
  function checkLevel(){
    var newLevel = 1 + Math.floor(score / 500);
    if (newLevel > level) {
      level = newLevel;
      prevZoneIdx = zoneIdx;
      zoneIdx = (level - 1) % ZONES.length;
      zoneMix = 0;
      document.getElementById('zbLevel').textContent = 'NIVEL ' + level;
      document.getElementById('zbName').textContent = ZONES[zoneIdx].name;
      zoneBanner.classList.remove('show'); void zoneBanner.offsetWidth;
      zoneBanner.classList.add('show');
      sCheer(); vibrate(60);
      for (var i = 0; i < 26; i++)
        particles.push({ x: Math.random() * W, y: 30 + Math.random() * 90,
          vx: (Math.random() - 0.5) * 90, vy: 40 + Math.random() * 90,
          life: 0.9, max: 0.9, r: 3 + Math.random() * 3.5,
          col: ['255,221,70', '117,249,76', '83,181,249', '255,120,180'][i % 4] });
    }
  }

  /* ---------- update ---------- */
  function update(dtReal){
    /* power timers run in real time, even in slow motion */
    if (powers.magnetT > 0) powers.magnetT -= dtReal;
    if (powers.starT > 0) powers.starT -= dtReal;
    if (powers.slowT > 0) powers.slowT -= dtReal;
    if (powers.invulnT > 0) powers.invulnT -= dtReal;
    if (duckTimer > 0) duckTimer -= dtReal;
    if (zoneMix < 1) zoneMix = Math.min(1, zoneMix + dtReal / 1.2);
    ducking = (duckHeld || duckTimer > 0) && !runner.jumping;

    var dt = dtReal * (powers.slowT > 0 ? 0.55 : 1);
    runTime += dt;
    speed = Math.min(790, 305 + runTime * 9.5);
    distPx += speed * dt;
    score = Math.floor(distPx / 24) + bonusScore;
    checkLevel();
    if (score > mstate.stats.score) { mstate.stats.score = score; checkMissions(); }

    if (ducking || rollT > 0) {
      var prevRev = Math.floor(rollAngle / (Math.PI * 2));
      rollAngle += (speed * dt / Math.max(18, runnerH() * 0.26)) * (ducking ? 1 : rollT);
      if (ducking && Math.floor(rollAngle / (Math.PI * 2)) > prevRev)
        noiseBurst(0.05, 320, 160, 0.04); /* soft rumble, once per revolution */
    }
    if (ducking) rollT = Math.min(1, rollT + dtReal / 0.11);
    else if (rollT > 0) rollT = Math.max(0, rollT - dtReal / 0.11);

    scrollFar += speed * 0.22 * dt;
    scrollNear += speed * 0.48 * dt;
    scrollGround += speed * dt;
    scrollHills += speed * 0.10 * dt;
    cloudT += dt;

    runner.bobT += dt;
    if (runner.squash > 0) runner.squash -= dt;
    if (runner.flipT > 0) runner.flipT -= dt;

    if (runner.jumping) {
      runner.vy -= 2500 * dt;
      runner.y += runner.vy * dt;
      if (runner.y <= 0) {
        runner.y = 0; runner.jumping = false; runner.jumpsLeft = 1; runner.squash = 0.09;
        ducking = duckHeld || duckTimer > 0;
        sLand();
        for (var q = 0; q < 10; q++)
          particles.push({ x: runner.x + 14 + Math.random() * 52, y: groundY() - 3,
            vx: (Math.random() - 0.5) * 190, vy: -25 - Math.random() * 60,
            life: 0.4, max: 0.4, r: 3 + Math.random() * 3.5, col: '210,205,235' });
      }
    }

    spawnIn -= dt; if (spawnIn <= 0) spawnObstacle();
    coinIn -= dt; if (coinIn <= 0) spawnCoins();
    powerIn -= dt; if (powerIn <= 0) spawnPower();

    var rh = runnerH(), rw = runnerW();
    var rLeft = runner.x + rw * 0.22, rRight = runner.x + rw * 0.78;
    var rBottom = runner.y;
    var rTop = runner.y + rh * (ducking ? 0.40 : 0.78);
    var rcx = runner.x + rw / 2, rcyH = runner.y + rh * 0.45; /* center height above ground */

    /* obstacles */
    for (var i = obstacles.length - 1; i >= 0; i--) {
      var o = obstacles[i];
      o.x -= speed * dt;
      var oLeft = o.x + 5, oRight = o.x + o.w - 5;
      var oBot = obstacleBottom(o), oTop = obstacleTop(o);

      /* near-miss clearance while horizontally overlapping */
      if (o.type !== 'gap' && rRight > oLeft - 4 && rLeft < oRight + 4) {
        var clear;
        if (rBottom >= oTop) clear = rBottom - oTop;          /* jumped over it */
        else if (rTop <= oBot) clear = oBot - rTop;           /* ducked under it */
        else clear = -1;                                      /* touching */
        if (clear >= 0 && clear < o.minClear) o.minClear = clear;
      }

      if (!o.passed && o.x + o.w < runner.x) {
        o.passed = true; cleared++;
        addStat('clear', 1);
        sClear();
        if (o.type !== 'gap' && powers.starT <= 0 && powers.invulnT <= 0) {
          if (o.minClear <= 30) nearMiss();
          else combo = 0;
        }
        if (cleared % 10 === 0) popWord(cleared + ' SUPERADOS', 50, 20);
      }
      if (o.x + o.w < -70) { obstacles.splice(i, 1); continue; }

      /* collision */
      var hit = false;
      if (o.type === 'gap') {
        if (!runner.jumping && runner.y <= 1 && rcx > o.x + 12 && rcx < o.x + o.w - 12) hit = true;
      } else {
        if (rRight > oLeft && rLeft < oRight && rBottom < oTop - 4 && rTop > oBot + 2) hit = true;
      }
      if (hit) {
        if (powers.starT > 0) {
          if (o.type === 'gap') {
            runner.jumping = true; runner.vy = 980; runner.jumpsLeft = 1; ducking = false;
            popWord('¡SALTO ESTRELLA!', 50, 30, '#FFDD46'); sDouble();
          } else {
            obstacles.splice(i, 1);
            bonusScore += 10; cleared++; addStat('clear', 1);
            burst(o.x + o.w / 2, groundY() - Math.max(oTop, 30), null, 18);
            popWord('¡PUM! +10', Math.round(((o.x + o.w / 2) / W) * 100), 32, '#FFDD46');
            sSmash(); vibrate(40);
          }
          continue;
        }
        if (powers.invulnT > 0) continue;
        if (powers.shield) {
          powers.shield = false; powers.invulnT = 1.6;
          sShield(); vibrate(70);
          popWord('¡EL ESCUDO TE SALVÓ!', 50, 26, '#7CE7FF');
          burst(rcx, groundY() - rcyH, ['124,231,255', '255,255,255'], 20);
          if (o.type === 'gap') {
            runner.jumping = true; runner.vy = 980; runner.jumpsLeft = 1; ducking = false;
          } else {
            obstacles.splice(i, 1);
            cleared++; addStat('clear', 1);
          }
          combo = 0;
          continue;
        }
        crash(o.type === 'gap');
        return;
      }
    }

    /* coins */
    for (var ci2 = coins.length - 1; ci2 >= 0; ci2--) {
      var c = coins[ci2];
      c.x -= speed * dt;
      var dx = rcx - c.x, dy = rcyH - c.h;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (powers.magnetT > 0 && dist < 200 && dist > 1) {
        var pull = 560 * dtReal;
        c.x += (dx / dist) * pull;
        c.h += (dy / dist) * pull;
        dx = rcx - c.x; dy = rcyH - c.h; dist = Math.sqrt(dx * dx + dy * dy);
      }
      if (dist < 46) {
        coins.splice(ci2, 1);
        runCoins++; wallet.coins++; bonusScore += 2;
        saveWallet(); updateCoins();
        addStat('coins', 1);
        sCoin();
        burst(c.x, groundY() - c.h, ['255,221,70', '255,196,0', '255,255,255'], 7);
        continue;
      }
      if (c.x < -40) coins.splice(ci2, 1);
    }

    /* power pickups */
    for (var pi = pickups.length - 1; pi >= 0; pi--) {
      var p = pickups[pi];
      p.x -= speed * dt;
      var pdx = rcx - p.x, pdy = rcyH - p.h;
      if (Math.sqrt(pdx * pdx + pdy * pdy) < 52) {
        pickups.splice(pi, 1);
        activatePower(p.kind);
        continue;
      }
      if (p.x < -50) pickups.splice(pi, 1);
    }

    for (var k = particles.length - 1; k >= 0; k--) {
      var pt = particles[k];
      if (pt.ring) { pt.r += 190 * dt; }
      else { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 300 * dt; }
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(k, 1);
    }

    score = Math.floor(distPx / 24) + bonusScore;
    updateHud();
  }

  function loop(ts){
    if (state !== 'run') return;
    var dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    update(dt);
    if (state === 'run') { draw(); raf = requestAnimationFrame(loop); }
  }

  /* ---------- flow ---------- */
  function resetRun(){
    distPx = 0; score = 0; bonusScore = 0; cleared = 0; level = 1;
    speed = 305; runTime = 0; runCoins = 0; combo = 0; maxCombo = 0;
    obstacles = []; coins = []; pickups = []; particles = [];
    spawnIn = 0.95; coinIn = 1.1; powerIn = 7.5;
    powers = { shield: false, magnetT: 0, starT: 0, slowT: 0, invulnT: 0 };
    duckHeld = false; duckTimer = 0; ducking = false; rollAngle = 0; rollT = 0;
    lastJumpPressAt = 0; gesture = null;
    zoneIdx = 0; prevZoneIdx = 0; zoneMix = 1;
    runner.y = 0; runner.vy = 0; runner.jumping = false; runner.jumpsLeft = 1;
    runner.rot = 0; runner.flipT = 0; runner.squash = 0;
    runMissionRewards = [];
    wasBest = false; fellInGap = false;
    lastPowerHud = '__reset__';
    updateHud();
  }
  function startRun(){
    runId++;
    resetRun();
    addStat('runs', 1);
    startOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    shopOverlay.classList.add('hidden'); shopOpen = false;
    try { window.scrollTo(0, 0); } catch(e) {}
    state = 'run';
    draw();
    popWord('¡VAMOS!', 50, 32, '#75F94C');
    sGo();
    lastTs = performance.now();
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }
  function crash(inGap){
    state = 'over';
    ducking = false; duckHeld = false; rollT = 0;
    fellInGap = !!inGap;
    if (raf) cancelAnimationFrame(raf);
    sCrash(); vibrate(220);
    runner.rot = 0;
    var myRun = runId;
    if (!inGap) burst(runner.x + 50, groundY() - 50, null, 18);
    draw();
    var spin = setInterval(function(){
      if (state !== 'over' || myRun !== runId) { clearInterval(spin); return; }
      if (inGap) runner.y -= 7;
      else runner.rot += 0.32;
      for (var k = particles.length - 1; k >= 0; k--) {
        var p = particles[k];
        if (!p.ring) { p.x += p.vx * 0.03; p.y += p.vy * 0.03; p.vy += 9; }
        p.life -= 0.03;
        if (p.life <= 0) particles.splice(k, 1);
      }
      draw();
      if ((!inGap && runner.rot >= Math.PI * 0.55) || (inGap && runner.y < -110)) clearInterval(spin);
    }, 30);
    if (!reducedMotion) {
      wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
    }
    flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
    popWord(inGap ? '¡AL HUECO!' : '¡CHOQUE!', 50, 30, '#E93323');
    combo = 0; updateHud();

    if (score > best) { best = score; wasBest = true; lsSet('andresRunBest', String(best)); }
    document.getElementById('startBest').textContent = best;
    if (score > mstate.stats.score) { mstate.stats.score = score; checkMissions(); }

    var rank = score < 100 ? 'NOVATO' : score < 300 ? 'CORREDOR' : score < 600 ? 'VELOZ'
             : score < 1000 ? 'RAYO' : 'LEYENDA TURBO';
    document.getElementById('overTitle').textContent = inGap ? '¡AL HUECO!' : '¡CHOQUE!';
    document.getElementById('rankTag').textContent = rank;
    document.getElementById('finalScore').textContent = score;
    document.getElementById('finalBest').textContent = best;
    document.getElementById('finalCoins').textContent = runCoins;
    document.getElementById('finalCleared').textContent = cleared;
    document.getElementById('newBestTag').style.display = wasBest ? 'inline-block' : 'none';

    var rewardsEl = document.getElementById('missionRewards');
    rewardsEl.textContent = '';
    if (runMissionRewards.length) {
      runMissionRewards.forEach(function(r){
        var div = document.createElement('div');
        div.className = 'mission-reward';
        div.textContent = 'Misión cumplida: ' + r.text + '  ·  +' + r.reward + ' monedas';
        rewardsEl.appendChild(div);
      });
      rewardsEl.hidden = false;
    } else {
      rewardsEl.hidden = true;
    }

    pendingScore = score; scoreSaved = false;
    var nameForm = document.getElementById('nameForm');
    var nameInput = document.getElementById('nameInput');
    nameForm.style.display = '';
    document.getElementById('savedMsg').hidden = true;
    nameInput.value = lastName;
    var makesTop5 = scores.length < 5 || score > scores[scores.length - 1].score;
    document.getElementById('nameLabel').innerHTML = makesTop5
      ? '¡ENTRASTE AL <b>TOP 5!</b> PON TU NOMBRE'
      : 'PON TU NOMBRE PARA TU PUNTUACIÓN';
    renderBoard(null);

    setTimeout(function(){
      if (state !== 'over' || myRun !== runId) return;
      overOverlay.classList.remove('hidden');
      if (wasBest) sCheer();
    }, 700);
  }
  function pauseGame(){
    if (state !== 'run') return;
    state = 'pause';
    if (raf) cancelAnimationFrame(raf);
    pauseOverlay.classList.remove('hidden');
  }
  function resumeGame(){
    if (state !== 'pause') return;
    pauseOverlay.classList.add('hidden');
    state = 'run'; lastTs = performance.now();
    raf = requestAnimationFrame(loop);
  }

  /* ---------- actions: jump / double jump / duck ---------- */
  function doJump(){
    if (state !== 'run') return;
    audio();
    if (!runner.jumping) {
      runner.jumping = true; runner.vy = 930; runner.jumpsLeft = 1; runner.squash = 0;
      ducking = false; duckTimer = 0; rollT = 0;
      lastJumpAt = Date.now();
      addStat('jumps', 1);
      sJump();
      for (var i = 0; i < 6; i++)
        particles.push({ x: runner.x + 16 + Math.random() * 44, y: groundY() - 3,
          vx: (Math.random() - 0.5) * 140, vy: -15 - Math.random() * 40,
          life: 0.35, max: 0.35, r: 3 + Math.random() * 3, col: '210,205,235' });
    } else if (runner.jumpsLeft > 0) {
      runner.jumpsLeft = 0;
      runner.vy = 845;
      runner.flipT = 0.45;
      addStat('double', 1);
      sDouble(); vibrate(15);
      particles.push({ x: runner.x + runnerW() / 2, y: groundY() - runner.y + 6,
        vx: 0, vy: 0, life: 0.32, max: 0.32, r: 12, col: '255,221,70', ring: true });
      popWord('¡DOBLE SALTO!', Math.round(((runner.x + runnerW() / 2) / W) * 100), 26, '#53B5F9');
    }
  }
  function startDuck(fromSwipe){
    if (state !== 'run') return;
    audio();
    var wasDucking = ducking;
    if (runner.jumping) {
      /* swipe down right after a tap cancels the little hop into a duck;
         later in the air it slams you down fast */
      if (fromSwipe && Date.now() - lastJumpAt < 230 && runner.y < 75) {
        runner.y = 0; runner.vy = 0; runner.jumping = false; runner.jumpsLeft = 1;
      } else {
        runner.vy = Math.min(runner.vy, -980);
      }
    }
    duckTimer = Math.max(duckTimer, 0.62);
    ducking = !runner.jumping;
    if (!wasDucking) { addStat('duck', 1); sDuck(); }
  }

  /* ---------- shop UI ---------- */
  function renderShop(){
    var wrapEl = document.getElementById('shopCats');
    wrapEl.textContent = '';
    SHOP.forEach(function(cat){
      var section = document.createElement('div'); section.className = 'shop-cat';
      var h = document.createElement('h3'); h.textContent = cat.title;
      section.appendChild(h);
      var grid = document.createElement('div'); grid.className = 'shop-grid';
      cat.items.forEach(function(item){
        var owned = wallet.owned.indexOf(item.id) >= 0;
        var equipped = wallet.equip[cat.cat] === item.id;
        var btn = document.createElement('button');
        btn.className = 'shop-item' + (equipped ? ' equipped' : '');
        btn.setAttribute('aria-label', item.name + (equipped ? ', equipado' : owned ? ', equipar' : ', cuesta ' + item.price + ' monedas'));
        var sw = document.createElement('span'); sw.className = 'swatch';
        sw.style.background = 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.55), transparent 55%), ' + item.color;
        var name = document.createElement('span'); name.className = 'iname'; name.textContent = item.name;
        btn.appendChild(sw); btn.appendChild(name);
        if (equipped) {
          var st = document.createElement('span'); st.className = 'istate'; st.textContent = 'EQUIPADO';
          btn.appendChild(st);
        } else if (owned) {
          var st2 = document.createElement('span'); st2.className = 'istate'; st2.textContent = 'EQUIPAR';
          btn.appendChild(st2);
        } else {
          var pr = document.createElement('span'); pr.className = 'iprice';
          var dot = document.createElement('span'); dot.className = 'coin-dot';
          pr.appendChild(dot);
          pr.appendChild(document.createTextNode(String(item.price)));
          btn.appendChild(pr);
        }
        btn.addEventListener('click', function(){ buyOrEquip(cat.cat, item); });
        grid.appendChild(btn);
      });
      section.appendChild(grid);
      wrapEl.appendChild(section);
    });
    updateCoins();
  }
  function shopMessage(text, isErr){
    var msg = document.getElementById('shopMsg');
    msg.textContent = text;
    msg.className = 'shop-msg' + (isErr ? ' err' : '');
  }
  function buyOrEquip(cat, item){
    audio();
    var owned = wallet.owned.indexOf(item.id) >= 0;
    if (!owned) {
      if (wallet.coins < item.price) {
        shopMessage('Te faltan ' + (item.price - wallet.coins) + ' monedas. ¡Recoge más en la carrera!', true);
        sError(); vibrate(60);
        var card = document.getElementById('shopCard');
        if (!reducedMotion) {
          card.classList.remove('shake-card'); void card.offsetWidth; card.classList.add('shake-card');
        }
        return;
      }
      wallet.coins -= item.price;
      wallet.owned.push(item.id);
      wallet.equip[cat] = item.id;
      saveWallet(); applyEquip(); renderShop();
      shopMessage('¡Comprado y equipado! Así se ve tu muñeco ahora.', false);
      sBuy(); vibrate(40);
      if (state !== 'run') draw();
      return;
    }
    wallet.equip[cat] = item.id;
    saveWallet(); applyEquip(); renderShop();
    shopMessage('Equipado. ¡A correr con estilo!', false);
    sClear();
    if (state !== 'run') draw();
  }
  function openShop(){
    audio();
    if (state === 'run') pauseGame();
    renderShop();
    shopMessage('Compra gorras, camisetas y zapatillas para tu muñeco.', false);
    shopOverlay.classList.remove('hidden');
    shopOpen = true;
  }
  function closeShop(){
    shopOverlay.classList.add('hidden');
    shopOpen = false;
  }

  /* ---------- input ---------- */
  /* One physical tap must cause exactly one jump.
     A single touch fires several events (pointerdown, touchstart, and a
     synthetic mousedown when the finger lifts). Listening to all of them
     made one tap sometimes jump twice: the synthetic mousedown arrives
     when the finger is released, which can be well after a short dedupe
     window, so it looked like a fresh second tap (an unwanted double
     jump). The jump button also bypassed the dedupe, so sliding the
     finger off it before lifting could fire that mousedown on the stage.
     Fix: listen to ONE event family only -- Pointer Events when the
     browser has them, otherwise touch, with mouse as a desktop fallback
     that ignores the synthetic mouse events following a touch. Every
     jump press (stage, button, keyboard) goes through pressJump(), whose
     small minimum gap absorbs contact bounce without eating a real fast
     double tap. Swipe down = roll into a ball. Buttons and the name
     field keep their own behaviour. */
  var HAS_POINTER = !!window.PointerEvent;
  var lastJumpPressAt = 0, lastTouchAt = 0, gesture = null;
  function pressJump(){
    if (state !== 'run') return;
    var now = Date.now();
    if (now - lastJumpPressAt < 60) return;
    lastJumpPressAt = now;
    doJump();
  }
  function isButtonOrInput(t){
    if (!t) return false;
    if (t.tagName === 'INPUT') return true;
    return !!(t.closest && t.closest('button'));
  }
  function handleTap(e){
    if (shopOpen) return;
    if (isButtonOrInput(e.target)) return;
    if (state !== 'run') return;
    /* preventDefault even for a press pressJump() will ignore, so the
       browser never synthesizes a mousedown for it later */
    if (e.cancelable) e.preventDefault();
    gesture = { y: (e.clientY !== undefined ? e.clientY :
               (e.touches && e.touches[0] ? e.touches[0].clientY : 0)), swiped: false };
    pressJump();
  }
  function handleMouseTap(e){
    /* desktop fallback only: drop synthetic mouse events after a touch */
    if (Date.now() - lastTouchAt < 800) return;
    handleTap(e);
  }
  function handleSwipeMove(clientY){
    if (!gesture || gesture.swiped || state !== 'run') return;
    if (clientY - gesture.y > 42) {
      gesture.swiped = true;
      startDuck(true);
    }
  }
  function endGesture(){ gesture = null; }
  if (HAS_POINTER) {
    document.addEventListener('pointerdown', handleTap);
    document.addEventListener('pointermove', function(e){ handleSwipeMove(e.clientY); });
    document.addEventListener('pointerup', endGesture);
    document.addEventListener('pointercancel', endGesture);
  } else {
    document.addEventListener('touchstart', function(e){
      lastTouchAt = Date.now(); handleTap(e);
    }, { passive: false });
    document.addEventListener('touchmove', function(e){
      lastTouchAt = Date.now();
      var t = e.touches && e.touches[0];
      if (t) handleSwipeMove(t.clientY);
    }, { passive: true });
    document.addEventListener('touchend', function(){
      lastTouchAt = Date.now(); endGesture();
    });
    document.addEventListener('touchcancel', function(){
      lastTouchAt = Date.now(); endGesture();
    });
    document.addEventListener('mousedown', handleMouseTap);
  }

  var jumpBtn = document.getElementById('jumpBtn');
  function jumpBtnDown(e){
    e.preventDefault(); e.stopPropagation();
    if (state === 'run') pressJump();
    else if (state === 'menu') { audio(); startRun(); }
  }
  if (HAS_POINTER) {
    jumpBtn.addEventListener('pointerdown', jumpBtnDown);
    /* swallow the touch event of the same tap so it can never be read
       as a second press */
    jumpBtn.addEventListener('touchstart', function(e){
      e.preventDefault(); e.stopPropagation();
    }, { passive: false });
  } else {
    jumpBtn.addEventListener('touchstart', function(e){
      lastTouchAt = Date.now(); jumpBtnDown(e);
    }, { passive: false });
    jumpBtn.addEventListener('mousedown', function(e){
      if (Date.now() - lastTouchAt < 800) return;
      jumpBtnDown(e);
    });
  }

  var duckBtn = document.getElementById('duckBtn');
  function duckDown(e){
    e.preventDefault(); e.stopPropagation();
    duckBtn.classList.add('held');
    if (state === 'run') { duckHeld = true; startDuck(false); }
  }
  function duckUp(){
    duckBtn.classList.remove('held');
    duckHeld = false;
    if (!duckTimer) ducking = false;
  }
  if (HAS_POINTER) {
    duckBtn.addEventListener('pointerdown', duckDown);
    duckBtn.addEventListener('pointerup', duckUp);
    duckBtn.addEventListener('pointerleave', duckUp);
    duckBtn.addEventListener('pointercancel', duckUp);
    duckBtn.addEventListener('touchstart', function(e){
      e.preventDefault(); e.stopPropagation();
    }, { passive: false });
  } else {
    duckBtn.addEventListener('touchstart', function(e){
      lastTouchAt = Date.now(); duckDown(e);
    }, { passive: false });
    duckBtn.addEventListener('touchend', function(e){
      e.preventDefault(); lastTouchAt = Date.now(); duckUp();
    }, { passive: false });
    duckBtn.addEventListener('touchcancel', function(){
      lastTouchAt = Date.now(); duckUp();
    });
    duckBtn.addEventListener('mousedown', function(e){
      if (Date.now() - lastTouchAt < 800) return;
      duckDown(e);
    });
    duckBtn.addEventListener('mouseup', duckUp);
    duckBtn.addEventListener('mouseleave', duckUp);
  }

  document.addEventListener('keydown', function(e){
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (e.repeat) return;
      if (shopOpen) return;
      if (state === 'menu') { audio(); startRun(); }
      else if (state === 'run') pressJump();
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      if (e.repeat) return;
      if (state === 'run') { duckHeld = true; duckBtn.classList.add('held'); startDuck(false); }
    }
    if (e.code === 'Escape') {
      if (shopOpen) closeShop();
      else if (state === 'run') pauseGame();
      else if (state === 'pause') resumeGame();
    }
    if (e.code === 'KeyP') {
      if (state === 'run') pauseGame();
      else if (state === 'pause') resumeGame();
    }
  });
  document.addEventListener('keyup', function(e){
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      duckHeld = false;
      duckBtn.classList.remove('held');
      if (!duckTimer) ducking = false;
    }
  });

  document.getElementById('playBtn').addEventListener('click', function(){ audio(); startRun(); });
  document.getElementById('againBtn').addEventListener('click', function(){ audio(); startRun(); });
  document.getElementById('restartBtn').addEventListener('click', function(){ audio(); startRun(); });
  document.getElementById('restartBtn2').addEventListener('click', function(){ audio(); startRun(); });
  document.getElementById('resumeBtn').addEventListener('click', resumeGame);
  document.getElementById('pauseBtn').addEventListener('click', function(){
    if (state === 'run') pauseGame(); else if (state === 'pause') resumeGame();
  });
  document.getElementById('shopBtn').addEventListener('click', openShop);
  document.getElementById('startShopBtn').addEventListener('click', openShop);
  document.getElementById('overShopBtn').addEventListener('click', openShop);
  document.getElementById('shopCloseBtn').addEventListener('click', closeShop);
  document.getElementById('shopDoneBtn').addEventListener('click', closeShop);

  document.getElementById('nameForm').addEventListener('submit', function(e){
    e.preventDefault();
    if (scoreSaved || state !== 'over') return;
    scoreSaved = true;
    var name = document.getElementById('nameInput').value.trim().slice(0, 16) || 'JUGADOR';
    lastName = name;
    var entry = { id: Date.now() + '-' + Math.floor(Math.random() * 1e6), name: name, score: pendingScore };
    scores.push(entry);
    scores.sort(function(a, b){ return b.score - a.score; });
    scores = scores.slice(0, 5);
    saveScores();
    var place = scores.indexOf(entry);
    document.getElementById('nameForm').style.display = 'none';
    var msg = document.getElementById('savedMsg');
    msg.textContent = place >= 0
      ? '¡Guardado, ' + name + '! Quedaste en el lugar ' + (place + 1) + ' del Top 5.'
      : '¡Guardado, ' + name + '! Todavía no entras al Top 5. ¡Inténtalo otra vez!';
    msg.hidden = false;
    renderBoard(place >= 0 ? entry.id : null);
    if (place === 0) sCheer(); else sClear();
  });

  var muteBtn = document.getElementById('muteBtn');
  function applyMute(){
    muteBtn.classList.toggle('muted', muted);
    muteBtn.setAttribute('aria-label', muted ? 'Activar sonido' : 'Silenciar sonido');
  }
  muteBtn.addEventListener('click', function(){
    muted = !muted;
    lsSet('andresRunMuted', muted ? '1' : '0');
    applyMute();
    if (!muted) { audio(); sClear(); }
  });

  document.addEventListener('visibilitychange', function(){
    if (document.hidden && state === 'run') pauseGame();
  });
  window.addEventListener('resize', resize);

  /* ---------- init ---------- */
  bestVal.textContent = best;
  document.getElementById('startBest').textContent = best;
  updateCoins();
  applyEquip();
  applyMute();
  renderBoard(null);
  renderMissions();
  updateHud();
  resize();
  draw();

  var idleLast = performance.now();
  function idle(ts){
    if (state === 'menu') {
      var dt = Math.min(0.05, (ts - idleLast) / 1000 || 0.016);
      cloudT += dt; scrollFar += dt * 7; scrollNear += dt * 14; scrollHills += dt * 3.5;
      draw();
    }
    idleLast = ts;
    requestAnimationFrame(idle);
  }
  requestAnimationFrame(idle);
})();
