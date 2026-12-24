import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP, wallColor, wallTopColor } from './mapData.js';

// ============================================================================
// World: arena arcade (lantai gelap, aksen neon tipis) + collision & raycast.
// ============================================================================

export class World {
  constructor(scene, map = MAP) {
    this.scene = scene;
    this.map = map;
    this.walls = map.walls;
    this.colliders = [];
    this.group = null;

    this._buildLights();
    this._buildMap();
  }

  _buildMap() {
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.walls = this.map.walls;
    this.colliders = [];
    this._buildFloor();
    this._buildWalls();
  }

  setMap(map) {
    if (map === this.map) return;
    this._disposeGroup(this.group);
    this.map = map;
    this._buildMap();
  }

  _disposeGroup(group) {
    if (!group) return;
    this.scene.remove(group);
    group.traverse((obj) => {
      obj.geometry?.dispose();
      const disposeMaterial = (material) => {
        material?.map?.dispose();
        material?.dispose();
      };
      if (Array.isArray(obj.material)) obj.material.forEach(disposeMaterial);
      else disposeMaterial(obj.material);
    });
  }

  dispose() {
    this._disposeGroup(this.group);
    for (const light of this._lights || []) this.scene.remove(light);
    this._lights = [];
  }

  _buildLights() {
    // Lampu netral: cukup terang untuk membaca bentuk, tidak memutihkan warna.
    const hemi = new THREE.HemisphereLight(0xd4d9ec, 0x1c1a24, 1.95);
    this.scene.add(hemi);
    this._lights = [hemi];

    const sun = new THREE.DirectionalLight(0xfff6ec, 2.35);
    sun.position.set(18, 36, 22);
    this.scene.add(sun);
    this._lights.push(sun);

    const rim = new THREE.DirectionalLight(0xa9bcdf, 0.85);
    rim.position.set(-25, 14, -20);
    this.scene.add(rim);
    this._lights.push(rim);
  }

