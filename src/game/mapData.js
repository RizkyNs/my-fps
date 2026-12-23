// ============================================================================
// Definisi map arena — simetris antara tim biru (z+) dan merah (z−).
// Semua tembok berbasis data: mudah diubah tanpa menyentuh kode dunia.
// ============================================================================

const W = (x, z, w, d, h, kind = 'wall') => ({ x, z, w, d, h, kind });

export const MAP = {
  halfW: 50,
  halfD: 36,
  bounds: { minX: -50, maxX: 50, minZ: -36, maxZ: 36 },
  walls: [
    // Dinding batas arena
    W(0, -37, 104, 2, 5, 'boundary'),
    W(0, 37, 104, 2, 5, 'boundary'),
    W(-51, 0, 2, 76, 5, 'boundary'),
    W(51, 0, 2, 76, 5, 'boundary'),

    // Pemisah lane tengah
    W(-6, 0, 1.8, 14, 3.2, 'cover'),
    W(6, 0, 1.8, 14, 3.2, 'cover'),
    W(0, 0, 2.4, 2.4, 2.2, 'crate'),

    // Cover tengah-depan (kiri & kanan, utara & selatan)
    W(-15, 17, 8, 1.8, 2.6, 'cover'),
    W(15, 17, 8, 1.8, 2.6, 'cover'),
    W(-15, -17, 8, 1.8, 2.6, 'cover'),
    W(15, -17, 8, 1.8, 2.6, 'cover'),

    // Cover lane samping
    W(-29, 10, 1.8, 8, 3.0, 'cover'),
    W(-29, -10, 1.8, 8, 3.0, 'cover'),
    W(29, 10, 1.8, 8, 3.0, 'cover'),
    W(29, -10, 1.8, 8, 3.0, 'cover'),

    // Blok sudut luar
    W(-42, 20, 3.6, 3.6, 3.2, 'crate'),
    W(-42, -20, 3.6, 3.6, 3.2, 'crate'),
    W(42, 20, 3.6, 3.6, 3.2, 'crate'),
    W(42, -20, 3.6, 3.6, 3.2, 'crate'),

    // Kotak kecil di dekat tengah
    W(-12.5, 11, 2.2, 2.2, 2.2, 'crate'),
    W(12.5, 11, 2.2, 2.2, 2.2, 'crate'),
    W(-12.5, -11, 2.2, 2.2, 2.2, 'crate'),
    W(12.5, -11, 2.2, 2.2, 2.2, 'crate'),

    // Barikade depan base (celah tengah 28 unit + celah samping)
    W(-21, 24, 14, 1.8, 2.6, 'base-blue'),
    W(21, 24, 14, 1.8, 2.6, 'base-blue'),
    W(-21, -24, 14, 1.8, 2.6, 'base-red'),
    W(21, -24, 14, 1.8, 2.6, 'base-red'),
  ],
  pickups: [
    { x: 0, z: 15 },
    { x: 0, z: -15 },
    { x: -38, z: 0 },
    { x: 38, z: 0 },
    { x: -20, z: 0 },
    { x: 20, z: 0 },
  ],
  // Spawn tengah-belakang untuk pemain; sekutu di sisi kiri/kanan agar tidak
  // menghalangi pandangan saat countdown.
  spawns: {
    blue: [
      { x: 0, z: 33 },
      { x: -14, z: 31 },
      { x: 14, z: 31 },
      { x: -22, z: 30 },
      { x: 22, z: 30 },
    ],
    red: [
      { x: 0, z: -33 },
      { x: -14, z: -31 },
      { x: 14, z: -31 },
      { x: -22, z: -30 },
      { x: 22, z: -30 },
    ],
  },
  basePads: {
    blue: { x: 0, z: 30, w: 28, d: 8, color: 0x38bdf8 },
    red: { x: 0, z: -30, w: 28, d: 8, color: 0xfb7185 },
  },
};

export const WALL_STYLE = {
  boundary: { color: 0x1c2740, top: 0x2a3a5a },
  wall: { color: 0x33445f, top: 0x455a7d },
  cover: { color: 0x2f405c, top: 0x40557a },
  crate: { color: 0x465a7a, top: 0x5b7398 },
  'base-blue': { color: 0x1f4a6b, top: 0x2d6d9c },
  'base-red': { color: 0x5c2737, top: 0x8a3a4f },
};

export function wallColor(kind) {
  return (WALL_STYLE[kind] || WALL_STYLE.wall).color;
}

export function wallTopColor(kind) {
  return (WALL_STYLE[kind] || WALL_STYLE.wall).top;
}
