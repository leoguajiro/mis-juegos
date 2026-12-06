// game.js — bucle, cámara, controles, efectos y sonidos
import { City, WORLD, START, drawPackage } from './city.js';
import { CYCLE, carById, drawKid, drawStar, drawVehicle, roundRect } from './cars.js';
import { MissionManager } from './missions.js';

const FONT = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", sans-serif';
const HOP = 0.7;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function worldToLocal(px, py, angle, wx, wy) {
  const dx = wx - px;
  const dy = wy - py;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

function pushOut(cx, cy, r, rect) {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    const k = (r - d) / d;
    return { x: cx + dx * k, y: cy + dy * k };
  }
  const left = cx - rect.x;
  const right = rect.x + rect.w - cx;
  const top = cy - rect.y;
  const bottom = rect.y + rect.h - cy;
  const min = Math.min(left, right, top, bottom);
  if (min === left) return { x: rect.x - r - 0.5, y: cy };
  if (min === right) return { x: rect.x + rect.w + r + 0.5, y: cy };
  if (min === top) return { x: cx, y: rect.y - r - 0.5 };
  return { x: cx, y: rect.y + rect.h + r + 0.5 };
}

class AudioBus {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.failed = false;
    this.primed = false;
  }

  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || this.failed) return;
    try {
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.8;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (!this.primed) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        g.gain.value = 0.0001;
        o.connect(g);
        g.connect(this.master);
        o.start();
        o.stop(this.ctx.currentTime + 0.02);
        this.primed = true;
      }
    } catch (err) {
      this.failed = true;
    }
  }

  tone({ type, freq, dur, gain, at, slide }) {
    if (!this.ctx || this.failed) return;
    const start = Math.max(at || this.ctx.currentTime, this.ctx.currentTime);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, freq), start);
    if (slide && slide > 0) {
      o.frequency.exponentialRampToValueAtTime(Math.max(1, slide), start + dur);
    }
    g.gain.setValueAtTime(Math.max(0.0001, gain), start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(start);
    o.stop(start + dur + 0.03);
  }

  beep(freq = 740) {
    this.tone({ type: 'square', freq, dur: 0.07, gain: 0.045, at: this.ctx && this.ctx.currentTime });
  }

  pop() {
    if (!this.ctx) return;
    this.tone({ type: 'sine', freq: 420, slide: 880, dur: 0.16, gain: 0.06, at: this.ctx.currentTime });
  }

  coin() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone({ type: 'sine', freq: 880, dur: 0.12, gain: 0.07, at: t });
    this.tone({ type: 'sine', freq: 1320, dur: 0.22, gain: 0.06, at: t + 0.07 });
    this.tone({ type: 'triangle', freq: 1760, dur: 0.16, gain: 0.03, at: t + 0.08 });
  }

  horn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone({ type: 'sawtooth', freq: 370, dur: 0.22, gain: 0.04, at: t });
    this.tone({ type: 'square', freq: 415, dur: 0.22, gain: 0.025, at: t });
  }

  siren() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone({ type: 'square', freq: 620, slide: 880, dur: 0.16, gain: 0.04, at: t });
    this.tone({ type: 'square', freq: 880, slide: 620, dur: 0.16, gain: 0.04, at: t + 0.16 });
  }

  giggle() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const freq = 520 + (i % 2) * 240;
      this.tone({ type: 'sine', freq, slide: freq * 0.72, dur: 0.08, gain: 0.07, at: t0 + i * 0.07 });
    }
  }

  fanfare() {
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const t0 = this.ctx.currentTime + 0.02;
    notes.forEach((freq, i) => {
      const at = t0 + i * 0.16;
      this.trumpet(freq, at, 0.34);
    });
  }

  trumpet(freq, at, dur) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, at);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(700, at);
    f.frequency.exponentialRampToValueAtTime(1800, at + 0.08);
    f.frequency.exponentialRampToValueAtTime(900, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.07, at + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(f);
    f.connect(g);
    g.connect(this.master);
    o.start(at);
    o.stop(at + dur + 0.02);
    this.tone({ type: 'triangle', freq, dur: dur * 0.9, gain: 0.04, at });
  }
}

