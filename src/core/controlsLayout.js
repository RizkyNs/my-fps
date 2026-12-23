import { STORAGE_KEYS } from './config.js';

// ============================================================================
// Layout kontrol sentuh: posisi (x,y ternormalisasi 0..1) + skala (0.7–1.45).
// Disimpan di localStorage, bisa diekspor sebagai file template & diimpor lagi.
// ============================================================================

export const CONTROL_KEYS = ['fire', 'dash', 'jump', 'joystick'];
export const CONTROL_LABELS = { fire: 'FIRE', dash: 'DASH', jump: 'LOMPAT', joystick: 'JOYSTICK' };
export const CONTROL_ELEMENTS = {
  fire: 'btn-fire', dash: 'btn-dash', jump: 'btn-jump', joystick: 'joystick-zone',
};

// Ukuran dasar sebagai fraksi tinggi viewport (pada 412px → fire 112px, dash 78px, jump 62px, joystick 112px).
export const BASE_SIZE = { fire: 0.272, dash: 0.19, jump: 0.15, joystick: 0.272 };
const FONT_RATIO = { fire: 0.165, dash: 0.17, jump: 0.17, joystick: 0 };
export const SCALE_MIN = 0.7;
export const SCALE_MAX = 1.45;

export const DEFAULT_LAYOUT = Object.freeze({
  version: 1,
  controls: {
    fire: { x: 0.919, y: 0.825, scale: 1 },
    dash: { x: 0.802, y: 0.867, scale: 1 },
    jump: { x: 0.802, y: 0.672, scale: 1 },
    joystick: { x: 0.079, y: 0.825, scale: 1 },
  },
});

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
}

function cleanControl(raw, fallback) {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    x: +clamp(Number(raw.x), 0.03, 0.97).toFixed(4),
    y: +clamp(Number(raw.y), 0.05, 0.95).toFixed(4),
    scale: +clamp(Number(raw.scale), SCALE_MIN, SCALE_MAX).toFixed(3),
  };
}

export function normalizeLayout(raw) {
  const src = raw && typeof raw === 'object' ? (raw.controls || raw) : {};
  const controls = {};
  for (const key of CONTROL_KEYS) {
    controls[key] = cleanControl(src[key], DEFAULT_LAYOUT.controls[key]);
  }
  return { version: 1, controls };
}

export function defaultLayout() {
  return normalizeLayout(DEFAULT_LAYOUT);
}

export function loadLayout() {
  try {
    const text = localStorage.getItem(STORAGE_KEYS.layout);
    if (!text) return defaultLayout();
    return normalizeLayout(JSON.parse(text));
  } catch {
    return defaultLayout();
  }
}

export function layoutToJSON(layout) {
  const clean = normalizeLayout(layout);
  return JSON.stringify({
    app: 'myfps',
    type: 'control-layout',
    version: 1,
    exportedAt: new Date().toISOString(),
    controls: clean.controls,
  }, null, 2);
}

export function parseLayoutJSON(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('File bukan JSON yang valid');
  }
  if (!data || typeof data !== 'object') throw new Error('Format layout tidak dikenali');
  const src = data.controls && typeof data.controls === 'object' ? data.controls : data;
  const hasAny = CONTROL_KEYS.some((k) => src && typeof src[k] === 'object' && src[k] !== null);
  if (!hasAny) throw new Error('Tidak ada data tombol di file ini');
  return normalizeLayout({ controls: src });
}

let current = null;

export function getLayout() {
  if (!current) current = loadLayout();
  return current;
}

export function saveLayoutToStorage(layout) {
  current = normalizeLayout(layout);
  try {
    localStorage.setItem(STORAGE_KEYS.layout, JSON.stringify(current));
  } catch { /* abaikan */ }
  return current;
}

export function resetLayout() {
  current = defaultLayout();
  try { localStorage.removeItem(STORAGE_KEYS.layout); } catch { /* */ }
  return current;
}

/** Terapkan layout ke elemen kontrol (inline style, tanpa mengubah CSS dasar). */
export function applyLayout(layout = getLayout()) {
  const clean = normalizeLayout(layout);
  const w = window.innerWidth;
  const h = window.innerHeight;

  for (const key of CONTROL_KEYS) {
    const el = document.getElementById(CONTROL_ELEMENTS[key]);
    if (!el) continue;
    const cfg = clean.controls[key];
    const size = BASE_SIZE[key] * h * cfg.scale;

    el.dataset.control = key;
    el.style.left = (cfg.x * w).toFixed(2) + 'px';
    el.style.top = (cfg.y * h).toFixed(2) + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.width = size.toFixed(2) + 'px';
    el.style.height = size.toFixed(2) + 'px';
    el.style.transform = 'translate(-50%, -50%)';
    if (FONT_RATIO[key] > 0) {
      el.style.fontSize = (size * FONT_RATIO[key]).toFixed(2) + 'px';
    }
  }
}

/** Hitung ukuran piksel sebuah kontrol pada viewport saat ini. */
export function controlPixelSize(key, scale = 1) {
  return BASE_SIZE[key] * window.innerHeight * scale;
}

/** Unduh layout sebagai file template JSON. */
export function downloadLayoutFile(layout) {
  const text = layoutToJSON(layout);
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  a.href = url;
  a.download = `myfps-layout-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
