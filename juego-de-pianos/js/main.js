/* ---------- Flujo de partida ---------- */
function startSong(song) {
  audio();
  stopCurrent();
  G = newGame(song);
  document.getElementById("view-menu").classList.add("hidden");
  document.getElementById("view-results").classList.add("hidden");
  document.getElementById("view-game").classList.remove("hidden");
  document.getElementById("hudSong").textContent = displayTitle(song);
  document.querySelectorAll("#milestones .ms-icon").forEach(function (ic) { ic.classList.remove("lit"); });
  document.getElementById("hudScore").textContent = "0";
  document.getElementById("pauseOverlay").classList.add("hidden");
  buildKeysRow(); updateCombo(); updateFever(); resize();
  /* Cuenta atrás 3 · 2 · 1 con reloj de pared: el "3" y el "2" duran un
     tiempo cada uno y, en el instante en que toca el "1", el bucle llama
     a beginAudio() y la canción empieza a sonar. El conteo no depende
     del reloj de audio, así que nunca se queda frizado en un número. */
  G.musicWall = performance.now() + COUNT_BEAT * 2000;
  G.playing = true;
}
/* Arranca el audio de la canción: lo llama el bucle justo cuando el
   conteo llega al "1", para que el número y la música salgan a la vez */
function beginAudio() {
  if (!G || G.started) return;
  G.started = true;
  if (actx.state === "suspended") actx.resume();
  var src = actx.createBufferSource(); src.buffer = G.song.buffer;
  var gain = actx.createGain(); gain.gain.value = 0.9;
  src.connect(gain); gain.connect(actx.destination);
  G.source = src; G.startAt = actx.currentTime + 0.05;
  G.timeAnchor = -0.05; G.wallAnchor = performance.now(); G.wallClock = false;
  src.start(G.startAt);
}
function stopCurrent() {
  if (G && G.source) { try { G.source.onended = null; G.source.stop(); } catch (e) {} }
  if (G) { G.playing = false; G.source = null; }
}
function finishSong() {
  G.finished = true; G.playing = false;
  var total = G.perfect + G.good + G.miss;
  var acc = total ? Math.round((G.perfect + G.good * 0.5) / total * 100) : 100;
  var stars = acc >= 85 ? 3 : acc >= 60 ? 2 : 1;
  document.getElementById("resSong").textContent = displayTitle(G.song);
  document.getElementById("resStars").innerHTML = [1, 2, 3].map(function (i) { return i <= stars ? "⭐" : '<span class="off">⭐</span>'; }).join("");
  document.getElementById("resScore").textContent = G.score.toLocaleString(lang === "en" ? "en-US" : "es-ES");
  document.getElementById("resAcc").textContent = acc + "%";
  document.getElementById("resCombo").textContent = G.maxCombo;
  document.getElementById("resMult").textContent = "×" + G.maxMult;
  document.getElementById("resPerfect").textContent = G.perfect;
  document.getElementById("resGood").textContent = G.good;
  document.getElementById("resMiss").textContent = G.miss;
  document.getElementById("view-game").classList.add("hidden");
  document.getElementById("view-results").classList.remove("hidden");
  blip(784, 0.2, 0.07, "triangle"); setTimeout(function () { blip(988, 0.2, 0.07, "triangle"); }, 160); setTimeout(function () { blip(1175, 0.34, 0.07, "triangle"); }, 320);
}
function pauseGame() {
  if (!G || !G.playing || G.finished) return;
  G.frozenSt = songTime(); G.pauseWall = performance.now();
  G.paused = true; actx.suspend();
  document.getElementById("pauseOverlay").classList.remove("hidden");
}
function resumeGame() {
  if (!G) return;
  var now = performance.now();
  if (!G.started) { G.musicWall += now - G.pauseWall; } /* el conteo sigue donde iba */
  else if (G.wallClock) { G.timeAnchor = G.frozenSt; G.wallAnchor = now; }
  else { G.timeAnchor = actx.currentTime - G.startAt; G.wallAnchor = now; }
  G.paused = false; actx.resume();
  document.getElementById("pauseOverlay").classList.add("hidden");
}
function quitToMenu() {
  if (actx && actx.state === "suspended") actx.resume();
  stopCurrent(); G = null;
  document.getElementById("view-game").classList.add("hidden");
  document.getElementById("view-results").classList.add("hidden");
  document.getElementById("view-menu").classList.remove("hidden");
}

