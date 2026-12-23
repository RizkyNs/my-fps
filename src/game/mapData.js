// ============================================================================
// Map arena arcade v3.1 — luas & berlapis (88 × 64), lane jelas, dua zona tim.
// Semua berbasis data: ubah angka di sini tanpa menyentuh kode dunia.
// ============================================================================

const W = (x, z, w, d, h, kind = 'cover') => ({ x, z, w, d, h, kind });

export const MAP = {
  halfW: 44,
  halfD: 32,
  bounds: { minX: -44, maxX: 44, minZ: -32, maxZ: 32 },
  walls: [
    // --- Dinding batas arena (88 × 64) ---
    W(0, -33, 92, 2, 5, 'boundary'),
    W(0, 33, 92, 2, 5, 'boundary'),
    W(-45, 0, 2, 68, 5, 'boundary'),
    W(45, 0, 2, 68, 5, 'boundary'),

    // --- Plaza tengah: menara + empat gerbang dengan celah lebar ---
    W(0, 0, 5, 5, 3.0, 'pillar'),
    W(-10, -10, 2, 8, 2.3, 'cover'),
    W(10, -10, 2, 8, 2.3, 'cover'),
    W(-10, 10, 2, 8, 2.3, 'cover'),
    W(10, 10, 2, 8, 2.3, 'cover'),

    // --- Lane tengah horizontal (dua sisi) ---
    W(-24, 0, 7, 1.8, 2.2, 'cover'),
    W(24, 0, 7, 1.8, 2.2, 'cover'),

    // --- Dinding vertikal samping ---
    W(-33, 0, 1.8, 10, 2.4, 'cover'),
    W(33, 0, 1.8, 10, 2.4, 'cover'),

    // --- Ruang pojok berbentuk L (empat pojok) ---
    W(-36, -22, 14, 1.8, 2.6, 'crate'),
    W(-42, -14, 1.8, 14, 2.6, 'crate'),
    W(36, -22, 14, 1.8, 2.6, 'crate'),
    W(42, -14, 1.8, 14, 2.6, 'crate'),
    W(-36, 22, 14, 1.8, 2.6, 'crate'),
    W(-42, 14, 1.8, 14, 2.6, 'crate'),
    W(36, 22, 14, 1.8, 2.6, 'crate'),
    W(42, 14, 1.8, 14, 2.6, 'crate'),

    // --- Cover atas/bawah dekat zona tim ---
    W(-18, 24, 10, 1.8, 2.4, 'cover'),
    W(18, 24, 10, 1.8, 2.4, 'cover'),
    W(-18, -24, 10, 1.8, 2.4, 'cover'),
    W(18, -24, 10, 1.8, 2.4, 'cover'),

    // --- Kubus diagonal dekat tengah ---
    W(-6, 16, 3, 3, 2.2, 'crate'),
    W(6, 16, 3, 3, 2.2, 'crate'),
    W(-6, -16, 3, 3, 2.2, 'crate'),
    W(6, -16, 3, 3, 2.2, 'crate'),
  ],
  pickups: [
    // medkit (+40 HP) — simetris, di jalur tengah
    { x: 0, z: 14, type: 'medkit' },
    { x: 0, z: -14, type: 'medkit' },
    { x: -26, z: 0, type: 'medkit' },
    { x: 26, z: 0, type: 'medkit' },
    // overdrive (fire rate ×1.75, 8 dtk)
    { x: -14, z: 20, type: 'overdrive' },
    { x: 14, z: -20, type: 'overdrive' },
    { x: -30, z: -14, type: 'overdrive' },
    { x: 30, z: 14, type: 'overdrive' },
    // shield (+50 overshield, 12 dtk)
    { x: 14, z: 20, type: 'shield' },
    { x: -14, z: -20, type: 'shield' },
    { x: 30, z: -14, type: 'shield' },
    { x: -30, z: 14, type: 'shield' },
  ],
  // Titik spawn FFA tersebar di seluruh arena.
  spawns: [
    { x: 0, z: 24 },
    { x: 0, z: -24 },
    { x: -38, z: 28 },
    { x: 38, z: 28 },
    { x: -38, z: -28 },
    { x: 38, z: -28 },
    { x: -38, z: 0 },
    { x: 38, z: 0 },
    { x: -20, z: 14 },
    { x: 20, z: 14 },
    { x: -20, z: -14 },
    { x: 20, z: -14 },
    { x: -14, z: 28 },
    { x: 14, z: 28 },
    { x: -14, z: -28 },
    { x: 14, z: -28 },
  ],
  // Spawn tim: biru di sisi +z, merah di sisi −z.
  teamSpawns: {
    blue: [
      { x: 0, z: 28 },
      { x: -16, z: 27 },
      { x: 16, z: 27 },
      { x: -30, z: 24 },
      { x: 30, z: 24 },
    ],
    red: [
      { x: 0, z: -28 },
      { x: -16, z: -27 },
      { x: 16, z: -27 },
      { x: -30, z: -24 },
      { x: 30, z: -24 },
    ],
  },
};

// Palet tembok: body gelap desaturasi, strip aksen tipis (tidak menyilaukan).
export const WALL_STYLE = {
  boundary: { color: 0x2a2937, top: 0x5b6288 },
  pillar: { color: 0x46415f, top: 0xa596cf },
  crate: { color: 0x4f4560, top: 0xb187aa },
  cover: { color: 0x353c53, top: 0x6f83ad },
};

export function wallColor(kind) {
  return (WALL_STYLE[kind] || WALL_STYLE.cover).color;
}

export function wallTopColor(kind) {
  return (WALL_STYLE[kind] || WALL_STYLE.cover).top;
}
