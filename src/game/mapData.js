// ============================================================================
// Map arena retro arcade — kecil, simetris, cepat untuk Skor Attack FFA.
// Semua berbasis data: ubah angka di sini tanpa menyentuh kode dunia.
// ============================================================================

const W = (x, z, w, d, h, kind = 'cover') => ({ x, z, w, d, h, kind });

export const MAP = {
  halfW: 34,
  halfD: 24,
  bounds: { minX: -34, maxX: 34, minZ: -24, maxZ: 24 },
  walls: [
    // Dinding batas arena (68 × 48)
    W(0, -25, 72, 2, 5, 'boundary'),
    W(0, 25, 72, 2, 5, 'boundary'),
    W(-35, 0, 2, 52, 5, 'boundary'),
    W(35, 0, 2, 52, 5, 'boundary'),

    // Pilar tengah
    W(0, 0, 4, 4, 3.0, 'pillar'),

    // Kubus diagonal tengah
    W(-8, 8, 2.6, 2.6, 2.2, 'crate'),
    W(8, 8, 2.6, 2.6, 2.2, 'crate'),
    W(-8, -8, 2.6, 2.6, 2.2, 'crate'),
    W(8, -8, 2.6, 2.6, 2.2, 'crate'),

    // Cover horizontal kiri/kanan
    W(-17, 7, 6, 1.8, 2.2, 'cover'),
    W(17, 7, 6, 1.8, 2.2, 'cover'),
    W(-17, -7, 6, 1.8, 2.2, 'cover'),
    W(17, -7, 6, 1.8, 2.2, 'cover'),

    // Dinding vertikal lane samping
    W(-27, 0, 1.8, 9, 2.6, 'cover'),
    W(27, 0, 1.8, 9, 2.6, 'cover'),

    // Cover depan-belakang
    W(-10, 17, 4, 1.8, 2.2, 'crate'),
    W(10, 17, 4, 1.8, 2.2, 'crate'),
    W(-10, -17, 4, 1.8, 2.2, 'crate'),
    W(10, -17, 4, 1.8, 2.2, 'crate'),
  ],
  pickups: [
    // medkit (+40 HP)
    { x: 0, z: 15, type: 'medkit' },
    { x: 0, z: -15, type: 'medkit' },
    { x: -22, z: 0, type: 'medkit' },
    { x: 22, z: 0, type: 'medkit' },
    // overdrive (fire rate ×1.75, 8 dtk)
    { x: -20, z: -16, type: 'overdrive' },
    { x: 20, z: 16, type: 'overdrive' },
    // shield (+50 overshield, 12 dtk)
    { x: 20, z: -16, type: 'shield' },
    { x: -20, z: 16, type: 'shield' },
  ],
  // Titik spawn FFA (jarak aman dari tembok & pickup)
  spawns: [
    { x: 0, z: 20 },
    { x: 0, z: -20 },
    { x: -29, z: 19 },
    { x: 29, z: 19 },
    { x: -29, z: -19 },
    { x: 29, z: -19 },
    { x: -21, z: 12 },
    { x: 21, z: 12 },
    { x: -21, z: -12 },
    { x: 21, z: -12 },
  ],
};

export const WALL_STYLE = {
  boundary: { color: 0x160d33, top: 0x22d3ee },
  pillar: { color: 0x5b21b6, top: 0xfde047 },
  crate: { color: 0x9d2b7a, top: 0xff8ad8 },
  cover: { color: 0x263a8f, top: 0x38bdf8 },
};

export function wallColor(kind) {
  return (WALL_STYLE[kind] || WALL_STYLE.cover).color;
}

export function wallTopColor(kind) {
  return (WALL_STYLE[kind] || WALL_STYLE.cover).top;
}
