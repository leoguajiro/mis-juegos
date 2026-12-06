/* ---------- Idiomas: Español / English (selector al empezar) ---------- */
var lang = "es";
var I18N = {
  es: {
    gameTitle: '<span class="a">Juego</span> <span class="b">de</span> <span class="c">Pia</span><span class="d">nos</span>',
    tagline: "Toca las baldosas de colores en orden, en cuanto salgan, en cualquier parte de la pantalla. Cada toque hace el ritmo de la canción: si la tocas justo en la línea, vale ¡PERFECTO! 🌈",
    language: "Idioma / Language",
    chooseSong: "🎵 Elige una canción",
    song1Name: "Estrellita Brillante", song1Meta: "Melodía clásica infantil · Instrumental de prueba · Suave y fácil para empezar",
    song2Name: "Aventura Neón", song2Meta: "Melodía original alegre · Instrumental de prueba · Más rápida y divertida",
    song3Name: "Techno Duck", song3Meta: "Tu canción incluida · Techno divertido · 2:11 min · Notas creadas al ritmo de la música",
    song4Name: "Funkytown · Shrek", song4Meta: "La favorita de tu hijo · Funky de la película · 4:00 min · Notas creadas al ritmo de la música",
    song5Name: "Holly Dolly · Ieva's Polka", song5Meta: "Tu canción incluida · Polka alegre y rápida · 2:59 min · Notas creadas al ritmo de la música",
    play: "▶ Jugar",
    loadMusic: "📂 Cargar mi música (MP3 / OGG)", loadMusicSub: "El juego crea las notas automáticamente con tu canción",
    howTo: "⚙️ Cómo jugar", settings: "⚙️ Ajustes", difficulty: "Dificultad", diffEasy: "🌱 Fácil", diffNormal: "⭐ Normal", diffHard: "🔥 Difícil",
    lanesLabel: "Carriles", lanes4: "4 carriles", lanes5: "5 carriles",
    calibration: "Calibración de audio:",
    calHint: "Si las notas se sienten adelantadas o atrasadas respecto al sonido, mueve este control poco a poco hasta que el golpe se sienta exacto.",
    keysLabel: "Teclas", arrowsNote: "← ↓ ↑ → también funcionan",
    mainHint: "<b>Como en el video:</b> las baldosas bajan por la pista y se tocan <b>en orden</b>, una tras otra, en cuanto aparecen: arriba, en el medio o abajo. Tocarlas justo cuando cruzan la línea brillante vale ¡PERFECTO! y hace avanzar las estrellas y coronas de arriba. En las notas largas, mantén el dedo sobre la baldosa sin soltar y verás la luz deslizarse por toda la tecla hasta el final. El teclado sigue funcionando como alternativa.",
    footer: "Sin anuncios · Hecho para jugar en familia<br>Techno Duck, Funkytown · Shrek y Holly Dolly · Ieva's Polka ya vienen incluidas. Las otras dos son instrumentales de prueba sintetizados.",
    feverBtn: "🌈 MODO ARCOÍRIS",
    tapHint: "👆 <b>Toca cada baldosa en orden, en cuanto salga</b>, en cualquier parte de la pantalla",
    pauseTitle: "⏸ Pausa", pauseBody: "Tómate un respiro. La música está esperando.", resume: "▶ Seguir jugando", quit: "Salir al menú",
    resultsTitle: '<span class="b">¡Canción</span> <span class="c">terminada!</span>',
    statScore: "Puntaje final", statAcc: "Precisión", statCombo: "Racha máxima", statMult: "Multiplicador máx.",
    countPerfect: "Perfectos:", countGood: "Bien:", countMiss: "Fallos:",
    retry: "↻ Reintentar", chooseAnother: "🎵 Elegir otra canción",
    judgePerfect: "¡PERFECTO! ⭐", judgeGood: "¡BIEN! 👍", judgeMiss: "¡FALLO!", judgeOops: "¡UPS!", judgeLetGo: "¡SUELTASTE!", judgeRainbow: "🌈 ¡MODO ARCOÍRIS! 🌈",
    go: "¡YA!", preparing: "Preparando la canción… 🎧", prepFail: "No se pudo preparar la canción. Inténtalo de nuevo.",
    technoLoading: "Cargando Techno Duck… 🦆", technoPrep: "Preparando el audio de Techno Duck… 🎧",
    technoNotes: "Creando las notas de Techno Duck… {p}% 🎼", technoFail: "No se pudo preparar Techno Duck. Inténtalo de nuevo.",
    technoLoadFail: "No se pudo cargar Techno Duck. Revisa tu conexión e inténtalo de nuevo.",
    funkyLoading: "Cargando Funkytown… 🪩", funkyPrep: "Preparando el audio de Funkytown… 🎧",
    funkyNotes: "Creando las notas de Funkytown… {p}% 🎼", funkyFail: "No se pudo preparar Funkytown. Inténtalo de nuevo.",
    funkyLoadFail: "No se pudo cargar Funkytown. Revisa tu conexión e inténtalo de nuevo.",
    hollyLoading: "Cargando Holly Dolly… 🎻", hollyPrep: "Preparando el audio de Holly Dolly… 🎧",
    hollyNotes: "Creando las notas de Holly Dolly… {p}% 🎼", hollyFail: "No se pudo preparar Holly Dolly. Inténtalo de nuevo.",
    hollyLoadFail: "No se pudo cargar Holly Dolly. Revisa tu conexión e inténtalo de nuevo.",
    fileLoading: "Cargando tu música… 🎧", fileSlow: "Sigue cargando… si la canción es larga puede tardar un poco ⏳",
    filePrep: "Preparando el audio… 🎧", fileNotes: "Creando las notas de tu canción… {p}% 🎼",
    fileFail: "Ese archivo no se pudo leer. Prueba con un MP3 u OGG.",
    testInstrumental: "Instrumental de prueba", yourMusic: "Tu música", includedSong: "Canción incluida",
    laneNames: ["Verde", "Rojo", "Amarillo", "Azul", "Naranja"]
  },
  en: {
    gameTitle: '<span class="a">Pia</span><span class="d">no</span> <span class="b">Tiles</span> <span class="c">Game</span>',
    tagline: "Tap the colored tiles in order, as soon as they appear, anywhere on the screen. Every tap makes the rhythm of the song: tap right on the line for PERFECT! 🌈",
    language: "Language / Idioma",
    chooseSong: "🎵 Choose a song",
    song1Name: "Twinkle Twinkle Little Star", song1Meta: "Classic children's melody · Test instrumental · Gentle and easy to start",
    song2Name: "Neon Adventure", song2Meta: "Cheerful original melody · Test instrumental · Faster and more fun",
    song3Name: "Techno Duck", song3Meta: "Your included song · Fun techno · 2:11 min · Notes created to the beat of the music",
    song4Name: "Funkytown · Shrek", song4Meta: "Your son's favorite · Funky movie song · 4:00 min · Notes created to the beat of the music",
    song5Name: "Holly Dolly · Ieva's Polka", song5Meta: "Your included song · Cheerful fast polka · 2:59 min · Notes created to the beat of the music",
    play: "▶ Play",
    loadMusic: "📂 Load my music (MP3 / OGG)", loadMusicSub: "The game creates the notes automatically from your song",
    howTo: "⚙️ How to play", settings: "⚙️ Settings", difficulty: "Difficulty", diffEasy: "🌱 Easy", diffNormal: "⭐ Normal", diffHard: "🔥 Hard",
    lanesLabel: "Lanes", lanes4: "4 lanes", lanes5: "5 lanes",
    calibration: "Audio calibration:",
    calHint: "If the notes feel early or late compared to the sound, move this control a little at a time until the tap feels exact.",
    keysLabel: "Keys", arrowsNote: "← ↓ ↑ → work too",
    mainHint: "<b>Just like the video:</b> the tiles slide down the track and you tap them <b>in order</b>, one after another, as soon as they appear: at the top, in the middle or at the bottom. Tapping right as they cross the bright line scores PERFECT and fills the stars and crowns at the top. On long notes, keep your finger on the tile without letting go and watch the light slide along the whole key to the end. The keyboard still works as an alternative.",
    footer: "No ads · Made for family fun<br>Techno Duck, Funkytown · Shrek and Holly Dolly · Ieva's Polka are already included. The other two are synthesized test instrumentals.",
    feverBtn: "🌈 RAINBOW MODE",
    tapHint: "👆 <b>Tap each tile in order, as soon as it appears</b>, anywhere on the screen",
    pauseTitle: "⏸ Pause", pauseBody: "Take a breather. The music is waiting.", resume: "▶ Keep playing", quit: "Back to menu",
    resultsTitle: '<span class="b">Song</span> <span class="c">complete!</span>',
    statScore: "Final score", statAcc: "Accuracy", statCombo: "Best streak", statMult: "Max multiplier",
    countPerfect: "Perfect:", countGood: "Good:", countMiss: "Misses:",
    retry: "↻ Play again", chooseAnother: "🎵 Choose another song",
    judgePerfect: "PERFECT! ⭐", judgeGood: "GREAT! 👍", judgeMiss: "MISS!", judgeOops: "OOPS!", judgeLetGo: "YOU LET GO!", judgeRainbow: "🌈 RAINBOW MODE! 🌈",
    go: "GO!", preparing: "Preparing the song… 🎧", prepFail: "The song could not be prepared. Please try again.",
    technoLoading: "Loading Techno Duck… 🦆", technoPrep: "Preparing the Techno Duck audio… 🎧",
    technoNotes: "Creating the Techno Duck notes… {p}% 🎼", technoFail: "Techno Duck could not be prepared. Please try again.",
    technoLoadFail: "Techno Duck could not be loaded. Check your connection and try again.",
    funkyLoading: "Loading Funkytown… 🪩", funkyPrep: "Preparing the Funkytown audio… 🎧",
    funkyNotes: "Creating the Funkytown notes… {p}% 🎼", funkyFail: "Funkytown could not be prepared. Please try again.",
    funkyLoadFail: "Funkytown could not be loaded. Check your connection and try again.",
    hollyLoading: "Loading Holly Dolly… 🎻", hollyPrep: "Preparing the Holly Dolly audio… 🎧",
    hollyNotes: "Creating the Holly Dolly notes… {p}% 🎼", hollyFail: "Holly Dolly could not be prepared. Please try again.",
    hollyLoadFail: "Holly Dolly could not be loaded. Check your connection and try again.",
    fileLoading: "Loading your music… 🎧", fileSlow: "Still loading… a long song can take a little while ⏳",
    filePrep: "Preparing the audio… 🎧", fileNotes: "Creating the notes for your song… {p}% 🎼",
    fileFail: "That file could not be read. Try an MP3 or OGG.",
    testInstrumental: "Test instrumental", yourMusic: "Your music", includedSong: "Included song",
    laneNames: ["Green", "Red", "Yellow", "Blue", "Orange"]
  }
};
function tr(k) { return (I18N[lang] && I18N[lang][k]) || I18N.es[k] || k; }
function laneNames() { return tr("laneNames"); }
function displayTitle(song) {
  var t = song.titleKey ? tr(song.titleKey) : song.title;
  var a = song.artistKey ? tr(song.artistKey) : song.artist;
  return t + " · " + a;
}
function applyLanguage(l) {
  lang = (l === "en") ? "en" : "es";
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(function (el) { el.innerHTML = tr(el.dataset.i18n); });
  document.querySelectorAll("#langSeg button").forEach(function (b) { b.classList.toggle("on", b.dataset.lang === lang); });
  buildKeysRow();
  if (G) document.getElementById("hudSong").textContent = displayTitle(G.song);
}
