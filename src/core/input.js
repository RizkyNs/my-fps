// ============================================================================
// Input: keyboard + mouse (pointer lock) dan kontrol sentuh (joystick, drag aim,
// tombol FIRE / LOMPAT / RELOAD terpisah).
// ============================================================================

export class Input {
  constructor({ canvas, onPointerLockLost }) {
    this.canvas = canvas;
    this.onPointerLockLost = onPointerLockLost;

    this.isTouch = window.matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('is-touch', this.isTouch);

    this.keys = new Set();
    this.firing = false;
    this.lookDX = 0;
    this.lookDY = 0;
    this.moveX = 0; // joystick -1..1 (kanan +)
    this.moveY = 0; // joystick -1..1 (atas -)
    this.jumpQueued = false;
    this.reloadQueued = false;
    this.locked = false;
    this.enabled = false;

    // pointer sentuh
    this._joyId = null;
    this._lookId = null;
    this._lookLastX = 0;
    this._lookLastY = 0;
    this._fireId = null;
    this._fireLastX = 0;
    this._fireLastY = 0;

    this.el = {
      joystickZone: document.getElementById('joystick-zone'),
      joystickBase: document.getElementById('joystick-base'),
      joystickStick: document.getElementById('joystick-stick'),
      lookZone: document.getElementById('look-zone'),
      btnFire: document.getElementById('btn-fire'),
      btnJump: document.getElementById('btn-jump'),
      btnReload: document.getElementById('btn-reload'),
    };

    this._bindTouch();
    this._bindDesktop();
  }

  // -------------------------------------------------------------------------
  // Touch
  // -------------------------------------------------------------------------
  _bindTouch() {
    const { joystickZone, joystickBase, joystickStick, lookZone, btnFire, btnJump, btnReload } = this.el;

    const joyRadius = 40;
    const updateJoy = (e) => {
      const rect = joystickBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > joyRadius) { dx = (dx / dist) * joyRadius; dy = (dy / dist) * joyRadius; }
      joystickStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.moveX = dx / joyRadius;
      this.moveY = dy / joyRadius;
    };
    const resetJoy = () => {
      this._joyId = null;
      this.moveX = 0;
      this.moveY = 0;
      joystickStick.style.transform = 'translate(-50%, -50%)';
    };

