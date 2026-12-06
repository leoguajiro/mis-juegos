// cars.js — vehículos con cara, ruedas y habilidad visible
export const CARS = [
  { id: 'racer', name: 'Super Rápido', ability: '¡Derrapa!', color: '#FF3B30', speed: 305 },
  { id: 'police', name: 'Patrulla', ability: '¡Persigue!', color: '#2F6BFF', speed: 245 },
  { id: 'truck', name: 'Grúa', ability: '¡Levanta!', color: '#22C55E', speed: 195 }
];

export const ON_FOOT = { id: 'foot', name: 'A pie', ability: '¡Camina!', color: '#FFB15A', speed: 148 };

export const CYCLE = ['racer', 'police', 'truck', 'foot'];

export const CRANE = { pivotX: -22, pivotY: 0, l1: 36, l2: 28 };

export function carById(id) {
  if (id === 'foot') return ON_FOOT;
  return CARS.find((c) => c.id === id) || CARS[0];
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawStar(ctx, x, y, r, rot) {
  const a0 = (rot || 0) - Math.PI / 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = a0 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.42;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function solveArm(px, py, tx, ty, l1, l2) {
  let dx = tx - px;
  let dy = ty - py;
  let dist = Math.hypot(dx, dy) || 0.001;
  const max = l1 + l2 - 0.8;
  const min = Math.abs(l1 - l2) + 0.8;
  if (dist > max) {
    dx *= max / dist;
    dy *= max / dist;
    dist = max;
  } else if (dist < min) {
    dx *= min / dist;
    dy *= min / dist;
    dist = min;
  }
  const ang = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const bend = Math.acos(cosA);
  const a1a = ang + bend;
  const a1b = ang - bend;
  const yA = py + Math.sin(a1a) * l1;
  const yB = py + Math.sin(a1b) * l1;
  const a1 = yA < yB ? a1a : a1b;
  const x1 = px + Math.cos(a1) * l1;
  const y1 = py + Math.sin(a1) * l1;
  const targetX = px + dx;
  const targetY = py + dy;
  const a2 = Math.atan2(targetY - y1, targetX - x1) - a1;
  return { a1, a2, x1, y1, x2: targetX, y2: targetY };
}

export function cranePose(time, aim) {
  let a1;
  let a2;
  if (!aim) {
    a1 = Math.PI - 0.08 + Math.sin(time * 1.6) * 0.07;
    a2 = -0.62 + Math.sin(time * 1.6 + 0.8) * 0.06;
  } else {
    const ik = solveArm(CRANE.pivotX, CRANE.pivotY, aim.x, aim.y, CRANE.l1, CRANE.l2);
    a1 = ik.a1;
    a2 = ik.a2;
  }
  const x1 = CRANE.pivotX + Math.cos(a1) * CRANE.l1;
  const y1 = CRANE.pivotY + Math.sin(a1) * CRANE.l1;
  const a = a1 + a2;
  const x2 = x1 + Math.cos(a) * CRANE.l2;
  const y2 = y1 + Math.sin(a) * CRANE.l2;
  return { a1, a2, x1, y1, x2, y2 };
}

function drawWheel(ctx, x, y, spin, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#1A1A1A';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#C8CCD2';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(Math.cos(spin) * r * 0.16, Math.sin(spin) * r * 0.16, Math.max(1.2, r * 0.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlass(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, Math.min(8, h / 2));
  ctx.fillStyle = '#9FE3FF';
  ctx.fill();
  ctx.save();
  roundRect(ctx, x, y, w, h, Math.min(8, h / 2));
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.ellipse(x + w * 0.32, y + h * 0.34, w * 0.16, h * 0.18, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFace(ctx, ex, ey) {
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(ex, s * ey, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#243044';
    ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = '#243044';
    ctx.arc(ex + 1.7, s * ey + 0.3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex + 0.7, s * ey - 0.8, 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#243044';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ex - 1.5, -3.4);
  ctx.quadraticCurveTo(ex + 7, 0, ex - 1.5, 3.4);
  ctx.stroke();
}

function bolt(ctx, x, y, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -1 : 1, 1);
  ctx.beginPath();
  ctx.moveTo(2, -13);
  ctx.lineTo(-6, -2);
  ctx.lineTo(-1.5, -2);
  ctx.lineTo(-7, 13);
  ctx.lineTo(4, 1.5);
  ctx.lineTo(0, 1.5);
  ctx.closePath();
  ctx.fillStyle = '#FFE14A';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#fff';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawRacerFX(ctx, speed) {
  ctx.fillStyle = '#FFE14A';
  roundRect(ctx, -30, -7.2, 34, 4.2, 2);
  ctx.fill();
  roundRect(ctx, -30, 3, 34, 4.2, 2);
  ctx.fill();
  bolt(ctx, -4, -38, false);
  bolt(ctx, -4, 38, true);
  const extra = Math.min(28, (speed || 0) / 10);
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const len = 18 + extra + i * 8;
    const yy = -12 + i * 12;
    roundRect(ctx, -52 - len, yy - 2.2, len, 4.4, 2);
    ctx.fillStyle = i === 1 ? '#FFF4A8' : 'rgba(255,255,255,0.95)';
    ctx.fill();
  }
  ctx.restore();
}

function drawLightbar(ctx, time) {
  ctx.fillStyle = '#1B2433';
  roundRect(ctx, -6, -11, 30, 22, 7);
  ctx.fill();
  const pulse = 0.55 + 0.45 * Math.sin(time * 10);
  const lamps = [
    { x: 2, color: '#FF2A2A', hot: pulse },
    { x: 16, color: '#2F6BFF', hot: 1.15 - pulse }
  ];
  for (const lamp of lamps) {
    ctx.save();
    ctx.fillStyle = lamp.color;
    ctx.globalAlpha = 0.22 + lamp.hot * 0.28;
    ctx.beginPath();
    ctx.arc(lamp.x, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(lamp.x, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(lamp.x - 1.2, -1.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Giro suave: los brillos cambian de lado con el tiempo.
  const spin = (time * 2.4) % (Math.PI * 2);
  ctx.save();
  ctx.translate(8, 0);
  ctx.rotate(spin);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(8, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function armSegment(ctx, x1, y1, x2, y2) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const len = Math.hypot(x2 - x1, y2 - y1);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.setLineDash([]);
  roundRect(ctx, -2, -5.5, len + 4, 11, 5.5);
  ctx.fillStyle = '#F4F7FB';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#243044';
  ctx.stroke();
  ctx.fillStyle = '#FFE14A';
  const stripes = Math.max(2, Math.floor(len / 12));
  for (let i = 0; i < stripes; i++) {
    const sx = 4 + i * ((len - 8) / stripes);
    ctx.fillRect(sx, -5.5, 4.5, 11);
  }
  ctx.restore();
}

function drawCrane(ctx, time, aim) {
  const pose = cranePose(time, aim);
  ctx.setLineDash([]);
  ctx.fillStyle = '#178A45';
  ctx.beginPath();
  ctx.arc(CRANE.pivotX, CRANE.pivotY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0F5C2E';
  ctx.stroke();

  armSegment(ctx, CRANE.pivotX, CRANE.pivotY, pose.x1, pose.y1);
  armSegment(ctx, pose.x1, pose.y1, pose.x2, pose.y2);

  for (const [jx, jy] of [[CRANE.pivotX, CRANE.pivotY], [pose.x1, pose.y1], [pose.x2, pose.y2]]) {
    ctx.fillStyle = '#243044';
    ctx.beginPath();
    ctx.arc(jx, jy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE14A';
    ctx.beginPath();
    ctx.arc(jx, jy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(pose.x2, pose.y2);
  ctx.rotate(pose.a1 + pose.a2);
  ctx.strokeStyle = '#243044';
  ctx.fillStyle = '#243044';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(8, 7, 7, -Math.PI / 2, Math.PI * 0.65, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(12, 12, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawVehicle(ctx, opts) {
  const id = opts.id;
  const color = opts.color || '#FF3B30';
  const time = opts.time || 0;
  const spin = opts.travel || 0;
  ctx.save();
  ctx.setLineDash([]);

  if (id === 'truck') {
    drawWheel(ctx, -30, -23, spin, 11);
    drawWheel(ctx, -30, 23, spin, 11);
    drawWheel(ctx, 24, -23, spin + 1, 11);
    drawWheel(ctx, 24, 23, spin + 1, 11);
    ctx.fillStyle = '#159447';
    roundRect(ctx, -50, -16, 48, 32, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color;
    roundRect(ctx, -10, -19, 52, 38, 14);
    ctx.fill();
    ctx.stroke();
    drawGlass(ctx, 16, -12, 20, 24);
    drawFace(ctx, 36, 8);
    drawCrane(ctx, time, opts.aim || null);
  } else if (id === 'racer') {
    drawWheel(ctx, -22, -21, spin, 11);
    drawWheel(ctx, -22, 21, spin, 11);
    drawWheel(ctx, 20, -21, spin + 1, 11);
    drawWheel(ctx, 20, 21, spin + 1, 11);
    ctx.beginPath();
    ctx.moveTo(-36, -15);
    ctx.quadraticCurveTo(-48, 0, -36, 15);
    ctx.lineTo(10, 18);
    ctx.quadraticCurveTo(30, 19, 42, 9);
    ctx.quadraticCurveTo(54, 0, 42, -9);
    ctx.quadraticCurveTo(30, -19, 10, -18);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.stroke();
    ctx.fillStyle = '#242424';
    roundRect(ctx, -50, -16, 12, 32, 4);
    ctx.fill();
    drawRacerFX(ctx, opts.speed || 0);
    drawGlass(ctx, 8, -11, 24, 22);
    drawFace(ctx, 40, 7.5);
  } else {
    drawWheel(ctx, -22, -21, spin, 11);
    drawWheel(ctx, -22, 21, spin, 11);
    drawWheel(ctx, 22, -21, spin + 1, 11);
    drawWheel(ctx, 22, 21, spin + 1, 11);
    ctx.fillStyle = color;
    roundRect(ctx, -40, -17, 84, 34, 13);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.stroke();
    if (id === 'police') {
      ctx.fillStyle = '#fff';
      roundRect(ctx, -26, -6, 38, 12, 4);
      ctx.fill();
      ctx.save();
      ctx.translate(-6, 0);
      drawStar(ctx, 0, 0, 6.5, time * 0.4);
      ctx.fillStyle = '#FFD84A';
      ctx.fill();
      ctx.restore();
    }
    drawGlass(ctx, 4, -12, 26, 24);
    drawFace(ctx, 36, 8);
    if (id === 'police') drawLightbar(ctx, time);
    if (opts.stopping) {
      ctx.fillStyle = '#FF3B30';
      ctx.beginPath();
      ctx.arc(-36, -8, 2.6, 0, Math.PI * 2);
      ctx.arc(-36, 8, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawKid(ctx, time, moving) {
  const bob = moving ? Math.sin(time * 10) * 2 : 0;
  const step = moving ? Math.sin(time * 10) * 4 : 0;
  ctx.save();
  ctx.translate(0, bob);

  ctx.fillStyle = '#FF3B30';
  ctx.beginPath();
  ctx.ellipse(-6, 18, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(7, 18, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFD2A8';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(-6, 15);
  ctx.moveTo(4, 6);
  ctx.lineTo(7, 15);
  ctx.stroke();

  roundRect(ctx, -11, -4, 22, 16, 8);
  ctx.fillStyle = '#2F6BFF';
  ctx.fill();

  ctx.strokeStyle = '#FFD2A8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-10, 2);
  ctx.lineTo(-16, 8 + step);
  ctx.moveTo(10, 2);
  ctx.lineTo(16, 8 - step);
  ctx.stroke();

  ctx.fillStyle = '#FFD2A8';
  ctx.beginPath();
  ctx.arc(0, -14, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FF3B30';
  ctx.beginPath();
  ctx.arc(0, -16, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#E4322A';
  roundRect(ctx, -7, -15, 18, 5, 2);
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-4, -13, 2.7, 0, Math.PI * 2);
  ctx.arc(4, -13, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#243044';
  ctx.beginPath();
  ctx.arc(-3.1, -13, 1.35, 0, Math.PI * 2);
  ctx.arc(4.9, -13, 1.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#C45B4A';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0, -11, 4.2, 0.25, Math.PI - 0.25);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,120,130,0.45)';
  ctx.beginPath();
  ctx.arc(-8, -10, 2.1, 0, Math.PI * 2);
  ctx.arc(8, -10, 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
