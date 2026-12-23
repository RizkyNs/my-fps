import * as THREE from 'three';

// ============================================================================
// Efek visual dengan object pooling — tanpa alokasi geometry/material per tembakan.
// ============================================================================

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.tracers = [];
    this.impacts = [];
    this.tracerIndex = 0;
    this.impactIndex = 0;

    // --- tracer pool ---
    for (let i = 0; i < 24; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0xfde68a, transparent: true, opacity: 0.9, depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      scene.add(line);
      this.tracers.push({ line, mat, life: 0, maxLife: 0.09 });
    }

    // --- impact pool ---
    const impactGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(impactGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.impacts.push({ mesh, mat, life: 0, maxLife: 0.16 });
    }
  }

  spawnTracer(from, to, color = 0xfde68a) {
    const t = this.tracers[this.tracerIndex];
    this.tracerIndex = (this.tracerIndex + 1) % this.tracers.length;
    const pos = t.line.geometry.attributes.position;
    pos.setXYZ(0, from.x, from.y, from.z);
    pos.setXYZ(1, to.x, to.y, to.z);
    pos.needsUpdate = true;
    t.mat.color.setHex(color);
    t.mat.opacity = 0.85;
    t.life = t.maxLife;
    t.line.visible = true;
  }

  spawnImpact(point, color = 0xfde68a) {
    const im = this.impacts[this.impactIndex];
    this.impactIndex = (this.impactIndex + 1) % this.impacts.length;
    im.mesh.position.copy(point);
    im.mesh.scale.setScalar(1);
    im.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    im.mat.color.setHex(color);
    im.mat.opacity = 0.95;
    im.life = im.maxLife;
    im.mesh.visible = true;
  }

  update(dt) {
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      t.mat.opacity = Math.max(0, (t.life / t.maxLife) * 0.85);
      if (t.life <= 0) t.line.visible = false;
    }
    for (const im of this.impacts) {
      if (im.life <= 0) continue;
      im.life -= dt;
      const k = Math.max(0, im.life / im.maxLife);
      im.mat.opacity = k;
      im.mesh.scale.setScalar(1 + (1 - k) * 3.2);
      if (im.life <= 0) im.mesh.visible = false;
    }
  }

  clear() {
    for (const t of this.tracers) { t.life = 0; t.line.visible = false; }
    for (const im of this.impacts) { im.life = 0; im.mesh.visible = false; }
  }
}
