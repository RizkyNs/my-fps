import { MAP } from '../game/mapData.js';
import { TEAM_BLUE } from '../core/config.js';

// ============================================================================
// Minimap: layer statis (tembok) dirender sekali, titik dinamis 10×/detik.
// ============================================================================

export class Minimap {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    this.base = world.buildMinimapBase(canvas.width, canvas.height);
  }

  draw(entities, pickups, player) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.base, 0, 0);

    // pickup aktif
    for (const p of pickups) {
      if (!p.active) continue;
      const pt = this.world.minimapPoint(p.x, p.z);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pt.x - 4, pt.y - 4, 8, 8);
    }

    // entities
    for (const e of entities) {
      if (!e.alive) continue;
      if (e.isPlayer) continue;
      const pt = this.world.minimapPoint(e.pos.x, e.pos.z);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = e.team === TEAM_BLUE ? '#38bdf8' : '#fb7185';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(4, 8, 17, 0.85)';
      ctx.stroke();
    }

    // pemain (panah arah hadap)
    if (player) {
      const pt = this.world.minimapPoint(player.pos.x, player.pos.z);
      const fx = -Math.sin(player.yawView ?? player.yaw ?? 0);
      const fz = -Math.cos(player.yawView ?? player.yaw ?? 0);
      const ang = Math.atan2(fx, -fz);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.restore();
    }

    // label arah atas: base merah di utara, biru di selatan (tidak perlu teks)
    void MAP;
  }
}
