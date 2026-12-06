// missions.js — misiones cortas y modo libre, sin tiempo ni fallos
export const MODES = {
  coins: {
    id: 'coins',
    icon: '🪙',
    title: '¡Monedas!',
    hint: 'Toma 5',
    win: '¡5 monedas!',
    target: 5
  },
  cones: {
    id: 'cones',
    icon: '🚧',
    title: '¡Conos!',
    hint: 'Pasa 3',
    win: '¡Esquivaste!',
    target: 3
  },
  deliver: {
    id: 'deliver',
    icon: '📦',
    title: '¡Paquete!',
    hint: 'Llévalo',
    win: '¡Entregado!',
    target: 2
  },
  free: {
    id: 'free',
    icon: '🚗',
    title: '¡Explora!',
    hint: 'Sin prisa',
    win: '',
    target: 0
  }
};

export class MissionManager {
  constructor() {
    this.mode = 'free';
    this.progress = 0;
    this.stars = 0;
  }

  get def() {
    return MODES[this.mode] || MODES.free;
  }

  start(mode) {
    this.mode = MODES[mode] ? mode : 'free';
    this.progress = 0;
  }

  add(amount = 1) {
    const target = this.def.target;
    if (!target) return false;
    this.progress = Math.min(target, this.progress + amount);
    return this.progress >= target;
  }
}
