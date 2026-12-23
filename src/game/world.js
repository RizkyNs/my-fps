import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP, wallColor, wallTopColor } from './mapData.js';

// ============================================================================
// World: arena retro arcade (neon grid) + collision & raycast matematis.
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
    this._buildWalls();
  }

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0xc4b5fd, 0x1e1b4b, 1.65);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe4fb, 2.0);
    sun.position.set(18, 36, 22);
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x22d3ee, 0.85);
    rim.position.set(-25, 14, -20);
    this.scene.add(rim);
  }

  _buildFloor() {
    const W = 768;
    const H = 544;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    // dasar ungu gelap
    const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.65);
    bg.addColorStop(0, '#2a1257');
    bg.addColorStop(0.55, '#1a0b3b');
    bg.addColorStop(1, '#0e0624');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // peta unit dunia → piksel (interior 68×48)
    const sx = W / 68;
    const sz = H / 48;
    const px = (x) => (x + 34) * sx;
    const pz = (z) => (z + 24) * sz;

    // grid minor tiap 2 unit
    ctx.lineWidth = 1;
    for (let x = -34; x <= 34; x += 2) {
      const major = x % 8 === 0;
      ctx.strokeStyle = major ? 'rgba(34, 211, 238, 0.42)' : 'rgba(139, 92, 246, 0.26)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(px(x), 0); ctx.lineTo(px(x), H); ctx.stroke();
    }
    for (let z = -24; z <= 24; z += 2) {
      const major = z % 8 === 0;
      ctx.strokeStyle = major ? 'rgba(34, 211, 238, 0.42)' : 'rgba(139, 92, 246, 0.26)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(0, pz(z)); ctx.lineTo(W, pz(z)); ctx.stroke();
    }

    // cincin neon tengah (magenta)
    const cx = W / 2;
    const cy = H / 2;
    for (const [r, alpha, lw] of [[118, 0.18, 18], [118, 0.85, 4], [74, 0.55, 2]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(244, 114, 182, ${alpha})`;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    // garis diagonal aksen sudut
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
    ctx.lineWidth = 3;
    for (const [x1, z1, x2, z2] of [[-34, -24, -20, -24], [34, 24, 20, 24], [-34, 24, -20, 24], [34, -24, 20, -24]]) {
      ctx.beginPath(); ctx.moveTo(px(x1), pz(z1)); ctx.lineTo(px(x2), pz(z2)); ctx.stroke();
    }

    // bingkai neon tipis di batas interior
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
    ctx.lineWidth = 4;
    ctx.strokeRect(px(-34), pz(-24), 68 * sx, 48 * sz);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 52),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    this.group.add(floor);
  }

  _buildWalls() {
    // Geometri tembok digabung per jenis (merge) → hemat draw call.
    const capH = 0.1;
    const byKind = new Map();

    for (const wall of this.walls) {
      if (!byKind.has(wall.kind)) byKind.set(wall.kind, { bodies: [], caps: [] });
      const entry = byKind.get(wall.kind);

      const body = new THREE.BoxGeometry(wall.w, wall.h, wall.d);
      body.translate(wall.x, wall.h / 2, wall.z);
      entry.bodies.push(body);

      const cap = new THREE.BoxGeometry(wall.w + 0.04, capH, wall.d + 0.04);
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
      // Strip neon atas memakai material basic (self-lit) agar tampak menyala.
      const capMesh = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: wallTopColor(kind), toneMapped: false }));
      this.group.add(capMesh);
      entry.caps.forEach((g) => g.dispose());
    }
  }

  // ---------------------------------------------------------------------------
  // Collision & raycast
  // ---------------------------------------------------------------------------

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

  /** Ray vs seluruh AABB tembok (termasuk tinggi) → jarak terdekat / Infinity. */
  raycastWalls(ox, oy, oz, dx, dy, dz, maxDist = 120) {
    let best = Infinity;
    const colliders = this.colliders;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      let tmin = 0;
      let tmax = Math.min(maxDist, best);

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

    ctx.fillStyle = 'rgba(8, 4, 22, 0.9)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(34, 17, 72, 0.9)';
    ctx.fillRect(offX, offY, MAP.halfW * 2 * s, MAP.halfD * 2 * s);

    // border neon
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(offX, offY, MAP.halfW * 2 * s, MAP.halfD * 2 * s);

    const colors = {
      pillar: '#fde047',
      crate: '#f472b6',
      cover: '#38bdf8',
    };
    for (const w of this.walls) {
      if (w.kind === 'boundary') continue;
      ctx.fillStyle = colors[w.kind] || '#38bdf8';
      ctx.fillRect(
        offX + (w.x - w.w / 2 + MAP.halfW) * s,
        offY + (w.z - w.d / 2 + MAP.halfD) * s,
        Math.max(1.5, w.w * s),
        Math.max(1.5, w.d * s)
      );
    }
    return c;
  }

  minimapPoint(x, z) {
    const t = this._minimapTransform;
    return { x: t.offX + (x + MAP.halfW) * t.s, y: t.offY + (z + MAP.halfD) * t.s };
  }
}
