import * as THREE from 'three';
import { CONFIG } from '../core/config.js';

// ============================================================================
// Bot AI (FFA): FOV + line-of-sight + reaction time + A* + strafing.
// Semua combatant dengan ffaId berbeda adalah musuh (termasuk sesama bot).
// ============================================================================

const _eye = new THREE.Vector3();
const _tEye = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _tmp = new THREE.Vector3();

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

function rand(a, b) { return a + Math.random() * (b - a); }

function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createBotState(bot) {
  bot.ai = {
    state: 'PATROL',
    target: null,
    hasLOS: false,
    lastSeenPos: new THREE.Vector3(),
    lastSeenAt: -99,
    reactionUntil: 0,
    nextShotAt: 0,
    nextThinkAt: 0,
    path: [],
    pathIndex: 0,
    goalMode: 'patrol',
    goal: new THREE.Vector3(),
    repathAt: 0,
    strafeDir: 0,
    strafeUntil: 0,
    pickup: null,
    lastPos: new THREE.Vector3(),
    stuckAt: 0,
    stuckCount: 0,
  };
}

export function resetBotState(bot, now) {
  if (!bot.ai) createBotState(bot);
  const ai = bot.ai;
  ai.state = 'PATROL';
  ai.target = null;
  ai.hasLOS = false;
  ai.lastSeenAt = -99;
  ai.reactionUntil = 0;
  ai.nextShotAt = now + rand(0.4, 1.2);
  ai.nextThinkAt = now + Math.random() * 0.15;
  ai.path = [];
  ai.pathIndex = 0;
  ai.goalMode = '';
  ai.repathAt = 0;
  ai.strafeDir = 0;
  ai.strafeUntil = 0;
  ai.pickup = null;
  ai.stuckAt = now + 1.5;
  ai.stuckCount = 0;
  ai.lastPos.set(bot.pos.x, 0, bot.pos.z);
}

export function alertBot(bot, attacker, now, difficulty) {
  if (!bot.ai || !attacker) return;
  const ai = bot.ai;
  ai.lastSeenPos.copy(attacker.pos);
  ai.lastSeenAt = now;
  if (!ai.target || !ai.target.alive) {
    ai.target = attacker;
    ai.reactionUntil = Math.min(ai.reactionUntil || Infinity, now + difficulty.reaction * 0.6);
  }
}

function hasLineOfSight(world, bot, target) {
  bot.eyePosition(_eye);
  const tx = target.pos.x;
  const ty = target.pos.y + CONFIG.bodySphere.y;
  const tz = target.pos.z;
  _dir.set(tx - _eye.x, ty - _eye.y, tz - _eye.z);
  const dist = _dir.length();
  if (dist < 0.001) return true;
  _dir.divideScalar(dist);
  const wall = world.raycastWalls(_eye.x, _eye.y, _eye.z, _dir.x, _dir.y, _dir.z, dist);
  return wall >= dist - 0.35;
}

/** Cek apakah target terlihat (FOV + LOS). */
function canSee(world, bot, target, diff) {
  if (!target.alive) return false;
  const dx = target.pos.x - bot.pos.x;
  const dz = target.pos.z - bot.pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist > diff.viewDistance) return false;
  if (dist > 8) {
    const fx = Math.sin(bot.yaw);
    const fz = Math.cos(bot.yaw);
    const dot = (dx * fx + dz * fz) / (dist || 1);
    if (dot < Math.cos(CONFIG.bot.fov / 2)) return false;
  }
  return hasLineOfSight(world, bot, target);
}

function tryMove(world, bot, vx, vz, dt) {
  const r = bot.radius;
  let moved = false;
  const nx = bot.pos.x + vx * dt;
  if (!world.isBlocked(nx, bot.pos.z, r)) { bot.pos.x = nx; moved = true; }
  const nz = bot.pos.z + vz * dt;
  if (!world.isBlocked(bot.pos.x, nz, r)) { bot.pos.z = nz; moved = true; }
  return moved;
}

function setMovementGoal(ctx, bot, ai, gx, gz, mode, now, force = false) {
  if (!force && ai.goalMode === mode && Math.abs(ai.goal.x - gx) < 1.6 && Math.abs(ai.goal.z - gz) < 1.6 && now < ai.repathAt) {
    return;
  }
  ai.goalMode = mode;
  ai.goal.set(gx, 0, gz);
  ai.path = ctx.nav.findPath(bot.pos.x, bot.pos.z, gx, gz);
  ai.pathIndex = 0;
  ai.repathAt = now + rand(0.75, 1.15);
}

