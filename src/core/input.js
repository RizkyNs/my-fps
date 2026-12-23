// ============================================================================
// Input: keyboard + mouse (pointer lock) dan kontrol sentuh:
// joystick, drag aim, FIRE (bisa digeser untuk bidik), DASH, LOMPAT.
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
    this.moveX = 0;
    this.moveY = 0;
    this.jumpQueued = false;
    this.dashQueued = false;
    this.locked = false;
    this.enabled = false;

    this._joyId = null;
    this._joyCX = 0;
    this._joyCY = 0;
    this._joyRadius = 40;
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
      btnDash: document.getElementById('btn-dash'),
    };

    this._bindTouch();
    this._bindDesktop();
  }

  // -------------------------------------------------------------------------
  // Touch
  // -------------------------------------------------------------------------
  _bindTouch() {
    const { joystickZone, joystickBase, joystickStick, lookZone, btnFire, btnJump, btnDash } = this.el;

    const updateJoy = (e) => {
      let dx = e.clientX - this._joyCX;
      let dy = e.clientY - this._joyCY;
      const dist = Math.hypot(dx, dy);
      const maxR = this._joyRadius;
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joystickStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.moveX = dx / maxR;
      this.moveY = dy / maxR;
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
      // Ukur posisi & radius sekali saat sentuhan mulai (hemat layout read).
      const rect = joystickBase.getBoundingClientRect();
      this._joyCX = rect.left + rect.width / 2;
      this._joyCY = rect.top + rect.height / 2;
      this._joyRadius = rect.width * 0.38;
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

    // Area bidik: drag di mana saja pada layar (di luar tombol) → aim, tanpa menembak.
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

    // Tombol FIRE: tahan untuk menembak + geser untuk membidik sambil menembak.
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
    tapButton(btnDash, () => { this.dashQueued = true; });
  }

  // -------------------------------------------------------------------------
  // Desktop (keyboard + mouse pointer lock)
  // -------------------------------------------------------------------------
  _bindDesktop() {
    const gameKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'];
    document.addEventListener('keydown', (e) => {
      if (gameKeys.includes(e.code) && this.enabled) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (!this.enabled) return;
      if (e.code === 'Space') this.jumpQueued = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.dashQueued = true;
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
    this.dashQueued = false;
    this._joyId = null;
    this._lookId = null;
    this._fireId = null;
    this._fireLastX = 0;
    this._fireLastY = 0;
    if (this.el.joystickStick) this.el.joystickStick.style.transform = 'translate(-50%, -50%)';
    this.el.btnFire?.classList.remove('held');
    this.el.btnJump?.classList.remove('held');
    this.el.btnDash?.classList.remove('held');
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

  consumeDash() {
    const v = this.dashQueued;
    this.dashQueued = false;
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