class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.audio = new AudioBus();
    this.city = new City();
    this.missions = new MissionManager();
    this.state = 'menu';
    this.time = 0;
    this.last = 0;
    this.ready = false;
    this.held = new Set();
    this.keys = {};
    this.particles = [];
    this.confetti = [];
    this.floats = [];
    this.skids = [];
    this.freeCoins = 0;
    this.uiKey = '';
    this.snapCam = true;
    this.camX = 0;
    this.camY = 0;
    this.zoom = 1;
    this.dpr = 1;
    this.viewW = 1;
    this.viewH = 1;
    this.player = this.makePlayer();
    this.cacheUI();
    this.loadStars();
    this.bindInput();
    this.resize();
    this.syncUI(true);
    requestAnimationFrame((t) => this.loop(t));
  }

  cacheUI() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      menu: $('menu'),
      hud: $('hud'),
      controls: $('controls'),
      celebrate: $('celebrate'),
      missionCard: $('mission-card'),
      missionIco: $('mission-ico'),
      missionTitle: $('mission-title'),
      missionPips: $('mission-pips'),
      missionCount: $('mission-count'),
      starPill: $('star-pill'),
      starCount: $('star-count'),
      menuStars: $('menu-stars'),
      carPill: $('car-pill'),
      carSwatch: $('car-swatch'),
      carName: $('car-name'),
      carAbility: $('car-ability'),
      celebrateSub: $('celebrate-sub')
    };
  }

  makePlayer() {
    return {
      x: START.x,
      y: START.y,
      angle: START.angle,
      vx: 0,
      vy: 0,
      speed: 0,
      travel: 0,
      carIndex: 0,
      carId: 'racer',
      hop: 0,
      hopHold: false,
      skid: 0,
      skidL: null,
      skidR: null
    };
  }

  currentDef() {
    return carById(CYCLE[this.player.carIndex]);
  }

  loadStars() {
    try {
      const n = Number(localStorage.getItem('city-racer-stars'));
      if (Number.isFinite(n) && n > 0) this.missions.stars = Math.min(999, Math.floor(n));
    } catch (err) {
      /* almacenamiento privado */
    }
  }

  saveStars() {
    try {
      localStorage.setItem('city-racer-stars', String(this.missions.stars));
    } catch (err) {
      /* almacenamiento privado */
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(1, rect.width);
    this.viewH = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.zoom = Math.max(1, this.viewW / WORLD.w, this.viewH / WORLD.h);
  }

  bindInput() {
    const unlock = () => this.audio.unlock();
    document.addEventListener('pointerdown', unlock);

    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.start(btn.dataset.mode);
      });
    });

    document.getElementById('btn-again').addEventListener('click', () => {
      this.audio.unlock();
      this.start(this.missions.mode);
    });
    document.getElementById('btn-free').addEventListener('click', () => {
      this.audio.unlock();
      this.start('free');
    });
    document.getElementById('btn-menu').addEventListener('click', () => {
      this.audio.unlock();
      this.goMenu();
    });
    document.getElementById('home-btn').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.beep(520);
      this.goMenu();
    });

    this.el.carPill.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      if (this.state === 'play') this.audio.horn();
    });

    document.getElementById('switch-car').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      this.switchCar();
    });

    document.querySelectorAll('#pad button').forEach((btn) => {
      const dir = btn.dataset.dir;
      const press = (e) => {
        e.preventDefault();
        this.audio.unlock();
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ya capturado */ }
        this.held.add(dir);
        btn.classList.add('held');
      };
      const release = () => {
        this.held.delete(dir);
        btn.classList.remove('held');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    });

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys[e.key] = true;
      this.audio.unlock();
      if (e.key === ' ' && !e.repeat) this.switchCar();
      if ((e.key === 'h' || e.key === 'H') && !e.repeat && this.state === 'play') this.audio.horn();
      if (e.key === 'Escape') this.goMenu();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key] = false;
    });
    window.addEventListener('blur', () => {
      this.keys = {};
      this.held.clear();
      document.querySelectorAll('#pad button').forEach((b) => b.classList.remove('held'));
    });

    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', () => this.resize());
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize());
  }

  show(el) { el.hidden = false; }
  hide(el) { el.hidden = true; }

  start(mode) {
    this.player = this.makePlayer();
    this.player.hop = HOP;
    this.city.setup(mode, this.player);
    this.missions.start(mode);
    if (mode === 'free') this.freeCoins = 0;
    this.particles.length = 0;
    this.confetti.length = 0;
    this.floats.length = 0;
    this.skids.length = 0;
    this.state = 'play';
    this.snapCam = true;
    this.updateCamera(0.016, true);
    this.hide(this.el.menu);
    this.hide(this.el.celebrate);
    this.show(this.el.hud);
    this.show(this.el.controls);
    this.syncUI(true);
    this.audio.beep(660);
    this.spawnFloat(this.player.x, this.player.y - 46, '¡Vamos!', '#2F6BFF');
  }

  goMenu() {
    this.state = 'menu';
    this.held.clear();
    this.keys = {};
    this.show(this.el.menu);
    this.hide(this.el.hud);
    this.hide(this.el.controls);
    this.hide(this.el.celebrate);
    this.syncUI(true);
  }

  switchCar() {
    if (this.state !== 'play') return;
    this.player.carIndex = (this.player.carIndex + 1) % CYCLE.length;
    this.player.carId = CYCLE[this.player.carIndex];
    this.player.hop = HOP;
    this.player.vx *= 0.45;
    this.player.vy *= 0.45;
    this.audio.pop();
    if (this.player.carId === 'police') this.audio.siren();
    this.spawnPuff(this.player.x, this.player.y);
    this.pulse(this.el.carPill);
    this.syncUI(true);
  }

  setCar(id) {
    const idx = CYCLE.indexOf(id);
    if (idx < 0 || this.state !== 'play') return;
    this.player.carIndex = idx;
    this.player.carId = id;
    this.player.hop = 0;
    this.syncUI(true);
  }

  completeMission() {
    if (this.state !== 'play') return;
    if (!this.missions.def.target) return;
    this.missions.stars += 1;
    this.saveStars();
    this.state = 'celebrate';
    this.held.clear();
    this.spawnConfetti();
    this.audio.fanfare();
    this.el.celebrateSub.textContent = this.missions.def.win || '¡Lo lograste!';
    this.hide(this.el.controls);
    this.hide(this.el.hud);
    this.show(this.el.celebrate);
    this.pulse(this.el.starPill);
    this.syncUI(true);
  }

  syncUI(force) {
    const def = this.currentDef();
    const mode = this.missions.def;
    const key = `${mode.id}|${this.missions.progress}|${def.id}|${this.missions.stars}|${this.state}`;
    if (!force && key === this.uiKey) return;
    this.uiKey = key;
    this.el.missionTitle.textContent = mode.title;
    this.el.missionCard.dataset.mode = mode.id;
    this.el.carName.textContent = def.name;
    this.el.carAbility.textContent = def.ability;
    this.el.carSwatch.style.background = def.color;
    const stars = this.missions.stars > 99 ? '99+' : String(this.missions.stars);
    this.el.starCount.textContent = stars;
    this.el.menuStars.textContent = stars;
    if (!mode.target) {
      this.el.missionPips.innerHTML = '<span class="inf">∞</span>';
      this.el.missionCount.textContent = mode.hint;
    } else if (mode.id === 'deliver') {
      this.el.missionPips.innerHTML = [0, 1].map((i) => `<i class="${i < this.missions.progress ? 'on' : ''}"></i>`).join('');
      this.el.missionCount.textContent = this.missions.progress > 0 ? 'A la casa' : 'Toma la caja';
    } else {
      let html = '';
      for (let i = 0; i < mode.target; i++) html += `<i class="${i < this.missions.progress ? 'on' : ''}"></i>`;
      this.el.missionPips.innerHTML = html;
      this.el.missionCount.textContent = `${this.missions.progress}/${mode.target}`;
    }
  }

  pulse(el) {
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }

  loop(now) {
    if (!this.last) this.last = now;
    const dt = Math.min(0.033, (now - this.last) / 1000);
    this.last = now;
    if (!document.hidden) {
      this.time += dt;
      if (this.state === 'play') this.updatePlay(dt);
      else if (this.state === 'celebrate') this.updateCamera(dt);
      if (this.state !== 'menu') {
        this.updateParticles(dt);
        this.updateConfetti(dt);
        this.updateFloats(dt);
      }
      this.draw();
    }
    this.ready = true;
    requestAnimationFrame((t) => this.loop(t));
  }

  updatePlay(dt) {
    const player = this.player;
    const def = this.currentDef();
    player.carId = def.id;
    let ix = 0;
    let iy = 0;
    if (this.held.has('up') || this.keys.ArrowUp || this.keys.w || this.keys.W) iy -= 1;
    if (this.held.has('down') || this.keys.ArrowDown || this.keys.s || this.keys.S) iy += 1;
    if (this.held.has('left') || this.keys.ArrowLeft || this.keys.a || this.keys.A) ix -= 1;
    if (this.held.has('right') || this.keys.ArrowRight || this.keys.d || this.keys.D) ix += 1;
    const mag = Math.hypot(ix, iy);
    if (mag > 0) {
      ix /= mag;
      iy /= mag;
      const turn = def.id === 'racer' ? 7 : 14;
      player.angle = lerpAngle(player.angle, Math.atan2(iy, ix), 1 - Math.pow(0.001, dt * turn));
    }
    const response = def.id === 'racer' ? 2.3 : 8.5;
    const k = 1 - Math.pow(0.001, dt * response);
    player.vx += (ix * def.speed - player.vx) * k;
    player.vy += (iy * def.speed - player.vy) * k;
    if (mag === 0) {
      const damp = Math.max(0, 1 - dt * 7);
      player.vx *= damp;
      player.vy *= damp;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    const radius = def.id === 'foot' ? 14 : 22;
    const hit = this.resolveBuildings(player.x, player.y, radius);
    player.x = clamp(hit.x, 28, WORLD.w - 28);
    player.y = clamp(hit.y, 28, WORLD.h - 28);
    player.speed = Math.hypot(player.vx, player.vy);
    player.travel += player.speed * dt * 0.045;
    if (player.hop > 0 && !player.hopHold) player.hop = Math.max(0, player.hop - dt);

    if (def.id === 'racer' && player.speed > 120) {
      const diff = Math.abs(angleDiff(Math.atan2(player.vy, player.vx), player.angle));
      if (diff > 0.42) player.skid = 0.32;
    }
    if (player.skid > 0) {
      player.skid -= dt;
      this.emitSkid(player);
    } else {
      player.skidL = null;
      player.skidR = null;
    }

    const events = this.city.update(dt, this.time, player);
    for (const npc of this.city.npcs) {
      const dx = player.x - npc.x;
      const dy = player.y - npc.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 42) {
        const push = (42 - d) / d;
        player.x += dx * push * 0.85;
        player.y += dy * push * 0.85;
        npc.yield = 0.35;
        if (npc.hornLock <= 0) {
          npc.hornLock = 1.6;
          this.audio.horn();
          this.spawnFloat(npc.x, npc.y - 28, '¡Hola!', '#2F6BFF');
        }
      }
    }
    const again = this.resolveBuildings(player.x, player.y, radius);
    player.x = clamp(again.x, 28, WORLD.w - 28);
    player.y = clamp(again.y, 28, WORLD.h - 28);

    for (const e of events) this.onEvent(e);
    this.updateCamera(dt);
  }

  resolveBuildings(x, y, r) {
    let cx = x;
    let cy = y;
    for (let n = 0; n < 2; n++) {
      for (const b of this.city.buildings) {
        const p = pushOut(cx, cy, r, b);
        if (p) {
          cx = p.x;
          cy = p.y;
        }
      }
    }
    return { x: cx, y: cy };
  }

  updateCamera(dt, snap) {
    const zoom = this.zoom;
    const vw = this.viewW / zoom;
    const vh = this.viewH / zoom;
    let tx = this.player.x - vw / 2;
    let ty = this.player.y - vh / 2;
    tx = clamp(tx, 0, Math.max(0, WORLD.w - vw));
    ty = clamp(ty, 0, Math.max(0, WORLD.h - vh));
    if (snap || this.snapCam) {
      this.camX = tx;
      this.camY = ty;
      this.snapCam = false;
    } else {
      const k = 1 - Math.pow(0.0012, dt);
      this.camX += (tx - this.camX) * k;
      this.camY += (ty - this.camY) * k;
    }
  }

  emitSkid(player) {
    const cos = Math.cos(player.angle);
    const sin = Math.sin(player.angle);
    for (const side of [-16, 16]) {
      const wx = player.x - 30 * cos - side * sin;
      const wy = player.y - 30 * sin + side * cos;
      const key = side < 0 ? 'skidL' : 'skidR';
      const prev = player[key];
      if (prev) {
        const dist = Math.hypot(wx - prev.x, wy - prev.y);
        if (dist > 3 && dist < 28) {
          this.skids.push({ x1: prev.x, y1: prev.y, x2: wx, y2: wy, life: 1.8, max: 1.8 });
          if (this.skids.length > 100) this.skids.shift();
        }
      }
      player[key] = { x: wx, y: wy };
    }
  }

  onEvent(e) {
    if (e.type === 'coin') {
      this.audio.coin();
      this.spawnCoinFX(e.x, e.y);
      const finished = e.mission && this.missions.add(1);
      if (!finished) this.spawnFloat(e.x, e.y - 22, '¡Yay!');
      if (!e.mission && this.missions.mode === 'free') {
        this.freeCoins += 1;
        if (this.freeCoins % 4 === 0) {
          this.missions.stars += 1;
          this.saveStars();
          this.spawnFloat(e.x, e.y - 46, '¡Estrella!', '#E39B00');
          this.audio.giggle();
          this.pulse(this.el.starPill);
        }
      }
      if (finished) this.completeMission();
    } else if (e.type === 'dodge') {
      this.audio.beep(e.how === 'lift' ? 520 : 880);
      this.spawnFloat(e.x, e.y - 26, e.how === 'lift' ? '¡Arriba!' : '¡Bien!');
      if (this.missions.mode === 'cones' && this.missions.add(1)) this.completeMission();
    } else if (e.type === 'bump') {
      this.audio.beep(200);
      this.spawnFloat(e.x, e.y - 20, '¡Uy!', '#FF7A1A');
      const d = Math.hypot(e.px, e.py) || 1;
      this.player.x += (e.px / d) * 16;
      this.player.y += (e.py / d) * 16;
      this.player.vx *= 0.2;
      this.player.vy *= 0.2;
    } else if (e.type === 'lift' || e.type === 'lift-start') {
      this.audio.beep(e.type === 'lift' ? 640 : 480);
      if (e.type === 'lift') this.spawnFloat(e.x, e.y - 24, '¡Arriba!');
    } else if (e.type === 'pickup') {
      this.audio.coin();
      this.spawnFloat(e.x, e.y - 24, '¡Caja!');
      this.missions.add(1);
    } else if (e.type === 'deliver') {
      this.spawnCoinFX(e.x, e.y);
      if (this.missions.add(1)) this.completeMission();
    } else if (e.type === 'catch') {
      this.audio.giggle();
      this.missions.stars += 1;
      this.saveStars();
      this.spawnCoinFX(e.x, e.y);
      this.spawnFloat(e.x, e.y - 24, '¡Atrapé!', '#2F6BFF');
      this.pulse(this.el.starPill);
    } else if (e.type === 'boop') {
      this.audio.giggle();
      this.spawnFloat(e.x, e.y - 20, '¡Jiji!', '#E39B00');
    }
    this.syncUI(true);
  }

  spawnFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color: color || '#FF8A00', life: 0.95, max: 0.95 });
    if (this.floats.length > 8) this.floats.shift();
  }

  spawnPuff(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * 80,
        vy: Math.sin(a) * 46,
        g: -30,
        life: 0.6,
        max: 0.6,
        size: 6,
        color: 'rgba(255,255,255,0.95)',
        star: false
      });
    }
  }

  spawnCoinFX(x, y) {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 170;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 60,
        g: 340,
        life: 0.8,
        max: 0.8,
        size: 6 + Math.random() * 6,
        color: i % 3 === 0 ? '#FFF6C2' : '#FFD84A',
        star: i % 3 === 0
      });
    }
  }

  spawnConfetti() {
    const colors = ['#FF5C5C', '#FFD84A', '#3B82FF', '#3DDE84', '#FF8AD4', '#FFFFFF', '#FF9F43'];
    const w = this.viewW;
    const h = this.viewH;
    for (let i = 0; i < 80; i++) {
      this.confetti.push({
        type: i % 5 === 0 ? 'star' : 'rect',
        x: Math.random() * w,
        y: Math.random() * h * 0.72 - 10,
        vx: (Math.random() - 0.5) * 70,
        vy: 30 + Math.random() * 110,
        vr: (Math.random() - 0.5) * 8,
        rot: Math.random() * 6,
        w: 8 + Math.random() * 9,
        h: 10 + Math.random() * 9,
        color: colors[i % colors.length],
        life: 3.6,
        max: 3.6
      });
    }
    for (const side of [0.16, 0.84]) {
      for (let i = 0; i < 14; i++) {
        this.confetti.push({
          type: 'star',
          x: w * side,
          y: h * (0.28 + Math.random() * 0.4),
          vx: (side < 0.5 ? 1 : -1) * (40 + Math.random() * 150),
          vy: -80 - Math.random() * 120,
          vr: (Math.random() - 0.5) * 7,
          rot: Math.random() * 6,
          w: 16,
          h: 16,
          color: i % 2 ? '#FFD84A' : '#FFF6C2',
          life: 2.8,
          max: 2.8
        });
      }
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += (p.g || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.skids.length - 1; i >= 0; i--) {
      this.skids[i].life -= dt;
      if (this.skids[i].life <= 0) this.skids.splice(i, 1);
    }
  }

  updateConfetti(dt) {
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.confetti.splice(i, 1);
        continue;
      }
      p.vy += 28 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  updateFloats(dt) {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y -= 28 * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  objective() {
    const mode = this.missions.mode;
    const player = this.player;
    if (mode === 'coins') {
      let best = null;
      let bestD = Infinity;
      for (const c of this.city.coins) {
        if (c.got || !c.mission) continue;
        const d = Math.hypot(c.x - player.x, c.y - player.y);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      return best && { x: best.x, y: best.y, kind: 'coin' };
    }
    if (mode === 'cones') {
      let best = null;
      let bestD = Infinity;
      for (const c of this.city.cones) {
        if (!c.mission || c.cleared) continue;
        const d = Math.hypot(c.x - player.x, c.y - player.y);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      return best && { x: best.x, y: best.y, kind: 'cone' };
    }
    if (mode === 'deliver') {
      if (this.city.pack && !this.city.pack.carried && !this.city.pack.done) {
        return { x: this.city.pack.x, y: this.city.pack.y, kind: 'pack' };
      }
      if (this.city.goal && this.city.pack && !this.city.pack.done) {
        return { x: this.city.goal.x, y: this.city.goal.y, kind: 'goal' };
      }
    }
    if (player.carId === 'police' && this.state === 'play') {
      return { x: this.city.bandit.x, y: this.city.bandit.y, kind: 'bandit' };
    }
    return null;
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const dpr = this.dpr;
    const w = this.viewW;
    const h = this.viewH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.drawSky(ctx, w, h);
    if (this.state === 'menu') return;

    const z = this.zoom;
    ctx.setTransform(dpr * z, 0, 0, dpr * z, -this.camX * dpr * z, -this.camY * dpr * z);
    const view = { x: this.camX, y: this.camY, w: w / z, h: h / z };
    this.city.drawGround(ctx, this.time, view);
    this.city.drawBuildings(ctx, this.time, view);
    this.drawSkids(ctx);
    this.city.drawProps(ctx, this.time, view);
    this.drawPlayer(ctx);
    this.drawParticles(ctx);
    this.drawFloats(ctx);
    this.drawChevron(ctx);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawPointer(ctx, w, h);
    this.drawVeil(ctx, w, h);
    this.drawConfetti(ctx);
  }

  drawSky(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#74C7FF');
    g.addColorStop(0.42, '#C5E8FF');
    g.addColorStop(0.7, '#FFE3C4');
    g.addColorStop(1, '#FFB07A');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  drawVeil(ctx, w, h) {
    const top = Math.max(58, Math.min(128, h * 0.16));
    const g = ctx.createLinearGradient(0, 0, 0, top);
    g.addColorStop(0, 'rgba(116, 199, 255, 0.94)');
    g.addColorStop(0.5, 'rgba(160, 216, 255, 0.42)');
    g.addColorStop(1, 'rgba(160, 216, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, top);

    const sx = w - Math.min(74, w * 0.14);
    const sy = Math.min(36, top * 0.42);
    const sun = ctx.createRadialGradient(sx, sy, 2, sx, sy, 32);
    sun.addColorStop(0, '#FFF8D0');
    sun.addColorStop(0.5, '#FFD56A');
    sun.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 32, 0, Math.PI * 2);
    ctx.fill();

    this.drawCloud(ctx, ((this.time * 24) % (w + 180)) - 80, top * 0.38, 0.85);
    this.drawCloud(ctx, ((this.time * 15 + 240) % (w + 200)) - 100, top * 0.7, 0.6);

    const bot = Math.max(46, Math.min(96, h * 0.11));
    const b = ctx.createLinearGradient(0, h - bot, 0, h);
    b.addColorStop(0, 'rgba(255, 158, 107, 0)');
    b.addColorStop(1, 'rgba(255, 148, 88, 0.4)');
    ctx.fillStyle = b;
    ctx.fillRect(0, h - bot, w, bot);
  }

  drawCloud(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(-18, 3, 14, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(16, 4, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSkids(ctx) {
    ctx.lineCap = 'round';
    for (const s of this.skids) {
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(35, 35, 38, ${0.7 * (s.life / s.max)})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }

  drawPlayer(ctx) {
    const p = this.player;
    const hopP = p.hop > 0 ? Math.sin(clamp(1 - p.hop / HOP, 0, 1) * Math.PI) : 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(40,30,20,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 34 * (1 - hopP * 0.22), 14 * (1 - hopP * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(0, -hopP * 62);
    const sc = 1 + hopP * 0.26;
    ctx.scale(sc, sc);
    if (p.carId === 'foot') {
      drawKid(ctx, this.time, p.speed > 12);
    } else {
      ctx.rotate(p.angle);
      let aim = null;
      if (p.carId === 'truck') {
        const target = this.city.craneTarget();
        if (target) aim = worldToLocal(p.x, p.y, p.angle, target.x, target.y);
      }
      const def = this.currentDef();
      drawVehicle(ctx, {
        id: p.carId,
        color: def.color,
        time: this.time,
        speed: p.speed,
        travel: p.travel,
        aim
      });
      if (this.city.pack && this.city.pack.carried) {
        ctx.save();
        ctx.translate(-18, 0);
        ctx.scale(0.78, 0.78);
        drawPackage(ctx, 0, 0, this.time);
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.restore();
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.star) {
        drawStar(ctx, p.x, p.y, p.size, p.life * 8);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawFloats(ctx) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.font = `800 28px ${FONT}`;
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#fff';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawChevron(ctx) {
    const goal = this.objective();
    if (!goal) return;
    const sx = (goal.x - this.camX) * this.zoom;
    const sy = (goal.y - this.camY) * this.zoom;
    if (sx < 0 || sy < 40 || sx > this.viewW || sy > this.viewH) return;
    const bob = Math.sin(this.time * 5) * 6;
    ctx.save();
    ctx.translate(goal.x, goal.y - 38 + bob);
    ctx.fillStyle = '#FF8A00';
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(10, -6);
    ctx.lineTo(4, -6);
    ctx.lineTo(4, -16);
    ctx.lineTo(-4, -16);
    ctx.lineTo(-4, -6);
    ctx.lineTo(-10, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  drawPointer(ctx, w, h) {
    const goal = this.objective();
    if (!goal) return;
    const sx = (goal.x - this.camX) * this.zoom;
    const sy = (goal.y - this.camY) * this.zoom;
    const portrait = h > w;
    const top = portrait ? 118 : 64;
    const bottom = portrait ? h - 150 : h - 36;
    const left = portrait ? 24 : 150;
    const right = portrait ? w - 24 : w - 120;
    if (sx > left && sx < right && sy > top && sy < bottom) return;
    const cx = w / 2;
    const cy = h / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let t = 800;
    if (dx > 0.001) t = Math.min(t, (right - cx) / dx);
    else if (dx < -0.001) t = Math.min(t, (left - cx) / dx);
    if (dy > 0.001) t = Math.min(t, (bottom - cy) / dy);
    else if (dy < -0.001) t = Math.min(t, (top - cy) / dy);
    const bx = cx + dx * t;
    const by = cy + dy * t;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFD84A';
    ctx.stroke();
    if (goal.kind === 'coin' || goal.kind === 'goal') {
      drawStar(ctx, 0, 0, goal.kind === 'goal' ? 12 : 10, -Math.PI / 2);
      ctx.fillStyle = '#FFD84A';
      ctx.fill();
    } else if (goal.kind === 'cone') {
      ctx.fillStyle = '#FF7A18';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, 8);
      ctx.lineTo(-8, 8);
      ctx.fill();
    } else if (goal.kind === 'pack') {
      roundRect(ctx, -8, -7, 16, 14, 2);
      ctx.fillStyle = '#C4844A';
      ctx.fill();
      ctx.fillStyle = '#FF3B30';
      ctx.fillRect(-1.5, -7, 3, 14);
    } else {
      ctx.fillStyle = '#E8A84A';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(ang);
    ctx.fillStyle = '#FF8A00';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(16, -6);
    ctx.lineTo(16, 6);
    ctx.fill();
    ctx.restore();
  }

  drawConfetti(ctx) {
    for (const p of this.confetti) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.type === 'star') {
        drawStar(ctx, 0, 0, p.w * 0.65, 0);
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.stroke();
      } else {
        roundRect(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function boot() {
  const game = new Game();
  window.game = game;
  game.debug = {
    start: (mode) => game.start(mode),
    car: (id) => game.setCar(id),
    holdHop: (on) => {
      game.player.hopHold = !!on;
      if (on) game.player.hop = HOP * 0.5;
    },
    win: () => game.completeMission(),
    grabCoin: () => {
      const coin = game.city.coins.find((c) => !c.got);
      if (!coin) return false;
      coin.x = game.player.x;
      coin.y = game.player.y;
      return true;
    },
    goto: (x, y) => {
      game.player.x = x;
      game.player.y = y;
      game.player.vx = 0;
      game.player.vy = 0;
      game.snapCam = true;
      game.updateCamera(0.016, true);
    },
    placeBandit: (dx, dy) => {
      game.city.bandit.x = game.player.x + dx;
      game.city.bandit.y = game.player.y + dy;
      game.city.bandit.tx = game.city.bandit.x + 40;
      game.city.bandit.ty = game.city.bandit.y;
    },
    state: () => ({
      x: game.player.x,
      y: game.player.y,
      car: game.player.carId,
      mode: game.missions.mode,
      progress: game.missions.progress,
      stars: game.missions.stars,
      state: game.state,
      hop: game.player.hop,
      coins: game.city.coins.filter((c) => !c.got).length,
      carried: !!(game.city.pack && game.city.pack.carried)
    })
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