/* ---------- Controles: teclado, tacto y ratón ---------- */
function currentKeys() { return settings.lanes === 5 ? KEYS_5 : KEYS_4; }
document.addEventListener("keydown", function (e) {
  if (e.repeat) return;
  if (e.code === "Space") { e.preventDefault(); if (G && G.playing) { if (G.paused) resumeGame(); else activateFever(); } return; }
  if (e.key === "Escape" && G && G.playing) { G.paused ? resumeGame() : pauseGame(); return; }
  var k = e.key.toLowerCase(), keys = currentKeys(), lane = keys.indexOf(k);
  if (lane < 0 && ARROW_MAP[e.key] !== undefined && settings.lanes === 4) lane = ARROW_MAP[e.key];
  if (lane >= 0) { e.preventDefault(); pressLane(lane); }
});
document.addEventListener("keyup", function (e) {
  var k = e.key.toLowerCase(), keys = currentKeys(), lane = keys.indexOf(k);
  if (lane < 0 && ARROW_MAP[e.key] !== undefined && settings.lanes === 4) lane = ARROW_MAP[e.key];
  if (lane >= 0) releaseLane(lane);
});
function buildKeysRow() {
  var keys = currentKeys();
  var kr = document.getElementById("keysRow"); if (!kr) return; kr.innerHTML = "";
  keys.forEach(function (k, i) { var s = document.createElement("span"); s.className = "kbd"; s.textContent = k.toUpperCase() + " · " + laneNames()[i]; kr.appendChild(s); });
  if (settings.lanes === 4) { var s2 = document.createElement("span"); s2.className = "kbd"; s2.textContent = tr("arrowsNote"); kr.appendChild(s2); }
}
/* === TOCAR LAS NOTAS DIRECTAMENTE, EN CUALQUIER PARTE ===
   Sin botones y sin línea de espera: el dedo/ratón toca el propio
   cuadrado de color en cuanto sale en la pantalla, arriba, en el
   medio o abajo. Tocar el cuadrado cuenta al instante, como en
   Piano Tiles; no hay que esperar a que llegue a la parte de abajo.
   El grado sigue premiando el ritmo: tocarlo justo cuando cruza la
   línea del fondo = PERFECTO; tocarlo antes (o un poco después)
   = BIEN, y suma igual al combo. La nota solo se pierde si sale
   por abajo sin que nadie la toque. */
