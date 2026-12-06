/* ---------- Filtro de dificultad ---------- */
function applyDifficulty(notes) {
  var lanes = settings.lanes, out = [], lastKept = -10;
  var minGap = settings.difficulty === "facil" ? 0.5 : settings.difficulty === "normal" ? 0.27 : 0.13;
  notes.forEach(function (n) {
    if (n.time - lastKept < minGap && settings.difficulty !== "dificil") return;
    var lane = n.lane % lanes;
    if (settings.difficulty === "facil") {
      lane = Math.min(lanes - 1, Math.max(0, lane === 0 ? 1 : lane === lanes - 1 ? lanes - 2 : lane)); /* evita extremos */
      out.push({ time: n.time, lane: lane, duration: 0, star: n.star });
    } else if (settings.difficulty === "normal") {
      out.push({ time: n.time, lane: lane, duration: Math.min(n.duration, 0.8), star: n.star });
    } else {
      out.push({ time: n.time, lane: lane, duration: n.duration, star: n.star });
    }
    lastKept = n.time;
  });
  return out;
}

/* ---------- Estado del juego ---------- */
var G = null;
function newGame(song) {
  return {
    song: song, notes: applyDifficulty(song.notes).map(function (n) {
      return { time: n.time, lane: n.lane, duration: n.duration, star: !!n.star, state: "pending", holdGot: 0, holdStart: 0 };
    }),
    score: 0, combo: 0, maxCombo: 0, maxMult: 1, perfect: 0, good: 0, miss: 0,
    fever: 0, feverUntil: -1, pressed: {}, pressFx: {}, particles: [],
    shake: 0, startAt: 0, source: null, playing: false, paused: false, finished: false, lastJudgeAt: 0,
    started: false, musicWall: 0, timeAnchor: 0, wallAnchor: 0, wallClock: false, frozenSt: 0, pauseWall: 0, lastResumeTry: 0
  };
}
/* Reloj de la canción. Durante el conteo manda el reloj de pared
   (performance.now), que nunca se detiene. Al arrancar la música manda
   el reloj de audio (AudioContext.currentTime); si iOS lo deja detenido
   (contexto suspendido), se sigue con el reloj de pared desde el último
   punto sincronizado para que la partida NUNCA se quede frizada. */
function songTime() {
  if (G.paused) return G.frozenSt;
  if (!G.started) return (performance.now() - G.musicWall) / 1000;
  if (G.wallClock) return G.timeAnchor + (performance.now() - G.wallAnchor) / 1000;
  var t = actx.currentTime - G.startAt;
  if (actx.state === "running") { G.timeAnchor = t; G.wallAnchor = performance.now(); return t; }
  var w = G.timeAnchor + (performance.now() - G.wallAnchor) / 1000;
  if (w - t > 0.25) G.wallClock = true;
  return w;
}
function judgeTime() { return songTime() + settings.calibration / 1000; }
function multiplier() { return Math.min(4, 1 + Math.floor(G.combo / 10)); }
function feverActive() { return G && songTime() < G.feverUntil; }

/* ---------- Sonidos de feedback ---------- */
function blip(freq, dur, gain, type) {
  if (!actx) return;
  var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.type = type || "sine"; o.frequency.value = freq;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
}
function errorSound() { blip(170, 0.13, 0.05, "sine"); } /* suave, pensado para niños */