    joystickZone.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this._joyId = e.pointerId;
      try { joystickZone.setPointerCapture(e.pointerId); } catch { /* */ }
      updateJoy(e);
    });
    joystickZone.addEventListener('pointermove', (e) => {
      if (this._joyId !== e.pointerId) return;
      e.preventDefault();
      updateJoy(e);
    });
    const joyEnd = (e) => { if (this._joyId === e.pointerId) resetJoy(); };
    joystickZone.addEventListener('pointerup', joyEnd);
    joystickZone.addEventListener('pointercancel', joyEnd);
    joystickZone.addEventListener('lostpointercapture', joyEnd);

    // Area bidik: drag di mana saja pada layar (di luar tombol) → aim, TANPA menembak.
    lookZone.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this._lookId = e.pointerId;
      this._lookLastX = e.clientX;
      this._lookLastY = e.clientY;
      try { lookZone.setPointerCapture(e.pointerId); } catch { /* */ }
    });
    lookZone.addEventListener('pointermove', (e) => {
      if (this._lookId !== e.pointerId) return;
      e.preventDefault();
      this.lookDX += e.clientX - this._lookLastX;
      this.lookDY += e.clientY - this._lookLastY;
      this._lookLastX = e.clientX;
      this._lookLastY = e.clientY;
    });
    const lookEnd = (e) => { if (this._lookId === e.pointerId) this._lookId = null; };
    lookZone.addEventListener('pointerup', lookEnd);
    lookZone.addEventListener('pointercancel', lookEnd);
    lookZone.addEventListener('lostpointercapture', lookEnd);

    // Tombol FIRE terpisah: tahan untuk menembak, DAN geser di tombol ini
    // untuk membidik sambil menembak (satu jempol kanan, tanpa pindah jari).
    const fireDown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.enabled) return;
      this._fireId = e.pointerId;
      this._fireLastX = e.clientX;
      this._fireLastY = e.clientY;
      this.firing = true;
      btnFire.classList.add('held');
      try { btnFire.setPointerCapture(e.pointerId); } catch { /* */ }
    };
    btnFire.addEventListener('pointermove', (e) => {
      if (this._fireId !== e.pointerId) return;
      e.preventDefault();
      this.lookDX += e.clientX - this._fireLastX;
      this.lookDY += e.clientY - this._fireLastY;
      this._fireLastX = e.clientX;
      this._fireLastY = e.clientY;
    });
    const fireUp = (e) => {
      if (this._fireId !== null && e.pointerId !== this._fireId) return;
      this._fireId = null;
      this.firing = false;
      btnFire.classList.remove('held');
    };
    btnFire.addEventListener('pointerdown', fireDown);
    btnFire.addEventListener('pointerup', fireUp);
    btnFire.addEventListener('pointercancel', fireUp);
    btnFire.addEventListener('lostpointercapture', fireUp);

    const tapButton = (el, cb) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!this.enabled) return;
        el.classList.add('held');
        cb();
        try { el.setPointerCapture(e.pointerId); } catch { /* */ }
      });
      const up = () => el.classList.remove('held');
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };
    tapButton(btnJump, () => { this.jumpQueued = true; });
    tapButton(btnReload, () => { this.reloadQueued = true; });
  }

  // -------------------------------------------------------------------------
  // Desktop (keyboard + mouse pointer lock)
  // -------------------------------------------------------------------------
  _bindDesktop() {
    document.addEventListener('keydown', (e) => {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyR'].includes(e.code)) {
        if (this.enabled) e.preventDefault();
      }
      if (e.repeat) return;
      this.keys.add(e.code);
      if (!this.enabled) return;
      if (e.code === 'Space') this.jumpQueued = true;
      if (e.code === 'KeyR') this.reloadQueued = true;
    });
    document.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isTouch) return;
      if (e.button !== 0) return;
      if (!this.locked) {
        this.requestPointerLock();
        return;
      }
      this.firing = true;
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.firing = false;
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.enabled) return;
      this.lookDX += e.movementX || 0;
      this.lookDY += e.movementY || 0;
    });

    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      if (wasLocked && !this.locked && this.enabled && this.onPointerLockLost) {
        this.onPointerLockLost();
      }
    });

    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  requestPointerLock() {
    if (this.isTouch || this.locked) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch { /* abaikan */ }
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch { /* */ }
    }
    this.locked = false;
  }

  // -------------------------------------------------------------------------
  // API untuk Game
  // -------------------------------------------------------------------------
  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.reset();
  }

  reset() {
    this.keys.clear();
    this.firing = false;
    this.lookDX = 0;
    this.lookDY = 0;
    this.moveX = 0;
    this.moveY = 0;
    this.jumpQueued = false;
    this.reloadQueued = false;
    this._joyId = null;
    this._lookId = null;
    this._fireId = null;
    this._fireLastX = 0;
    this._fireLastY = 0;
    this.el.joystickStick.style.transform = 'translate(-50%, -50%)';
    this.el.btnFire.classList.remove('held');
    this.el.btnJump.classList.remove('held');
    this.el.btnReload.classList.remove('held');
  }

  consumeLook() {
    const dx = this.lookDX;
    const dy = this.lookDY;
    this.lookDX = 0;
    this.lookDY = 0;
    return { dx, dy };
  }

  consumeJump() {
    const v = this.jumpQueued;
    this.jumpQueued = false;
    return v;
  }

  consumeReload() {
    const v = this.reloadQueued;
    this.reloadQueued = false;
    return v;
  }

  /** Vektor gerak lokal: x = kanan (+), y = maju (+). */
  getMoveAxes() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.isTouch) {
      x += this.moveX;
      y -= this.moveY;
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }
}