function noteScreenPos(n, st) {
  var dt = n.time - st;
  var prog = 1 - dt / APPROACH;
  var pt = lanePoint(n.lane, Math.max(0, Math.min(1.04, prog)));
  /* El área de toque sigue EXACTAMENTE al cuadradito 3D dibujado:
     ancho tw = 0.76 del carril, alto th = 0.76 del carril más el
     grosor (depth) de la cara inferior. El centro visual del bloque
     está depth/2 más abajo que el centro de la cara superior, y el
     toque se mide contra ese bloque completo, esquinas incluidas. */
  var tw = pt.w * 0.76, th = pt.w * 0.76;
  var depth = Math.max(6, th * 0.2);
  return { x: pt.x, y: pt.y + depth / 2, hw: tw / 2, hh: (th + depth) / 2, dt: dt, prog: prog };
}
function findTappedNote(x, y) {
  if (!G) return null;
  var st = songTime(), best = null, bestScore = 1e9;
  G.notes.forEach(function (n) {
    if (n.state !== "pending") return;
    var p = noteScreenPos(n, st);
    if (p.prog < -0.05 || p.prog > 1.19) return; /* solo baldosas visibles en la pista */
    /* Rectángulo del bloque 3D dibujado + margen amplio para el dedo.
       CUALQUIER baldosa visible que el dedo toque responde: antes una
       compuerta de orden descartaba en silencio todo toque que no
       fuera sobre la baldosa "que seguía", y las teclas parecían no
       funcionar aunque se tocaran bien. Si dos baldosas se solapan
       bajo el dedo, gana la más cercana a la línea (la que sigue). */
    var dx = Math.abs(x - p.x) - p.hw, dy = Math.abs(y - p.y) - p.hh;
    var inside = dx <= 16 && dy <= 16;
    var dist = inside ? Math.max(0, Math.max(dx, dy)) / 60 : 1e9;
    if (!inside && n.duration > 0) {
      /* la expansión hacia atrás de la tecla larga también se puede tocar */
      var tp2 = noteScreenPos({ time: n.time + n.duration, lane: n.lane, duration: 0 }, st);
      var sdx = tp2.x - p.x, sdy = tp2.y - p.y, sl2 = sdx * sdx + sdy * sdy;
      var tt = sl2 > 0 ? Math.max(0, Math.min(1, ((x - p.x) * sdx + (y - p.y) * sdy) / sl2)) : 0;
      var qx = p.x + sdx * tt - x, qy = p.y + sdy * tt - y, rad = Math.max(46, p.hw + 12);
      if (qx * qx + qy * qy <= rad * rad) { inside = true; dist = 0.5; }
    }
    if (inside) {
      /* entre varias notas bajo el dedo, gana la más cercana a la línea */
      var score = Math.abs(p.dt) * 1000 + dist * 40;
      if (score < bestScore) { bestScore = score; best = { note: n, dt: p.dt, dist: dist }; }
    }
  });
  return best;
}
var holdPointers = {}; /* pointerId -> lane (notas largas tocadas) */
canvas.addEventListener("pointerdown", function (e) {
  if (!G || !G.playing || G.paused || G.finished) return;
  e.preventDefault();
  var r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  var hit = findTappedNote(x, y);
  if (!hit) return; /* toque fuera de un cuadrado: no castiga, no rompe combo */
  var n = hit.note, jt = judgeTime(), diff = n.time - jt;
  /* Sin espera: el cuadrado se puede tocar en cuanto se ve, en
     cualquier parte de la pantalla. El acierto se registra ya. */
  G.pressed[n.lane] = true; G.pressFx[n.lane] = 1;
  registerHit(n, diff);
  updateCombo();
  if (n.duration > 0) {
    holdPointers[e.pointerId] = n.lane;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  }
});
function endPointer(e) {
  var lane = holdPointers[e.pointerId];
  if (lane !== undefined) { delete holdPointers[e.pointerId]; releaseLane(lane); }
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);

/* ---------- UI del menú ---------- */
/* Tarjeta de ajustes del menú: dificultad, carriles (4 o 5) y
   calibración de audio. Los valores viven en `settings` y los usan el
   filtro de dificultad, el generador de notas, la geometría de la
   pista y el reloj de juicio. Los controles se enganchan solo si
   existen, para que su ausencia no detenga el resto del código. */
var diffSegEl = document.getElementById("diffSeg");
if (diffSegEl) diffSegEl.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return;
  settings.difficulty = b.dataset.diff;
  this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
});
var laneSegEl = document.getElementById("laneSeg");
if (laneSegEl) laneSegEl.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return;
  settings.lanes = parseInt(b.dataset.lanes, 10);
  this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
  buildKeysRow();
});
var calRangeEl = document.getElementById("calRange");
if (calRangeEl) calRangeEl.addEventListener("input", function () {
  settings.calibration = parseInt(this.value, 10);
  var cv = document.getElementById("calVal"); if (cv) cv.textContent = settings.calibration + " ms";
});
function playDemo(id) {
  audio(); /* dentro del toque: así iOS sí arranca el contexto de audio */
  var st = document.getElementById("loadStatus"); st.textContent = tr("preparing");
  var def = SONG_DEFS.filter(function (s) { return s.id === id; })[0];
  var ready = demoCache[id] ? Promise.resolve(demoCache[id]) : buildDemoSong(def).then(function (s) { demoCache[id] = s; return s; });
  ready.then(function (song) { st.textContent = ""; startSong(song); }).catch(function () { st.textContent = tr("prepFail"); });
}
document.getElementById("song1").addEventListener("click", function () { playDemo("song1"); });
document.getElementById("song2").addEventListener("click", function () { playDemo("song2"); });