/* ---------- Juicio ---------- */
var judgeEl = document.getElementById("judge");
function showJudge(text, color) {
  judgeEl.textContent = text; judgeEl.style.color = color;
  judgeEl.classList.remove("show"); void judgeEl.offsetWidth; judgeEl.classList.add("show");
}
function addScore(base) {
  var pts = base * multiplier() * (feverActive() ? 2 : 1);
  G.score += pts;
  document.getElementById("hudScore").textContent = G.score.toLocaleString(lang === "en" ? "en-US" : "es-ES");
  return pts;
}
function burst(lane, color, n, kind, prog) {
  var p = lanePoint(lane, prog === undefined ? 1 : prog);
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 190;
    var shape = kind === "heart" ? (i % 2 ? "heart" : "spark") : kind === "spark" ? "spark" : "dot";
    G.particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 0.55 + Math.random() * 0.3, t: 0, color: color, r: 3 + Math.random() * 4, shape: shape });
  }
}
function registerHit(note, diff) {
  var perfect = Math.abs(diff) <= WIN_PERFECT;
  note.state = note.duration > 0 ? "holding" : "hit";
  note.holdGot = 0;
  note.holdStart = note.time - diff; /* instante (reloj de juicio) en que empezó el agarre */
  /* la explosión de acierto sale donde esté la nota, no solo abajo */
  var prog = Math.max(0, Math.min(1, 1 - diff / APPROACH));
  if (perfect) { G.perfect++; showJudge(tr("judgePerfect"), "#ffd23f"); burst(note.lane, "#ffd23f", 16, "heart", prog); blip(880, 0.1, 0.06); }
  else { G.good++; showJudge(tr("judgeGood"), "#37e2ff"); burst(note.lane, "#37e2ff", 9, "spark", prog); blip(660, 0.09, 0.05); }
  G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
  G.maxMult = Math.max(G.maxMult, multiplier());
  if (note.star) { G.fever = Math.min(100, G.fever + 16); updateFever(); }
  var pts = addScore(perfect ? 100 : 50);
  var fp = lanePoint(note.lane, Math.max(0, Math.min(1, prog)));
  G.particles.push({ x: fp.x, y: fp.y - 34, vx: 0, vy: -55, life: 0.8, t: 0, color: "#ffffff", r: 17, shape: "text", text: "+" + pts });
}
function registerMiss(note) {
  note.state = "missed"; G.miss++; G.combo = 0; G.shake = 0.22;
  showJudge(tr("judgeMiss"), "#ff4d5e"); errorSound();
}
function pressLane(lane) {
  if (!G || !G.playing || G.paused || G.finished) return;
  G.pressed[lane] = true; G.pressFx[lane] = 1;
  var jt = judgeTime(), best = null, bestDiff = 1e9;
  G.notes.forEach(function (n) {
    if (n.lane !== lane || n.state !== "pending") return;
    var d = n.time - jt;
    if (Math.abs(d) < Math.abs(bestDiff)) { best = n; bestDiff = d; }
  });
  if (best && Math.abs(bestDiff) <= WIN_MAX) registerHit(best, bestDiff);
  else if (jt > 0.3) { /* tecla sin nota: rompe combo, sin castigo de puntos */
    G.combo = 0; G.shake = Math.max(G.shake, 0.14); errorSound(); showJudge(tr("judgeOops"), "#ff8a2a");
  }
  updateCombo();
}
function releaseLane(lane) {
  if (!G) return;
  G.pressed[lane] = false;
  G.notes.forEach(function (n) {
    if (n.lane === lane && n.state === "holding") {
      n.holdGot = Math.min(n.duration, Math.max(0, judgeTime() - n.holdStart));
      var remain = (n.time + n.duration) - judgeTime();
      if (remain > 0.14 && n.holdGot < n.duration * 0.8) { n.state = "missed"; G.miss++; G.combo = 0; G.shake = 0.18; showJudge(tr("judgeLetGo"), "#ff4d5e"); errorSound(); }
      else if (remain > 0.14) { n.state = "hit"; addScore(30); } /* ya aguantó casi todo el largo de la nota */
    }
  });
  updateCombo();
}
function updateCombo() {
  document.getElementById("comboNum").textContent = G ? G.combo : 0;
  var m = G ? multiplier() : 1, b = document.getElementById("multBadge");
  b.textContent = "×" + m;
  b.style.color = ["#241b3a", "#0f9d4c", "#c78f00", "#e0356b"][m - 1];
  b.style.borderColor = ["#1d1533", "#0f9d4c", "#c78f00", "#e0356b"][m - 1];
}
function updateFever() {
  document.getElementById("feverFill").style.width = (G ? G.fever : 0) + "%";
  document.getElementById("btnFever").classList.toggle("ready", !!G && G.fever >= 100 && !feverActive());
}
function activateFever() {
  if (!G || G.fever < 100 || feverActive() || !G.playing || G.paused) return;
  G.fever = 0; G.feverUntil = songTime() + 8; updateFever();
  showJudge(tr("judgeRainbow"), "#ff5d8f"); blip(1046, 0.25, 0.07, "triangle");
}
