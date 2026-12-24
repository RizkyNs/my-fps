// ============================================================================
// Single-floor coastal industrial locations with distinct districts and loops.
// Collision/pathfinding intentionally use the same simple AABB ground plane.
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

/** Breakwater Port — open FFA harbor, container blocks, warehouses & dry dock. */
export const FFA_MAP = {
  id: 'breakwater-port',
  name: 'BREAKWATER PORT',
  subtitle: 'FFA · HARBOR DISTRICTS · 6 FIGHTERS',
  playerSpawn: { x: 0, z: 35 },
  halfW: 52,
  halfD: 40,
  bounds: bounds(52, 40),
  theme: {
    floor: ['#343330', '#252729', '#171a1d'], accent: '#d49a50', secondary: '#6e9ba0',
    layout: 'harbor',
    districts: [
      { x: -31, z: -23, w: 27, d: 21, name: 'CONTAINER YARD', color: '#bf8748' },
      { x: 27, z: -25, w: 34, d: 19, name: 'DRY DOCK 04', color: '#6e9da0' },
      { x: -29, z: 23, w: 30, d: 22, name: 'WAREHOUSE ROW', color: '#9a7251' },
      { x: 27, z: 24, w: 32, d: 21, name: 'FUEL PIER', color: '#b7904f' },
    ],
  },
  walls: [
    ...boundary(52, 40),
    // Container yard: grouped stacks, with broad gaps for three routes through.
    W(-43, -30, 13, 3.2, 3.2, 'container'), W(-43, -25.8, 13, 3.2, 3.2, 'container'),
    W(-27, -31, 3.2, 11, 3.2, 'container'), W(-23, -31, 3.2, 11, 3.2, 'container'),
    W(-43, -13, 13, 3.2, 3.2, 'container'), W(-27, -13, 3.2, 9, 3.2, 'container'),
    W(-36, -21.5, 8, 2.2, 2.0, 'cover'), W(-18, -23, 7, 2.2, 1.8, 'crate'),
    // Warehouse row: long sheds with open loading doors and corner approaches.
    W(-43, 14, 16, 2.2, 4.2, 'warehouse'), W(-43, 34, 16, 2.2, 4.2, 'warehouse'),
    W(-34, 24, 2.2, 9, 4.2, 'warehouse'), W(-52, 24, 2.2, 7, 4.2, 'warehouse'),
    W(-22, 17, 8, 2.2, 2.4, 'crate'), W(-21, 31, 7, 2.2, 2.4, 'crate'),
    // Dry dock basin: broad open center framed by dock walls and crane supports.
    W(25, -35, 27, 2.2, 3.0, 'dock'), W(42, -25, 2.2, 18, 3.0, 'dock'),
    W(18, -17, 2.2, 10, 3.0, 'dock'), W(29, -17, 15, 2.2, 3.0, 'dock'),
    W(21, -27, 7, 2.0, 2.0, 'cover'), W(34, -18, 2.0, 7, 2.0, 'cover'),
    W(14, -34, 2.0, 7, 2.0, 'cover'),
    // Ship assembly and crane machinery: low blockers, not a wall maze.
    W(2, -30, 5, 5, 3.0, 'landmark'), W(8, -34, 3, 3, 2.4, 'crate'),
    W(5, -24, 3, 3, 2.4, 'crate'), W(11, -28, 2, 6, 2.2, 'cover'),
    // Fuel pier: two compact service compounds with generous entrances.
    W(22, 15, 17, 2.2, 3.8, 'warehouse'), W(43, 15, 13, 2.2, 3.8, 'warehouse'),
    W(14, 24, 2.2, 9, 3.8, 'warehouse'), W(34, 23, 2.2, 7, 3.2, 'dock'),
    W(22, 33, 17, 2.2, 3.8, 'warehouse'), W(45, 32, 9, 2.2, 3.0, 'crate'),
    W(20, 20, 6, 2, 2.0, 'crate'), W(44, 24, 4, 2, 2.0, 'cover'),
    // Harbor center: bollards, gantry supports and scattered low cargo.
    W(-8, -5, 2.2, 8, 2.5, 'cover'), W(8, 5, 2.2, 8, 2.5, 'cover'),
    W(-4, 8, 5, 2.0, 2.1, 'crate'), W(5, -10, 6, 2.0, 2.1, 'crate'),
    W(0, 19, 8, 2.0, 2.0, 'cover'), W(1, -3, 3, 3, 3.4, 'landmark'),
    // Outer service roads stay connected and give FFA flank / escape routes.
    W(-47, -1, 2.0, 8, 2.0, 'cover'), W(48, -5, 2.0, 10, 2.0, 'cover'),
    W(-17, 4, 8, 2.0, 2.0, 'crate'), W(18, 6, 8, 2.0, 2.0, 'crate'),
    W(-4, 31, 2.0, 7, 2.0, 'cover'), W(7, 32, 6, 2.0, 2.0, 'crate'),
    W(-10, -38, 7, 1.8, 1.7, 'cover'), W(-2, -37, 2, 4, 1.7, 'cover'),
  ],
  pickups: [
    { x: -33, z: -17, type: 'overdrive' }, { x: -24, z: -8, type: 'medkit' },
    { x: 28, z: -29, type: 'shield' }, { x: 0, z: -18, type: 'medkit' },
    { x: -37, z: 24, type: 'shield' }, { x: -15, z: 23, type: 'overdrive' },
    { x: 28, z: 24, type: 'medkit' }, { x: 44, z: 3, type: 'overdrive' },
    { x: -19, z: 12, type: 'shield' }, { x: 3, z: 35, type: 'medkit' },
  ],
  spawns: [
    { x: -47, z: -35 }, { x: -7, z: -35 }, { x: 46, z: -35 },
    { x: -47, z: 8 }, { x: 47, z: 8 },
    { x: -47, z: 25 }, { x: 6, z: 36 }, { x: 47, z: 25 },
    { x: -16, z: -6 }, { x: 15, z: -9 }, { x: -14, z: 10 }, { x: 13, z: 11 },
  ],
  teamSpawns: { blue: [], red: [] },
};

