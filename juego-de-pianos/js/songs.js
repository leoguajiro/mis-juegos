/* ---------- Canciones de demostración (sintetizadas) ---------- */
/* Cada melodía: [midi, beats, laneHint]. Se renderiza a un AudioBuffer
   con OfflineAudioContext: melodía + bajo + acordes + ritmo suave. */
function buildDemoSong(def) {
  var beat = 60 / def.bpm;
  var events = [], t = 1.0; /* 1s de respiro inicial */
  def.melody.forEach(function (n) {
    events.push({ midi: n[0], time: t, dur: n[1] * beat });
    t += n[1] * beat;
  });
  var duration = t + 1.6;
  var off = new OfflineAudioContext(2, Math.ceil(44100 * duration), 44100);
  function tone(freq, start, dur, type, gain, dest) {
    var o = off.createOscillator(), g = off.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    o.connect(g); g.connect(dest || off.destination);
    o.start(start); o.stop(start + dur + 0.05);
  }
  /* Melodía */
  events.forEach(function (e) { tone(midiHz(e.midi), e.time, Math.max(e.dur * 0.95, 0.18), "triangle", 0.34); tone(midiHz(e.midi) * 2, e.time, Math.max(e.dur * 0.6, 0.12), "sine", 0.07); });
  /* Bajo + acordes por compás (progresión de la canción) */
  for (var bt = 1.0; bt < duration - 0.5; bt += beat) {
    var bar = Math.floor((bt - 1.0) / (beat * 4)) % def.chords.length;
    var root = def.chords[bar];
    if (Math.round((bt - 1.0) / beat) % 2 === 0) tone(midiHz(root - 12), bt, beat * 0.9, "sine", 0.20);
    if (Math.round((bt - 1.0) / beat) % 4 === 0) {
      [0, 4, 7].forEach(function (iv) { tone(midiHz(root + iv), bt, beat * 3.4, "sine", 0.045); });
    }
    /* golpecito rítmico suave (ruido filtrado) */
    var nb = off.createBuffer(1, 2205, 44100), d = nb.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    var ns = off.createBufferSource(); ns.buffer = nb;
    var nf = off.createBiquadFilter(); nf.type = "highpass"; nf.frequency.value = 6000;
    var ng = off.createGain(); ng.gain.value = 0.05;
    ns.connect(nf); nf.connect(ng); ng.connect(off.destination); ns.start(bt);
  }
  /* Beatmap: el carril sigue la altura de la nota (grave=izquierda, agudo=derecha) */
  var midis = events.map(function (e) { return e.midi; });
  var lo = Math.min.apply(null, midis), hi = Math.max.apply(null, midis);
  var notes = events.map(function (e, idx) {
    var lane = hi === lo ? 1 : Math.round((e.midi - lo) / (hi - lo) * 3);
    var hold = (e.dur >= beat * 1.7) ? e.dur * 0.8 : 0;
    return { time: e.time, lane: lane, duration: hold, star: idx % 11 === 7 };
  });
  return off.startRendering().then(function (buffer) {
    return { title: def.title, artist: def.artist, titleKey: def.id + "Name", artistKey: "testInstrumental", bpm: def.bpm, offset: 0, duration: duration, buffer: buffer, notes: notes, custom: false };
  });
}

var SONG_DEFS = [
  { id: "song1", title: "Estrellita Brillante", artist: "Instrumental de prueba", bpm: 100, chords: [60, 53, 60, 55],
    melody: [[72,1],[72,1],[79,1],[79,1],[81,1],[81,1],[79,2],[77,1],[77,1],[76,1],[76,1],[74,1],[74,1],[72,2],
             [79,1],[79,1],[77,1],[77,1],[76,1],[76,1],[74,2],[79,1],[79,1],[77,1],[77,1],[76,1],[76,1],[74,2],
             [72,1],[72,1],[79,1],[79,1],[81,1],[81,1],[79,2],[77,1],[77,1],[76,1],[76,1],[74,1],[74,1],[72,2]] },
  { id: "song2", title: "Aventura Neón", artist: "Instrumental de prueba", bpm: 132, chords: [60, 57, 53, 55],
    melody: [[72,.5],[76,.5],[79,.5],[84,1],[79,.5],[76,.5],[81,.5],[79,1],[77,.5],[81,.5],[84,.5],[81,1],[79,.5],[76,.5],[74,.5],[76,1],
             [72,.5],[76,.5],[79,.5],[84,1],[86,.5],[84,.5],[81,.5],[79,1],[77,.5],[76,.5],[77,.5],[79,1],[76,2],
             [84,.5],[81,.5],[79,.5],[76,.5],[81,.5],[79,.5],[76,.5],[74,.5],[72,1],[74,.5],[76,.5],[79,1],[76,.5],[74,.5],[72,2]] }
];
var demoCache = {};

