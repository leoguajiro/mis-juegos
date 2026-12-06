// cars.js - Definición de los vehículos
export const cars = [
  {
    id: 'racer',
    name: 'Super Rápido',
    color: '#ff4757',
    speed: 4.5,
    ability: 'derrapa',
    description: 'Derrapa en las curvas'
  },
  {
    id: 'police',
    name: 'Patrulla',
    color: '#3742fa',
    speed: 3.8,
    ability: 'sirena',
    description: 'Sirena que asusta a los coches'
  },
  {
    id: 'truck',
    name: 'Grúa',
    color: '#2ed573',
    speed: 2.8,
    ability: 'empuja',
    description: 'Empuja obstáculos'
  }
];

export function getCarById(id) {
  return cars.find(c => c.id === id) || cars[0];
}