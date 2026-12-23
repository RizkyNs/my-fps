import {
  CONTROL_KEYS, CONTROL_LABELS, CONTROL_ELEMENTS,
  defaultLayout, normalizeLayout, getLayout, saveLayoutToStorage, applyLayout,
  downloadLayoutFile, parseLayoutJSON, controlPixelSize, SCALE_MIN, SCALE_MAX,
} from '../core/controlsLayout.js';

// ============================================================================
// Editor layout tombol sentuh: geser posisi, atur ukuran, ekspor/impor template.
// ============================================================================

export class LayoutEditor {
  constructor({ audio, notify, onClose } = {}) {
    this.audio = audio;
    this.notify = notify || (() => {});
    this.onClose = onClose;
    this.isOpen = false;
    this.selected = 'fire';
    this.layout = normalizeLayout(getLayout());
    this.drag = null;

    this.els = {
      screen: document.getElementById('screen-layout'),
      top: document.querySelector('#screen-layout .editor-top'),
      hint: document.querySelector('#screen-layout .editor-hint'),
      sizeBar: document.querySelector('#screen-layout .editor-size'),
      label: document.getElementById('layout-selected-label'),
      scale: document.getElementById('layout-scale'),
      scaleOut: document.getElementById('layout-scale-out'),
      smaller: document.getElementById('layout-smaller'),
      larger: document.getElementById('layout-larger'),
      done: document.getElementById('layout-done'),
      reset: document.getElementById('layout-reset'),
      upload: document.getElementById('layout-upload'),
      file: document.getElementById('layout-file'),
      download: document.getElementById('layout-download'),
    };

    this._bind();
  }