/* ---------- Generador automático para MP3/OGG del usuario ----------
   Análisis de energía por ventanas (onsets): detecta golpes en la
   música y los convierte en notas; el carril sale del brillo tonal
   estimado por cruces por cero. El análisis corre POR PEDAZOS con
   pausas (setTimeout) y reporta el avance: antes corría todo de golpe
   en el hilo principal y, con una canción larga, la pantalla quedaba
   congelada en "Escuchando tu música…" sin dar señales de vida. */
function generateBeatmap(buffer, name, onProgress) {
  return new Promise(function (resolve) {
    var ch = buffer.getChannelData(0);
    var sr = buffer.sampleRate, hop = Math.floor(sr * 0.09), win = Math.floor(sr * 0.05);
    var totalWin = Math.max(0, Math.floor((ch.length - win) / hop));
    var energies = [], zcrs = [], k = 0;
    function finish() {
      var notes = [], prevE = 0, lastTime = -1;
      for (var j = 1; j < energies.length - 1; j++) {
        var t = (j * hop) / sr, e = energies[j];
        var rising = e - prevE, avg = (energies[j - 1] + energies[j + 1]) / 2;
        if (e > 0.06 && rising > 0.035 && e >= avg * 0.92 && t - lastTime > 0.24) {
          var lane = Math.min(settings.lanes - 1, Math.floor((zcrs[j] / 60) * settings.lanes));
          if (notes.length && lane === notes[notes.length - 1].lane) lane = (lane + 2) % settings.lanes;
          var hold = (e > 0.22 && j % 5 === 0) ? 0.45 : 0;
          notes.push({ time: t + 0.4, lane: lane, duration: hold, star: notes.length % 11 === 7 });
          lastTime = t;
        }
        prevE = e;
      }
      if (notes.length < 12) { /* respaldo: pulso regular si la canción es muy suave */
        for (var t2 = 1; t2 < buffer.duration - 1; t2 += 0.55) notes.push({ time: t2, lane: Math.floor(Math.random() * settings.lanes), duration: 0, star: false });
      }
      resolve({ title: name.replace(/\.[^.]+$/, ""), artist: "Tu música", artistKey: "yourMusic", bpm: 0, offset: 0, duration: buffer.duration + 0.4, buffer: buffer, notes: notes, custom: true });
    }
    function step() {
      var end = Math.min(totalWin, k + 120);
      for (; k < end; k++) {
        var start = k * hop, sum = 0, zc = 0, prev = 0;
        for (var i = 0; i < win; i += 4) {
          var s = ch[start + i]; sum += s * s;
          if (prev !== 0 && ((s >= 0) !== (prev >= 0))) zc++;
          prev = s;
        }
        energies.push(Math.sqrt(sum / (win / 4))); zcrs.push(zc);
      }
      if (onProgress && totalWin > 0) onProgress(Math.round(k / totalWin * 100));
      if (k < totalWin) setTimeout(step, 0); else finish();
    }
    step();
  });
}

/* Decodifica el archivo sin colgar la app: primero con un
   OfflineAudioContext (en iPhone, decodeAudioData sobre el contexto
   principal puede quedarse esperando para siempre si el contexto está
   interrumpido) y, si eso falla, con el contexto de reproducción.
   Cada intento recibe una copia del archivo porque decodeAudioData
   consume (detach) el ArrayBuffer que se le pasa. */
function decodeAudioFile(arrayBuffer) {
  function attempt(ctx) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      function ok(b) { if (!settled) { settled = true; resolve(b); } }
      function bad(e) { if (!settled) { settled = true; reject(e || new Error("No se pudo decodificar el audio")); } }
      var p;
      try { p = ctx.decodeAudioData(arrayBuffer.slice(0), ok, bad); }
      catch (e) { bad(e); return; }
      if (p && typeof p.catch === "function") p.catch(bad);
    });
  }
  var off = null;
  try { off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 44100, 44100); } catch (e) { off = null; }
  if (off) return attempt(off).catch(function () { audio(); return attempt(actx); });
  audio();
  return attempt(actx);
}
