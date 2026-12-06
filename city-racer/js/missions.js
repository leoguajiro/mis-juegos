// missions.js - Sistema de misiones simples
export const missions = [
  {
    id: 1,
    title: 'Recoge monedas',
    description: 'Recoge 5 monedas doradas',
    type: 'collect',
    target: 5,
    reward: '¡Estrella!'
  },
  {
    id: 2,
    title: 'Esquiva conos',
    description: 'Esquiva 3 conos sin chocar',
    type: 'avoid',
    target: 3,
    reward: '¡Boost!'
  },
  {
    id: 3,
    title: 'Entrega el paquete',
    description: 'Lleva el paquete al edificio verde',
    type: 'deliver',
    target: 1,
    reward: '¡Nuevo carro!'
  }
];

export class MissionManager {
  constructor() {
    this.current = null;
    this.progress = 0;
    this.completed = [];
  }

  startRandom() {
    const available = missions.filter(m => !this.completed.includes(m.id));
    if (available.length === 0) {
      this.current = { title: '¡Libre!', description: 'Explora la ciudad' };
      return;
    }
    this.current = available[Math.floor(Math.random() * available.length)];
    this.progress = 0;
  }

  updateProgress(amount = 1) {
    if (!this.current || this.current.title === '¡Libre!') return false;
    this.progress += amount;
    if (this.progress >= this.current.target) {
      this.completed.push(this.current.id);
      return true; // completed
    }
    return false;
  }

  getCurrentText() {
    if (!this.current) return 'Sin misión';
    if (this.current.title === '¡Libre!') return 'Modo libre - ¡Conduce!';
    return `${this.current.title}: ${this.progress}/${this.current.target}`;
  }
}