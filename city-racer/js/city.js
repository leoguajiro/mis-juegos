// city.js — ciudad abierta: calles, semáforos, edificios y juguetes
import { drawVehicle, drawStar, roundRect } from './cars.js';

export const WORLD = { w: 1620, h: 1980 };
export const ROAD_W = 140;
export const V_ROADS = [150, 590, 1030, 1470];
export const H_ROADS = [150, 570, 990, 1410, 1830];
export const START = { x: 760, y: 640, angle: 0 };

const PALETTE = ['#FF4D4D', '#3B82FF', '#FFD84A', '#3DDE84'];
const SIGNAL_CYCLE = 6;

export function signalPhase(time, offset) {
  const t = (((time || 0) + (offset || 0)) % SIGNAL_CYCLE + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  if (t < 2.4) return { ns: 'green', ew: 'red' };
  if (t < 3.0) return { ns: 'yellow', ew: 'red' };
  if (t < 5.4) return { ns: 'red', ew: 'green' };
  return { ns: 'red', ew: 'yellow' };
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function darken(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (1 - amt));
  const g = Math.round(((n >> 8) & 255) * (1 - amt));
  const b = Math.round((n & 255) * (1 - amt));
  return `rgb(${r},${g},${b})`;
}

export function drawPackage(ctx, x, y, time) {
  const bob = Math.sin((time || 0) * 3) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, -16, -13, 32, 26, 4);
  ctx.fillStyle = '#C4844A';
  ctx.fill();
  ctx.strokeStyle = '#8D5A2B';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FF3B30';
  ctx.fillRect(-3.2, -13, 6.4, 26);
  ctx.fillRect(-16, -3.2, 32, 6.4);
  ctx.beginPath();
  ctx.ellipse(-7, -14, 5.5, 4, -0.5, 0, Math.PI * 2);
  ctx.ellipse(7, -14, 5.5, 4, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFD84A';
  ctx.beginPath();
  ctx.arc(0, -13, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawConeShape(ctx, x, y, wobble) {
  ctx.save();
  ctx.translate(x, y);
  if (wobble > 0) ctx.rotate(Math.sin(wobble * 18) * 0.18 * wobble);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(13, 8);
  ctx.lineTo(-13, 8);
  ctx.closePath();
  ctx.fillStyle = '#FF7A18';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-16, -10, 32, 4.5);
  ctx.fillRect(-16, -1, 32, 4.5);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(13, 8);
  ctx.lineTo(-13, 8);
  ctx.closePath();
  ctx.strokeStyle = '#E2650E';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#2C3038';
  roundRect(ctx, -8, 6, 16, 5, 1.5);
  ctx.fill();
  ctx.restore();
}

function drawCoinShape(ctx, x, y, time, phase) {
  const bob = Math.sin(time * 3 + phase) * 3.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#FFC93C';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#E39B00';
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(time * 1.8 + phase);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(-4, -20, 8, 40);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.ellipse(-4, -5, 4, 7, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFF8DC';
  ctx.font = '800 16px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 0, 1);
  ctx.restore();

  const sp = time * 2.2 + phase;
  ctx.save();
  ctx.translate(x + Math.cos(sp) * 20, y + bob + Math.sin(sp) * 8);
  drawStar(ctx, 0, 0, 4.5, sp);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
}

function drawCookie(ctx, b, time) {
  const bob = Math.sin(time * 6 + 1) * 3;
  const step = Math.sin(time * 10) * 3;
  ctx.save();
  ctx.translate(b.x, b.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8B5A2B';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 10);
  ctx.lineTo(-8, 16 + step);
  ctx.moveTo(6, 10);
  ctx.lineTo(8, 16 - step);
  ctx.stroke();
  ctx.fillStyle = '#E8A84A';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C4843A';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#6B3A1F';
  for (const [cx, cy] of [[-6, -5], [5, -6], [-2, 6], [7, 3], [0, -1]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-5, -2, 3.3, 0, Math.PI * 2);
  ctx.arc(5, -2, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(-4, -2, 1.5, 0, Math.PI * 2);
  ctx.arc(6, -2, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6B3A1F';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 3, 5, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.save();
  ctx.translate(14, 6);
  drawStar(ctx, 0, 0, 6, time);
  ctx.fillStyle = '#FFD84A';
  ctx.fill();
  ctx.restore();
  if (b.fleeing) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.lineTo(-26, -10);
    ctx.moveTo(-18, 2);
    ctx.lineTo(-28, 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTree(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, r * 0.7, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2EAE4E';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8BE56F';
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.22, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawFountain(ctx, x, y, time) {
  ctx.fillStyle = '#F6E6C8';
  ctx.beginPath();
  ctx.arc(x, y, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E7D3AE';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#7EC8FF';
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4DA6FF';
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = time * 2 + (i * Math.PI * 2) / 5;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 8, y + Math.sin(a) * 8 - 8, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSignal(ctx, x, y, state) {
  ctx.save();
  ctx.fillStyle = '#8B919A';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6E747C';
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7A8088';
  roundRect(ctx, x - 3, y - 54, 6, 54, 3);
  ctx.fill();
  roundRect(ctx, x - 11, y - 92, 22, 42, 7);
  ctx.fillStyle = '#2C3038';
  ctx.fill();
  const cols = { red: '#FF3B30', yellow: '#FFD60A', green: '#34C759' };
  const names = ['red', 'yellow', 'green'];
  for (let i = 0; i < 3; i++) {
    const name = names[i];
    const on = name === state;
    const ly = y - 80 + i * 13;
    if (on) {
      ctx.fillStyle = cols[name];
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      ctx.arc(x, ly, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = on ? cols[name] : '#3A3E46';
    ctx.beginPath();
    ctx.arc(x, ly, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.35, x - s * 0.2, y - s * 0.9, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.2, y - s * 0.9, x + s, y - s * 0.35, x, y + s * 0.35);
  ctx.closePath();
}

export class City {
  constructor() {
    this.blocks = [];
    this.buildings = [];
    this.trees = [];
    this.flowers = [];
    this.fountains = [];
    this.intersections = [];
    this.signals = [];
    this.npcs = [];
    this.coins = [];
    this.cones = [];
    this.pack = null;
    this.goal = null;
    this.lift = null;
    this.mode = 'free';
    this.time = 0;
    this.bandit = { x: 1030, y: 1410, tx: 1470, ty: 1410, fleeing: false, cool: 0 };
    this._buildMap();
    this._buildTraffic();
    this.spawnFreeToys();
  }

  _buildMap() {
    const half = ROAD_W / 2;
    for (let c = 0; c < V_ROADS.length - 1; c++) {
      for (let r = 0; r < H_ROADS.length - 1; r++) {
        const x = V_ROADS[c] + half;
        const y = H_ROADS[r] + half;
        const w = V_ROADS[c + 1] - V_ROADS[c] - ROAD_W;
        const h = H_ROADS[r + 1] - H_ROADS[r] - ROAD_W;
        const park = (c === 1 && r === 1) || (c === 1 && r === 2);
        this.blocks.push({ x, y, w, h, park });
        if (park) {
          if (r === 1) {
            this.fountains.push({ x: x + w / 2, y: y + h / 2 });
            const spots = [[0.22, 0.28], [0.78, 0.26], [0.2, 0.75], [0.8, 0.74]];
            spots.forEach(([fx, fy], i) => {
              this.trees.push({ x: x + w * fx, y: y + h * fy, r: 16 + (i % 2) * 4 });
            });
          } else {
            for (let i = 0; i < 6; i++) {
              this.trees.push({
                x: x + 36 + (i % 3) * (w - 72) / 2,
                y: y + 40 + Math.floor(i / 3) * (h - 90),
                r: 18
              });
            }
          }
          for (let i = 0; i < 10; i++) {
            this.flowers.push({
              x: x + 24 + hash(c * 20 + r * 5 + i) * (w - 48),
              y: y + 24 + hash(i * 9 + 3) * (h - 48),
              color: ['#FF5C8A', '#FFD84A', '#FFFFFF'][i % 3]
            });
          }
          continue;
        }
        const innerX = x + 22;
        const innerY = y + 22;
        const innerW = w - 44;
        const innerH = h - 44;
        const gap = 12;
        const w1 = (innerW - gap) * 0.5;
        const colorA = (c + r * 2) % 4;
        this._addBuilding(innerX, innerY + 4, w1, innerH - 8, c * 10 + r, colorA);
        this._addBuilding(innerX + w1 + gap, innerY + 4, innerW - gap - w1, innerH - 8, c * 10 + r + 4, (colorA + 1) % 4);
      }
    }

    V_ROADS.forEach((vx, vi) => {
      H_ROADS.forEach((hy, hi) => {
        const inter = { x: vx, y: hy, offset: (vi * 1.7 + hi * 0.9) % SIGNAL_CYCLE };
        this.intersections.push(inter);
        const inset = 20;
        const hw = half;
        this.signals.push(
          { x: vx - hw + inset, y: hy - hw + inset, axis: 'ns', offset: inter.offset },
          { x: vx + hw - inset, y: hy + hw - inset, axis: 'ew', offset: inter.offset }
        );
      });
    });
  }

  _addBuilding(x, y, w, h, seed, colorIndex) {
    const color = PALETTE[(colorIndex ?? Math.abs(seed)) % PALETTE.length];
    this.buildings.push({
      x, y, w, h, color, seed,
      antenna: colorIndex % 2 === 0,
      sign: colorIndex % 2 === 1,
      signKind: Math.abs(colorIndex) % 4,
      goal: false
    });
  }

  _buildTraffic() {
    const specs = [
      { axis: 'h', line: 1, dir: 1, color: '#FF8AD4', speed: 92, pos: 240 },
      { axis: 'h', line: 3, dir: -1, color: '#FF9F43', speed: 84, pos: 1200 },
      { axis: 'v', line: 0, dir: 1, color: '#7D5CFF', speed: 88, pos: 320 },
      { axis: 'v', line: 2, dir: -1, color: '#3DDCDB', speed: 78, pos: 1500 }
    ];
    this.npcs = specs.map((s) => ({
      ...s,
      x: 0,
      y: 0,
      angle: 0,
      stopping: false,
      hornLock: 0,
      yield: 0
    }));
    this._placeNpcs(0);
  }

  _placeNpcs(dt) {
    for (const npc of this.npcs) {
      const limit1 = (npc.axis === 'h' ? WORLD.w : WORLD.h) - 100;
      if (!npc.stopping && npc.yield <= 0) {
        npc.pos += npc.dir * npc.speed * dt;
      } else if (npc.yield > 0 && !npc.stopping) {
        npc.pos += npc.dir * npc.speed * 0.25 * dt;
      }
      if (npc.pos > limit1) { npc.pos = limit1; npc.dir = -1; }
      if (npc.pos < 100) { npc.pos = 100; npc.dir = 1; }
      const fixed = (npc.axis === 'h' ? H_ROADS : V_ROADS)[npc.line];
      if (npc.axis === 'h') {
        npc.x = npc.pos;
        npc.y = fixed + (npc.dir > 0 ? 28 : -28);
        npc.angle = npc.dir > 0 ? 0 : Math.PI;
      } else {
        npc.y = npc.pos;
        npc.x = fixed + (npc.dir > 0 ? -28 : 28);
        npc.angle = npc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }
  }

  spawnFreeToys() {
    this.mode = 'free';
    this.pack = null;
    this.goal = null;
    this.lift = null;
    this.buildings.forEach((b) => { b.goal = false; });
    const coinSpots = [
      [590, 360], [1030, 360], [320, 570], [980, 570], [1280, 570],
      [150, 780], [1470, 780], [450, 990], [1030, 1200], [590, 1600],
      [900, 1410], [1470, 400]
    ];
    this.coins = coinSpots.map((p, i) => ({
      x: p[0], y: p[1], got: false, mission: false, phase: i * 0.7, timer: 0
    }));
    const coneSpots = [
      [590, 480], [700, 990], [1030, 760], [400, 1410],
      [1470, 1100], [220, 1830], [860, 150], [150, 1000]
    ];
    this.cones = coneSpots.map((p, i) => ({
      x: p[0], y: p[1], mission: false, cleared: false, wobble: 0,
      bumpLock: 0, bumps: 0, busy: false, id: i
    }));
  }

  setup(mode, player) {
    this.lift = null;
    this.buildings.forEach((b) => { b.goal = false; });
    if (mode === 'coins') this._spawnMissionCoins(player);
    else if (mode === 'cones') this._spawnMissionCones(player);
    else if (mode === 'deliver') this._spawnDelivery(player);
    else this.spawnFreeToys();
    this.mode = mode;
    const far = this._farthestIntersection(player.x, player.y);
    this.bandit.x = far.x;
    this.bandit.y = far.y;
    this.bandit.tx = far.x;
    this.bandit.ty = far.y + 10;
    this.bandit.cool = 0.4;
    this.bandit.fleeing = false;
  }

  nearestRoadPoint(x, y) {
    let best = { x: V_ROADS[0], y: clamp(y, 80, WORLD.h - 80), axis: 'v' };
    let bestD = Infinity;
    for (const vx of V_ROADS) {
      const py = clamp(y, 80, WORLD.h - 80);
      const d = Math.abs(x - vx);
      if (d < bestD) {
        bestD = d;
        best = { x: vx, y: py, axis: 'v' };
      }
    }
    for (const hy of H_ROADS) {
      const px = clamp(x, 80, WORLD.w - 80);
      const d = Math.abs(y - hy);
      if (d < bestD) {
        bestD = d;
        best = { x: px, y: hy, axis: 'h' };
      }
    }
    return best;
  }

  _spawnMissionCoins(player) {
    const road = this.nearestRoadPoint(player.x, player.y);
    this.coins = [];
    this.cones = [];
    this.pack = null;
    this.goal = null;
    for (let i = 0; i < 5; i++) {
      const dist = 130 + i * 155;
      let x = road.x;
      let y = road.y;
      if (road.axis === 'h') x = clamp(road.x + dist, 110, WORLD.w - 110);
      else y = clamp(road.y + dist, 110, WORLD.h - 110);
      this.coins.push({ x, y, got: false, mission: true, phase: i * 0.8, timer: 0 });
    }
  }

  _spawnMissionCones(player) {
    const road = this.nearestRoadPoint(player.x, player.y);
    this.coins = [];
    this.cones = [];
    this.pack = null;
    this.goal = null;
    for (let i = 0; i < 3; i++) {
      const dist = 170 + i * 190;
      const side = i % 2 === 0 ? 32 : -32;
      let x = road.x;
      let y = road.y;
      if (road.axis === 'h') {
        x = clamp(road.x + dist, 120, WORLD.w - 120);
        y = road.y + side;
      } else {
        y = clamp(road.y + dist, 120, WORLD.h - 120);
        x = road.x + side;
      }
      this.cones.push({
        x, y, mission: true, cleared: false, wobble: 0,
        bumpLock: 0, bumps: 0, busy: false, id: i
      });
    }
  }

  _spawnDelivery(player) {
    this.coins = [];
    this.cones = [];
    const road = this.nearestRoadPoint(player.x, player.y);
    const px = road.axis === 'h' ? clamp(road.x + 150, 120, WORLD.w - 120) : road.x;
    const py = road.axis === 'h' ? road.y : clamp(road.y + 150, 120, WORLD.h - 120);
    this.pack = { x: px, y: py, carried: false, done: false };
    let best = null;
    let bestScore = Infinity;
    for (const b of this.buildings) {
      const spot = { x: b.x + b.w / 2, y: b.y + b.h + 40 };
      const d = Math.hypot(spot.x - player.x, spot.y - player.y);
      const score = Math.abs(d - 420);
      if (d > 240 && d < 700 && score < bestScore) {
        bestScore = score;
        best = { building: b, x: spot.x, y: spot.y };
      }
    }
    if (!best && this.buildings.length) {
      const b = this.buildings[0];
      best = { building: b, x: b.x + b.w / 2, y: b.y + b.h + 40 };
    }
    if (best) {
      best.building.goal = true;
      this.goal = { x: best.x, y: best.y };
    }
  }

  _farthestIntersection(x, y) {
    let best = this.intersections[0];
    let bestD = -1;
    for (const inter of this.intersections) {
      const d = Math.hypot(inter.x - x, inter.y - y);
      if (d > bestD) {
        bestD = d;
        best = inter;
      }
    }
    return best;
  }

  _randomRoadPoint(player) {
    for (let i = 0; i < 8; i++) {
      const useV = Math.random() < 0.5;
      const x = useV
        ? V_ROADS[(Math.random() * V_ROADS.length) | 0]
        : 120 + Math.random() * (WORLD.w - 240);
      const y = useV
        ? 120 + Math.random() * (WORLD.h - 240)
        : H_ROADS[(Math.random() * H_ROADS.length) | 0];
      if (Math.hypot(x - player.x, y - player.y) > 220) return { x, y };
    }
    return { x: V_ROADS[0], y: H_ROADS[2] };
  }

  sidewalkNear(x, y) {
    const p = this.nearestRoadPoint(x, y);
    const signX = x >= p.x ? 1 : -1;
    const signY = y >= p.y ? 1 : -1;
    const push = ROAD_W / 2 + 16;
    let tx = p.axis === 'v' ? p.x + signX * push : p.x;
    let ty = p.axis === 'v' ? p.y : p.y + signY * push;
    if (this.hitsBuilding(tx, ty, 6)) {
      tx = p.axis === 'v' ? p.x - signX * push : p.x;
      ty = p.axis === 'v' ? p.y : p.y - signY * push;
    }
    return { x: tx, y: ty };
  }

  hitsBuilding(x, y, r) {
    for (const b of this.buildings) {
      const nx = clamp(x, b.x, b.x + b.w);
      const ny = clamp(y, b.y, b.y + b.h);
      const dx = x - nx;
      const dy = y - ny;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  update(dt, time, player) {
    this.time = time;
    const events = [];
    this._updateLightsAndNpcs(dt, time);
    this._updateBandit(dt, player, events);
    this._updateToys(dt, player, events);
    return events;
  }

  _updateLightsAndNpcs(dt, time) {
    for (const npc of this.npcs) {
      if (npc.hornLock > 0) npc.hornLock -= dt;
      if (npc.yield > 0) npc.yield -= dt;
      const fixed = (npc.axis === 'h' ? H_ROADS : V_ROADS)[npc.line];
      let stop = false;
      for (const inter of this.intersections) {
        const along = npc.axis === 'h' ? inter.x : inter.y;
        const cross = npc.axis === 'h' ? inter.y : inter.x;
        if (Math.abs(cross - fixed) > 4) continue;
        const moving = npc.axis === 'h' ? npc.x : npc.y;
        const ahead = npc.dir > 0 ? along - moving : moving - along;
        if (ahead > 20 && ahead < 74) {
          const phase = signalPhase(time, inter.offset);
          const state = npc.axis === 'h' ? phase.ew : phase.ns;
          if (state !== 'green') stop = true;
        }
      }
      npc.stopping = stop;
    }
    this._placeNpcs(dt);
  }

  _updateBandit(dt, player, events) {
    const b = this.bandit;
    if (b.cool > 0) b.cool -= dt;
    const dx = b.x - player.x;
    const dy = b.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    b.fleeing = player.carId === 'police' && dist < 280;
    if (dist < 38 && b.cool <= 0) {
      b.cool = player.carId === 'police' ? 1 : 0.55;
      if (player.carId === 'police') {
        events.push({ type: 'catch', x: b.x, y: b.y });
        const far = this._farthestIntersection(player.x, player.y);
        b.x = far.x;
        b.y = far.y;
        b.tx = far.x;
        b.ty = far.y;
        b.fleeing = false;
        return;
      }
      events.push({ type: 'boop', x: b.x, y: b.y });
      b.tx = b.x + (dx / dist) * 180;
      b.ty = b.y + (dy / dist) * 180;
    }
    let speed = 52;
    if (b.fleeing) {
      speed = 118;
      const awayX = b.x + (dx / dist) * 200;
      const awayY = b.y + (dy / dist) * 200;
      const road = this.nearestRoadPoint(awayX, awayY);
      b.tx = road.x;
      b.ty = road.y;
    } else if (Math.hypot(b.tx - b.x, b.ty - b.y) < 14) {
      const next = this.intersections[(Math.random() * this.intersections.length) | 0];
      b.tx = next.x;
      b.ty = next.y;
    }
    const mx = b.tx - b.x;
    const my = b.ty - b.y;
    const md = Math.hypot(mx, my) || 1;
    b.x += (mx / md) * speed * dt;
    b.y += (my / md) * speed * dt;
    const road = this.nearestRoadPoint(b.x, b.y);
    b.x += (road.x - b.x) * Math.min(1, dt * 3);
    b.y += (road.y - b.y) * Math.min(1, dt * 3);
    b.x = clamp(b.x, 40, WORLD.w - 40);
    b.y = clamp(b.y, 40, WORLD.h - 40);
  }

  _updateToys(dt, player, events) {
    for (const coin of this.coins) {
      if (coin.got) {
        if (this.mode === 'free') {
          coin.timer -= dt;
          if (coin.timer <= 0) {
            const spot = this._randomRoadPoint(player);
            coin.x = spot.x;
            coin.y = spot.y;
            coin.got = false;
          }
        }
        continue;
      }
      if (Math.hypot(player.x - coin.x, player.y - coin.y) < 32) {
        coin.got = true;
        coin.timer = 6;
        events.push({ type: 'coin', x: coin.x, y: coin.y, mission: !!coin.mission });
      }
    }

    const truck = player.carId === 'truck';
    if (this.lift) {
      const lift = this.lift;
      if (!lift.hold) lift.t += dt / 0.9;
      const t = clamp(lift.t, 0, 1);
      const move = clamp((t - 0.16) / 0.84, 0, 1);
      const e = move * move * (3 - 2 * move);
      const arc = Math.sin(e * Math.PI) * 48;
      lift.cone.x = lift.from.x + (lift.to.x - lift.from.x) * e;
      lift.cone.y = lift.from.y + (lift.to.y - lift.from.y) * e - arc;
      lift.cone.wobble = 0.2;
      if (t >= 1 && !lift.hold) {
        lift.cone.x = lift.to.x;
        lift.cone.y = lift.to.y;
        lift.cone.busy = false;
        const cone = lift.cone;
        this.lift = null;
        if (cone.mission && !cone.cleared) {
          cone.cleared = true;
          events.push({ type: 'dodge', x: cone.x, y: cone.y, how: 'lift' });
        } else {
          events.push({ type: 'lift', x: cone.x, y: cone.y });
        }
      }
    } else if (truck) {
      let near = null;
      let nearD = 76;
      for (const cone of this.cones) {
        if (cone.busy) continue;
        const d = Math.hypot(player.x - cone.x, player.y - cone.y);
        if (d < nearD) {
          nearD = d;
          near = cone;
        }
      }
      if (near) {
        near.busy = true;
        this.lift = {
          cone: near,
          t: 0,
          from: { x: near.x, y: near.y },
          to: this.sidewalkNear(near.x, near.y),
          hold: false
        };
        events.push({ type: 'lift-start', x: near.x, y: near.y });
      }
    }

    for (const cone of this.cones) {
      if (cone.wobble > 0) cone.wobble = Math.max(0, cone.wobble - dt);
      if (cone.bumpLock > 0) cone.bumpLock -= dt;
      if (cone.busy || cone.cleared) continue;
      const d = Math.hypot(player.x - cone.x, player.y - cone.y);
      if (truck && d < 76) continue;
      if (d < 26) {
        cone.wobble = 1;
        if (cone.bumpLock <= 0) {
          cone.bumpLock = 0.7;
          cone.bumps += 1;
          events.push({
            type: 'bump',
            x: cone.x,
            y: cone.y,
            px: player.x - cone.x,
            py: player.y - cone.y
          });
          if (cone.mission && cone.bumps >= 2) {
            cone.cleared = true;
            events.push({ type: 'dodge', x: cone.x, y: cone.y, how: 'bump' });
          }
        }
      } else if (cone.mission && d < 72 && player.speed > 40) {
        cone.cleared = true;
        events.push({ type: 'dodge', x: cone.x, y: cone.y, how: 'pass' });
      }
    }

    if (this.pack && !this.pack.carried && !this.pack.done) {
      if (Math.hypot(player.x - this.pack.x, player.y - this.pack.y) < 36) {
        this.pack.carried = true;
        events.push({ type: 'pickup', x: this.pack.x, y: this.pack.y });
      }
    }
    if (this.pack && this.pack.carried && !this.pack.done && this.goal) {
      if (Math.hypot(player.x - this.goal.x, player.y - this.goal.y) < 48) {
        this.pack.done = true;
        this.pack.carried = false;
        events.push({ type: 'deliver', x: this.goal.x, y: this.goal.y });
      }
    }
  }

  craneTarget() {
    if (this.lift) return { x: this.lift.cone.x, y: this.lift.cone.y };
    return null;
  }

  sampleSignal() {
    const phase = signalPhase(this.time, this.intersections[0].offset);
    return { ...phase, time: this.time };
  }

  drawGround(ctx, time, view) {
    ctx.fillStyle = '#7ED957';
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);

    ctx.fillStyle = '#F6E3C4';
    for (const block of this.blocks) ctx.fillRect(block.x, block.y, block.w, block.h);

    ctx.fillStyle = '#B4BAC3';
    const half = ROAD_W / 2;
    for (const vx of V_ROADS) ctx.fillRect(vx - half, 0, ROAD_W, WORLD.h);
    for (const hy of H_ROADS) ctx.fillRect(0, hy - half, WORLD.w, ROAD_W);

    ctx.fillStyle = '#C5CAD2';
    for (const inter of this.intersections) {
      ctx.fillRect(inter.x - half, inter.y - half, ROAD_W, ROAD_W);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'butt';
    ctx.setLineDash([18, 16]);
    ctx.beginPath();
    for (const vx of V_ROADS) {
      for (const [y1, y2] of gaps(H_ROADS, 18, WORLD.h)) {
        ctx.moveTo(vx, y1);
        ctx.lineTo(vx, y2);
      }
    }
    for (const hy of H_ROADS) {
      for (const [x1, x2] of gaps(V_ROADS, 18, WORLD.w)) {
        ctx.moveTo(x1, hy);
        ctx.lineTo(x2, hy);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const inter of this.intersections) {
      if (view && !nearView(inter.x, inter.y, view, 180)) continue;
      paintCrosswalk(ctx, inter.x, inter.y);
    }

    for (const fountain of this.fountains) drawFountain(ctx, fountain.x, fountain.y, time);
    for (const tree of this.trees) drawTree(ctx, tree.x, tree.y, tree.r);
    for (const flower of this.flowers) {
      ctx.fillStyle = flower.color;
      ctx.beginPath();
      ctx.arc(flower.x, flower.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.goal) {
      const pulse = 18 + Math.sin(time * 4) * 4;
      ctx.strokeStyle = 'rgba(255, 216, 74, 0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.goal.x, this.goal.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 216, 74, 0.28)';
      ctx.beginPath();
      ctx.arc(this.goal.x, this.goal.y, pulse, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBuildings(ctx, time, view) {
    for (const b of this.buildings) {
      if (view && (b.x + b.w < view.x - 40 || b.x > view.x + view.w + 40 || b.y + b.h < view.y - 80 || b.y > view.y + view.h + 40)) {
        continue;
      }
      drawBuilding(ctx, b, time);
    }
  }

  drawProps(ctx, time, view) {
    for (const coin of this.coins) {
      if (coin.got) continue;
      if (view && !nearView(coin.x, coin.y, view, 40)) continue;
      if (coin.mission) {
        ctx.strokeStyle = `rgba(255, 200, 40, ${0.45 + 0.35 * Math.sin(time * 4 + coin.phase)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, 24, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawCoinShape(ctx, coin.x, coin.y, time, coin.phase);
    }
    for (const cone of this.cones) {
      if (view && !nearView(cone.x, cone.y, view, 40)) continue;
      if (cone.mission && !cone.cleared) {
        ctx.strokeStyle = `rgba(255, 122, 24, ${0.4 + 0.35 * Math.sin(time * 5)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cone.x, cone.y, 26, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawConeShape(ctx, cone.x, cone.y, cone.wobble);
    }
    if (this.pack && !this.pack.carried && !this.pack.done) {
      ctx.strokeStyle = `rgba(255, 90, 120, ${0.4 + 0.3 * Math.sin(time * 4)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.pack.x, this.pack.y, 26, 0, Math.PI * 2);
      ctx.stroke();
      drawPackage(ctx, this.pack.x, this.pack.y, time);
    }
    for (const s of this.signals) {
      if (view && !nearView(s.x, s.y, view, 140)) continue;
      const phase = signalPhase(time, s.offset);
      drawSignal(ctx, s.x, s.y, s.axis === 'ns' ? phase.ns : phase.ew);
    }
    if (!view || nearView(this.bandit.x, this.bandit.y, view, 40)) {
      drawCookie(ctx, this.bandit, time);
    }
    for (const npc of this.npcs) {
      if (view && !nearView(npc.x, npc.y, view, 50)) continue;
      ctx.save();
      ctx.translate(npc.x, npc.y);
      ctx.fillStyle = 'rgba(40,30,20,0.16)';
      ctx.beginPath();
      ctx.ellipse(4, 6, 26, 12, npc.angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(npc.angle);
      drawVehicle(ctx, {
        id: 'npc',
        color: npc.color,
        time,
        speed: npc.speed,
        travel: npc.pos * 0.03,
        stopping: npc.stopping
      });
      ctx.restore();
    }
  }
}

function nearView(x, y, view, pad) {
  return x > view.x - pad && x < view.x + view.w + pad && y > view.y - pad && y < view.y + view.h + pad;
}

function gaps(stops, margin, limit) {
  const half = ROAD_W / 2 + margin;
  const ranges = [];
  let cursor = 36;
  const sorted = [...stops].sort((a, b) => a - b);
  for (const s of sorted) {
    const a = s - half;
    if (cursor < a - 8) ranges.push([cursor, a]);
    cursor = Math.max(cursor, s + half);
  }
  if (cursor < limit - 36) ranges.push([cursor, limit - 36]);
  return ranges;
}

function paintCrosswalk(ctx, cx, cy) {
  const hw = ROAD_W / 2;
  for (let i = 0; i < 5; i++) {
    const o = i * 7;
    ctx.fillRect(cx - hw + 10, cy - hw - 24 + o, ROAD_W - 20, 4);
    ctx.fillRect(cx - hw + 10, cy + hw + 6 + o, ROAD_W - 20, 4);
    ctx.fillRect(cx - hw - 24 + o, cy - hw + 10, 4, ROAD_W - 20);
    ctx.fillRect(cx + hw + 6 + o, cy - hw + 10, 4, ROAD_W - 20);
  }
}

function drawWindows(ctx, x, y, w, h) {
  const cols = Math.max(2, Math.min(4, Math.floor(w / 32)));
  const rows = Math.max(2, Math.min(4, Math.floor(h / 30)));
  const gapX = w / cols;
  const gapY = h / rows;
  const size = Math.min(16, gapX - 8, gapY - 8);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + gapX * c + (gapX - size) / 2;
      const wy = y + gapY * r + (gapY - size) / 2;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(wx, wy, size, size);
      ctx.strokeStyle = 'rgba(0,0,0,0.1)';
      ctx.lineWidth = 1;
      ctx.strokeRect(wx + 0.5, wy + 0.5, size - 1, size - 1);
    }
  }
}

function drawSignIcon(ctx, kind, x, y) {
  if (kind === 0) {
    drawStar(ctx, x, y, 7, -Math.PI / 2);
    ctx.fillStyle = '#FFD84A';
    ctx.fill();
  } else if (kind === 1) {
    ctx.fillStyle = '#FF5C8A';
    heartPath(ctx, x, y, 7);
    ctx.fill();
  } else if (kind === 2) {
    ctx.fillStyle = '#FF8AD4';
    ctx.fillRect(x - 2, y - 1, 4, 8);
    ctx.beginPath();
    ctx.arc(x, y - 2, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#7EC8FF';
    ctx.fill();
  } else {
    ctx.fillStyle = '#FFD84A';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFB020';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
      ctx.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
    }
    ctx.stroke();
  }
}

function drawBuilding(ctx, b, time) {
  const { x, y, w, h, color } = b;
  ctx.fillStyle = 'rgba(70, 50, 20, 0.12)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h + 6, w * 0.42, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = darken(color, 0.16);
  ctx.fillRect(x, y + 18, w, h - 18);
  drawWindows(ctx, x + 8, y + 28, w - 16, Math.max(20, h - 62));

  const dw = Math.min(22, w * 0.2);
  ctx.fillStyle = '#8B5A34';
  roundRect(ctx, x + w / 2 - dw / 2, y + h - 30, dw, 26, 3);
  ctx.fill();
  ctx.fillStyle = '#FFD84A';
  ctx.beginPath();
  ctx.arc(x + w / 2 + dw * 0.28, y + h - 16, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  roundRect(ctx, x - 5, y, w + 10, 24, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, x - 1, y + 3, w + 2, 7, 3);
  ctx.fill();

  if (b.goal) {
    const bob = Math.sin(time * 5) * 6;
    ctx.save();
    ctx.translate(x + w / 2, y - 30 + bob);
    ctx.rotate(time * 0.8);
    drawStar(ctx, 0, 0, 16, 0);
    ctx.fillStyle = '#FFD84A';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = `rgba(255, 216, 74, ${0.55 + 0.45 * Math.sin(time * 4)})`;
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 4, y - 2, w + 8, h + 6);
    return;
  }

  if (b.sign) {
    const colors = ['#FFD84A', '#FF5C8A', '#7EC8FF', '#FFB020'];
    roundRect(ctx, x + 12, y - 28, 36, 22, 6);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = colors[b.signKind];
    ctx.stroke();
    drawSignIcon(ctx, b.signKind, x + 30, y - 17);
  }

  if (b.antenna) {
    const ax = x + w * 0.72;
    ctx.strokeStyle = '#5C6570';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ax, y + 4);
    ctx.lineTo(ax, y - 28);
    ctx.stroke();
    ctx.fillStyle = '#FF4D4D';
    ctx.beginPath();
    ctx.arc(ax, y - 31, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}
