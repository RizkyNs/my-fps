import * as THREE from 'three';
import { CONFIG, TEAM_BLUE, TEAM_RED, BOT_NAMES } from '../core/config.js';
import { storage } from '../core/storage.js';
import { MAP } from './mapData.js';
import { Combatant } from './combatant.js';
import { updateBotAI, resetBotState, alertBot } from '../ai/ai.js';

// ============================================================================
// Game — state machine (menu → countdown → playing ⇄ paused → ended),
// simulasi pertandingan, hitscan, respawn, skor, dan render loop.
// ============================================================================

const _dir = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _cBody = new THREE.Vector3();
const _cHead = new THREE.Vector3();
const _tmp = new THREE.Vector3();

function nowSec() {
  return performance.now() / 1000;
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Ray vs sphere → jarak t (atau Infinity). */
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const mx = ox - cx;
  const my = oy - cy;
  const mz = oz - cz;
  const b = mx * dx + my * dy + mz * dz;
  const c = mx * mx + my * my + mz * mz - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const sq = Math.sqrt(disc);
  const t1 = -b - sq;
  if (t1 > 0.001) return t1;
  const t2 = -b + sq;
  if (t2 > 0.001) return t2;
  return Infinity;
}

export class Game {
  constructor({ renderer, scene, camera, world, nav, asset, input, audio, ui, settings, effects, viewmodel }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.nav = nav;
    this.asset = asset;
    this.input = input;
    this.audio = audio;
    this.ui = ui;
    this.settings = settings;
    this.effects = effects;
    this.viewmodel = viewmodel;

    this.state = 'loading';
    this.now = nowSec();
    this.prevTime = performance.now();
    this.elapsed = 0;

    // match state
    this.matchTimer = CONFIG.matchDuration;
    this.blueScore = 0;
    this.redScore = 0;
    this.lastTimerSec = -1;
    this.countdownEnd = 0;
    this.countdownLast = 0;
    this.countdownHideAt = 0;
    this.lastRespawnShown = -1;
    this.nextMinimapAt = 0;

    // adaptive quality
    this.pixelScale = 1;
    this.perfTime = 0;
    this.perfFrames = 0;
    this.perfCooldown = 0;
    this._raf = this._raf.bind(this);

    this._createEntities();
    this._createPickups();

    this.ui.initMinimap(world);
    this.ui.setTarget(CONFIG.killTarget);
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------
  _createEntities() {
    this.entities = [];
    this.bots = [];

    this.player = new Combatant({ name: 'Kamu', team: TEAM_BLUE, isPlayer: true });
    this.player.yawView = 0;
    this.player.pitchView = 0;
    this.vel = new THREE.Vector2(0, 0); // kecepatan horizontal pemain (x,z)
    this.camKick = 0;
    this.emptyAt = 0;
    this.entities.push(this.player);

    for (const team of [TEAM_BLUE, TEAM_RED]) {
      for (const name of BOT_NAMES[team]) {
        const bot = new Combatant({ name, team, isPlayer: false });
        bot.attachRobot(this.asset, this.scene);
        this.entities.push(bot);
        this.bots.push(bot);
        bot._prevX = 0;
        bot._prevZ = 0;
      }
    }
  }

  _createPickups() {
    this.pickups = [];
    // Satu kubus bertekstur medkit per pickup → 1 draw call (bukan 5).
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 64, 64);
    grad.addColorStop(0, '#34d399');
    grad.addColorStop(1, '#15803d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 60, 60);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(26, 12, 12, 40);
    ctx.fillRect(12, 26, 40, 12);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.BoxGeometry(0.78, 0.78, 0.78);
    const mat = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });

    for (const spot of MAP.pickups) {
      const box = new THREE.Mesh(geo, mat);
      box.position.set(spot.x, 1.05, spot.z);
      this.scene.add(box);
      this.pickups.push({ x: spot.x, z: spot.z, baseY: 1.05, mesh: box, active: true, respawnAt: 0, angle: Math.random() * 6 });
    }
  }

  start() {
    this.prevTime = performance.now();
    requestAnimationFrame(this._raf);
  }

  // -------------------------------------------------------------------------
  // Layar & state
  // -------------------------------------------------------------------------
  toMenu() {
    this.state = 'menu';
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    this.viewmodel.setVisible(false);
    this.ui.setState('menu');
    this.ui.setScreen('menu');
    this.ui.hideCountdown();
    this.ui.setSpawnProtect(null);
    this.ui.showReload(null);
    this.ui.hideDeath();
    this.effects.clear();
    this._initShowcase();
    this.ui.updateLastMatch(storage.loadStats());
  }

  _initShowcase() {
    // Bot berdiri di arena sebagai latar menu (idle, tanpa AI).
    const spots = [
      [-11, 9, TEAM_BLUE], [10, 10, TEAM_BLUE], [-17, 2, TEAM_BLUE],
      [12, -9, TEAM_RED], [-11, -10, TEAM_RED], [18, -4, TEAM_RED], [0, -16, TEAM_RED],
    ];
    this.bots.forEach((bot, i) => {
      const s = spots[i % spots.length];
      bot.alive = true;
      bot.hp = CONFIG.maxHealth;
      bot.pos.set(s[0], 0, s[1]);
      bot.yaw = Math.atan2(-s[0], -s[1]);
      bot.grounded = true;
      bot.vy = 0;
      bot.robot.root.visible = true;
      bot.robot.root.position.copy(bot.pos);
      bot.robot.root.rotation.y = bot.yaw;
      bot.robot.play('Idle', { force: true, fade: 0 });
      if (bot.hpSprite) bot.hpSprite.visible = false;
      if (!bot.ai) resetBotState(bot, this.now);
    });
    this.pickups.forEach((p) => { p.active = true; p.mesh.visible = true; });

    // kamera orbit di tengah arena
    const ang = this.elapsed * 0.1;
    this.camera.position.set(Math.sin(ang) * 27, 8.6 + Math.sin(this.elapsed * 0.2) * 1.2, Math.cos(ang) * 27);
    this.camera.lookAt(0, 1.3, 0);
  }

  startMatch() {
    this.audio.unlock();
    const now = nowSec();
    this.now = now;
    this.blueScore = 0;
    this.redScore = 0;
    this.matchTimer = CONFIG.matchDuration;
    this.lastTimerSec = -1;
    this.lastRespawnShown = -1;
    this.countdownHideAt = 0;
    this.emptyAt = 0;
    this.camKick = 0;
    this.vel.set(0, 0);

    this.ui.resetHud();
    this.ui.setScore(0, 0);
    this.ui.setTimer(CONFIG.matchDuration);
    this.ui.setKDA(0, 0, 0);
    this.ui.setTarget(CONFIG.killTarget);
    this.viewmodel.setVisible(true);
    this.viewmodel.setReloading(null);
    this.effects.clear();

    // reset pickups
    this.pickups.forEach((p, i) => {
      p.active = true;
      p.mesh.visible = true;
      p.respawnAt = 0;
      p.x = MAP.pickups[i].x;
      p.z = MAP.pickups[i].z;
      p.mesh.position.set(p.x, p.baseY, p.z);
    });

    // reset entities lalu spawn (alive=false dulu agar pemilihan titik spawn
    // tidak terkunci oleh posisi lama dari match / showcase sebelumnya)
    for (const e of this.entities) {
      e.resetForMatch();
      e.alive = false;
      e.pos.set(0, -999, 0);
      e.spawnProtectUntil = 0;
    }
    this._spawnEntity(this.player, now, true, true);
    for (const bot of this.bots) this._spawnEntity(bot, now);
    this.ui.drawMinimap(this.entities, this.pickups, this.player);

    this.state = 'countdown';
    this.input.setEnabled(false);
    this.ui.setState('countdown');
    this.ui.setScreen(null);
    this.ui.hideDeath();
    if (!this.input.isTouch) this.input.requestPointerLock();

    this.countdownEnd = now + 3.0;
    this.countdownLast = 3;
    this.ui.showCountdown('3');
    this.audio.countdown();
  }

  beginPlaying() {
    const now = nowSec();
    this.state = 'playing';
    this.matchTimer = CONFIG.matchDuration;
    this.lastTimerSec = -1;
    this.countdownHideAt = now + 0.75;
    for (const e of this.entities) {
      e.spawnProtectUntil = now + CONFIG.spawnProtection;
    }
    this.ui.setState('playing');
    this.ui.showCountdown('MULAI!', true);
    this.ui.setSpawnProtect(CONFIG.spawnProtection);
    this.input.setEnabled(true);
    this.viewmodel.setVisible(true);
    this.audio.go();
    if (!this.input.isTouch) this.input.requestPointerLock();
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    this.ui.setState('paused');
    this.ui.setScreen('pause');
    this.ui.setSpawnProtect(null);
    this.audio.ui();
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.setScreen(null);
    this.ui.setState('playing');
    this.input.setEnabled(true);
    this.prevTime = performance.now();
    if (!this.input.isTouch) this.input.requestPointerLock();
    this.audio.ui();
  }

  handlePointerLockLost() {
    if (this.state === 'playing' && !this.input.isTouch) {
      // Sedang memegang tombol tembak bukan alasan untuk pause; pointer lock lepas = Esc.
      this.pauseGame();
    }
  }

  handleVisibility() {
    if (document.hidden && this.state === 'playing') this.pauseGame();
  }

  // -------------------------------------------------------------------------
  // Spawn & respawn
  // -------------------------------------------------------------------------
  _spawnEntity(entity, now, protect = true, preferredFirst = false) {
    const candidates = entity.team === TEAM_BLUE ? MAP.spawns.blue : MAP.spawns.red;

    // Pilih titik spawn yang paling jauh dari musuh yang masih hidup.
    let best = candidates[0];
    if (!preferredFirst) {
      let bestScore = -Infinity;
      for (const c of candidates) {
        let minEnemy = 40;
        for (const e of this.entities) {
          if (e === entity || e.team === entity.team || !e.alive) continue;
          const d = Math.hypot(e.pos.x - c.x, e.pos.z - c.z);
          if (d < minEnemy) minEnemy = d;
        }
        // hindari menumpuk dengan sekutu ATAU pemain
        let occupied = 0;
        for (const e of this.entities) {
          if (e === entity || e.team !== entity.team || !e.alive) continue;
          if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 3.2) occupied -= 14;
        }
        const score = Math.min(minEnemy, 40) + occupied + Math.random() * 3;
        if (score > bestScore) { bestScore = score; best = c; }
      }
    }

    entity.pos.set(best.x, 0, best.z);
    entity.vy = 0;
    entity.grounded = true;
    entity.alive = true;
    entity.hp = CONFIG.maxHealth;
    entity.ammo = CONFIG.weapon.magazine;
    entity.reloading = false;
    entity.spawnProtectUntil = protect ? now + CONFIG.spawnProtection : 0;
    entity.recentAttackers.clear();

    if (entity.isPlayer) {
      // Hadap ke tengah arena (kamera yaw=0 menghadap −Z).
      entity.yawView = Math.atan2(best.x, best.z);
      entity.pitchView = 0;
      this.vel.set(0, 0);
      this.camKick = 0;
      this.camera.position.set(entity.pos.x, CONFIG.player.eyeHeight, entity.pos.z);
      this.camera.rotation.set(0, entity.yawView, 0, 'YXZ');
      this.input.firing = false;
      this.ui.setHealth(CONFIG.maxHealth);
      this.ui.setAmmo(CONFIG.weapon.magazine, CONFIG.weapon.magazine, false);
      this.ui.showReload(null);
      this.ui.hideDeath();
      this.viewmodel.setVisible(true);
      this.viewmodel.setReloading(null);
    } else {
      entity.yaw = Math.atan2(-best.x, -best.z);
      entity.pitch = 0;
      entity.robot.root.position.copy(entity.pos);
      entity.robot.root.rotation.y = entity.yaw;
      entity.robot.root.visible = true;
      entity.robot.play('Idle', { force: true, fade: 0.1 });
      entity.updateHealthBar();
      resetBotState(entity, now);
      // Arahkan bot ke tengah arena (sedikit acak)
      entity.yaw = Math.atan2(-best.x + (Math.random() - 0.5) * 10, -best.z);
    }
  }

  _respawnPlayer(now) {
    this._spawnEntity(this.player, now);
    this.audio.pickup();
    this.ui.hideDeath();
    this._updateKdaUI();
  }

  _respawnBot(bot, now) {
    this._spawnEntity(bot, now);
    resetBotState(bot, now);
  }

  // -------------------------------------------------------------------------
  // Loop utama
  // -------------------------------------------------------------------------
  _raf() {
    requestAnimationFrame(this._raf);
    const ms = performance.now();
    const rawDt = Math.max(0.0001, (ms - this.prevTime) / 1000);
    this.prevTime = ms;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;
    this.now = ms / 1000;

    if (this.state === 'menu') {
      this._updateMenu(dt);
    } else if (this.state === 'countdown') {
      this._updateCountdown(dt);
    } else if (this.state === 'playing') {
      this._updatePlaying(dt);
    }

    this._trackPerformance(rawDt, ms);
    this.renderer.render(this.scene, this.camera);
  }

  _updateMenu(dt) {
    const ang = this.elapsed * 0.1;
    this.camera.position.set(Math.sin(ang) * 27, 8.6 + Math.sin(this.elapsed * 0.2) * 1.2, Math.cos(ang) * 27);
    this.camera.lookAt(0, 1.3, 0);
    for (const bot of this.bots) bot.robot.mixer.update(dt);
    for (const p of this.pickups) {
      p.angle += dt * 1.2;
      p.mesh.rotation.y = p.angle;
      p.mesh.position.y = p.baseY + Math.sin(p.angle * 2) * 0.12;
    }
    this.effects.update(dt);
  }

  _updateCountdown(dt) {
    const remaining = this.countdownEnd - this.now;
    for (const bot of this.bots) bot.robot.mixer.update(dt);
    for (const p of this.pickups) {
      p.angle += dt * 1.2;
      p.mesh.rotation.y = p.angle;
      p.mesh.position.y = p.baseY + Math.sin(p.angle * 2) * 0.12;
    }
    this.effects.update(dt);
    if (this.isUpdatingSize) return;

    for (const e of this.entities) {
      if (e.isPlayer) {
        this.camera.position.set(e.pos.x, e.pos.y + CONFIG.player.eyeHeight, e.pos.z);
        this.camera.rotation.set(0, e.yawView, 0, 'YXZ');
      } else {
        e.robot.root.position.copy(e.pos);
        e.robot.root.rotation.y = e.yaw;
      }
    }
    this.viewmodel.update(dt, {});
    this.camera.rotation.set(0, this.player.yawView, 0, 'YXZ');

    if (remaining > 0) {
      const n = Math.max(1, Math.ceil(remaining));
      if (n !== this.countdownLast) {
        this.countdownLast = n;
        this.ui.showCountdown(String(n));
        this.audio.countdown();
      }
    } else {
      this.beginPlaying();
    }
  }

  _updatePlaying(dt) {
    const now = this.now;

    // timer
    this.matchTimer -= dt;
    const sec = Math.max(0, Math.ceil(this.matchTimer));
    if (sec !== this.lastTimerSec) {
      this.lastTimerSec = sec;
      this.ui.setTimer(this.matchTimer);
    }
    if (this.matchTimer <= 0) {
      this.matchTimer = 0;
      this.endMatch('time');
      return;
    }

    if (this.countdownHideAt && now >= this.countdownHideAt) {
      this.countdownHideAt = 0;
      this.ui.hideCountdown();
    }

    // 1) pemain
    this._updatePlayer(dt, now);
    if (this.state !== 'playing') return;

    // 2) bot
    const botCtx = {
      world: this.world,
      nav: this.nav,
      entities: this.entities,
      pickups: this.pickups,
      difficulty: CONFIG.difficulty[this.settings.difficulty] || CONFIG.difficulty.normal,
      dt,
      fire: (attacker, origin, dir, damage, t, opts) => this.resolveShot(attacker, origin, dir, damage, t, opts),
    };
    for (const bot of this.bots) {
      if (this.state !== 'playing') break;
      if (!bot.alive) {
        bot.robot.mixer.update(dt);
        if (now >= bot.respawnAt) this._respawnBot(bot, now);
        continue;
      }
      bot._prevX = bot.pos.x;
      bot._prevZ = bot.pos.z;
      updateBotAI(botCtx, bot, now);
      if (this.state !== 'playing') break;

      const moved = Math.hypot(bot.pos.x - bot._prevX, bot.pos.z - bot._prevZ);
      bot.robot.root.position.set(bot.pos.x, bot.pos.y, bot.pos.z);
      bot.robot.root.rotation.y = bot.yaw;
      if (!bot.grounded && bot.pos.y > 0.08) {
        bot.robot.play('Jump', { loop: true, fade: 0.08 });
      } else if (moved > 0.004) {
        bot.robot.play('Running', { loop: true, fade: 0.16, timeScale: 1.15 });
      } else {
        bot.robot.play('Idle', { loop: true, fade: 0.16 });
      }
      bot.robot.mixer.update(dt);
    }

    if (this.state !== 'playing') return;

    // 3) pickup
    this._updatePickups(dt, now);
    // 4) efek
    this.effects.update(dt);
    // 5) viewmodel
    this.viewmodel.update(dt, {
      lookDX: this._lastLookDX || 0,
      lookDY: this._lastLookDY || 0,
      moving: this.vel.lengthSq() > 1.2,
      grounded: this.player.grounded,
    });
    this._lastLookDX = 0;
    this._lastLookDY = 0;

    // 6) minimap 10 Hz
    if (now >= this.nextMinimapAt) {
      this.nextMinimapAt = now + 0.1;
      this.ui.drawMinimap(this.entities, this.pickups, this.player);
    }
  }

  _updatePlayer(dt, now) {
    const player = this.player;
    const cfg = CONFIG.player;

    // --- look ---
    const look = this.input.consumeLook();
    this._lastLookDX = look.dx;
    this._lastLookDY = look.dy;
    if (player.alive) {
      const sens = this.input.isTouch ? CONFIG.controls.touchLook : CONFIG.controls.mouseLook;
      const mult = sens * (this.settings.sensitivity || 1);
      player.yawView -= look.dx * mult;
      player.pitchView -= look.dy * mult;
      const lim = 1.45;
      player.pitchView = Math.max(-lim, Math.min(lim, player.pitchView));
    }

    // --- reload ---
    if (player.alive) {
      if (this.input.consumeReload() && !player.reloading && player.ammo < CONFIG.weapon.magazine) {
        this._startReload(now);
      }
      if (player.reloading) {
        if (now >= player.reloadEnd) {
          player.reloading = false;
          player.ammo = CONFIG.weapon.magazine;
          this.ui.setAmmo(player.ammo, CONFIG.weapon.magazine, false);
          this.ui.showReload(null);
          this.viewmodel.setReloading(null);
        } else {
          const p = (now - player.reloadStart) / (CONFIG.weapon.reloadTime);
          this.ui.showReload(p);
          this.viewmodel.setReloading(Math.max(0, Math.min(1, p)));
          this.ui.setAmmo(player.ammo, CONFIG.weapon.magazine, true);
        }
      }
    }

    // --- dead: countdown respawn ---
    if (!player.alive) {
      this.input.consumeJump();
      this.input.firing = false;
      const remaining = player.respawnAt - now;
      const n = Math.max(0, Math.ceil(remaining));
      if (n !== this.lastRespawnShown) {
        this.lastRespawnShown = n;
        this.ui.updateRespawnCount(n);
      }
      if (remaining <= 0) {
        this._respawnPlayer(now);
      }
      return;
    }

    // --- gerak ---
    const axes = this.input.getMoveAxes();
    const yaw = player.yawView;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const speed = cfg.speed;
    const desiredX = (rx * axes.x + fx * axes.y) * speed;
    const desiredZ = (rz * axes.x + fz * axes.y) * speed;
    const k = 1 - Math.exp(-cfg.damping * dt);
    this.vel.x += (desiredX - this.vel.x) * k;
    this.vel.y += (desiredZ - this.vel.y) * k;

    const r = cfg.radius;
    const nx = player.pos.x + this.vel.x * dt;
    if (!this.world.isBlocked(nx, player.pos.z, r)) player.pos.x = nx;
    else this.vel.x = 0;
    const nz = player.pos.z + this.vel.y * dt;
    if (!this.world.isBlocked(player.pos.x, nz, r)) player.pos.z = nz;
    else this.vel.y = 0;

    // lompat & gravitasi
    if (this.input.consumeJump() && player.grounded) {
      player.vy = cfg.jumpSpeed;
      player.grounded = false;
      this.audio.jump();
      this._buzz(10);
    }
    if (!player.grounded) {
      player.vy -= cfg.gravity * dt;
      player.pos.y += player.vy * dt;
      if (player.pos.y <= 0) {
        player.pos.y = 0;
        player.vy = 0;
        player.grounded = true;
      }
    }

    // kamera
    this.camKick += (0 - this.camKick) * Math.min(1, dt * 12);
    this.camera.position.set(player.pos.x, player.pos.y + cfg.eyeHeight, player.pos.z);
    this.camera.rotation.set(player.pitchView + this.camKick, yaw, 0, 'YXZ');

    // --- tembak ---
    const moving = this.vel.lengthSq() > 2.0;
    if (this.input.firing && !player.reloading) {
      if (player.ammo <= 0) {
        if (now - this.emptyAt > 0.35) {
          this.emptyAt = now;
          this.audio.empty();
        }
      } else if (now - player.lastShot >= CONFIG.weapon.fireRate / 1000) {
        this._shootPlayer(now, moving);
      }
    }

    // --- spawn protection ---
    const sp = player.spawnProtectUntil - now;
    this.ui.setSpawnProtect(sp > 0 ? sp : null);

    // sinkron UI ammo (non-reload)
    if (!player.reloading) this.ui.setAmmo(player.ammo, CONFIG.weapon.magazine, false);
    this._updateKdaUI();
  }

  _startReload(now) {
    const player = this.player;
    if (player.reloading) return;
    player.reloading = true;
    player.reloadStart = now;
    player.reloadEnd = now + CONFIG.weapon.reloadTime;
    this.audio.reload();
    this.ui.setAmmo(player.ammo, CONFIG.weapon.magazine, true);
  }

  _shootPlayer(now, moving) {
    const player = this.player;
    const w = CONFIG.weapon;
    player.lastShot = now;
    player.ammo--;
    this.ui.setAmmo(player.ammo, w.magazine, false);

    const yaw = player.yawView;
    const pitch = player.pitchView + this.camKick * 0.5;
    const cp = Math.cos(pitch);
    _dir.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);

    // spread
    let spread = w.spreadBase;
    if (moving) spread += w.spreadMove;
    if (!player.grounded) spread += w.spreadAir;
    _dir.x += (Math.random() - 0.5) * 2 * spread;
    _dir.y += (Math.random() - 0.5) * 2 * spread;
    _dir.z += (Math.random() - 0.5) * 2 * spread;
    _dir.normalize();

    _origin.set(player.pos.x, player.pos.y + CONFIG.player.eyeHeight, player.pos.z);

    this.viewmodel.fire();
    this.camKick += w.recoil;
    this.audio.shoot();
    this._buzz(8);
    this.ui.pulseCrosshair();

    this.resolveShot(player, _origin, _dir, w.damage, now, { playerShot: true });

    if (player.ammo <= 0) this._startReload(now);
  }

  // -------------------------------------------------------------------------
  // Hitscan terpadu (pemain & bot)
  // -------------------------------------------------------------------------
  resolveShot(attacker, origin, dir, damage, now, opts = {}) {
    const maxDist = CONFIG.weapon.range;
    let wallDist = this.world.raycastWalls(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, maxDist);
    let bestT = Number.isFinite(wallDist) ? wallDist : maxDist;
    let bestTarget = null;
    let bestHead = false;
    let wallHit = Number.isFinite(wallDist);

    for (const e of this.entities) {
      if (e === attacker || e.team === attacker.team || !e.alive) continue;

      const bodyT = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z,
        e.pos.x, e.pos.y + CONFIG.bodySphere.y, e.pos.z, CONFIG.bodySphere.r);
      const headT = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z,
        e.pos.x, e.pos.y + CONFIG.headSphere.y, e.pos.z, CONFIG.headSphere.r);

      let t = Infinity;
      let head = false;
      if (headT < t) { t = headT; head = true; }
      if (bodyT < t) { t = bodyT; head = false; }

      if (t < bestT) {
        bestT = t;
        bestTarget = e;
        bestHead = head;
        wallHit = false;
      }
    }

    _hit.copy(dir).multiplyScalar(bestT).add(origin);
    const tracerColor = attacker.team === TEAM_BLUE ? 0x93e4ff : 0xff8a9a;
    this.effects.spawnTracer(origin, _hit, opts.botShot ? tracerColor : 0xfde68a);

    if (bestTarget) {
      // spawn protection → peluru memantul tanpa damage
      if (now < bestTarget.spawnProtectUntil) {
        this.effects.spawnImpact(_hit, 0x93c5fd);
        return { hit: false, blocked: true };
      }
      const wasAlive = bestTarget.alive;
      const hpBefore = bestTarget.hp;
      const amount = bestHead ? damage * CONFIG.weapon.headshotMultiplier : damage;
      this.effects.spawnImpact(_hit, bestHead ? 0xffd166 : 0xff8a9a);
      const res = this._applyDamage(bestTarget, amount, attacker, bestHead, now);

      if (attacker.isPlayer) {
        if (res.killed) {
          this.audio.kill();
          this._buzz([22, 16, 38]);
          if (bestHead) {
            this.ui.showHitmarker('head');
            this.ui.showPopup('HEADSHOT', 'head');
          } else {
            this.ui.showHitmarker('kill');
            this.ui.showPopup('KILL', 'kill');
          }
        } else {
          this.audio.hit(bestHead);
          this.ui.showHitmarker(bestHead ? 'head' : '');
          if (bestHead) this.ui.showPopup('HEADSHOT', 'head');
          if (bestHead) this._buzz(22);
        }
      }
      void wasAlive; void hpBefore;
    } else if (wallHit) {
      this.effects.spawnImpact(_hit, 0xfde68a);
    }
    return { hit: !!bestTarget };
  }

  _applyDamage(target, amount, attacker, headshot, now) {
    if (!target.alive) return { killed: false };
    if (now < target.spawnProtectUntil) return { blocked: true, killed: false };

    target.hp = Math.max(0, target.hp - amount);
    if (attacker && attacker !== target) target.recentAttackers.set(attacker, now);

    if (target.isPlayer) {
      this.ui.setHealth(target.hp, CONFIG.maxHealth);
      this.ui.flashDamage();
      this.audio.hurt();
      this._buzz(35);
      if (attacker) {
        const dx = attacker.pos.x - target.pos.x;
        const dz = attacker.pos.z - target.pos.z;
        const yaw = target.yawView;
        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);
        const forward = dx * fx + dz * fz;
        const right = dx * rx + dz * rz;
        this.ui.showDamageFrom(Math.atan2(right, forward));
      }
    } else {
      target.updateHealthBar();
      if (attacker && target.ai) {
        alertBot(target, attacker, now, CONFIG.difficulty[this.settings.difficulty] || CONFIG.difficulty.normal);
      }
    }

    if (target.hp <= 0) {
      this._killEntity(target, attacker, headshot, now);
      return { killed: true };
    }
    return { killed: false };
  }

  _killEntity(victim, attacker, headshot, now) {
    victim.alive = false;
    victim.hp = 0;
    victim.deaths++;
    if (victim.isPlayer) {
      this.input.firing = false;
      victim.reloading = false;
      this.viewmodel.setReloading(null);
      this.viewmodel.setVisible(false);
      this.ui.showReload(null);
      this.ui.setSpawnProtect(null);
      this.ui.setHealth(0);
      this.audio.death();
      this._buzz([55, 40, 90]);
      this.lastRespawnShown = Math.ceil(CONFIG.respawnTime);
      victim.respawnAt = now + CONFIG.respawnTime;
      this.ui.showDeath(CONFIG.respawnTime);
    } else {
      victim.robot.play('Death', { loop: false, clamp: true, fade: 0.1, force: true });
      if (victim.hpSprite) victim.hpSprite.visible = false;
      victim.respawnAt = now + CONFIG.respawnTime;
      if (victim.ai) {
        victim.ai.target = null;
        victim.ai.hasLOS = false;
        victim.ai.path = [];
      }
      // sedikit terdorong ke arah jatuh
      void _tmp;
    }

    // skor & assist
    if (attacker && attacker !== victim) {
      attacker.kills++;
      if (attacker.team === TEAM_BLUE) this.blueScore++;
      else this.redScore++;
      this.ui.setScore(this.blueScore, this.redScore);

      for (const [atk] of victim.recentAttackers) {
        if (atk && atk !== attacker && atk !== victim && atk.team !== victim.team) {
          atk.assists++;
        }
      }
    }
    victim.recentAttackers.clear();
    this._updateKdaUI();

    this.ui.addKillfeed(attacker || null, victim, {
      headshot,
      me: victim.isPlayer || (attacker && attacker.isPlayer),
    });

    if (this.blueScore >= CONFIG.killTarget || this.redScore >= CONFIG.killTarget) {
      this.endMatch('kills');
    }
  }

  _updateKdaUI() {
    const p = this.player;
    this.ui.setKDA(p.kills, p.deaths, p.assists);
  }

  // -------------------------------------------------------------------------
  // Pickups
  // -------------------------------------------------------------------------
  _updatePickups(dt, now) {
    for (const p of this.pickups) {
      if (!p.active) {
        if (now >= p.respawnAt) {
          p.active = true;
          p.mesh.visible = true;
        }
        continue;
      }
      p.angle += dt * 1.3;
      p.mesh.rotation.y = p.angle;
      p.mesh.position.y = p.baseY + Math.sin(p.angle * 2) * 0.14;

      for (const e of this.entities) {
        if (!e.alive || e.hp >= CONFIG.maxHealth) continue;
        const dx = e.pos.x - p.x;
        const dz = e.pos.z - p.z;
        if (dx * dx + dz * dz > 1.7 * 1.7) continue;
        e.hp = Math.min(CONFIG.maxHealth, e.hp + CONFIG.pickupHeal);
        if (e.isPlayer) {
          this.ui.setHealth(e.hp, CONFIG.maxHealth);
          this.ui.showPopup(`+${CONFIG.pickupHeal} HP`, 'heal');
          this.audio.pickup();
          this._buzz(22);
        } else {
          e.updateHealthBar();
        }
        p.active = false;
        p.mesh.visible = false;
        p.respawnAt = now + CONFIG.pickupRespawn;
        break;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Akhir match
  // -------------------------------------------------------------------------
  endMatch(reason) {
    if (this.state === 'ended') return;
    const now = this.now;
    this.state = 'ended';
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    this.input.firing = false;
    this.viewmodel.setVisible(false);
    this.ui.setSpawnProtect(null);
    this.ui.showReload(null);
    this.ui.hideCountdown();
    this.ui.hideDeath();
    this.effects.clear();

    const blue = this.blueScore;
    const red = this.redScore;
    const result = blue > red ? 'win' : (blue < red ? 'lose' : 'draw');
    const rows = this.entities.map((e) => ({
      name: e.name,
      team: e.team,
      isPlayer: e.isPlayer,
      kills: e.kills,
      deaths: e.deaths,
      assists: e.assists,
      score: e.scoreValue,
    })).sort((a, b) => b.score - a.score || b.kills - a.kills);

    const timeUsed = CONFIG.matchDuration - Math.max(0, this.matchTimer);
    const reasonText = reason === 'kills' ? 'TARGET KILL TERCAPAI' : 'WAKTU HABIS';
    const p = this.player;

    storage.saveLastMatch({
      result,
      blueScore: blue,
      redScore: red,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      date: Date.now(),
    });
    this.ui.updateLastMatch(storage.loadStats());

    this.ui.setState('ended');
    this.ui.setScreen('results');
    this.ui.showResults({
      result,
      reason: reasonText,
      blueScore: blue,
      redScore: red,
      rows,
      player: { kills: p.kills, deaths: p.deaths, assists: p.assists },
      timeText: formatTime(timeUsed),
    });

    if (result === 'win') this.audio.victory();
    else if (result === 'lose') this.audio.defeat();
    else this.audio.ui();

    void now;
  }

  // -------------------------------------------------------------------------
  // Settings, resize, performa
  // -------------------------------------------------------------------------
  onSettingsChanged() {
    this._applyRendererSize();
  }

  _qualityCap() {
    const dpr = window.devicePixelRatio || 1;
    const q = this.settings.quality || 'auto';
    if (q === 'high') return Math.min(dpr, 2);
    if (q === 'low') return Math.min(dpr, 1) * 0.8;
    return Math.min(dpr, 1.25);
  }

  _applyRendererSize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cap = this._qualityCap();
    const scale = (this.settings.quality === 'auto') ? this.pixelScale : 1;
    this.renderer.setPixelRatio(Math.max(0.6, cap * scale));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  resize() {
    this.isUpdatingSize = true;
    this._applyRendererSize();
    this.isUpdatingSize = false;
  }

  _trackPerformance(rawDt, ms) {
    if (this.state !== 'playing') { this.perfTime = 0; this.perfFrames = 0; return; }
    this.perfTime += rawDt;
    this.perfFrames++;
    if (this.perfTime < 1.0) return;
    const fps = this.perfFrames / this.perfTime;
    this.perfTime = 0;
    this.perfFrames = 0;

    if (this.settings.quality !== 'auto') return;
    if (ms < this.perfCooldown) return;

    if (fps < 42 && this.pixelScale > 0.62) {
      this.pixelScale = Math.max(0.62, this.pixelScale - 0.12);
      this.perfCooldown = ms + 1500;
      this._applyRendererSize();
    } else if (fps > 57 && this.pixelScale < 1) {
      this.pixelScale = Math.min(1, this.pixelScale + 0.06);
      this.perfCooldown = ms + 3000;
      this._applyRendererSize();
    }
  }

  _buzz(pattern) {
    if (!this.settings.haptics) return;
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch { /* */ }
    }
  }
}
