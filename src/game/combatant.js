import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { createRobotInstance } from './models.js';

let nextId = 1;

// ============================================================================
// Combatant — satu petarung FFA (pemain atau bot), model & statusnya.
// Semua petarung saling serang (ffaId berbeda = musuh).
// Posisi `pos` adalah posisi KAKI di dunia.
// ============================================================================

export class Combatant {
  constructor({ name, isPlayer = false, ffaId = 0 }) {
    this.id = nextId++;
    this.name = name;
    this.isPlayer = isPlayer;
    this.isBot = !isPlayer;
    this.ffaId = ffaId;

    this.pos = new THREE.Vector3();
    this.yaw = 0;          // bot: arah hadap (rad), forward = (sin, 0, cos)
    this.pitch = 0;        // bot: sudut tembak vertikal
    this.vy = 0;
    this.grounded = true;

    this.radius = isPlayer ? CONFIG.player.radius : CONFIG.bot.radius;
    this.height = isPlayer ? CONFIG.player.eyeHeight + 0.45 : CONFIG.bot.height;
    this.eyeHeight = isPlayer ? CONFIG.player.eyeHeight : CONFIG.bot.eyeHeight;

    this.hp = CONFIG.maxHealth;
    this.alive = true;
    this.spawnProtectUntil = 0;
    this.respawnAt = 0;
    this.lastDamageAt = -99;
    this.team = null;       // 'blue' | 'red' saat mode TIM, null di FFA

    // power-up (pemain)
    this.shield = 0;
    this.shieldUntil = 0;
    this.overdriveUntil = 0;

    // dash (pemain)
    this.dashUntil = 0;
    this.dashReadyAt = 0;
    this.dashDirX = 0;
    this.dashDirZ = -1;

    this.lastShot = 0;
    this.kills = 0;
    this.deaths = 0;
    this.recentAttackers = new Map(); // attacker -> timestamp

    // model (bot)
    this.robot = null;
    this.hpSprite = null;
    this.hpCanvas = null;
    this.hpCtx = null;

    // AI state (bot)
    this.ai = null;
  }

  attachRobot(asset, scene, team = 'red') {
    this.team = team;
    this.robot = createRobotInstance(asset, team);
    scene.add(this.robot.root);
    this._createHealthBar();
  }

  _createHealthBar() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 18;
    this.hpCanvas = c;
    this.hpCtx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.35, 0.19, 1);
    sprite.position.set(0, CONFIG.bot.height + 0.17, 0);
    sprite.renderOrder = 5;
    this.robot.root.add(sprite);
    this.hpSprite = sprite;
    this._hpTex = tex;
    this.updateHealthBar();
  }

  updateHealthBar() {
    if (!this.hpCtx) return;
    const ctx = this.hpCtx;
    const w = 128;
    const h = 18;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8, 4, 22, 0.82)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255, 214, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    const ratio = Math.max(0, Math.min(1, this.hp / CONFIG.maxHealth));
    ctx.fillStyle = '#ff4fa3';
    ctx.fillRect(4, 4, Math.round((w - 8) * ratio), h - 8);
    if (this._hpTex) this._hpTex.needsUpdate = true;
    if (this.hpSprite) this.hpSprite.visible = this.alive && this.hp < CONFIG.maxHealth;
  }

  bodyCenter(out) {
    return out.set(this.pos.x, this.pos.y + CONFIG.bodySphere.y, this.pos.z);
  }

  headCenter(out) {
    return out.set(this.pos.x, this.pos.y + CONFIG.headSphere.y, this.pos.z);
  }

  eyePosition(out) {
    return out.set(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
  }

  resetForMatch() {
    this.hp = CONFIG.maxHealth;
    this.alive = true;
    this.kills = 0;
    this.deaths = 0;
    this.recentAttackers.clear();
    this.spawnProtectUntil = 0;
    this.respawnAt = 0;
    this.lastDamageAt = -99;
    this.vy = 0;
    this.grounded = true;
    this.shield = 0;
    this.shieldUntil = 0;
    this.overdriveUntil = 0;
    this.dashUntil = 0;
    this.dashReadyAt = 0;
    this.lastShot = 0;
  }
}
