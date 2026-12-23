import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP, wallColor, wallTopColor } from './mapData.js';

// ============================================================================
// World: membangun arena 3D dari data MAP + collision & raycast matematis.
// ============================================================================

export class World {
  constructor(scene) {
    this.scene = scene;
    this.walls = MAP.walls;
    this.colliders = [];
    this.group = new THREE.Group();
    scene.add(this.group);

    this._buildLights();
    this._buildFloor();
    this._buildBasePads();
    this._buildWalls();
  }

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.35);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4e0, 2.1);
    sun.position.set(35, 60, 25);
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x60a5fa, 0.75);
    rim.position.set(-30, 25, -40);
    this.scene.add(rim);
  }

  _buildFloor() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1a2438';
    ctx.fillRect(0, 0, 512, 512);

    // grid halus
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath(); ctx.moveTo(i + 0.5, 0); ctx.lineTo(i + 0.5, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i + 0.5); ctx.lineTo(512, i + 0.5); ctx.stroke();
    }
    // garis besar
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    // aksen tengah
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(0, 248, 512, 16);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.08)';
    ctx.fillRect(256 - 8, 0, 16, 512);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(104, 80),
      new THREE.MeshLambertMaterial({ map: tex, color: 0xffffff })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    this.group.add(floor);
  }

  _buildBasePads() {
    for (const team of ['blue', 'red']) {
      const pad = MAP.basePads[team];
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 80;
      const ctx = c.getContext('2d');
      const hex = '#' + pad.color.toString(16).padStart(6, '0');
      const grad = ctx.createLinearGradient(0, 0, 256, 0);
      grad.addColorStop(0, hex + '14');
      grad.addColorStop(0.5, hex + '38');
      grad.addColorStop(1, hex + '14');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 80);
      ctx.strokeStyle = hex + 'cc';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, 250, 74);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = hex;
      for (let x = -80; x < 300; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x + 20, 0); ctx.lineTo(x + 44, 80); ctx.lineTo(x + 24, 80); ctx.closePath();
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(pad.w, pad.d),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pad.x, 0.02, pad.z);
      this.group.add(mesh);
    }
  }

  _buildWalls() {
    // Geometri tembok digabung per jenis (merge) → ~12 draw call, bukan ~60.
    const capH = 0.09;
    const byKind = new Map();

    for (const wall of this.walls) {
      if (!byKind.has(wall.kind)) byKind.set(wall.kind, { bodies: [], caps: [] });
      const entry = byKind.get(wall.kind);

      const body = new THREE.BoxGeometry(wall.w, wall.h, wall.d);
      body.translate(wall.x, wall.h / 2, wall.z);
      entry.bodies.push(body);

      const cap = new THREE.BoxGeometry(wall.w, capH, wall.d);
      cap.translate(wall.x, wall.h + capH / 2, wall.z);
      entry.caps.push(cap);

      this.colliders.push({
        minX: wall.x - wall.w / 2,
        maxX: wall.x + wall.w / 2,
        minZ: wall.z - wall.d / 2,
        maxZ: wall.z + wall.d / 2,
        h: wall.h + capH,
        kind: wall.kind,
      });
    }

    for (const [kind, entry] of byKind) {
      const bodyGeo = mergeGeometries(entry.bodies, false);
      const bodyMesh = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color: wallColor(kind) }));
      this.group.add(bodyMesh);
      entry.bodies.forEach((g) => g.dispose());

      const capGeo = mergeGeometries(entry.caps, false);
      const capMesh = new THREE.Mesh(capGeo, new THREE.MeshLambertMaterial({ color: wallTopColor(kind) }));
      this.group.add(capMesh);
      entry.caps.forEach((g) => g.dispose());
    }
  }

  // ---------------------------------------------------------------------------
  // Collision & raycast
  // ---------------------------------------------------------------------------

  /** Apakah posisi (x,z) dengan radius r menabrak tembok / keluar arena? */
  isBlocked(x, z, r = 0) {
    const b = MAP.bounds;
    if (x < b.minX + r || x > b.maxX - r || z < b.minZ + r || z > b.maxZ - r) return true;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
    }
    return false;
  }

  clampToBounds(pos, r = 0) {
    const b = MAP.bounds;
    pos.x = Math.max(b.minX + r, Math.min(b.maxX - r, pos.x));
    pos.z = Math.max(b.minZ + r, Math.min(b.maxZ - r, pos.z));
  }

  /**
   * Ray vs seluruh AABB tembok (termasuk tinggi).
   * @returns {number} jarak tembok terdekat, atau Infinity bila tidak kena.
   */
  raycastWalls(ox, oy, oz, dx, dy, dz, maxDist = 120) {
    let best = Infinity;
    const colliders = this.colliders;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      let tmin = 0;
      let tmax = Math.min(maxDist, best);

      // X
      if (Math.abs(dx) < 1e-8) {
        if (ox < c.minX || ox > c.maxX) continue;
      } else {
        let t1 = (c.minX - ox) / dx;
        let t2 = (c.maxX - ox) / dx;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) continue;
      }
      // Y (lantai 0 .. tinggi tembok)
      if (Math.abs(dy) < 1e-8) {
        if (oy < 0 || oy > c.h) continue;
      } else {
        let t1 = (0 - oy) / dy;
        let t2 = (c.h - oy) / dy;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) continue;
      }
      // Z
      if (Math.abs(dz) < 1e-8) {
        if (oz < c.minZ || oz > c.maxZ) continue;
      } else {
        let t1 = (c.minZ - oz) / dz;
        let t2 = (c.maxZ - oz) / dz;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) continue;
      }

      if (tmin > 0.0001 && tmin < best) best = tmin;
    }
    return best;
  }

  // ---------------------------------------------------------------------------
  // Minimap statis (dirender sekali ke offscreen canvas)
  // ---------------------------------------------------------------------------
  buildMinimapBase(width, height) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    const pad = 4;
    const sx = (width - pad * 2) / (MAP.halfW * 2);
    const sy = (height - pad * 2) / (MAP.halfD * 2);
    const s = Math.min(sx, sy);
    const offX = (width - MAP.halfW * 2 * s) / 2;
    const offY = (height - MAP.halfD * 2 * s) / 2;
    this._minimapTransform = { s, offX, offY };

    ctx.fillStyle = 'rgba(10, 18, 32, 0.85)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.65)';
    ctx.fillRect(offX, offY, MAP.halfW * 2 * s, MAP.halfD * 2 * s);

    // base pads
    for (const team of ['blue', 'red']) {
      const p = MAP.basePads[team];
      ctx.fillStyle = team === 'blue' ? 'rgba(56, 189, 248, 0.28)' : 'rgba(251, 113, 133, 0.28)';
      ctx.fillRect(
        offX + (p.x - p.w / 2 + MAP.halfW) * s,
        offY + (p.z - p.d / 2 + MAP.halfD) * s,
        p.w * s,
        p.d * s
      );
    }

    for (const w of this.walls) {
      if (w.kind === 'boundary') continue;
      const colors = {
        cover: '#64748b',
        crate: '#94a3b8',
        'base-blue': '#38bdf8',
        'base-red': '#fb7185',
      };
      ctx.fillStyle = colors[w.kind] || '#64748b';
      ctx.fillRect(
        offX + (w.x - w.w / 2 + MAP.halfW) * s,
        offY + (w.z - w.d / 2 + MAP.halfD) * s,
        Math.max(1, w.w * s),
        Math.max(1, w.d * s)
      );
    }
    return c;
  }

  /** Transformasi koordinat dunia → piksel minimap. */
  minimapPoint(x, z) {
    const t = this._minimapTransform;
    return { x: t.offX + (x + MAP.halfW) * t.s, y: t.offY + (z + MAP.halfD) * t.s };
  }
}