function updateVision(ctx, bot, ai, diff, now) {
  let best = null;
  let bestScore = Infinity;
  const entities = ctx.entities;
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (e.ffaId === bot.ffaId || !e.alive) continue;
    if (now < e.spawnProtectUntil) continue; // jangan buang peluru ke target yang kebal
    const dx = e.pos.x - bot.pos.x;
    const dz = e.pos.z - bot.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > diff.viewDistance) continue;
    if (!canSee(ctx.world, bot, e, diff)) continue;
    // Prioritaskan musuh terdekat; beri bonus kecil untuk target saat ini.
    const score = d - (e === ai.target ? 4 : 0);
    if (score < bestScore) { bestScore = score; best = e; }
  }

  if (best) {
    if (best !== ai.target || !ai.hasLOS) {
      // Target baru / baru terlihat → butuh reaction time.
      const base = ai.target === best && now - ai.lastSeenAt < 0.6 ? 0.12 : diff.reaction;
      ai.reactionUntil = now + base * rand(0.8, 1.2);
    }
    ai.target = best;
    ai.hasLOS = true;
    ai.lastSeenPos.copy(best.pos);
    ai.lastSeenAt = now;
  } else {
    ai.hasLOS = false;
    if (ai.target && (!ai.target.alive || now - ai.lastSeenAt > 2.4)) {
      ai.target = null;
    }
  }
}

function moveAlongPath(ctx, bot, ai, now, speedMul = 1) {
  if (!ai.path || ai.pathIndex >= ai.path.length) return false;
  const point = ai.path[ai.pathIndex];
  const dx = point.x - bot.pos.x;
  const dz = point.z - bot.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.55) {
    ai.pathIndex++;
    return ai.pathIndex < ai.path.length;
  }
  const speed = CONFIG.bot.speed * speedMul;
  let vx = (dx / d) * speed;
  let vz = (dz / d) * speed;

  // Pemisahan sederhana dari bot lain agar tidak menumpuk.
  const sep = separation(ctx, bot);
  vx += sep.x;
  vz += sep.z;

  const moved = tryMove(ctx.world, bot, vx, vz, ctx.dt);
  const wantYaw = Math.atan2(dx, dz);
  bot.yaw += angleDiff(bot.yaw, wantYaw) * Math.min(1, ctx.dt * 9);
  return moved;
}

function separation(ctx, bot) {
  let sx = 0;
  let sz = 0;
  const entities = ctx.entities;
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (e === bot || e.isPlayer || !e.alive) continue;
    const dx = bot.pos.x - e.pos.x;
    const dz = bot.pos.z - e.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 0.0001 && d2 < 3.24) {
      const d = Math.sqrt(d2);
      const push = (1.8 - d) * 3.2;
      sx += (dx / d) * push;
      sz += (dz / d) * push;
    }
  }
  return { x: sx, z: sz };
}

