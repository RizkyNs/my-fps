// ============================================================================
// Minimap: layer statis (tembok neon) + titik dinamis (dipanggil 10 Hz).
// ============================================================================

const PICKUP_COLORS = {
  medkit: '#4ade80',
  overdrive: '#fde047',
  shield: '#22d3ee',
};

export class Minimap {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    this.base = null;
    this._map = null;
    this.refreshBase();
  }

  refreshBase() {
    if (this._map === this.world.map && this.base) return;
    this.base = null;
    this._map = this.world.map;
    this.base = this.world.buildMinimapBase(this.canvas.width, this.canvas.height);
  }

  draw(entities, pickups, player) {
    this.refreshBase();
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.base, 0, 0);

    // pickup aktif
    for (const p of pickups) {
      if (!p.active) continue;
      const pt = this.world.minimapPoint(p.x, p.z);
      const color = PICKUP_COLORS[p.type] || '#4ade80';
      ctx.fillStyle = color;
      ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
      ctx.strokeStyle = 'rgba(8, 4, 22, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(pt.x - 3, pt.y - 3, 6, 6);
    }

    // bot (warna sesuai tim: sekutu teal, musuh magenta)
    for (const e of entities) {
      if (e.isPlayer || !e.alive) continue;
      const pt = this.world.minimapPoint(e.pos.x, e.pos.z);
      const protectedNow = e.spawnProtectUntil > (performance.now() / 1000);
      const color = protectedNow ? '#ffd54a' : (e.team === 'blue' ? '#5eead4' : '#ff4fa3');
      const radius = protectedNow ? 4.5 : 3.4;
      ctx.beginPath();
      if (!protectedNow && e.team === 'red') {
        ctx.moveTo(pt.x, pt.y - radius);
        ctx.lineTo(pt.x + radius, pt.y + radius);
        ctx.lineTo(pt.x - radius, pt.y + radius);
        ctx.closePath();
      } else {
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(8, 4, 22, 0.9)';
      ctx.stroke();
    }

    // pemain (panah arah hadap)
    if (player) {
      const pt = this.world.minimapPoint(player.pos.x, player.pos.z);
      const fx = -Math.sin(player.yawView ?? 0);
      const fz = -Math.cos(player.yawView ?? 0);
      const ang = Math.atan2(fx, -fz);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5.5, 5.5);
      ctx.lineTo(0, 2.6);
      ctx.lineTo(-5.5, 5.5);
      ctx.closePath();
      ctx.fillStyle = '#fdf4ff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#22d3ee';
      ctx.stroke();
      ctx.restore();
    }
  }
}