/** Tidal Works — mirrored 3-lane team facility with a lock-gate conflict hub. */
export const TEAM_MAP = {
  id: 'tidal-works',
  name: 'TIDAL WORKS',
  subtitle: 'TEAM 3v3 · THREE LANES · LOCK-GATE HUB',
  playerSpawn: { x: -47, z: 0 },
  halfW: 54,
  halfD: 38,
  bounds: bounds(54, 38),
  theme: {
    floor: ['#2e3432', '#202728', '#141b1e'], accent: '#57aaa4', secondary: '#b58a54',
    layout: 'tidal',
    districts: [
      { x: 0, z: -25, w: 86, d: 20, name: 'NORTH CAUSEWAY', color: '#b58a54' },
      { x: 0, z: 0, w: 28, d: 23, name: 'LOCK GATE 7', color: '#63b5ac' },
      { x: 0, z: 25, w: 86, d: 20, name: 'SOUTH PIPELINE', color: '#668d91' },
    ],
  },
  walls: [
    ...boundary(54, 38),
    // Lock gate hub: four paired piers frame entrances from all three lanes.
    W(-5, -7, 3.4, 4, 4.2, 'landmark'), W(5, -7, 3.4, 4, 4.2, 'landmark'),
    W(-5, 7, 3.4, 4, 4.2, 'landmark'), W(5, 7, 3.4, 4, 4.2, 'landmark'),
    W(-11, -1, 3, 8, 2.5, 'dock'), W(11, 1, 3, 8, 2.5, 'dock'),
    W(-16, -13, 7, 2, 2.3, 'crate'), W(16, 13, 7, 2, 2.3, 'crate'),
    // North causeway: staggered freight blocks; three passages and outer loop.
    W(-36, -29, 18, 3, 3.3, 'container'), W(-13, -29, 9, 3, 3.3, 'container'),
    W(14, -29, 15, 3, 3.3, 'container'), W(38, -29, 17, 3, 3.3, 'container'),
    W(-43, -23, 3, 9, 3.0, 'container'), W(-27, -21, 3, 8, 3.0, 'container'),
    W(28, -22, 3, 9, 3.0, 'container'), W(45, -22, 3, 9, 3.0, 'container'),
    W(-36, -15, 15, 2, 2.4, 'crate'), W(37, -15, 15, 2, 2.4, 'crate'),
    W(-19, -19, 7, 2, 2.0, 'cover'), W(20, -18, 7, 2, 2.0, 'cover'),
    // Middle connection from spawn pockets to the lock gate; breaks sightlines.
    W(-39, -8, 3, 9, 2.7, 'dock'), W(39, 8, 3, 9, 2.7, 'dock'),
    W(-31, 0, 12, 2, 2.3, 'crate'), W(31, 0, 12, 2, 2.3, 'crate'),
    W(-21, 8, 7, 2, 2.0, 'cover'), W(21, -8, 7, 2, 2.0, 'cover'),
    // South pipeline lane: service sheds and pipe supports as distinct shapes.
    W(-37, 29, 18, 3, 3.4, 'warehouse'), W(-13, 29, 10, 3, 3.4, 'warehouse'),
    W(14, 29, 15, 3, 3.4, 'warehouse'), W(38, 29, 17, 3, 3.4, 'warehouse'),
    W(-45, 22, 3, 9, 3.1, 'warehouse'), W(-28, 21, 3, 8, 3.1, 'dock'),
    W(27, 22, 3, 9, 3.1, 'dock'), W(45, 22, 3, 9, 3.1, 'warehouse'),
    W(-37, 15, 15, 2, 2.5, 'crate'), W(36, 15, 15, 2, 2.5, 'crate'),
    W(-19, 19, 7, 2, 2.0, 'cover'), W(20, 18, 7, 2, 2.0, 'cover'),
    // Edge catwalk piers and pump housings form safe flank links, not dead ends.
    W(-51, -4, 2, 7, 2.2, 'cover'), W(51, 4, 2, 7, 2.2, 'cover'),
    W(-8, -34, 6, 2, 2.1, 'crate'), W(8, 34, 6, 2, 2.1, 'crate'),
    W(0, -19, 4, 4, 3.2, 'landmark'), W(0, 19, 4, 4, 3.2, 'landmark'),
  ],
  pickups: [
    { x: 0, z: 0, type: 'overdrive' }, { x: -19, z: -5, type: 'medkit' },
    { x: 19, z: 5, type: 'medkit' }, { x: 0, z: -13, type: 'shield' },
    { x: 14, z: 18, type: 'shield' }, { x: -38, z: -34, type: 'overdrive' },
    { x: 38, z: 34, type: 'overdrive' }, { x: -38, z: 34, type: 'medkit' },
    { x: 38, z: -34, type: 'shield' }, { x: 0, z: 33, type: 'medkit' },
  ],
  spawns: [],
  teamSpawns: {
    blue: [
      { x: -48, z: -31 }, { x: -48, z: -1 }, { x: -48, z: 31 },
      { x: -43, z: -34 }, { x: -43, z: 1 }, { x: -43, z: 34 },
    ],
    red: [
      { x: 48, z: -31 }, { x: 48, z: 1 }, { x: 48, z: 31 },
      { x: 43, z: -34 }, { x: 43, z: -1 }, { x: 43, z: 34 },
    ],
  },
};

export const MAPS = { ffa: FFA_MAP, team: TEAM_MAP };
export const MAP = FFA_MAP;

const WALL_STYLE = {
  boundary: { color: 0x292a2e, top: 0x687477 },
  landmark: { color: 0x5e5749, top: 0xf0c15f },
  container: { color: 0x49545a, top: 0xe59a45 },
  warehouse: { color: 0x4b4943, top: 0xb58a54 },
  dock: { color: 0x435655, top: 0x7dc1b7 },
  crate: { color: 0x514538, top: 0xc59a62 },
  cover: { color: 0x383f42, top: 0x819a98 },
};

export function wallColor(kind) { return (WALL_STYLE[kind] || WALL_STYLE.cover).color; }
export function wallTopColor(kind) { return (WALL_STYLE[kind] || WALL_STYLE.cover).top; }