function findPickup(ctx, bot) {
  let best = null;
  let bestD = Infinity;
  for (const p of ctx.pickups) {
    if (!p.active || p.type !== 'medkit') continue;
    const d = Math.hypot(p.x - bot.pos.x, p.z - bot.pos.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function updateCombat(ctx, bot, ai, diff, now) {
  const target = ai.target;
  if (!target) return;

  const dx = target.pos.x - bot.pos.x;
  const dz = target.pos.z - bot.pos.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const dirX = dx / dist;
  const dirZ = dz / dist;

  // Hadap ke target (halus)
  const wantYaw = Math.atan2(dirX, dirZ);
  bot.yaw += angleDiff(bot.yaw, wantYaw) * Math.min(1, ctx.dt * 10);

  // Jaga jarak + strafe
  let radial = 0;
  if (dist > 24) radial = 1;
  else if (dist < 8) radial = -0.9;
  else if (dist > 16) radial = 0.35;

  if (now > ai.strafeUntil) {
    const r = Math.random();
    if (r < 0.5) ai.strafeDir = Math.random() < 0.5 ? -1 : 1;
    else if (r < 0.8) ai.strafeDir = 0;
    else ai.strafeDir = -(ai.strafeDir || 1);
    ai.strafeUntil = now + rand(0.7, 1.7);
  }

  const perpX = -dirZ;
  const perpZ = dirX;
  let vx = dirX * radial + perpX * ai.strafeDir * 0.85;
  let vz = dirZ * radial + perpZ * ai.strafeDir * 0.85;
  const len = Math.hypot(vx, vz);
  if (len > 1) { vx /= len; vz /= len; }

  // Jangan menembak ke tembok: cukup bergerak memutar bila terhalang.
  const speed = CONFIG.bot.speed * 0.78;
  const sep = separation(ctx, bot);
  const moved = tryMove(ctx.world, bot, vx * speed + sep.x, vz * speed + sep.z, ctx.dt);
  if (!moved) {
    ai.strafeDir = -ai.strafeDir || 1;
    ai.strafeUntil = now + rand(0.4, 0.9);
  }

  // Lompat sesekali saat duel (mempersulit bidikan pemain)
  if (bot.grounded && now > ai.strafeUntil - 0.25 && Math.random() < diff.strafeChance * 0.012) {
    bot.vy = CONFIG.player.jumpSpeed * 0.72;
    bot.grounded = false;
  }

  // Menembak
  if (ai.hasLOS && now >= ai.reactionUntil && now >= ai.nextShotAt) {
    bot.eyePosition(_eye);
    const aimHead = Math.random() < diff.headAim;
    const ty = target.pos.y + (aimHead ? CONFIG.headSphere.y : CONFIG.bodySphere.y);
    _aim.set(target.pos.x, ty, target.pos.z);
    _dir.copy(_aim).sub(_eye);
    const d = _dir.length();
    _dir.divideScalar(d);

    // Spread acak (radian) — makin sulit, makin kecil.
    const s = diff.spread;
    _dir.x += (Math.random() - 0.5) * 2 * s;
    _dir.y += (Math.random() - 0.5) * 2 * s * 0.6;
    _dir.z += (Math.random() - 0.5) * 2 * s;
    _dir.normalize();

    ctx.fire(bot, _eye, _dir, CONFIG.weapon.damage * diff.damageMult, now, { botShot: true });
    ai.nextShotAt = now + (diff.shotGap / 1000) * rand(0.82, 1.25);
  }
}

export function updateBotAI(ctx, bot, now) {
  if (!bot.alive) return;
  if (!bot.ai) createBotState(bot);
  const ai = bot.ai;
  const diff = ctx.difficulty;
  const dt = ctx.dt;

  // 1) Persepsi berkala (tidak tiap frame)
  if (now >= ai.nextThinkAt) {
    ai.nextThinkAt = now + rand(0.1, 0.17);
    updateVision(ctx, bot, ai, diff, now);
  }

  // 2) Tentukan mode
  if (ai.target && ai.hasLOS) {
    ai.state = 'COMBAT';
  } else if (ai.target && now - ai.lastSeenAt < 2.4) {
    ai.state = 'SEARCH';
  } else if (bot.hp <= 55) {
    const p = findPickup(ctx, bot);
    ai.state = p ? 'HEAL' : 'PATROL';
    ai.target = ai.target && ai.target.alive ? ai.target : null;
  } else {
    ai.state = 'PATROL';
  }

  // 3) Aksi berdasarkan state
  if (ai.state === 'COMBAT') {
    updateCombat(ctx, bot, ai, diff, now);
  } else if (ai.state === 'SEARCH') {
    setMovementGoal(ctx, bot, ai, ai.lastSeenPos.x, ai.lastSeenPos.z, 'search', now);
    const moving = moveAlongPath(ctx, bot, ai, now, 0.95);
    if (!moving) {
      ai.lastSeenAt = -99;
      ai.target = null;
    }
    bot.pitch *= 0.9;
  } else if (ai.state === 'HEAL') {
    let best = null;
    let bestD = Infinity;
    for (const p of ctx.pickups) {
      if (!p.active || p.type !== 'medkit') continue;
      const d = Math.hypot(p.x - bot.pos.x, p.z - bot.pos.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      ai.pickup = best;
      setMovementGoal(ctx, bot, ai, best.x, best.z, 'heal', now);
      moveAlongPath(ctx, bot, ai, now, 1.05);
    } else {
      ai.state = 'PATROL';
    }
    bot.pitch *= 0.9;
  } else {
    // PATROL
    if (ai.goalMode !== 'patrol' || !ai.path.length || ai.pathIndex >= ai.path.length || now > ai.repathAt + 2.5) {
      const p = ctx.nav.randomFreePoint();
      setMovementGoal(ctx, bot, ai, p.x, p.z, 'patrol', now, true);
    }
    moveAlongPath(ctx, bot, ai, now, 0.9);
    bot.pitch *= 0.9;
  }

  // 4) Gravitasi sederhana (untuk lompatan dodge)
  if (!bot.grounded) {
    bot.vy -= CONFIG.player.gravity * dt;
    bot.pos.y += bot.vy * dt;
    if (bot.pos.y <= 0) { bot.pos.y = 0; bot.vy = 0; bot.grounded = true; }
  }

  // 5) Deteksi nyangkut
  if (now > ai.stuckAt) {
    const moved = Math.hypot(bot.pos.x - ai.lastPos.x, bot.pos.z - ai.lastPos.z);
    if (moved < 0.35 && ai.state !== 'COMBAT') {
      ai.stuckCount++;
      ai.path = [];
      ai.goalMode = '';
      ai.repathAt = 0;
      if (ai.stuckCount >= 2) {
        ai.stuckCount = 0;
        const p = ctx.nav.randomFreePoint();
        setMovementGoal(ctx, bot, ai, p.x, p.z, ai.state === 'HEAL' ? 'heal' : 'patrol', now, true);
      }
    } else {
      ai.stuckCount = 0;
    }
    ai.lastPos.set(bot.pos.x, 0, bot.pos.z);
    ai.stuckAt = now + 1.4;
  }
}
