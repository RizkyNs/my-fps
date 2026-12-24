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
    this._buildLandmarks();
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

    if (map.theme?.districts) {
      for (const district of map.theme.districts) {
        const left = px(district.x - district.w / 2);
        const top = pz(district.z - district.d / 2);
        const width = district.w * sx;
        const height = district.d * sz;
        ctx.globalAlpha = 0.13;
        ctx.fillStyle = district.color;
        ctx.fillRect(left, top, width, height);
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = district.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(left, top, width, height);
        ctx.globalAlpha = 0.9;
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(district.name, px(district.x), pz(district.z), width - 16);
        ctx.globalAlpha = 1;
      }
    }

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

    // Wharf/deck markings and cargo lanes add environmental structure beyond the AABB cover.
    if (map.theme?.layout === 'harbor') {
      ctx.save();
      ctx.strokeStyle = 'rgba(237, 190, 112, 0.36)';
      ctx.lineWidth = 2;
      for (const z of [-35, -12, 35]) {
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.moveTo(px(-48), pz(z)); ctx.lineTo(px(48), pz(z)); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(111, 166, 168, 0.32)';
      ctx.lineWidth = 4;
      ctx.strokeRect(px(15), pz(-37), px(44) - px(15), pz(-15) - pz(-37));
      ctx.strokeRect(px(-50), pz(-37), px(-13) - px(-50), pz(-10) - pz(-37));
      ctx.restore();
    } else if (map.theme?.layout === 'tidal') {
      ctx.save();
      ctx.strokeStyle = 'rgba(107, 190, 180, 0.35)';
      ctx.lineWidth = 2;
      for (const z of [-25, 0, 25]) {
        ctx.setLineDash([18, 9]);
        ctx.beginPath(); ctx.moveTo(px(-50), pz(z)); ctx.lineTo(px(50), pz(z)); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(109, 178, 172, 0.38)';
      ctx.lineWidth = 5;
      ctx.strokeRect(px(-10), pz(-12), px(10) - px(-10), pz(12) - pz(-12));
      ctx.restore();
    }

    // Marka pusat yang lembut, dengan warna berbeda pada tiap map.
    const cx = W / 2;
    const cy = H / 2;
    for (const [r, alpha, lw, col] of [
      [140, 0.07, 12, map.theme?.layout === 'tidal' ? '94, 170, 160' : '210, 155, 95'],
      [140, 0.22, 2, map.theme?.layout === 'tidal' ? '110, 190, 175' : '220, 175, 115'],
      [86, 0.13, 1.5, map.theme?.layout === 'tidal' ? '150, 165, 130' : '155, 175, 165'],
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
    if (map.theme?.layout === 'harbor') {
      for (const x of [-28, 28]) ctx.fillRect(px(x) - 5, pz(-22), 10, pz(22) - pz(-22));
    } else {
      for (const z of [-25, 0, 25]) ctx.fillRect(px(-50), pz(z) - 5, px(50) - px(-50), 10);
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

  _buildLandmarks() {
    const palette = new Map([
      ['frame', { color: 0x45585a, emissive: 0x182729 }],
      ['signal', { color: 0xe9ad4b, emissive: 0x70420e }],
      ['water', { color: 0x5b9c98, emissive: 0x173a3a }],
    ]);
    const parts = new Map([...palette.keys()].map((key) => [key, []]));
    const addLandmarkCollider = (x, z, w, d, h) => this.colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minZ: z - d / 2, maxZ: z + d / 2,
      h, kind: 'landmark',
    });
    const box = (key, x, y, z, w, h, d, solid = false) => {
      const geometry = new THREE.BoxGeometry(w, h, d);
      geometry.translate(x, y, z);
      parts.get(key).push(geometry);
      if (solid) addLandmarkCollider(x, z, w, d, y + h / 2);
    };
    const cylinder = (key, x, y, z, radius, height, solid = false) => {
      const geometry = new THREE.CylinderGeometry(radius, radius, height, 10);
      geometry.translate(x, y, z);
      parts.get(key).push(geometry);
      if (solid) addLandmarkCollider(x, z, radius * 2, radius * 2, y + height / 2);
    };

    if (this.map.theme?.layout === 'harbor') {
      // Gantry crane above the dry dock basin: tall steel frame, trolley and hook.
      for (const x of [17, 42]) {
        box('frame', x, 3.5, -34, 0.62, 7, 0.62, true);
        box('frame', x, 3.5, -19, 0.62, 7, 0.62, true);
      }
      box('frame', 29.5, 7.1, -34, 26, 0.58, 0.62);
      box('frame', 29.5, 7.1, -19, 26, 0.58, 0.62);
      box('frame', 29.5, 7.1, -26.5, 0.62, 0.58, 15.6);
      box('signal', 28, 6.58, -26.5, 3.8, 0.22, 2.6);
      box('signal', 29.4, 4.55, -26.5, 0.14, 3.7, 0.14);
      box('frame', 29.5, 0.35, -26.5, 6.8, 0.4, 5.4);

      // Three vertical oil tanks make the south-eastern pier read as a fuel depot.
      for (const [x, z] of [[20, 25], [27, 28], [39, 26]]) {
        cylinder('water', x, 2.3, z, 2.1, 4.6, true);
        cylinder('signal', x, 4.65, z, 1.95, 0.2);
        box('frame', x, 3.3, z + 2.0, 3.2, 1.1, 0.16);
      }

      // A second compact cargo gantry marks the container district.
      for (const x of [-47, -29]) box('frame', x, 3.2, -22, 0.48, 6.4, 0.48, true);
      box('frame', -38, 6.5, -22, 18.5, 0.48, 0.48);
      box('signal', -32, 6.15, -22, 1.8, 0.18, 1.8);
      box('signal', -32, 4.35, -22, 0.1, 3.4, 0.1);
    } else if (this.map.theme?.layout === 'tidal') {
      // Lock Gate 7 control frame and gate leaves define the contested center.
      for (const x of [-9, 9]) {
        box('frame', x, 3.3, -8.5, 0.72, 6.6, 0.72, true);
        box('frame', x, 3.3, 8.5, 0.72, 6.6, 0.72, true);
      }
      box('frame', 0, 6.7, -8.5, 18.6, 0.7, 0.68);
      box('frame', 0, 6.7, 8.5, 18.6, 0.7, 0.68);
      box('signal', 0, 7.35, 0, 3.6, 0.48, 2.8);
      box('signal', 0, 5.45, 0, 0.18, 3.1, 0.18);

      // Elevated pipe runs mark the two side lanes without creating extra collisions.
      for (const z of [-25, 25]) {
        for (const x of [-39, -13, 13, 39]) box('frame', x, 4.1, z, 0.4, 5.6, 0.4, true);
        box('water', 0, 6.9, z, 82, 0.5, 0.5);
        box('signal', 0, 6.2, z, 82, 0.14, 0.14);
      }
    }

    for (const [key, geometries] of parts) {
      if (!geometries.length) continue;
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((geometry) => geometry.dispose());
      const style = palette.get(key);
      const mesh = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({
        color: style.color,
        emissive: style.emissive,
        emissiveIntensity: 0.22,
      }));
      mesh.frustumCulled = false;
      this.group.add(mesh);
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

    if (map.theme?.districts) {
      for (const district of map.theme.districts) {
        const x = offX + (district.x - district.w / 2 + map.halfW) * s;
        const y = offY + (district.z - district.d / 2 + map.halfD) * s;
        ctx.strokeStyle = district.color;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, district.w * s, district.d * s);
        ctx.globalAlpha = 1;
      }
    }

    const colors = {
      landmark: '#f0c15f',
      container: '#e59a45',
      warehouse: '#b58a54',
      dock: '#7dc1b7',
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
    for (const district of map.theme?.districts || []) {
      const x = offX + (district.x - district.w / 2 + map.halfW) * s;
      const y = offY + (district.z - district.d / 2 + map.halfD) * s;
      ctx.fillStyle = district.color;
      ctx.globalAlpha = 0.75;
      ctx.font = 'bold 7px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(district.name, x + district.w * s / 2, y + district.d * s / 2, district.w * s - 3);
      ctx.globalAlpha = 1;
    }
    return c;
  }

  minimapPoint(x, z) {
    const t = this._minimapTransform;
    return { x: t.offX + (x + this.map.halfW) * t.s, y: t.offY + (z + this.map.halfD) * t.s };
  }
}
