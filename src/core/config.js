// ============================================================================
// Konfigurasi gameplay — ubah angka di sini untuk tuning cepat.
// ============================================================================

export const TEAM_BLUE = 'blue';
export const TEAM_RED = 'red';

export const CONFIG = {
  // Pertandingan ringkas: 4v4, 3 menit atau 40 kill.
  teamSize: 4,             // pemain + 3 sekutu vs 4 musuh
  matchDuration: 180,      // detik
  killTarget: 40,
  respawnTime: 3,          // detik
  spawnProtection: 2.5,    // detik kebal setelah respawn
  maxHealth: 100,
  pickupHeal: 35,
  pickupRespawn: 12,       // detik

  weapon: {
    damage: 25,
    headshotMultiplier: 2,
    fireRate: 140,         // ms antar tembakan pemain
    range: 85,
    magazine: 24,
    reloadTime: 1.15,
    spreadBase: 0.0022,
    spreadMove: 0.012,
    spreadAir: 0.028,
    recoil: 0.012,         // radian kick kamera per tembakan
  },

  player: {
    speed: 9.2,
    accel: 58,
    damping: 11,
    jumpSpeed: 7.2,
    gravity: 21,
    eyeHeight: 2.25,
    radius: 0.7,
    maxFall: -25,
  },

  bot: {
    speed: 5.7,
    radius: 0.7,
    height: 2.7,
    eyeHeight: 2.1,
    viewDistance: 82,
    fov: 2.0,              // radian (~115°)
  },

  // Sensitivitas bidik (radian per piksel CSS, sebelum pengali setting).
  controls: {
    touchLook: 0.0058,
    mouseLook: 0.0021,
  },

  // Hitbox bola (relatif terhadap kaki entity).
  bodySphere: { y: 1.15, r: 0.82 },
  headSphere: { y: 2.25, r: 0.44 },

  difficulty: {
    easy: {
      label: 'Mudah', reaction: 0.72, spread: 0.075, shotGap: 720,
      viewDistance: 62, damageMult: 0.75, strafeChance: 0.35, headAim: 0.08,
    },
    normal: {
      label: 'Sedang', reaction: 0.44, spread: 0.038, shotGap: 500,
      viewDistance: 80, damageMult: 1, strafeChance: 0.55, headAim: 0.18,
    },
    hard: {
      label: 'Sulit', reaction: 0.26, spread: 0.02, shotGap: 380,
      viewDistance: 95, damageMult: 1, strafeChance: 0.75, headAim: 0.32,
    },
  },
};

export const BOT_NAMES = {
  blue: ['Rekan 1', 'Rekan 2', 'Rekan 3'],
  red: ['Musuh 1', 'Musuh 2', 'Musuh 3', 'Musuh 4'],
};

export const STORAGE_KEYS = {
  settings: 'myfps:settings:v2',
  stats: 'myfps:stats:v2',
};

export const DEFAULT_SETTINGS = {
  sensitivity: 1,
  volume: 70,
  muted: false,
  quality: 'auto',      // auto | high | low
  difficulty: 'normal',
  haptics: true,
};
