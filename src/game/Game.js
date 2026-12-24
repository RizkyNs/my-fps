import * as THREE from 'three';
import { CONFIG, BOT_NAMES } from '../core/config.js';
import { storage } from '../core/storage.js';
import { MAPS } from './mapData.js';
import { Combatant } from './combatant.js';
import { CHARACTER_VARIANTS, setRobotTeam, setFactionIndicators } from './models.js';
import { updateBotAI, resetBotState, alertBot } from '../ai/ai.js';

// ============================================================================
// Game — SKOR ATTACK retro arcade:
// menu → countdown → playing (FFA vs 5 bot, 90 dtk) ⇄ paused → ended.
// ============================================================================

const _dir = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _hit = new THREE.Vector3();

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
    this.assets = Array.isArray(asset) ? asset : [asset];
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
    this.matchMode = 'ffa';   // 'ffa' | 'team'
    this.matchDuration = CONFIG.matchDuration;
    this.teamKills = { blue: 0, red: 0 };
    this.matchTimer = CONFIG.matchDuration;
    this.lastTimerSec = -1;
    this.countdownEnd = 0;
    this.countdownLast = 0;
    this.countdownHideAt = 0;
    this.lastRespawnShown = -1;
    this.nextMinimapAt = 0;

    // skor & combo
    this.score = 0;
    this.combo = 0;
    this.comboUntil = 0;
    this.bestCombo = 0;
    this.lastKillAt = -99;
    this.shotsFired = 0;
    this.shotsHit = 0;

    // kamera & gerak
    this.vel = new THREE.Vector2(0, 0);
    this.camKick = 0;

    // performa
    this.pixelScale = 0.92;
    this.perfTime = 0;
    this.perfFrames = 0;
    this.perfCooldown = 0;
    this.fps = 0;
    this._fpsAccum = 0;
    this._fpsFrames = 0;
    this.debugFps = /[?&]debug=1/.test(location.search) || location.hash.includes('debug');
    this._overdriveOn = false;

    this._raf = this._raf.bind(this);
    this.activeMap = MAPS.ffa;
    this.pickupGeometry = new THREE.BoxGeometry(0.74, 0.74, 0.74);
    this.pickupMaterials = {};
    for (const type of ['medkit', 'overdrive', 'shield']) {
      const tex = this._pickupTexture(type);
      this.pickupMaterials[type] = new THREE.MeshLambertMaterial({
        map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42,
      });
    }
    this.entities = [];
    this.bots = [];
    this._createEntities();
    this.pickups = [];
    this._createPickups(this.activeMap);
    this.ui.initMinimap(world);
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------
  _createEntities() {
    this.player = new Combatant({ name: 'KAMU', isPlayer: true, ffaId: 0 });
    this.player.yawView = 0;
    this.player.pitchView = 0;
    this.entities.push(this.player);

    // Bot dibuat sekali; peran (sekutu/musuh) diatur saat match dimulai.
    for (let i = 0; i < CONFIG.botCount; i++) {
      const bot = new Combatant({ name: BOT_NAMES[i] || `BOT-${i + 1}`, isPlayer: false, ffaId: i + 1 });
      bot.characterVariant = CHARACTER_VARIANTS[i % CHARACTER_VARIANTS.length];
      bot.attachRobot(this.assets[i % this.assets.length], this.scene, 'red');
      this.entities.push(bot);
      this.bots.push(bot);
      bot._prevX = 0;
      bot._prevZ = 0;
    }
  }

  /**
   * Atur faksi sesuai mode.
   * FFA: semua orang ffaId berbeda → semua musuh.
   * TIM: pemain + teamAllies bot pertama satu ffaId (sekutu), sisanya satu ffaId lain (musuh).
   */
  _assignTeams(mode) {
    this.matchMode = mode;
    const isTeam = mode === 'team';
    this.player.team = isTeam ? 'blue' : null;
    this.bots.forEach((bot, i) => {
      if (!isTeam) {
        bot.ffaId = i + 1;
        bot.team = null;
        setRobotTeam(bot.robot, 'red');
        bot.robot.factionAccent.material.color.setHex(0xff4fa3);
      } else if (i < CONFIG.teamAllies) {
        bot.ffaId = 0;
        bot.team = 'blue';
        setRobotTeam(bot.robot, 'blue');
        bot.robot.factionAccent.material.color.setHex(0x5eead4);
      } else {
        bot.ffaId = 1;
        bot.team = 'red';
        setRobotTeam(bot.robot, 'red');
        bot.robot.factionAccent.material.color.setHex(0xff4fa3);
      }
      setFactionIndicators(bot.robot, isTeam);
    });
    this.matchDuration = isTeam ? CONFIG.teamMatchDuration : CONFIG.matchDuration;
  }

  _pickupTexture(type) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 64, 64);

    if (type === 'medkit') {
      grad.addColorStop(0, '#34d399');
      grad.addColorStop(1, '#15803d');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = '#bbf7d0'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 60, 60);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(26, 12, 12, 40);
      ctx.fillRect(12, 26, 40, 12);
    } else if (type === 'overdrive') {
      grad.addColorStop(0, '#fde047');
      grad.addColorStop(1, '#ea580c');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = '#fff7cc'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 60, 60);
      // ikon petir
      ctx.fillStyle = '#2a0d00';
      ctx.beginPath();
      ctx.moveTo(37, 8); ctx.lineTo(17, 35); ctx.lineTo(29, 35); ctx.lineTo(24, 56);
      ctx.lineTo(47, 27); ctx.lineTo(34, 27); ctx.lineTo(43, 8);
      ctx.closePath(); ctx.fill();
    } else {
      grad.addColorStop(0, '#67e8f9');
      grad.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = '#cffafe'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 60, 60);
      // ikon perisai
      ctx.fillStyle = '#f0fdff';
      ctx.beginPath();
      ctx.moveTo(32, 9); ctx.lineTo(51, 16); ctx.lineTo(49, 36);
      ctx.quadraticCurveTo(44, 50, 32, 56); ctx.quadraticCurveTo(20, 50, 15, 36);
      ctx.lineTo(13, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(32, 17); ctx.lineTo(43, 21); ctx.lineTo(42, 34);
      ctx.quadraticCurveTo(39, 43, 32, 47); ctx.quadraticCurveTo(25, 43, 22, 34);
      ctx.lineTo(21, 21); ctx.closePath(); ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createPickups(map) {
    for (const pickup of this.pickups) this.scene.remove(pickup.mesh);
    this.pickups = [];
    for (const spot of map.pickups) {
      const mesh = new THREE.Mesh(this.pickupGeometry, this.pickupMaterials[spot.type]);
      mesh.position.set(spot.x, 1.0, spot.z);
      this.scene.add(mesh);
      this.pickups.push({
        type: spot.type, x: spot.x, z: spot.z, baseY: 1.0, mesh,
        active: true, respawnAt: 0, angle: Math.random() * 6,
      });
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
    this.viewmodel.setOverdrive(false);
    this.ui.setState('menu');
    this.bots.forEach((bot) => bot.setSpawnProtection(false));
    document.body.classList.remove('spawn-protected');
    this.ui.setScreen('menu');
    this.ui.closeModal('howto');
    this.ui.hideCountdown();
    this.ui.setSpawnProtect(this.player.alive && this.player.spawnProtectUntil > nowSec()
      ? this.player.spawnProtectUntil - nowSec()
      : null);
    this.ui.hideDeath();
    this.ui.setFpsMeter(null);
    this.ui.updateBestStats(storage.loadStats());
    this.effects.clear();
    this.previewMode(this.ui.selectedMode);
  }

  _initShowcase() {
    const isTeam = this.matchMode === 'team';
    const spots = this.activeMap?.id === 'tidal-works'
      ? [[-19, 10], [19, 10], [-31, -8], [31, -8], [0, -13]]
      : [[-17, 12], [17, 12], [-35, -3], [34, -5], [4, -21]];
    this.bots.forEach((bot, i) => {
      const s = spots[i % spots.length];
      bot.alive = true;
      bot.hp = CONFIG.maxHealth;
      if (this.matchMode !== 'team') bot.team = null;
      setRobotTeam(bot.robot, bot.team === 'blue' ? 'blue' : 'red');
      setFactionIndicators(bot.robot, isTeam);
      bot.pos.set(s[0], 0, s[1]);
      bot.yaw = Math.atan2(-s[0], -s[1]);
      bot.grounded = true;
      bot.vy = 0;
      bot.robot.mixer.timeScale = 1;
      bot.robot.root.visible = true;
      bot.robot.root.position.copy(bot.pos);
      bot.robot.root.rotation.y = bot.yaw;
      bot.robot.updateFactionMarker(this.camera);
      bot.robot.play('Idle', { force: true, fade: 0 });
      if (bot.hpSprite) bot.hpSprite.visible = false;
      if (!bot.ai) resetBotState(bot, this.now);
    });
    this.pickups.forEach((p) => {
      p.active = true;
      p.mesh.visible = true;
      p.mesh.position.set(p.x, p.baseY, p.z);
    });
    this._updateMenuCamera();
  }

  _updateMenuCamera() {
    const ang = this.elapsed * 0.12;
    const radius = this.activeMap?.id === 'tidal-works' ? 47 : 42;
    this.camera.position.set(Math.sin(ang) * radius, 9.4 + Math.sin(this.elapsed * 0.25) * 1.2, Math.cos(ang) * radius);
    this.camera.lookAt(0, 1.3, 0);
  }

  startMatch(mode = 'ffa') {
    this.audio.unlock();
    const now = nowSec();
    this.now = now;
    this._assignTeams(mode === 'team' ? 'team' : 'ffa');
    this._setActiveMap(MAPS[this.matchMode]);
    this.score = 0;
    this.combo = 0;
    this.comboUntil = 0;
    this.bestCombo = 0;
    this.lastKillAt = -99;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.matchTimer = this.matchDuration;
    this.teamKills.blue = 0;
    this.teamKills.red = 0;
    this.lastTimerSec = -1;
    this.lastRespawnShown = -1;
    this.countdownHideAt = 0;
    this.camKick = 0;
    this.vel.set(0, 0);
    this._overdriveOn = false;

    this.ui.resetHud();
    this.ui.setScore(0);
    this.ui.setTimer(this.matchDuration);
    this.ui.setKDA(0, 0);
    this.ui.setModeTag(this.matchMode === 'team' ? 'TIM 3v3' : 'FFA');
    if (this.matchMode === 'team') this.ui.setTeamScore(0, 0);
    this.viewmodel.setVisible(true);
    this.viewmodel.setOverdrive(false);
    this.effects.clear();
    this._setFov(72);

    // reset pickup
    this.pickups.forEach((p) => {
      p.active = true;
      p.mesh.visible = true;
      p.respawnAt = 0;
      p.mesh.position.set(p.x, p.baseY, p.z);
    });

    // reset entity lalu spawn
    for (const e of this.entities) {
      e.resetForMatch();
      e.alive = false;
      e.pos.set(0, -999, 0);
    }
    if (this.matchMode === 'team') this._spawnEntity(this.player, now, true, true);
    else this._placeEntity(this.player, this.activeMap.playerSpawn || this.activeMap.spawns[0], now, true);
    for (const bot of this.bots) this._spawnEntity(bot, now, true, false);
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

  _setActiveMap(map) {
    if (this.activeMap === map) {
      this.ui.setMapTag?.(map.name);
      return;
    }
    this.activeMap = map;
    this.camera.far = Math.max(180, Math.hypot(map.halfW, map.halfD) * 2.8);
    this.camera.updateProjectionMatrix();
    this.world.setMap(map);
    this.nav.setWorld(this.world);
    this._createPickups(map);
    this.ui.initMinimap(this.world);
    this._clampShowcaseToMap();
    this.ui.setMapTag?.(map.name);
    this.ui.drawMinimap(this.entities, this.pickups, this.player);
  }

  _clampShowcaseToMap() {
    if (!this.bots?.length || !this.activeMap) return;
    const spots = this.activeMap.id === 'tidal-works'
      ? [[-19, 10], [19, 10], [-31, -8], [31, -8], [0, -17]]
      : [[-14, 5], [14, 7], [-35, -3], [34, -5], [4, -21]];
    this.bots.forEach((bot, i) => {
      const [x, z] = spots[i % spots.length];
      bot.pos.set(x, 0, z);
      bot.yaw = Math.atan2(-x, -z);
      bot.grounded = true;
      bot.vy = 0;
      bot.robot.mixer.timeScale = 1;
      bot.robot.root.position.copy(bot.pos);
      bot.robot.root.rotation.y = bot.yaw;
    });
    this._updateMenuCamera();
  }

  previewMode(mode) {
    if (this.state !== 'menu') return;
    this._assignTeams(mode === 'team' ? 'team' : 'ffa');
    this._setActiveMap(MAPS[this.matchMode]);
    this._initShowcase();
  }

  beginPlaying() {
    const now = nowSec();
    this.state = 'playing';
    this.matchTimer = this.matchDuration;
    this.lastTimerSec = -1;
    this.countdownHideAt = now + 0.75;
    for (const e of this.entities) {
      e.spawnProtectUntil = now + CONFIG.spawnProtection;
      if (!e.isPlayer) e.setSpawnProtection(true, CONFIG.spawnProtection, now);
    }
    this.ui.setState('playing');
    this.ui.showCountdown('MULAI!', true);
    this.ui.setSpawnProtect(CONFIG.spawnProtection);
    document.body.classList.toggle('spawn-protected', this.player.spawnProtectUntil > now);
    this.nextMinimapAt = 0;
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
    document.body.classList.remove('spawn-protected');
    this.ui.setScreen('pause');
    this.ui.setSpawnProtect(this.player.alive && this.player.spawnProtectUntil > nowSec()
      ? this.player.spawnProtectUntil - nowSec()
      : null);
    this.audio.ui();
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.setScreen(null);
    this.ui.setState('playing');
    document.body.classList.toggle('spawn-protected', this.player.alive && this.player.spawnProtectUntil > nowSec());
    if (this.player.alive) this.ui.setSpawnProtect(Math.max(0, this.player.spawnProtectUntil - nowSec()) || null);
    this.input.setEnabled(true);
    this.prevTime = performance.now();
    if (!this.input.isTouch) this.input.requestPointerLock();
    this.audio.ui();
  }

  handlePointerLockLost() {
    if (this.state === 'playing' && !this.input.isTouch) this.pauseGame();
  }

  handleVisibility() {
    if (document.hidden && this.state === 'playing') this.pauseGame();
  }

  // -------------------------------------------------------------------------
  // Spawn & respawn
  // -------------------------------------------------------------------------
  _spawnEntity(entity, now, protect = true, preferredFirst = false) {
    if (this.matchMode === 'team') {
      this._spawnEntityTeam(entity, now, protect);
      return;
    }
    const candidates = this.activeMap.spawns;
    let best = candidates[0];

    if (!preferredFirst) {
      let bestScore = -Infinity;
      for (const c of candidates) {
        let minDist = 60;
        for (const e of this.entities) {
          if (e === entity || !e.alive) continue;
          const d = Math.hypot(e.pos.x - c.x, e.pos.z - c.z);
          if (d < minDist) minDist = d;
        }
        let occupied = 0;
        for (const e of this.entities) {
          if (e === entity || !e.alive) continue;
          if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 3.0) occupied -= 16;
        }
        // FFA harus menjaga engagement aktif, namun jangan respawn tepat di hadapan musuh.
        const desired = 12;
        const distanceScore = minDist < 7 ? minDist - 18 : -Math.abs(minDist - desired) * 0.42;
        const score = distanceScore + occupied + Math.random() * 5;
        if (score > bestScore) { bestScore = score; best = c; }
      }
    }

    this._placeEntity(entity, best, now, protect);
  }

  /** Respawn TIM: pakai zona tim sendiri, pilih titik terjauh dari musuh. */
  _spawnEntityTeam(entity, now, protect = true) {
    const own = (entity.team === 'blue' ? this.activeMap.teamSpawns.blue : this.activeMap.teamSpawns.red) || this.activeMap.spawns;
    const enemies = this.entities.filter((e) => e !== entity && e.alive && e.ffaId !== entity.ffaId);
    let best = own[0];
    let bestScore = -Infinity;
    for (const c of own) {
      let minDist = 60;
      for (const e of enemies) {
        const d = Math.hypot(e.pos.x - c.x, e.pos.z - c.z);
        if (d < minDist) minDist = d;
      }
      let allyClearance = 60;
      for (const e of this.entities) {
        if (e === entity || !e.alive || e.ffaId !== entity.ffaId) continue;
        allyClearance = Math.min(allyClearance, Math.hypot(e.pos.x - c.x, e.pos.z - c.z));
      }
      const crowdPenalty = Math.max(0, 5 - allyClearance) * 8;
      const score = minDist - crowdPenalty + Math.random() * 4;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    this._placeEntity(entity, best, now, protect);
  }

  _placeEntity(entity, best, now, protect = true) {
    entity.pos.set(best.x, 0, best.z);
    entity.vy = 0;
    entity.grounded = true;
    entity.alive = true;
    entity.hp = CONFIG.maxHealth;
    entity.lastDamageAt = -99;
    entity.shield = 0;
    entity.shieldUntil = 0;
    entity.overdriveUntil = 0;
    entity.dashUntil = 0;
    entity.dashReadyAt = 0;
    entity.lastShot = 0;
    entity.spawnProtectUntil = protect ? now + CONFIG.spawnProtection : 0;
    entity.recentAttackers.clear();

    const yawToCenter = Math.atan2(best.x, best.z);

    if (entity.isPlayer) {
      entity.yawView = yawToCenter;
      entity.pitchView = 0;
      this.vel.set(0, 0);
      this.camKick = 0;
      this._setFov(72);
      this.camera.position.set(entity.pos.x, CONFIG.player.eyeHeight, entity.pos.z);
      this.camera.rotation.set(0, entity.yawView, 0, 'YXZ');
      this.input.firing = false;
      this.input.jumpQueued = false;
      this.input.dashQueued = false;
      this.viewmodel.setOverdrive(false);
      this._overdriveOn = false;
      this.ui.setHealth(CONFIG.maxHealth);
      this.ui.setBuffs(null, 0);
      this.ui.setDashCooldown(0);
      this.ui.setKDA(entity.kills, entity.deaths);
      this.ui.hideDeath();
      this.viewmodel.setVisible(true);
    } else {
      entity.yaw = Math.PI + yawToCenter + (Math.random() - 0.5) * 0.2;
      entity.pitch = 0;
      entity.robot.root.position.copy(entity.pos);
      entity.robot.root.rotation.y = entity.yaw;
      entity.robot.root.visible = true;
      setFactionIndicators(entity.robot, this.matchMode === 'team');
      entity.robot.play('Idle', { force: true, fade: 0.1 });
      entity.setSpawnProtection(entity.spawnProtectUntil > now, entity.spawnProtectUntil - now, now);
      entity.updateHealthBar();
      resetBotState(entity, now);
    }
  }

  _respawnPlayer(now) {
    this._spawnEntity(this.player, now);
    this.audio.pickup();
    this.ui.hideDeath();
  }

  _respawnBot(bot, now) {
    this._spawnEntity(bot, now);
    resetBotState(bot, now);
  }

  _setFov(fov) {
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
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
      this._updatePlaying(dt, rawDt);
    }

    this._trackPerformance(rawDt, ms);
    this.renderer.render(this.scene, this.camera);
  }

  _updateMenu(dt) {
    this._updateMenuCamera();
    for (const bot of this.bots) {
      bot.robot.mixer.update(dt);
      bot.robot.updateFactionMarker(this.camera);
      bot.setSpawnProtection(false);
    }
    for (const p of this.pickups) {
      p.angle += dt * 1.4;
      p.mesh.rotation.y = p.angle;
      p.mesh.position.y = p.baseY + Math.sin(p.angle * 2) * 0.12;
    }
    this.effects.update(dt);
  }

  _updateCountdown(dt) {
    const remaining = this.countdownEnd - this.now;
    for (const bot of this.bots) bot.robot.mixer.update(dt);
    for (const p of this.pickups) {
      p.angle += dt * 1.4;
      p.mesh.rotation.y = p.angle;
      p.mesh.position.y = p.baseY + Math.sin(p.angle * 2) * 0.12;
    }
    this.effects.update(dt);

    for (const e of this.entities) {
      if (e.isPlayer) {
        this.camera.position.set(e.pos.x, e.pos.y + CONFIG.player.eyeHeight, e.pos.z);
        this.camera.rotation.set(0, e.yawView, 0, 'YXZ');
      } else {
        e.robot.root.position.copy(e.pos);
        e.robot.root.rotation.y = e.yaw;
      }
      if (!e.isPlayer && e.alive) e.robot.updateFactionMarker(this.camera);
      if (!e.isPlayer && !e.alive) e.robot.factionMarker.visible = false;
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

  _updatePlaying(dt, rawDt) {
    const now = this.now;

    // 1) timer
    this.matchTimer -= dt;
    const sec = Math.max(0, Math.ceil(this.matchTimer));
    if (sec !== this.lastTimerSec) {
      this.lastTimerSec = sec;
      this.ui.setTimer(this.matchTimer);
    }
    if (this.matchTimer <= 0) {
      this.matchTimer = 0;
      this.endMatch();
      return;
    }

    if (this.countdownHideAt && now >= this.countdownHideAt) {
      this.countdownHideAt = 0;
      this.ui.hideCountdown();
    }

    // 2) pemain
    this._updatePlayer(dt, now);
    if (this.state !== 'playing') return;

    // 3) bot FFA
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
      bot.setSpawnProtection(bot.alive && now < bot.spawnProtectUntil, bot.spawnProtectUntil - now, now);
      bot.robot.updateFactionMarker(this.camera);
      if (!bot.grounded && bot.pos.y > 0.08) {
        bot.robot.play('Jump', { loop: true, fade: 0.08 });
      } else if (moved > 0.004) {
        bot.robot.play('Running', { loop: true, fade: 0.16, timeScale: 1.2 });
      } else {
        bot.robot.play('Idle', { loop: true, fade: 0.16 });
      }
      bot.robot.mixer.update(dt);
    }
    if (this.state !== 'playing') return;

    // 4) pickup & efek
    this._updatePickups(dt, now);
    this.effects.update(dt);

    // 5) viewmodel
    this.viewmodel.update(dt, {
      lookDX: this._lastLookDX || 0,
      lookDY: this._lastLookDY || 0,
      moving: this.vel.lengthSq() > 1.5,
      grounded: this.player.grounded,
    });
    this._lastLookDX = 0;
    this._lastLookDY = 0;

    // 6) minimap 10 Hz
    if (now >= this.nextMinimapAt) {
      this.nextMinimapAt = now + 0.1;
      this.ui.drawMinimap(this.entities, this.pickups, this.player);
    }

    // 7) FPS meter
    if (this.settings.showFps || this.debugFps) {
      this._fpsAccum += rawDt;
      this._fpsFrames++;
      if (this._fpsAccum >= 0.5) {
        this.fps = this._fpsFrames / this._fpsAccum;
        this._fpsAccum = 0;
        this._fpsFrames = 0;
        const dpr = this.renderer.getPixelRatio();
        const calls = this.renderer.info.render.calls;
        this.ui.setFpsMeter(`${Math.round(this.fps)} FPS · ${dpr.toFixed(2)}x · ${calls} DC`);
      }
    }
  }

  _updatePlayer(dt, now) {
    const player = this.player;
    const cfg = CONFIG.player;

    // --- look (diproses langsung, tanpa smoothing) ---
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

    // --- mati: hitung respawn ---
    if (!player.alive) {
      this.input.consumeJump();
      this.input.consumeDash();
      this.input.firing = false;
      const remaining = player.respawnAt - now;
      const n = Math.max(0, Math.ceil(remaining));
      if (n !== this.lastRespawnShown) {
        this.lastRespawnShown = n;
        this.ui.updateRespawnCount(n);
      }
      if (remaining <= 0) this._respawnPlayer(now);
      return;
    }

    // --- regen HP (setelah jeda tanpa damage) ---
    if (player.hp < CONFIG.maxHealth && now - player.lastDamageAt >= CONFIG.regenDelay) {
      player.hp = Math.min(CONFIG.maxHealth, player.hp + CONFIG.regenRate * dt);
      this.ui.setHealth(player.hp);
    }

    // --- shield & overdrive kedaluwarsa ---
    if (player.shield > 0 && now >= player.shieldUntil) {
      player.shield = 0;
      player.shieldUntil = 0;
    }
    const overdriveActive = now < player.overdriveUntil;
    if (overdriveActive !== this._overdriveOn) {
      this._overdriveOn = overdriveActive;
      this.viewmodel.setOverdrive(overdriveActive);
    }

    // --- gerak ---
    const axes = this.input.getMoveAxes();
    const yaw = player.yawView;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const speed = cfg.speed;
    const moveX = rx * axes.x + fx * axes.y;
    const moveZ = rz * axes.x + fz * axes.y;
    const moving = Math.abs(axes.x) + Math.abs(axes.y) > 0.05;

    // dash
    if (this.input.consumeDash() && now >= player.dashReadyAt) {
      let dx = moveX;
      let dz = moveZ;
      const ml = Math.hypot(dx, dz);
      if (ml > 0.15) { dx /= ml; dz /= ml; } else { dx = fx; dz = fz; }
      player.dashDirX = dx;
      player.dashDirZ = dz;
      player.dashUntil = now + cfg.dashDuration;
      player.dashReadyAt = now + cfg.dashCooldown;
      this.audio.dash();
      this._buzz(14);
    }
    const dashing = now < player.dashUntil;

    if (dashing) {
      this.vel.x = player.dashDirX * cfg.dashSpeed;
      this.vel.y = player.dashDirZ * cfg.dashSpeed;
    } else {
      const desiredX = moveX * speed;
      const desiredZ = moveZ * speed;
      const k = 1 - Math.exp(-cfg.damping * dt);
      this.vel.x += (desiredX - this.vel.x) * k;
      this.vel.y += (desiredZ - this.vel.y) * k;
    }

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
      this._buzz(8);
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

    // kamera + FOV kick saat dash
    this.camKick += (0 - this.camKick) * Math.min(1, dt * 14);
    this._setFov(72 + (dashing ? 5 : 0) + (overdriveActive ? 1 : 0));
    this.camera.position.set(player.pos.x, player.pos.y + cfg.eyeHeight, player.pos.z);
    this.camera.rotation.set(player.pitchView + this.camKick, yaw, 0, 'YXZ');

    // --- tembak (tanpa ammo/reload; overdrive mempercepat) ---
    if (this.input.firing) {
      const rate = (CONFIG.weapon.fireRate / 1000) / (overdriveActive ? CONFIG.powerups.overdrive.fireRateMult : 1);
      if (now - player.lastShot >= rate) this._shootPlayer(now, moving);
    }

    // --- HUD realtime ---
    const sp = player.spawnProtectUntil - now;
    this.ui.setSpawnProtect(sp > 0 ? sp : null);
    const protectionActive = player.alive && sp > 0;
    document.body.classList.toggle('spawn-protected', protectionActive);
    this.ui.setDashCooldown(Math.max(0, player.dashReadyAt - now));
    const odRemain = Math.max(0, player.overdriveUntil - now);
    this.ui.setBuffs(odRemain > 0 ? odRemain : null, player.shield);

    // combo kedaluwarsa
    if (this.combo > 0 && now > this.comboUntil) {
      this.combo = 0;
    }
    this.ui.setCombo(this.combo, this.combo > 0 ? (this.comboUntil - now) / CONFIG.score.comboWindow : 0);
  }

  _shootPlayer(now, moving) {
    const player = this.player;
    const w = CONFIG.weapon;
    player.lastShot = now;
    this.shotsFired++;

    const yaw = player.yawView;
    const pitch = player.pitchView + this.camKick * 0.5;
    const cp = Math.cos(pitch);
    _dir.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);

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
    this._buzz(7);
    this.ui.pulseCrosshair();

    this.resolveShot(player, _origin, _dir, w.damage, now, { playerShot: true });
  }

  // -------------------------------------------------------------------------
  // Hitscan terpadu (pemain & bot)
  // -------------------------------------------------------------------------
  resolveShot(attacker, origin, dir, damage, now, opts = {}) {
    const maxDist = CONFIG.weapon.range;
    const wallDist = this.world.raycastWalls(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, maxDist);
    let bestT = Number.isFinite(wallDist) ? wallDist : maxDist;
    let bestTarget = null;
    let bestHead = false;
    let wallHit = Number.isFinite(wallDist);

    for (const e of this.entities) {
      if (e === attacker || e.ffaId === attacker.ffaId || !e.alive) continue;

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
    const tracerColor = opts.botShot ? 0xff6bb5 : 0x67e8f9;
    this.effects.spawnTracer(origin, _hit, tracerColor);

    if (bestTarget) {
      if (now < bestTarget.spawnProtectUntil) {
        this.effects.spawnImpact(_hit, 0x93c5fd);
        return { hit: false, blocked: true };
      }
      const amount = bestHead ? damage * CONFIG.weapon.headshotMultiplier : damage;
      this.effects.spawnImpact(_hit, bestHead ? 0xffd166 : 0xff8ad8);
      const res = this._applyDamage(bestTarget, amount, attacker, bestHead, now);

      if (attacker.isPlayer) {
        if (!res.blocked) this.shotsHit++;
        if (res.killed) {
          // feedback kill & skor ditangani di _killEntity
        } else if (!res.blocked) {
          this.audio.hit(bestHead);
          this.ui.showHitmarker(bestHead ? 'head' : '');
          if (bestHead) {
            this.ui.showPopup('HEADSHOT', 'head');
            this._buzz(20);
          }
        }
      }
      return { hit: true, killed: !!res.killed, blocked: !!res.blocked };
    }
    if (wallHit) this.effects.spawnImpact(_hit, 0xfde68a);
    return { hit: false };
  }

  _applyDamage(target, amount, attacker, headshot, now) {
    if (!target.alive) return { killed: false };
    if (now < target.spawnProtectUntil) return { blocked: true, killed: false };

    let remaining = amount;
    target.lastDamageAt = now;

    // perisai pemain menyerap damage lebih dulu
    if (target.isPlayer && target.shield > 0 && now < target.shieldUntil) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
      if (target.shield <= 0) {
        target.shield = 0;
        target.shieldUntil = 0;
      }
      this.ui.flashDamage();
      this.audio.hurt();
      this._buzz(22);
      this._showAttackerArrow(target, attacker);
      if (remaining <= 0) {
        this.ui.setBuffs(Math.max(0, target.overdriveUntil - now) || null, 0);
        return { killed: false, absorbed: true };
      }
      this.ui.setBuffs(now < target.overdriveUntil ? target.overdriveUntil - now : null, target.shield);
    }

    target.hp = Math.max(0, target.hp - remaining);
    if (attacker && attacker !== target) target.recentAttackers.set(attacker, now);

    if (target.isPlayer) {
      this.ui.setHealth(target.hp, CONFIG.maxHealth);
      this.ui.flashDamage();
      this.audio.hurt();
      this._buzz(34);
      this._showAttackerArrow(target, attacker);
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

  _showAttackerArrow(target, attacker) {
    if (!attacker) return;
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

  _killEntity(victim, attacker, headshot, now) {
    victim.alive = false;
    victim.hp = 0;
    victim.deaths++;

    // Mode TIM: hitung kill untuk tim penyerang.
    if (this.matchMode === 'team' && attacker && attacker !== victim && attacker.team !== victim.team) {
      this.teamKills[attacker.team] = (this.teamKills[attacker.team] || 0) + 1;
      this.ui.setTeamScore(this.teamKills.blue, this.teamKills.red);
    }

    if (victim.isPlayer) {
      this.input.firing = false;
      this.combo = 0;
      this.comboUntil = 0;
      this.ui.setCombo(0, 0);
      this.ui.setBuffs(null, 0);
      this.ui.setSpawnProtect(null);
      document.body.classList.remove('spawn-protected');
      this.ui.setDashCooldown(0);
      this.viewmodel.setOverdrive(false);
      this._overdriveOn = false;
      this.viewmodel.setVisible(false);
      this.ui.showDeath(CONFIG.respawnTime);
      this.audio.death();
      this._buzz([50, 40, 80]);
      this.lastRespawnShown = Math.ceil(CONFIG.respawnTime);
      victim.respawnAt = now + CONFIG.respawnTime;
      this._setFov(72);
    } else {
      victim.setSpawnProtection(false);
      victim.robot.factionMarker.visible = false;
      victim.robot.play('Death', { loop: false, clamp: true, fade: 0.1, force: true });
      if (victim.hpSprite) victim.hpSprite.visible = false;
      victim.respawnAt = now + CONFIG.botRespawnTime;
      if (victim.ai) {
        victim.ai.target = null;
        victim.ai.hasLOS = false;
        victim.ai.path = [];
      }
    }

    if (attacker && attacker !== victim) {
      attacker.kills++;
      if (attacker.isPlayer) {
        const scoreCfg = CONFIG.score;
        const continuing = now <= this.comboUntil;
        this.combo = continuing ? Math.min(scoreCfg.maxCombo, this.combo + 1) : 1;
        this.comboUntil = now + scoreCfg.comboWindow;
        this.bestCombo = Math.max(this.bestCombo, this.combo);

        const base = scoreCfg.kill + (headshot ? scoreCfg.headshotBonus : 0);
        const gained = base * this.combo;
        this.score += gained;
        this.ui.setScore(this.score);
        this.ui.setKDA(attacker.kills, attacker.deaths);

        const multi = (now - this.lastKillAt) <= scoreCfg.multiKillWindow;
        this.lastKillAt = now;

        this.audio.kill();
        if (this.combo >= 2) this.audio.combo(this.combo);
        this._buzz(this.combo >= 2 ? [20, 14, 26, 14, 34] : [18, 14, 30]);

        let text = headshot ? 'HEADSHOT' : 'KILL';
        let kind = headshot ? 'head' : 'kill';
        if (multi && this.combo >= 3) { text = 'RAMPAGE!'; kind = 'combo'; }
        else if (multi) { text = 'DOUBLE KILL'; kind = 'combo'; }
        const sub = `+${gained}${this.combo >= 2 ? '  ×' + this.combo : ''}`;
        this.ui.showHitmarker(headshot ? 'head' : 'kill');
        this.ui.showPopup(text, kind, sub);
      }
    }
    victim.recentAttackers.clear();

    this.ui.setKDA(this.player.kills, this.player.deaths);
    this.ui.addKillfeed(attacker || null, victim, {
      headshot,
      me: victim.isPlayer || (attacker && attacker.isPlayer),
    });
  }

  // -------------------------------------------------------------------------
  // Power-up pickups
  // -------------------------------------------------------------------------
  _updatePickups(dt, now) {
    const pcfg = CONFIG.powerups;
    for (const p of this.pickups) {
      if (!p.active) {
        if (now >= p.respawnAt) {
          p.active = true;
          p.mesh.visible = true;
        }
        continue;
      }
      p.angle += dt * 1.5;
      p.mesh.rotation.y = p.angle;
      p.mesh.position.y = p.baseY + Math.sin(p.angle * 2) * 0.14;

      // pemain bisa mengambil semua jenis power-up
      const pl = this.player;
      if (pl.alive) {
        const dx = pl.pos.x - p.x;
        const dz = pl.pos.z - p.z;
        if (dx * dx + dz * dz <= 1.7 * 1.7) {
          let taken = false;
          if (p.type === 'medkit') {
            if (pl.hp < CONFIG.maxHealth) {
              pl.hp = Math.min(CONFIG.maxHealth, pl.hp + pcfg.medkit.heal);
              this.ui.setHealth(pl.hp);
              this.ui.showPopup(`+${pcfg.medkit.heal} HP`, 'heal');
              this.audio.pickup();
              this._buzz(20);
              taken = true;
            }
          } else if (p.type === 'overdrive') {
            pl.overdriveUntil = now + pcfg.overdrive.duration;
            this.viewmodel.setOverdrive(true);
            this._overdriveOn = true;
            this.ui.showPopup('OVERDRIVE!', 'head');
            this.audio.overdrive();
            this._buzz([15, 15, 30]);
            taken = true;
          } else if (p.type === 'shield') {
            pl.shield = pcfg.shield.amount;
            pl.shieldUntil = now + pcfg.shield.duration;
            this.ui.showPopup('SHIELD +50', 'power');
            this.audio.shieldUp();
            this._buzz(20);
            taken = true;
          }
          if (taken) {
            p.active = false;
            p.mesh.visible = false;
            p.respawnAt = now + (pcfg[p.type]?.respawn || 12);
            continue;
          }
        }
      }

      // bot hanya mengambil medkit saat HP rendah
      if (p.type === 'medkit') {
        for (const e of this.entities) {
          if (e.isPlayer || !e.alive || e.hp >= CONFIG.maxHealth || e.hp > 70) continue;
          const dx = e.pos.x - p.x;
          const dz = e.pos.z - p.z;
          if (dx * dx + dz * dz <= 1.7 * 1.7) {
            e.hp = Math.min(CONFIG.maxHealth, e.hp + pcfg.medkit.heal);
            e.updateHealthBar();
            p.active = false;
            p.mesh.visible = false;
            p.respawnAt = now + pcfg.medkit.respawn;
            break;
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Akhir match
  // -------------------------------------------------------------------------
  endMatch() {
    if (this.state === 'ended') return;
    this.state = 'ended';
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    this.input.firing = false;
    this.viewmodel.setVisible(false);
    this.ui.setSpawnProtect(this.player.alive && this.player.spawnProtectUntil > nowSec()
      ? this.player.spawnProtectUntil - nowSec()
      : null);
    document.body.classList.remove('spawn-protected');
    this.ui.hideCountdown();
    this.ui.hideDeath();
    this.ui.setFpsMeter(null);
    this.effects.clear();

    const scoreCfg = CONFIG.score;
    const isTeam = this.matchMode === 'team';
    let rank = 'D';
    if (isTeam) {
      const margin = this.teamKills.blue - this.teamKills.red;
      for (const r of scoreCfg.teamRanks) {
        if (margin >= r.min) { rank = r.rank; break; }
      }
    } else {
      for (const r of scoreCfg.ranks) {
        if (this.score >= r.min) { rank = r.rank; break; }
      }
    }
    const accuracy = this.shotsFired > 0 ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100)) : 0;
    const timeUsed = this.matchDuration - Math.max(0, this.matchTimer);

    // FFA memakai skor combo; TIM memakai skor kill tim + bonus kemenangan.
    const totalScore = isTeam
      ? this.score + (this.teamKills.blue > this.teamKills.red ? scoreCfg.teamWinBonus : 0)
      : this.score;

    const { stats, isNewBest } = storage.saveLastMatch({
      score: totalScore,
      rank,
      kills: this.player.kills,
      deaths: this.player.deaths,
      bestCombo: this.bestCombo,
      accuracy,
      mode: this.matchMode,
      date: Date.now(),
    });
    this.ui.updateBestStats(stats);

    this.ui.setState('ended');
    this.ui.setScreen('results');
    this.ui.showResults({
      rank,
      score: totalScore,
      isNewBest,
      kills: this.player.kills,
      deaths: this.player.deaths,
      bestCombo: this.bestCombo,
      accuracy,
      timeText: formatTime(timeUsed),
      bestScore: stats.bestScore || totalScore,
      mode: this.matchMode,
      teamBlue: this.teamKills.blue,
      teamRed: this.teamKills.red,
    });

    if (isNewBest && totalScore > 0) this.audio.newBest();
    else if (totalScore > 0) this.audio.victory();
    else this.audio.ui();
  }

  // -------------------------------------------------------------------------
  // Settings, resize, performa
  // -------------------------------------------------------------------------
  onSettingsChanged() {
    this._applyRendererSize();
    if (!(this.settings.showFps || this.debugFps)) this.ui.setFpsMeter(null);
  }

  _qualityCap() {
    const dpr = window.devicePixelRatio || 1;
    const q = this.settings.quality || 'auto';
    if (q === 'high') return Math.min(dpr, 1.75);
    if (q === 'low') return Math.min(dpr, 1) * 0.75;
    return Math.min(dpr, 1.0) * this.pixelScale;
  }

  _applyRendererSize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ratio = Math.max(0.55, this._qualityCap());
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  resize() {
    this._applyRendererSize();
  }

  _trackPerformance(rawDt, ms) {
    if (this.state !== 'playing') {
      this.perfTime = 0;
      this.perfFrames = 0;
      return;
    }
    this.perfTime += rawDt;
    this.perfFrames++;
    if (this.perfTime < 0.8) return;
    const fps = this.perfFrames / this.perfTime;
    this.perfTime = 0;
    this.perfFrames = 0;

    if (this.settings.quality !== 'auto') return;
    if (ms < this.perfCooldown) return;

    if (fps < 46 && this.pixelScale > 0.58) {
      this.pixelScale = Math.max(0.58, this.pixelScale - 0.14);
      this.perfCooldown = ms + 1100;
      this._applyRendererSize();
    } else if (fps > 57 && this.pixelScale < 1) {
      this.pixelScale = Math.min(1, this.pixelScale + 0.05);
      this.perfCooldown = ms + 2600;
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