  _buildFloor() {
    const W = 1024;
    const H = 768;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const map = this.map;
    const spanX = map.halfW * 2;
    const spanZ = map.halfD * 2;

    // Lantai bertema netral agar identitas kedua arena tetap mudah dibaca.
    const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.62);
    const floorColors = map.theme?.floor || ['#232333', '#1a1a26', '#101018'];
    bg.addColorStop(0, floorColors[0]);
    bg.addColorStop(0.6, floorColors[1]);
    bg.addColorStop(1, floorColors[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const sx = W / spanX;
    const sz = H / spanZ;
    const px = (x) => (x + map.halfW) * sx;
    const pz = (z) => (z + map.halfD) * sz;

    // grid tipis tiap 4 unit, aksen tiap 16 unit
    for (let x = -map.halfW; x <= map.halfW; x += 4) {
      const major = x % 16 === 0;
      ctx.strokeStyle = major ? 'rgba(175, 185, 185, 0.14)' : 'rgba(145, 155, 155, 0.07)';
      ctx.lineWidth = major ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(px(x), 0); ctx.lineTo(px(x), H); ctx.stroke();
    }
    for (let z = -map.halfD; z <= map.halfD; z += 4) {
      const major = z % 16 === 0;
      ctx.strokeStyle = major ? 'rgba(175, 185, 185, 0.14)' : 'rgba(145, 155, 155, 0.07)';
      ctx.lineWidth = major ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(0, pz(z)); ctx.lineTo(W, pz(z)); ctx.stroke();
    }

    // Marka pusat yang lembut, dengan warna berbeda pada tiap map.
    const cx = W / 2;
    const cy = H / 2;
    for (const [r, alpha, lw, col] of [
      [140, 0.07, 12, map.id === 'reactor-yard' ? '94, 170, 160' : '210, 155, 95'],
      [140, 0.22, 2, map.id === 'reactor-yard' ? '110, 190, 175' : '220, 175, 115'],
      [86, 0.13, 1.5, map.id === 'reactor-yard' ? '150, 165, 130' : '155, 175, 165'],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${col}, ${alpha})`;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    // garis tengah tipis memanjang (orientasi lane)
    ctx.strokeStyle = 'rgba(175, 185, 185, 0.11)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px(0), pz(-map.halfD)); ctx.lineTo(px(0), pz(map.halfD)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px(-map.halfW), pz(0)); ctx.lineTo(px(map.halfW), pz(0)); ctx.stroke();

    // bingkai tipis di batas interior
    ctx.strokeStyle = 'rgba(175, 185, 185, 0.32)';
    ctx.lineWidth = 3;
    ctx.strokeRect(px(-map.halfW), pz(-map.halfD), spanX * sx, spanZ * sz);

    ctx.fillStyle = map.theme?.accent || '#d99a57';
    ctx.globalAlpha = 0.22;
    if (map.id === 'scrapyard-circuit') {
      for (const x of [-28, 28]) ctx.fillRect(px(x) - 5, pz(-22), 10, pz(22) - pz(-22));
    } else {
      for (const z of [-20, 0, 20]) ctx.fillRect(px(-40), pz(z) - 5, px(40) - px(-40), 10);
    }
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(spanX + 2, spanZ + 2),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    this.group.add(floor);

    // Hamparan gelap di luar arena agar horizon tidak terlihat kosong/hitam.
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(spanX * 3.4, spanZ * 3.4),
      new THREE.MeshBasicMaterial({ color: 0x0c0b12, toneMapped: false })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.04;
    this.group.add(apron);
  }

  _buildWalls() {
    // Geometri tembok digabung per jenis (merge) → hemat draw call.
    const capH = 0.08;
    const byKind = new Map();

    for (const wall of this.walls) {
      if (!byKind.has(wall.kind)) byKind.set(wall.kind, { bodies: [], caps: [] });
      const entry = byKind.get(wall.kind);

      const body = new THREE.BoxGeometry(wall.w, wall.h, wall.d);
      body.translate(wall.x, wall.h / 2, wall.z);
      entry.bodies.push(body);

      const cap = new THREE.BoxGeometry(wall.w + 0.03, capH, wall.d + 0.03);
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
      const bodyMesh = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color: wallColor(kind), emissive: wallColor(kind), emissiveIntensity: 0.35 }));
      this.group.add(bodyMesh);
      entry.bodies.forEach((g) => g.dispose());

      const capGeo = mergeGeometries(entry.caps, false);
      // Strip aksen atas memakai material basic (self-lit) agar terbaca sebagai tepi.
      const capMesh = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: wallTopColor(kind), toneMapped: false }));
      this.group.add(capMesh);
      entry.caps.forEach((g) => g.dispose());
    }
  }

  // ---------------------------------------------------------------------------
  // Collision & raycast
  // ---------------------------------------------------------------------------

  isBlocked(x, z, r = 0) {
    const b = this.map.bounds;
    if (x < b.minX + r || x > b.maxX - r || z < b.minZ + r || z > b.maxZ - r) return true;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
    }
    return false;
  }

  clampToBounds(pos, r = 0) {
    const b = this.map.bounds;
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
    const map = this.map;
    const sx = (width - pad * 2) / (map.halfW * 2);
    const sy = (height - pad * 2) / (map.halfD * 2);
    const s = Math.min(sx, sy);
    const offX = (width - map.halfW * 2 * s) / 2;
    const offY = (height - map.halfD * 2 * s) / 2;
    this._minimapTransform = { s, offX, offY };

    ctx.fillStyle = 'rgba(9, 9, 16, 0.92)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(26, 26, 40, 0.9)';
    ctx.fillRect(offX, offY, map.halfW * 2 * s, map.halfD * 2 * s);

    // border
    ctx.strokeStyle = 'rgba(175, 185, 185, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(offX, offY, map.halfW * 2 * s, map.halfD * 2 * s);

    if (map.teamSpawns?.blue?.length && map.teamSpawns?.red?.length) {
      const averageX = (points) => points.reduce((sum, p) => sum + p.x, 0) / points.length;
      const blueOnLeft = averageX(map.teamSpawns.blue) < averageX(map.teamSpawns.red);
      ctx.fillStyle = 'rgba(94, 234, 212, 0.07)';
      ctx.fillRect(blueOnLeft ? offX : offX + map.halfW * s, offY, map.halfW * s, map.halfD * 2 * s);
      ctx.fillStyle = 'rgba(255, 79, 163, 0.07)';
      ctx.fillRect(blueOnLeft ? offX + map.halfW * s : offX, offY, map.halfW * s, map.halfD * 2 * s);
    }

    const colors = {
      landmark: '#e3ad64',
      pillar: '#a89b80',
      crate: '#a17c56',
      cover: '#718a8d',
    };
    for (const w of this.walls) {
      if (w.kind === 'boundary') continue;
      ctx.fillStyle = colors[w.kind] || '#6d80a8';
      ctx.fillRect(
        offX + (w.x - w.w / 2 + map.halfW) * s,
        offY + (w.z - w.d / 2 + map.halfD) * s,
        Math.max(1.5, w.w * s),
        Math.max(1.5, w.d * s)
      );
    }
    return c;
  }

  minimapPoint(x, z) {
    const t = this._minimapTransform;
    return { x: t.offX + (x + this.map.halfW) * t.s, y: t.offY + (z + this.map.halfD) * t.s };
  }
}
