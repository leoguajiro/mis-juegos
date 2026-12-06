// city.js - Genera y dibuja la ciudad simple
export class City {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.buildings = this.generateBuildings();
    this.coins = this.generateCoins(8);
    this.cones = this.generateCones(6);
  }

  generateBuildings() {
    const buildings = [];
    const cols = 6;
    const rows = 4;
    const blockW = this.width / cols;
    const blockH = this.height / rows;
    
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        if (Math.random() > 0.4) {
          buildings.push({
            x: x * blockW + 40,
            y: y * blockH + 40,
            w: blockW - 80,
            h: blockH - 80,
            color: `hsl(${Math.random() * 360}, 60%, 40%)`
          });
        }
      }
    }
    return buildings;
  }

  generateCoins(n) {
    const coins = [];
    for (let i = 0; i < n; i++) {
      coins.push({
        x: 80 + Math.random() * (this.width - 160),
        y: 80 + Math.random() * (this.height - 160),
        collected: false
      });
    }
    return coins;
  }

  generateCones(n) {
    const cones = [];
    for (let i = 0; i < n; i++) {
      cones.push({
        x: 100 + Math.random() * (this.width - 200),
        y: 100 + Math.random() * (this.height - 200)
      });
    }
    return cones;
  }

  draw(ctx) {
    // Calles
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(0, 0, this.width, this.height);
    
    // Líneas de carretera
    ctx.strokeStyle = '#f1c40f';
    ctx.lineWidth = 4;
    ctx.setLineDash([20, 15]);
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * (this.width / 6), 0);
      ctx.lineTo(i * (this.width / 6), this.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * (this.height / 4));
      ctx.lineTo(this.width, i * (this.height / 4));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Edificios
    this.buildings.forEach(b => {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    });

    // Monedas
    this.coins.forEach(c => {
      if (!c.collected) {
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('$', c.x, c.y + 5);
      }
    });

    // Conos
    this.cones.forEach(cone => {
      ctx.fillStyle = '#ff6b35';
      ctx.beginPath();
      ctx.moveTo(cone.x, cone.y - 15);
      ctx.lineTo(cone.x - 10, cone.y + 10);
      ctx.lineTo(cone.x + 10, cone.y + 10);
      ctx.fill();
    });
  }

  checkCoinCollision(px, py) {
    for (let coin of this.coins) {
      if (!coin.collected) {
        const dx = px - coin.x;
        const dy = py - coin.y;
        if (dx * dx + dy * dy < 400) {
          coin.collected = true;
          return true;
        }
      }
    }
    return false;
  }

  checkConeCollision(px, py) {
    for (let cone of this.cones) {
      const dx = px - cone.x;
      const dy = py - cone.y;
      if (dx * dx + dy * dy < 300) {
        return true;
      }
    }
    return false;
  }
}