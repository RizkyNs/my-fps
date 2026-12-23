import * as THREE from 'three';

// ============================================================================
// Viewmodel senjata first-person (prosedural low-poly) + muzzle flash, recoil,
// sway, bob, dan animasi reload.
// ============================================================================

export class Viewmodel {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.basePos = new THREE.Vector3(0.32, -0.28, -0.62);

    const gunmetal = new THREE.MeshLambertMaterial({ color: 0x2b3648 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x1b2433 });
    const mid = new THREE.MeshLambertMaterial({ color: 0x3b4c66 });
    const accent = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    this.accentMat = accent;

    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      this.root.add(m);
      return m;
    };

    // receiver + handguard
    add(new THREE.BoxGeometry(0.085, 0.105, 0.42), gunmetal, 0, 0, 0);
    add(new THREE.BoxGeometry(0.075, 0.08, 0.24), mid, 0, 0.012, -0.27);
    // barrel
    const barrel = add(new THREE.CylinderGeometry(0.021, 0.021, 0.34, 8), dark, 0, 0.018, -0.42, Math.PI / 2, 0, 0);
    barrel.rotation.x = Math.PI / 2;
    // stock
    add(new THREE.BoxGeometry(0.07, 0.115, 0.2), gunmetal, 0, -0.035, 0.28);
    add(new THREE.BoxGeometry(0.075, 0.14, 0.035), dark, 0, -0.05, 0.39);
    // grip + magazine
    add(new THREE.BoxGeometry(0.055, 0.16, 0.07), dark, 0, -0.125, 0.11, 0.28, 0, 0);
    add(new THREE.BoxGeometry(0.052, 0.18, 0.095), dark, 0, -0.135, -0.03, -0.16, 0, 0);
    // sight
    add(new THREE.BoxGeometry(0.036, 0.05, 0.11), dark, 0, 0.082, 0.0);
    add(new THREE.BoxGeometry(0.02, 0.02, 0.012), accent, 0, 0.094, -0.05);
    add(new THREE.BoxGeometry(0.014, 0.05, 0.016), dark, 0, 0.065, -0.37);
    // aksen tim
    add(new THREE.BoxGeometry(0.09, 0.018, 0.15), accent, 0, 0.024, 0.06);
    add(new THREE.BoxGeometry(0.018, 0.03, 0.16), accent, 0.045, -0.01, -0.24);
    add(new THREE.BoxGeometry(0.018, 0.03, 0.16), accent, -0.045, -0.01, -0.24);

    // muzzle flash (dua plane menyilang, additive)
    this.flash = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe58a, transparent: true, opacity: 0.95, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), flashMat);
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), flashMat);
    f2.rotation.y = Math.PI / 2;
    const f3 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.42), flashMat);
    f3.rotation.x = Math.PI / 2;
    f3.position.z = -0.12;
    this.flash.add(f1, f2, f3);
    this.flash.position.set(0, 0.018, -0.62);
    this.flash.visible = false;
    this.root.add(this.flash);

    this.root.position.copy(this.basePos);
    camera.add(this.root);

    this.recoil = 0;
    this.flashTime = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.bobPhase = 0;
    this.reloadProgress = null;
  }

  fire() {
    this.recoil = Math.min(1.3, this.recoil + 0.8);
    this.flashTime = 0.055;
    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * Math.PI;
    const s = 0.8 + Math.random() * 0.5;
    this.flash.scale.setScalar(s);
  }

  setReloading(progress) {
    this.reloadProgress = progress;
  }

  setOverdrive(active) {
    this.accentMat.color.setHex(active ? 0xfde047 : 0x22d3ee);
  }

  setVisible(v) {
    this.root.visible = v;
  }

  update(dt, { lookDX = 0, lookDY = 0, moving = false, grounded = true } = {}) {
    // recoil pulih
    this.recoil += (0 - this.recoil) * Math.min(1, dt * 14);
    if (this.flashTime > 0) {
      this.flashTime -= dt;
      if (this.flashTime <= 0) this.flash.visible = false;
    }

    // sway mengikuti gerakan bidik
    const tx = THREE.MathUtils.clamp(-lookDX * 0.00055, -0.035, 0.035);
    const ty = THREE.MathUtils.clamp(lookDY * 0.00045, -0.03, 0.03);
    this.swayX += (tx - this.swayX) * Math.min(1, dt * 9);
    this.swayY += (ty - this.swayY) * Math.min(1, dt * 9);

    // bob saat berjalan
    if (moving && grounded) this.bobPhase += dt * 9.5;
    const bobX = moving && grounded ? Math.cos(this.bobPhase * 0.5) * 0.007 : 0;
    const bobY = moving && grounded ? Math.abs(Math.sin(this.bobPhase)) * 0.009 : 0;

    let px = this.basePos.x + this.swayX + bobX;
    let py = this.basePos.y + this.swayY - bobY;
    let pz = this.basePos.z + this.recoil * 0.075;

    let rx = this.recoil * 0.055;
    let rz = 0;

    // animasi reload: senjata menunduk lalu kembali
    if (this.reloadProgress !== null) {
      const dip = Math.sin(Math.min(1, Math.max(0, this.reloadProgress)) * Math.PI);
      py -= dip * 0.2;
      py -= dip * 0.05;
      rx -= dip * 0.55;
      rz += dip * 0.32;
      px += dip * 0.03;
    }

    this.root.position.set(px, py, pz);
    this.root.rotation.set(rx, this.swayX * 1.6, rz);
  }
}
