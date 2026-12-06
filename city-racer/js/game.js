// game.js - Bucle principal y controles
import { City } from './city.js';
import { cars, getCarById } from './cars.js';
import { MissionManager } from './missions.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    
    this.city = new City(this.canvas.width, this.canvas.height);
    this.missions = new MissionManager();
    this.missions.startRandom();
    
    this.player = {
      x: this.canvas.width / 2,
      y: this.canvas.height / 2,
      angle: 0,
      speed: 0,
      currentCar: cars[0],
      onFoot: false
    };
    
    this.joystick = { active: false, dx: 0, dy: 0 };
    this.keys = {};
    
    this.setupControls();
    this.loop();
    
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  setupControls() {
    const joyArea = document.getElementById('joystick-area');
    const joy = document.getElementById('joystick');
    const switchBtn = document.getElementById('switch-car');
    
    // Joystick táctil
    joyArea.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.joystick.active = true;
      this.updateJoystick(e.touches[0], joyArea, joy);
    });
    
    joyArea.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (this.joystick.active) {
        this.updateJoystick(e.touches[0], joyArea, joy);
      }
    });
    
    joyArea.addEventListener('touchend', () => {
      this.joystick.active = false;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
      joy.style.transform = 'translate(-50%, -50%)';
    });
    
    switchBtn.addEventListener('click', () => this.switchCar());
    
    // Teclado para pruebas
    window.addEventListener('keydown', (e) => this.keys[e.key] = true);
    window.addEventListener('keyup', (e) => this.keys[e.key] = false);
  }

  updateJoystick(touch, area, stick) {
    const rect = area.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const max = rect.width / 2 - 20;
    
    if (dist > max) {
      dx = (dx / dist) * max;
      dy = (dy / dist) * max;
    }
    
    stick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    this.joystick.dx = dx / max;
    this.joystick.dy = dy / max;
  }

  switchCar() {
    const idx = cars.indexOf(this.player.currentCar);
    this.player.currentCar = cars[(idx + 1) % cars.length];
    document.getElementById('car-info').textContent = this.player.currentCar.name;
  }

  update() {
    // Movimiento
    let moveX = this.joystick.dx;
    let moveY = this.joystick.dy;
    
    if (this.keys['ArrowUp'] || this.keys['w']) moveY = -1;
    if (this.keys['ArrowDown'] || this.keys['s']) moveY = 1;
    if (this.keys['ArrowLeft'] || this.keys['a']) moveX = -1;
    if (this.keys['ArrowRight'] || this.keys['d']) moveX = 1;
    
    if (moveX || moveY) {
      this.player.angle = Math.atan2(moveY, moveX);
      const speed = this.player.currentCar.speed * 2.2;
      this.player.x += Math.cos(this.player.angle) * speed;
      this.player.y += Math.sin(this.player.angle) * speed;
    }
    
    // Límites
    this.player.x = Math.max(30, Math.min(this.canvas.width - 30, this.player.x));
    this.player.y = Math.max(30, Math.min(this.canvas.height - 30, this.player.y));
    
    // Colisiones
    if (this.city.checkCoinCollision(this.player.x, this.player.y)) {
      if (this.missions.updateProgress()) {
        alert('¡Misión completada! ' + this.missions.current.reward);
        this.missions.startRandom();
      }
    }
    
    if (this.city.checkConeCollision(this.player.x, this.player.y)) {
      // Pequeño rebote
      this.player.x -= Math.cos(this.player.angle) * 15;
      this.player.y -= Math.sin(this.player.angle) * 15;
    }
    
    // UI
    document.getElementById('mission-panel').textContent = this.missions.getCurrentText();
    document.getElementById('car-info').textContent = this.player.currentCar.name;
  }

  draw() {
    this.city.draw(this.ctx);
    
    // Jugador (carro)
    this.ctx.save();
    this.ctx.translate(this.player.x, this.player.y);
    this.ctx.rotate(this.player.angle);
    
    this.ctx.fillStyle = this.player.currentCar.color;
    this.ctx.fillRect(-18, -12, 36, 24);
    this.ctx.fillStyle = '#fff';
    this.ctx.fillRect(8, -8, 12, 16);
    
    this.ctx.restore();
  }

  loop() {
    this.update();
    this.draw();
    requestAnimationFrame(() => this.loop());
  }
}

window.addEventListener('load', () => {
  new Game();
});