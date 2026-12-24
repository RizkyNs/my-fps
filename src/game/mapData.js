// ============================================================================
// Dua layout Skor Attack. Bentuk modular, semua geometri di bidang lantai.
// Ide flow: FFA = loop kompak dan beberapa sudut flank; TIM = tiga jalur silang.
// Inspirasi prinsip (bukan salinan): Dust2 / arena FPS — orientasi, loops,
// pemutus garis pandang, dan posisi berisiko dengan pickup sebagai daya tarik.
// ============================================================================

const W = (x, z, w, d, h = 2.4, kind = 'cover') => ({ x, z, w, d, h, kind });
const bounds = (halfW, halfD) => ({ minX: -halfW, maxX: halfW, minZ: -halfD, maxZ: halfD });

function boundary(halfW, halfD) {
  return [
    W(0, -halfD - 1, halfW * 2 + 4, 2, 5, 'boundary'),
    W(0, halfD + 1, halfW * 2 + 4, 2, 5, 'boundary'),
    W(-halfW - 1, 0, 2, halfD * 2 + 4, 5, 'boundary'),
    W(halfW + 1, 0, 2, halfD * 2 + 4, 5, 'boundary'),
  ];
}

/**
 * SCRAPYARD CIRCUIT — FFA.
 * Loop kompak: yard terbuka di tengah, workshop rapat di utara,
 * depot bertumpuk visual di selatan, jalur samping dan cross-cut.
 */
export const FFA_MAP = {
  id: 'scrapyard-circuit',
  name: 'SCRAPYARD CIRCUIT',
  subtitle: 'FFA · LOOP KOMPAK · 6 PETARUNG',
  playerSpawn: { x: 0, z: 23 },
  halfW: 36,
  halfD: 28,
  bounds: bounds(36, 28),
  theme: { floor: ['#302b2a', '#211e20', '#151518'], accent: '#d99a57', secondary: '#778b8c' },
  walls: [
    ...boundary(36, 28),
    // Tengah: tower / kontainer pemutus LOS; 4 akses diagonal.
    W(0, 0, 4.6, 4.6, 3.1, 'landmark'),
    W(-7.4, -6.2, 7.4, 1.8, 2.2), W(7.4, 6.2, 7.4, 1.8, 2.2),
    W(7.4, -6.2, 1.8, 7.4, 2.2), W(-7.4, 6.2, 1.8, 7.4, 2.2),
    // Utara: workshop rapat, dua pintu masuk dan cover ber-offset.
    W(-18, -17, 22, 1.8, 3.0, 'crate'), W(18, -17, 22, 1.8, 3.0, 'crate'),
    W(-28, -11.5, 1.8, 11, 3.0, 'crate'), W(28, -11.5, 1.8, 11, 3.0, 'crate'),
    W(-18, -7, 8, 1.5, 2.2), W(18, -7, 8, 1.5, 2.2),
    W(-11, -12, 1.5, 5, 2.1), W(12, -12, 1.5, 5, 2.1),
    // Selatan: depot zig-zag membentuk loop pendek untuk close-range.
    W(-20, 17, 18, 1.8, 3.0, 'crate'), W(20, 17, 18, 1.8, 3.0, 'crate'),
    W(-29, 11, 1.8, 12, 3.0, 'crate'), W(29, 11, 1.8, 12, 3.0, 'crate'),
    W(-17, 8, 8, 1.5, 2.1), W(17, 8, 8, 1.5, 2.1),
    W(-11, 13, 1.5, 5, 2.1), W(12, 13, 1.5, 5, 2.1),
    // Side loops + focal-point cover; jalur luar selalu tersambung.
    W(-31, 0, 1.5, 8, 2.0), W(31, 0, 1.5, 8, 2.0),
    W(-24, -1, 5, 1.5, 2.0), W(24, 1, 5, 1.5, 2.0),
    W(-16, 3, 2.2, 4.5, 2.0), W(16, -3, 2.2, 4.5, 2.0),
    // Hub cover: dua peti, menyisakan sightline pendek tapi bukan cross-map.
    W(-3, 12, 3.2, 2.4, 1.7, 'crate'), W(3, -12, 3.2, 2.4, 1.7, 'crate'),
  ],
  pickups: [
    { x: 0, z: -10, type: 'overdrive' },
    { x: -25, z: 4, type: 'medkit' }, { x: 25, z: -4, type: 'medkit' },
    { x: -4, z: -13, type: 'shield' }, { x: 4, z: 13, type: 'shield' },
    { x: -21, z: -10, type: 'overdrive' }, { x: 21, z: 10, type: 'overdrive' },
    { x: -21, z: 10, type: 'shield' }, { x: 21, z: -10, type: 'medkit' },
  ],
  // Spawns berada di kantong berbeda; pemilih spawn tetap memperhitungkan jarak.
  spawns: [
    { x: -31, z: -22 }, { x: 0, z: -23 }, { x: 31, z: -22 },
    { x: -34, z: 0 }, { x: 34, z: 0 },
    { x: -31, z: 22 }, { x: 0, z: 23 }, { x: 31, z: 22 },
    { x: -23, z: -21 }, { x: 23, z: -21 }, { x: -23, z: 21 }, { x: 23, z: 21 },
  ],
  teamSpawns: { blue: [], red: [] },
};