/* ---------- Techno Duck: canción incluida (MP3 en assets/) ----------
   Se carga una sola vez, se decodifica y se le generan las notas con
   el mismo analizador que usa "Cargar mi música". El buffer se guarda
   para que, si cambias de 4 a 5 carriles, las notas se regeneren sin
   volver a descargar el archivo. */
var technoBuffer = null, technoSong = null, technoLanes = 0, technoLoading = false;
function playTechnoDuck() {
  if (technoLoading) return;
  audio(); /* dentro del toque: así iOS sí arranca el contexto de audio */
  var st = document.getElementById("loadStatus");
  if (technoSong && technoLanes === settings.lanes) { startSong(technoSong); return; }
  technoLoading = true;
  function makeNotes(buffer) {
    return generateBeatmap(buffer, "Techno Duck", function (pct) {
      st.textContent = tr("technoNotes").replace("{p}", pct);
    }).then(function (song) {
      song.title = "Techno Duck"; song.artist = "Canción incluida"; song.titleKey = "song3Name"; song.artistKey = "includedSong";
      technoSong = song; technoLanes = settings.lanes; technoLoading = false; st.textContent = "";
      startSong(song);
    });
  }
  if (technoBuffer) { makeNotes(technoBuffer).catch(function () { technoLoading = false; st.textContent = tr("technoFail"); }); return; }
  st.textContent = tr("technoLoading");
  fetch("assets/techno-duck.mp3").then(function (r) {
    if (!r.ok) throw new Error("fetch " + r.status);
    return r.arrayBuffer();
  }).then(function (ab) {
    st.textContent = tr("technoPrep");
    return decodeAudioFile(ab);
  }).then(function (buffer) {
    technoBuffer = buffer;
    return makeNotes(buffer);
  }).catch(function () {
    technoLoading = false;
    st.textContent = tr("technoLoadFail");
  });
}
document.getElementById("song3").addEventListener("click", playTechnoDuck);

/* ---------- Funkytown · Shrek: canción incluida (MP3 en assets/) ----------
   Mismo patrón que Techno Duck: se carga una sola vez, se decodifica y
   las notas se generan con el analizador de "Cargar mi música"; el
   buffer se guarda por si cambia el número de carriles. */
var funkyBuffer = null, funkySong = null, funkyLanes = 0, funkyLoading = false;
function playFunkytown() {
  if (funkyLoading) return;
  audio(); /* dentro del toque: así iOS sí arranca el contexto de audio */
  var st = document.getElementById("loadStatus");
  if (funkySong && funkyLanes === settings.lanes) { startSong(funkySong); return; }
  funkyLoading = true;
  function makeNotes(buffer) {
    return generateBeatmap(buffer, "Funkytown · Shrek", function (pct) {
      st.textContent = tr("funkyNotes").replace("{p}", pct);
    }).then(function (song) {
      song.title = "Funkytown · Shrek"; song.artist = "Canción incluida"; song.titleKey = "song4Name"; song.artistKey = "includedSong";
      funkySong = song; funkyLanes = settings.lanes; funkyLoading = false; st.textContent = "";
      startSong(song);
    });
  }
  if (funkyBuffer) { makeNotes(funkyBuffer).catch(function () { funkyLoading = false; st.textContent = tr("funkyFail"); }); return; }
  st.textContent = tr("funkyLoading");
  fetch("assets/shrek-funkytown.mp3").then(function (r) {
    if (!r.ok) throw new Error("fetch " + r.status);
    return r.arrayBuffer();
  }).then(function (ab) {
    st.textContent = tr("funkyPrep");
    return decodeAudioFile(ab);
  }).then(function (buffer) {
    funkyBuffer = buffer;
    return makeNotes(buffer);
  }).catch(function () {
    funkyLoading = false;
    st.textContent = tr("funkyLoadFail");
  });
}
document.getElementById("song4").addEventListener("click", playFunkytown);

