/* ---------- Dibujo (Canvas) ---------- */
var canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
var W = 0, H = 0, DPR = 1;
function resize() {
  var r = canvas.parentElement.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = r.width; H = r.height;
  canvas.width = Math.max(1, W * DPR); canvas.height = Math.max(1, H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildBackground();
}
window.addEventListener("resize", resize);

/* Geometría de la pista con perspectiva suave: arriba más estrecha */
function lanePoint(lane, prog) {
  var lanes = settings.lanes;
  var topW = Math.min(W * 0.99, 660), botW = topW; /* pista plana a todo ancho, como en el video */
  var w = topW + (botW - topW) * prog;
  var cx = W / 2, x = cx - w / 2 + (w / lanes) * (lane + 0.5);
  var y = 8 + prog * (H - 62);
  return { x: x, y: y, w: w / lanes };
}
function hitY() { return lanePoint(0, 1).y; }

/* ---------- Estilo visual: pastel tipo Piano Tiles + cel-shading
   tipo Borderlands (contornos de tinta, sombras duras, semitonos) ---------- */
var INK = "#1d1533";
function shade(hex, f) { /* f>0 aclara hacia blanco, f<0 oscurece */
  if (typeof hex !== "string" || hex.charAt(0) !== "#") return hex;
  var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  function mix(c) { return Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f)); }
  return "rgb(" + mix(r) + "," + mix(g) + "," + mix(b) + ")";
}
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function drawStar(cx, cy, outer, inner, fill, stroke) {
  ctx.beginPath();
  for (var i = 0; i < 10; i++) {
    var rad = i % 2 === 0 ? outer : inner, a = -Math.PI / 2 + i * Math.PI / 5;
    var px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function drawHeart(x, y, s, color, alpha) {
  ctx.save(); ctx.globalAlpha = Math.max(0, alpha); ctx.translate(x, y); ctx.scale(s / 30, s / 30);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.bezierCurveTo(-17, -2, -10, -15, 0, -6);
  ctx.bezierCurveTo(10, -15, 17, -2, 0, 12);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.arc(-6, -6, 3, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fill();
  ctx.restore();
}
function drawSpark(x, y, s, color, alpha) {
  ctx.save(); ctx.globalAlpha = Math.max(0, alpha); ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/* Fondo pastel pregenerado (una vez por tamaño): degradado rosa→morado→azul,
   rayos de luz, facetas low-poly y puntos de semitono de cómic. */
var bgCanvas = null, sparkles = [];
function buildBackground() {
  if (W < 10 || H < 10) { bgCanvas = null; return; }
  bgCanvas = document.createElement("canvas");
  bgCanvas.width = Math.max(1, W * DPR); bgCanvas.height = Math.max(1, H * DPR);
  var c = bgCanvas.getContext("2d"); c.setTransform(DPR, 0, 0, DPR, 0, 0);
  var g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#ff7fb0"); g.addColorStop(0.34, "#e77fd0"); g.addColorStop(0.66, "#9a6fe0"); g.addColorStop(1, "#4f83e8");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  var rnd = mulberry(1234), i, j;
  c.fillStyle = "rgba(255,255,255,.06)";
  for (i = 0; i < 5; i++) {
    var rx = (i / 4) * W + (rnd() - 0.5) * 60;
    c.beginPath(); c.moveTo(rx, -10); c.lineTo(rx + 34, -10); c.lineTo(rx + 120, H * 0.75); c.lineTo(rx + 30, H * 0.75); c.closePath(); c.fill();
  }
  for (j = 0; j < 42; j++) {
    var x = rnd() * W, y = rnd() * H, s = 40 + rnd() * 130;
    c.fillStyle = rnd() > 0.5 ? "rgba(255,255,255," + (0.03 + rnd() * 0.06) + ")" : "rgba(30,15,60," + (0.03 + rnd() * 0.05) + ")";
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y + s * (rnd() - 0.3)); c.lineTo(x + s * (rnd() - 0.4), y + s); c.closePath(); c.fill();
  }
  c.fillStyle = "rgba(29,21,51,.12)";
  for (var dx = 8; dx < W * 0.4; dx += 15) for (var dy = 8; dy < 90; dy += 15) { c.beginPath(); c.arc(dx, dy, 2.1, 0, Math.PI * 2); c.fill(); }
  for (var dx2 = W - 8; dx2 > W * 0.6; dx2 -= 15) for (var dy2 = H - 8; dy2 > H - 90; dy2 -= 15) { c.beginPath(); c.arc(dx2, dy2, 2.1, 0, Math.PI * 2); c.fill(); }
  var v = c.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.85);
  v.addColorStop(0, "rgba(20,10,40,0)"); v.addColorStop(1, "rgba(20,10,40,.22)");
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  sparkles = [];
  for (var k = 0; k < 22; k++) sparkles.push({ x: Math.random() * W, y: Math.random() * H * 0.85, r: 3.5 + Math.random() * 6, ph: Math.random() * 6.28 });
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0, W, H);
  if (!G) return;
  /* destellos ambientales flotantes sobre el fondo pastel */
  for (var si = 0; si < sparkles.length; si++) {
    var sk = sparkles[si];
    drawSpark(sk.x, sk.y, sk.r * (0.7 + 0.3 * Math.sin(now / 600 + sk.ph)), "#ffffff", 0.16 + 0.3 * Math.abs(Math.sin(now / 700 + sk.ph)));
  }
  var st = songTime(), lanes = settings.lanes;
  ctx.save();
  if (G.shake > 0) { ctx.translate((Math.random() - 0.5) * 9 * G.shake * 4, (Math.random() - 0.5) * 7 * G.shake * 4); G.shake -= 0.016; }
  var fever = feverActive();
  if (fever) { /* velo arcoíris + líneas de velocidad estilo cómic */
    var hue = (now / 12) % 360;
    var fg = ctx.createLinearGradient(0, 0, 0, H);
    fg.addColorStop(0, "hsla(" + hue + ",90%,55%,.20)"); fg.addColorStop(1, "hsla(" + ((hue + 120) % 360) + ",90%,55%,.20)");
    ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,.20)"; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (var s2 = 0; s2 < 10; s2++) {
      var off = ((now / 3 + s2 * 97) % (H + 160)) - 80, sx = (s2 * 173) % Math.max(1, W);
      ctx.beginPath(); ctx.moveTo(sx, off); ctx.lineTo(sx - 14, off + 54); ctx.stroke();
    }
  }
  /* Pista: carriles pastel translúcidos con un toque del color de cada
     carril y contorno exterior grueso de tinta */
  var p0 = lanePoint(0, 0), p1 = lanePoint(0, 1);
  var leftTop = p0.x - p0.w / 2, rightTop = leftTop + p0.w * lanes;
  var leftBot = p1.x - p1.w / 2, rightBot = leftBot + p1.w * lanes;
  for (var li = 0; li < lanes; li++) {
    var ta = lanePoint(li, 0), tb = lanePoint(li, 1);
    ctx.beginPath(); ctx.moveTo(ta.x - ta.w / 2, ta.y); ctx.lineTo(ta.x + ta.w / 2, ta.y); ctx.lineTo(tb.x + tb.w / 2, tb.y); ctx.lineTo(tb.x - tb.w / 2, tb.y); ctx.closePath();
    ctx.fillStyle = li % 2 ? "rgba(255,255,255,.15)" : "rgba(255,255,255,.30)"; ctx.fill();
    ctx.fillStyle = LANE_COLORS[li]; ctx.globalAlpha = 0.10; ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(leftTop, p0.y); ctx.lineTo(rightTop, p0.y); ctx.lineTo(rightBot, p1.y); ctx.lineTo(leftBot, p1.y); ctx.closePath(); ctx.stroke();
  /* Aura según multiplicador / arcoíris */
  if (fever) { ctx.strokeStyle = "hsla(" + ((now / 8) % 360) + ",95%,70%,.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(leftTop, p0.y); ctx.lineTo(leftBot, p1.y); ctx.moveTo(rightTop, p0.y); ctx.lineTo(rightBot, p1.y); ctx.stroke(); }
  else if (multiplier() > 1) { ctx.strokeStyle = ["rgba(61,255,122,.55)", "rgba(255,194,31,.65)", "rgba(255,93,143,.75)"][multiplier() - 2]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(leftTop, p0.y); ctx.lineTo(leftBot, p1.y); ctx.moveTo(rightTop, p0.y); ctx.lineTo(rightBot, p1.y); ctx.stroke(); }
  /* Divisiones blancas y líneas de pulso */
  ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,.55)";
  for (var l = 1; l < lanes; l++) { var a = lanePoint(l, 0), b = lanePoint(l, 1); ctx.beginPath(); ctx.moveTo(a.x - a.w / 2, a.y); ctx.lineTo(b.x - b.w / 2, b.y); ctx.stroke(); }
  if (G.song.bpm) {
    var beat = 60 / G.song.bpm, phase = ((st % beat) + beat) % beat / beat;
    for (var k = 0; k < 3; k++) {
      var pr = (phase + k / 3) % 1, yy = 14 + pr * pr * (H - 110);
      ctx.strokeStyle = "rgba(255,255,255," + (0.10 * (1 - pr)) + ")";
      ctx.beginPath(); ctx.moveTo(lanePoint(0, pr * pr).x - lanePoint(0, pr * pr).w / 2, yy); ctx.lineTo(lanePoint(lanes - 1, pr * pr).x + lanePoint(lanes - 1, pr * pr).w / 2, yy); ctx.stroke();
    }
  }
  /* Notas: teclas CHIQUITAS y brillantes (como antes, no baldosas
     enormes), con degradado de cristal, banda de sombra cel y contorno
     grueso de tinta con sombra dura desplazada, sin desenfoques. Las
     largas llevan una expansión que se extiende hacia atrás. */
  G.notes.forEach(function (n) {
    if (n.state === "hit" || n.state === "missed") return;
    var dt = n.time - st;
    if (dt > APPROACH || dt < -0.25 - n.duration) return;
    var prog = 1 - dt / APPROACH;
    var base = fever ? "hsl(" + ((now / 10 + n.lane * 60) % 360) + ",95%,62%)" : LANE_COLORS[n.lane];
    var col = n.star ? "#ffc21f" : base;
    var pt = lanePoint(n.lane, Math.max(0, Math.min(1.04, prog)));
    var tw = pt.w * 0.76, th = pt.w * 0.76; /* cuadradito 3D, como en la primera versión */
    var holdFront = null, tp = null;
    if (n.duration > 0) { /* EXPANSIÓN HACIA ATRÁS: el cuerpo de la tecla larga se extiende detrás de la cabeza, hasta el final de la nota */
      var tailProg = 1 - (dt + n.duration) / APPROACH;
      tp = lanePoint(n.lane, Math.max(0, Math.min(1.04, tailProg)));
      var bodyW = Math.max(10, (pt.w + tp.w) / 2 * 0.76);
      ctx.lineCap = "round";
      /* contorno de tinta del cuerpo */
      ctx.strokeStyle = INK; ctx.lineWidth = bodyW + 6;
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(tp.x, tp.y); ctx.stroke();
      /* cuerpo de la expansión */
      ctx.strokeStyle = shade(col, -0.05); ctx.globalAlpha = n.state === "holding" ? 0.98 : 0.78; ctx.lineWidth = bodyW;
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(tp.x, tp.y); ctx.stroke();
      ctx.globalAlpha = 1;
      /* brillo central del cuerpo */
      ctx.strokeStyle = "rgba(255,255,255,.32)"; ctx.lineWidth = Math.max(3, bodyW * 0.2);
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(tp.x, tp.y); ctx.stroke();
      if (n.state === "holding") {
        /* === LA LUZ CORRE POR TODA LA TECLA, HASTA EL FINAL ===
           Mientras el dedo aguanta, el tramo azul brillante avanza
           desde la cabeza por toda la expansión hacia atrás, al ritmo
           real del sostenido, hasta llegar al final de la tecla. */
        var frac = Math.max(0, Math.min(1, n.holdGot / n.duration));
        var fx = pt.x + (tp.x - pt.x) * frac;
        var fy = pt.y + (tp.y - pt.y) * frac;
        ctx.strokeStyle = "#1e9bff"; ctx.lineWidth = bodyW;
        ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.strokeStyle = "#6fdcff"; ctx.lineWidth = Math.max(4, bodyW * 0.5);
        ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(fx, fy); ctx.stroke();
        /* brillo que fluye dentro del tramo encendido */
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = Math.max(3, bodyW * 0.16);
        ctx.setLineDash([16, 30]); ctx.lineDashOffset = -(now / 6) % 46;
        ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.restore();
        /* frente luminoso que viaja hasta el final de la tecla */
        ctx.beginPath(); ctx.ellipse(fx, fy, Math.max(7, bodyW * 0.58), Math.max(6, bodyW * 0.3), 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.fill();
        ctx.strokeStyle = "#37e2ff"; ctx.lineWidth = 3; ctx.stroke();
        holdFront = { x: fx, y: fy };
      }
    }
    /* === CABEZA: CUADRADITO 3D, como en la primera versión ===
       Bloque cuadrado con volumen, no un rectángulo plano: una cara
       inferior oscura desplazada hacia abajo forma el grosor del
       cubito, y la cara superior lleva el degradado brillante con
       bisel de luz. Al sostener, la cabeza se vuelve azul brillante
       como la tecla tocada de la referencia. */
    var bodyCol = n.state === "holding" ? "#2fb9ff" : col;
    var depth = Math.max(6, th * 0.2);
    var rad = Math.max(10, tw * 0.2);
    var lw = Math.max(3, pt.w * 0.055);
    /* sombra dura en el suelo */
    rr(pt.x - tw / 2 + 6, pt.y - th / 2 + depth + 7, tw, th, rad); ctx.fillStyle = "rgba(29,21,51,.35)"; ctx.fill();
    /* grosor del bloque: la cara inferior que le da el volumen 3D */
    rr(pt.x - tw / 2, pt.y - th / 2 + depth, tw, th, rad); ctx.fillStyle = shade(bodyCol, -0.48); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke();
    /* cara superior con degradado brillante */
    var g2 = ctx.createLinearGradient(0, pt.y - th / 2, 0, pt.y + th / 2);
    g2.addColorStop(0, shade(bodyCol, 0.6)); g2.addColorStop(0.45, bodyCol); g2.addColorStop(1, shade(bodyCol, -0.22));
    rr(pt.x - tw / 2, pt.y - th / 2, tw, th, rad); ctx.fillStyle = g2; ctx.fill();
    /* bisel: luz arriba e izquierda, sombra cel abajo, brillo de cristal */
    ctx.save(); rr(pt.x - tw / 2, pt.y - th / 2, tw, th, rad); ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillRect(pt.x - tw / 2, pt.y - th / 2, tw, Math.max(4, th * 0.12));
    ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(pt.x - tw / 2, pt.y - th / 2, Math.max(4, tw * 0.1), th);
    ctx.fillStyle = "rgba(20,10,40,.25)"; ctx.fillRect(pt.x - tw / 2, pt.y + th * 0.3, tw, th * 0.24);
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath(); ctx.ellipse(pt.x - tw * 0.16, pt.y - th * 0.28, tw * 0.28, th * 0.12, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    /* contorno de tinta de la cara superior */
    rr(pt.x - tw / 2, pt.y - th / 2, tw, th, rad); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke();
    if (n.state === "holding") {
      rr(pt.x - tw / 2 - 4, pt.y - th / 2 - 4, tw + 8, th + 8 + depth, rad + 3); ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 3; ctx.stroke();
      burstTick(n, holdFront || pt); /* las chispas salen del frente que se desliza */
    }
    if (n.star) drawStar(pt.x, pt.y, tw * 0.27, tw * 0.14, "#ffffff", INK);
    if (n.duration > 0 && tp) { /* círculo de la nota larga, como en el video, y la línea central que corre por la expansión hasta el final */
      var cy2 = pt.y + th * 0.16;
      ctx.beginPath(); ctx.moveTo(pt.x, cy2);
      ctx.lineTo(tp.x, tp.y);
      ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(pt.x, cy2, Math.max(7, tw * 0.17), 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.5; ctx.stroke();
    }
  });
  /* Línea de impacto: sin botones, solo una línea blanca con contorno
     de tinta. La nota misma es lo que se toca. Al acertar, el carril
     destella con su color bajo la línea. */
  (function () {
    var ly = hitY(), a = lanePoint(0, 1), b = lanePoint(lanes - 1, 1);
    var x1 = a.x - a.w / 2 + 4, x2 = b.x + b.w / 2 - 4;
    for (var i = 0; i < lanes; i++) {
      var rp = lanePoint(i, 1);
      if (G.pressFx[i] > 0) {
        ctx.save(); ctx.globalAlpha = Math.max(0, G.pressFx[i]) * 0.85; ctx.fillStyle = LANE_COLORS[i];
        ctx.beginPath(); ctx.ellipse(rp.x, ly, rp.w * 0.52, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        G.pressFx[i] -= 0.09;
      }
      ctx.fillStyle = LANE_COLORS[i]; ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(rp.x, ly, 5, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.lineCap = "round";
    ctx.strokeStyle = INK; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(x1, ly); ctx.lineTo(x2, ly); ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x1, ly); ctx.lineTo(x2, ly); ctx.stroke();
  })();
  /* Partículas: corazones y destellos (como la referencia) y puntos */
  G.particles = G.particles.filter(function (p) { return p.t < p.life; });
  G.particles.forEach(function (p) {
    p.t += 0.016; p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.vy += 260 * 0.016;
    var al = 1 - p.t / p.life;
    if (p.shape === "text") { ctx.save(); ctx.globalAlpha = al; ctx.font = p.r + 'px Bungee, sans-serif'; ctx.textAlign = "center"; ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); }
    else if (p.shape === "heart") drawHeart(p.x, p.y, p.r * 5.2, p.color, al);
    else if (p.shape === "spark") drawSpark(p.x, p.y, p.r * 2.4, p.color, al);
    else { ctx.globalAlpha = al; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  });
  ctx.restore();
}
var holdTick = 0;
function burstTick(n, pt) {
  var now = performance.now();
  if (now - holdTick > 70) { holdTick = now; G.particles.push({ x: pt.x + (Math.random() - 0.5) * 22, y: pt.y, vx: (Math.random() - 0.5) * 40, vy: -90 - Math.random() * 60, life: 0.35, t: 0, color: LANE_COLORS[n.lane], r: 3, shape: "spark" }); }
}

/* ---------- Bucle principal (posición desde el reloj de audio) ---------- */
function loop(now) {
  requestAnimationFrame(loop);
  if (!G || !G.playing) return;
  draw(now || 0);
  if (G.paused) return;
  var st = songTime(), jt = judgeTime();
  /* Al llegar el momento del "1", arranca la música. Lo dispara el reloj
     de pared, así el conteo avanza siempre y nunca se queda frizado en
     un número esperando a que el reloj de audio despierte. */
  if (!G.started && st >= 0) { beginAudio(); st = songTime(); jt = judgeTime(); }
  /* Si iOS dejó el contexto de audio detenido, reintentar arrancarlo */
  if (actx.state !== "running") {
    var nw = performance.now();
    if (nw - (G.lastResumeTry || 0) > 700) { G.lastResumeTry = nw; actx.resume(); }
  }
  /* Cuenta atrás 3 · 2 · 1: el "1" aparece en el mismo instante en que
     empieza a sonar la canción y se queda un momento sobre la música */
  var cd = document.getElementById("countdown");
  var cdLabel = "";
  if (!G.started) cdLabel = st < -COUNT_BEAT ? "3" : "2";
  else if (st < 0.7) cdLabel = "1";
  if (cdLabel) {
    cd.classList.remove("hidden");
    if (cd.textContent !== cdLabel) { cd.textContent = cdLabel; cd.classList.remove("pop"); void cd.offsetWidth; cd.classList.add("pop"); }
  } else if (!cd.classList.contains("hidden")) { cd.classList.add("hidden"); }
  /* Notas perdidas + sostenidas */
  G.notes.forEach(function (n) {
    if (n.state === "pending" && jt - n.time > MISS_AFTER) registerMiss(n);
    else if (n.state === "holding") {
      /* El progreso sale del reloj de audio, no de los frames: así la
         luz se desliza por la tecla al ritmo real en cualquier pantalla */
      n.holdGot = Math.min(n.duration, Math.max(0, jt - n.holdStart));
      if (Math.random() < 0.25) addScore(1); /* puntos continuos al sostener */
      /* Se completa al pasar la cola por la línea, o antes si ya se
         mantuvo el dedo el largo completo de la nota (toque temprano) */
      if (jt >= n.time + n.duration || n.holdGot >= n.duration) { n.state = "hit"; addScore(30); burst(n.lane, "#ffd23f", 10, "spark"); }
    }
  });
  updateCombo();
  document.getElementById("progFill").style.width = Math.max(0, Math.min(100, st / G.song.duration * 100)) + "%";
  var msFrac = G.song.duration ? st / G.song.duration : 0;
  document.querySelectorAll("#milestones .ms-icon").forEach(function (ic) { ic.classList.toggle("lit", msFrac >= parseFloat(ic.dataset.th)); });
  if (feverActive() && Math.random() < 0.3) document.getElementById("feverFill").style.width = Math.max(0, (G.feverUntil - st) / 8 * 100) + "%";
  else if (!feverActive()) updateFever();
  if (st >= G.song.duration + 0.3 && !G.finished) finishSong();
}
requestAnimationFrame(loop);