  _bind() {
    for (const key of CONTROL_KEYS) {
      const el = document.getElementById(CONTROL_ELEMENTS[key]);
      if (!el) continue;
      el.addEventListener('pointerdown', (e) => this._onDown(key, el, e));
      el.addEventListener('pointermove', (e) => this._onMove(e));
      el.addEventListener('pointerup', (e) => this._onUp(e));
      el.addEventListener('pointercancel', (e) => this._onUp(e));
      el.addEventListener('lostpointercapture', (e) => this._onUp(e));
    }

    this.els.scale.addEventListener('input', () => {
      if (!this.isOpen) return;
      this._setScale(parseInt(this.els.scale.value, 10) / 100);
    });
    this.els.smaller.addEventListener('click', () => this._nudgeScale(-0.05));
    this.els.larger.addEventListener('click', () => this._nudgeScale(0.05));

    this.els.done.addEventListener('click', () => this.close());

    this.els.reset.addEventListener('click', () => {
      if (!this.isOpen) return;
      this.layout = defaultLayout();
      applyLayout(this.layout);
      this._afterChange();
      this.audio?.ui();
      this.notify('Layout dikembalikan ke default');
    });

    this.els.download.addEventListener('click', () => {
      if (!this.isOpen) return;
      this.audio?.ui();
      downloadLayoutFile(this.layout);
      this.notify('Template layout diunduh');
    });

    this.els.upload.addEventListener('click', () => {
      if (!this.isOpen) return;
      this.audio?.ui();
      this.els.file.value = '';
      this.els.file.click();
    });

    this.els.file.addEventListener('change', async () => {
      const file = this.els.file.files && this.els.file.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const layout = parseLayoutJSON(text);
        this.layout = layout;
        applyLayout(this.layout);
        saveLayoutToStorage(this.layout);
        this._afterChange();
        this.audio?.pickup();
        this.notify('Layout berhasil diimpor');
      } catch (err) {
        this.notify('File layout tidak valid: ' + (err.message || 'error'));
        this.audio?.empty();
      }
    });
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.layout = normalizeLayout(getLayout());
    this.selected = 'fire';
    this.drag = null;
    document.body.classList.add('layout-editing');
    applyLayout(this.layout);
    this._afterChange();
    this.audio?.ui();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.drag = null;
    document.body.classList.remove('layout-editing');
    saveLayoutToStorage(this.layout);
    applyLayout(getLayout());
    this.audio?.ui();
    if (this.onClose) this.onClose();
  }

  _afterChange() {
    this._updateSelectedUI();
    this._updateScaleUI();
  }

  _select(key) {
    if (!CONTROL_KEYS.includes(key)) return;
    this.selected = key;
    this._updateSelectedUI();
    this._updateScaleUI();
  }

  _updateSelectedUI() {
    for (const key of CONTROL_KEYS) {
      const el = document.getElementById(CONTROL_ELEMENTS[key]);
      if (el) el.classList.toggle('selected', key === this.selected);
    }
    this.els.label.textContent = CONTROL_LABELS[this.selected] || this.selected.toUpperCase();
  }

  _updateScaleUI() {
    const cfg = this.layout.controls[this.selected];
    const pct = Math.round(cfg.scale * 100);
    this.els.scale.min = Math.round(SCALE_MIN * 100);
    this.els.scale.max = Math.round(SCALE_MAX * 100);
    this.els.scale.value = String(pct);
    this.els.scaleOut.textContent = pct + '%';
  }

  _setScale(scale) {
    const cfg = this.layout.controls[this.selected];
    cfg.scale = Math.max(SCALE_MIN, Math.min(SCALE_MAX, Math.round(scale * 100) / 100));
    this._clampToSafeArea(this.selected);
    applyLayout(this.layout);
    this._updateScaleUI();
  }

  _nudgeScale(delta) {
    this._setScale(this.layout.controls[this.selected].scale + delta);
  }

  /**
   * Batas aman agar tombol tidak menutupi toolbar atas / hint / bar ukuran bawah.
   * Toolbar & bar hanya dihindari bila tombol benar-benar berada di kolom horizontalnya.
   */
  _bounds(key, cxPx = null, scale = null) {
    const cfg = this.layout.controls[key];
    const w = window.innerWidth;
    const h = window.innerHeight;
    const size = controlPixelSize(key, scale ?? cfg.scale);
    const cx = cxPx === null ? cfg.x * w : cxPx;
    const margin = 6;

    const topRect = this.els.top ? this.els.top.getBoundingClientRect() : { bottom: 52, left: 0, right: w };
    const hintRect = this.els.hint ? this.els.hint.getBoundingClientRect() : { bottom: 0, left: 0, right: 0 };
    const barRect = this.els.sizeBar ? this.els.sizeBar.getBoundingClientRect() : { top: h, left: 0, right: 0 };

    let minTop = topRect.bottom + margin;
    if (cx + size / 2 > hintRect.left - margin && cx - size / 2 < hintRect.right + margin) {
      minTop = Math.max(minTop, hintRect.bottom + margin);
    }
    let maxBottom = h - margin;
    if (cx + size / 2 > barRect.left - margin && cx - size / 2 < barRect.right + margin) {
      maxBottom = Math.min(maxBottom, barRect.top - margin);
    }

    const minX = (size / 2 + margin) / w;
    const maxX = 1 - minX;
    let minY = (minTop + size / 2) / h;
    let maxY = (maxBottom - size / 2) / h;
    if (maxY < minY) { minY = Math.min(0.5, (size / 2 + margin) / h); maxY = Math.max(minY, 1 - minY); }
    return { minX, maxX, minY, maxY };
  }

  _clampToSafeArea(key) {
    const cfg = this.layout.controls[key];
    const b = this._bounds(key, cfg.x * window.innerWidth, cfg.scale);
    cfg.x = +Math.max(b.minX, Math.min(b.maxX, cfg.x)).toFixed(4);
    cfg.y = +Math.max(b.minY, Math.min(b.maxY, cfg.y)).toFixed(4);
  }

  _onDown(key, el, e) {
    if (!this.isOpen) return;
    e.preventDefault();
    e.stopPropagation();
    this._select(key);
    const cfg = this.layout.controls[key];
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = cfg.x * w;
    const cy = cfg.y * h;
    this.drag = { key, pointerId: e.pointerId, offX: e.clientX - cx, offY: e.clientY - cy };
    try { el.setPointerCapture(e.pointerId); } catch { /* */ }
  }

  _onMove(e) {
    if (!this.isOpen || !this.drag || this.drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    const { key, offX, offY } = this.drag;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cfg = this.layout.controls[key];
    const rawX = e.clientX - offX;
    const rawY = e.clientY - offY;
    const b = this._bounds(key, rawX, cfg.scale);
    cfg.x = +Math.max(b.minX, Math.min(b.maxX, rawX / w)).toFixed(4);
    cfg.y = +Math.max(b.minY, Math.min(b.maxY, rawY / h)).toFixed(4);
    applyLayout(this.layout);
  }

  _onUp(e) {
    if (!this.drag || this.drag.pointerId !== e.pointerId) return;
    this.drag = null;
    saveLayoutToStorage(this.layout);
  }
}