/* ---------- Holly Dolly · Ieva's Polka: canción incluida (MP3 en assets/) ----------
   Mismo patrón que Techno Duck y Funkytown: se carga una sola vez, se
   decodifica y las notas se generan con el analizador de "Cargar mi
   música"; el buffer se guarda por si cambia el número de carriles. */
var hollyBuffer = null, hollySong = null, hollyLanes = 0, hollyLoading = false;
function playHollyDolly() {
  if (hollyLoading) return;
  audio(); /* dentro del toque: así iOS sí arranca el contexto de audio */
  var st = document.getElementById("loadStatus");
  if (hollySong && hollyLanes === settings.lanes) { startSong(hollySong); return; }
  hollyLoading = true;
  function makeNotes(buffer) {
    return generateBeatmap(buffer, "Holly Dolly · Ieva's Polka", function (pct) {
      st.textContent = tr("hollyNotes").replace("{p}", pct);
    }).then(function (song) {
      song.title = "Holly Dolly · Ieva's Polka"; song.artist = "Canción incluida"; song.titleKey = "song5Name"; song.artistKey = "includedSong";
      hollySong = song; hollyLanes = settings.lanes; hollyLoading = false; st.textContent = "";
      startSong(song);
    });
  }
  if (hollyBuffer) { makeNotes(hollyBuffer).catch(function () { hollyLoading = false; st.textContent = tr("hollyFail"); }); return; }
  st.textContent = tr("hollyLoading");
  fetch("assets/holly-dolly.mp3").then(function (r) {
    if (!r.ok) throw new Error("fetch " + r.status);
    return r.arrayBuffer();
  }).then(function (ab) {
    st.textContent = tr("hollyPrep");
    return decodeAudioFile(ab);
  }).then(function (buffer) {
    hollyBuffer = buffer;
    return makeNotes(buffer);
  }).catch(function () {
    hollyLoading = false;
    st.textContent = tr("hollyLoadFail");
  });
}
document.getElementById("song5").addEventListener("click", playHollyDolly);
var loadingFile = false;
document.getElementById("fileInput").addEventListener("change", function () {
  var f = this.files && this.files[0]; this.value = "";
  if (!f || loadingFile) return;
  audio(); /* dentro del gesto: así iOS sí arranca el contexto de audio */
  loadingFile = true;
  var st = document.getElementById("loadStatus");
  st.textContent = tr("fileLoading");
  var slow = setTimeout(function () { st.textContent = tr("fileSlow"); }, 12000);
  f.arrayBuffer().then(function (ab) {
    st.textContent = tr("filePrep");
    return decodeAudioFile(ab);
  }).then(function (buffer) {
    return generateBeatmap(buffer, f.name, function (pct) {
      st.textContent = tr("fileNotes").replace("{p}", pct);
    });
  }).then(function (song) {
    clearTimeout(slow); loadingFile = false; st.textContent = "";
    startSong(song);
  }).catch(function () {
    clearTimeout(slow); loadingFile = false;
    st.textContent = tr("fileFail");
  });
});
document.getElementById("btnPause").addEventListener("click", pauseGame);
document.getElementById("btnResume").addEventListener("click", resumeGame);
document.getElementById("btnQuit").addEventListener("click", quitToMenu);
document.getElementById("btnFever").addEventListener("click", activateFever);
document.getElementById("btnRetry").addEventListener("click", function () { if (G) startSong(G.song); });
document.getElementById("btnMenu").addEventListener("click", quitToMenu);
document.addEventListener("visibilitychange", function () { if (document.hidden && G && G.playing && !G.paused) pauseGame(); });

document.getElementById("langSeg").addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return;
  applyLanguage(b.dataset.lang);
});
(function buildMilestones() {
  var ms = document.getElementById("milestones"); if (!ms) return;
  [0.12, 0.26, 0.40, 0.58, 0.76, 0.92].forEach(function (th, i) {
    var sp = document.createElement("span");
    sp.className = "ms-icon"; sp.dataset.th = th; sp.style.left = (th * 100) + "%";
    sp.textContent = i < 3 ? "⭐" : "👑";
    ms.appendChild(sp);
  });
})();

applyLanguage("es");
buildKeysRow();
resize();