/**
 * REACTOR YARD — TIM 3v3.
 * Tiga lane timur-barat yang dibungkus jalur rotasi utara/selatan;
 * cross-links memungkinkan rotasi tanpa satu lorong wajib.
 */
export const TEAM_MAP = {
  id: 'reactor-yard',
  name: 'REACTOR YARD',
  subtitle: 'TIM 3v3 · TIGA LANE · ROTASI SILANG',
  playerSpawn: { x: -39, z: 0 },
  halfW: 44,
  halfD: 30,
  bounds: bounds(44, 30),
  theme: { floor: ['#292b2b', '#1d2022', '#121518'], accent: '#5eaaa2', secondary: '#9c8159' },
  walls: [
    ...boundary(44, 30),
    // Arena tengah: reaktor berbentuk oktagon dari cover pendek (4 sisi terbuka).
    W(-3.5, -4.6, 1.8, 1.8, 2.6, 'landmark'), W(3.5, -4.6, 1.8, 1.8, 2.6, 'landmark'),
    W(-3.5, 4.6, 1.8, 1.8, 2.6, 'landmark'), W(3.5, 4.6, 1.8, 1.8, 2.6, 'landmark'),
    W(-4.6, -3.5, 1.8, 1.8, 2.6, 'landmark'), W(-4.6, 3.5, 1.8, 1.8, 2.6, 'landmark'),
    W(4.6, -3.5, 1.8, 1.8, 2.6, 'landmark'), W(4.6, 3.5, 1.8, 1.8, 2.6, 'landmark'),
    W(-9, -9, 5, 1.5, 2.0), W(9, 9, 5, 1.5, 2.0),
    W(-9, 9, 1.5, 5, 2.0), W(9, -9, 1.5, 5, 2.0),
    // Lane tengah: staggered cover, tembus pandang pendek, tidak ada LOS spawn-to-spawn.
    W(-20, 0, 6, 1.8, 2.2), W(20, 0, 6, 1.8, 2.2),
    W(-31, -5, 2, 8, 2.6, 'crate'), W(31, 5, 2, 8, 2.6, 'crate'),
    // Lane utara: dua power-position simetris + cover pembatas.
    W(-25, -19, 13, 1.8, 3.2, 'crate'), W(25, -19, 13, 1.8, 3.2, 'crate'),
    W(-17, -24, 1.8, 7, 2.4), W(17, -14, 1.8, 7, 2.4),
    W(-34, -13, 6, 1.5, 2.0), W(34, -25, 6, 1.5, 2.0),
    // Lane selatan: lebih rapat untuk close push / flank.
    W(-25, 19, 13, 1.8, 3.2, 'crate'), W(25, 19, 13, 1.8, 3.2, 'crate'),
    W(-17, 14, 1.8, 7, 2.4), W(17, 24, 1.8, 7, 2.4),
    W(-34, 25, 6, 1.5, 2.0), W(34, 13, 6, 1.5, 2.0),
    // Cross-links / hub entry cover: membatasi crossfire sambil tetap punya rotasi.
    W(-12, -17, 1.5, 7, 2.1), W(12, -17, 1.5, 7, 2.1),
    W(-12, 17, 1.5, 7, 2.1), W(12, 17, 1.5, 7, 2.1),
    W(-36, 0, 1.6, 9, 2.4), W(36, 0, 1.6, 9, 2.4),
  ],
  pickups: [
    { x: 0, z: -13, type: 'overdrive' },
    { x: 0, z: 13, type: 'shield' },
    { x: -25, z: -4, type: 'medkit' }, { x: 25, z: 4, type: 'medkit' },
    { x: 0, z: 23, type: 'medkit' },
    { x: -32, z: -24, type: 'overdrive' }, { x: 32, z: 24, type: 'overdrive' },
    { x: -29, z: 23, type: 'shield' }, { x: 29, z: -23, type: 'shield' },
    { x: 29, z: 23, type: 'overdrive' },
  ],
  spawns: [],
  teamSpawns: {
    blue: [
      { x: -39, z: -22 }, { x: -39, z: 0 }, { x: -39, z: 22 },
      { x: -34, z: -22 }, { x: -34, z: 0 }, { x: -34, z: 22 },
    ],
    red: [
      { x: 39, z: -22 }, { x: 39, z: 0 }, { x: 39, z: 22 },
      { x: 34, z: -22 }, { x: 34, z: 0 }, { x: 34, z: 22 },
    ],
  },
};

export const MAPS = { ffa: FFA_MAP, team: TEAM_MAP };
// Backward-compatible default; active World/Game receives the chosen map explicitly.
export const MAP = FFA_MAP;

const WALL_STYLE = {
  boundary: { color: 0x292a2e, top: 0x687477 },
  landmark: { color: 0x55504a, top: 0xe3ad64 },
  crate: { color: 0x48413a, top: 0xb58a5f },
  cover: { color: 0x353b40, top: 0x718a8d },
};

export function wallColor(kind) { return (WALL_STYLE[kind] || WALL_STYLE.cover).color; }
export function wallTopColor(kind) { return (WALL_STYLE[kind] || WALL_STYLE.cover).top; }
