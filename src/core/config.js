// ============================================================================
// Konfigurasi gameplay — Skor Attack retro arcade (v3.0)
// ============================================================================

export const TEAM_BLUE = 'blue';
export const TEAM_RED = 'red';

export const CONFIG = {
  // ---- mode: SKOR ATTACK (FFA atau TIM vs bot) ----
  mode: 'score-attack',
  matchDuration: 90,       // detik (FFA)
  teamMatchDuration: 120,  // detik (TIM)
  respawnTime: 1.6,         // detik (pemain)
  botRespawnTime: 2.0,      // detik (bot)
  spawnProtection: 1.5,     // detik kebal setelah respawn
  botCount: 5,             // total bot (FFA: 5 musuh · TIM: 2 sekutu + 3 musuh)
  teamAllies: 2,           // bot di tim pemain saat mode TIM (3v3 total)
  maxHealth: 100,
  regenDelay: 3.5,          // detik tanpa damage sebelum HP regen
  regenRate: 16,            // HP per detik
  maxShield: 50,

  weapon: {
    damage: 34,             // 3 tembakan badan untuk kill
    headshotMultiplier: 2,  // 2 headshot = kill
    fireRate: 150,          // ms (tanpa ammo / reload)
    range: 85,
    spreadBase: 0.0018,
    spreadMove: 0.008,
    spreadAir: 0.022,
    recoil: 0.011,
  },

  player: {
    speed: 11.0,
    damping: 22,            // responsif, hampir tanpa delay
    jumpSpeed: 7.6,
    gravity: 22,
    eyeHeight: 2.25,
    radius: 0.7,
    dashSpeed: 27,
    dashDuration: 0.16,
    dashCooldown: 1.7,
  },

  bot: {
    speed: 6.2,
    radius: 0.7,
    height: 2.7,
    eyeHeight: 2.1,
    viewDistance: 70,
    fov: 2.1,               // ~120°
  },

  // Sensitivitas bidik (radian per piksel CSS, sebelum pengali setting).
  controls: {
    touchLook: 0.0058,
    mouseLook: 0.0021,
  },

  // Hitbox bola (relatif terhadap kaki entity).
  bodySphere: { y: 1.15, r: 0.82 },
  headSphere: { y: 2.25, r: 0.44 },

  // ---- skor & combo ----
  score: {
    kill: 100,
    headshotBonus: 50,
    comboWindow: 4.0,       // detik untuk melanjutkan combo
    maxCombo: 8,
    multiKillWindow: 1.6,   // DOUBLE KILL / RAMPAGE
    ranks: [
      { rank: 'S', min: 6500 },
      { rank: 'A', min: 4200 },
      { rank: 'B', min: 2500 },
      { rank: 'C', min: 1200 },
      { rank: 'D', min: 0 },
    ],
    // Rank TIM dihitung dari margin (kill tim pemain − kill tim musuh).
    teamRanks: [
      { rank: 'S', min: 12 },
      { rank: 'A', min: 7 },
      { rank: 'B', min: 3 },
      { rank: 'C', min: -2 },
      { rank: 'D', min: -999 },
    ],
    teamWinBonus: 500,
  },

  // ---- power-up ----
  powerups: {
    medkit: { heal: 40, respawn: 12 },
    overdrive: { duration: 8, fireRateMult: 1.75, respawn: 16 },
    shield: { amount: 50, duration: 12, respawn: 16 },
  },

  difficulty: {
    easy: {
      label: 'Mudah', reaction: 0.72, spread: 0.08, shotGap: 760,
      viewDistance: 58, damageMult: 0.62, strafeChance: 0.3, headAim: 0.05,
    },
    normal: {
      label: 'Sedang', reaction: 0.44, spread: 0.042, shotGap: 540,
      viewDistance: 70, damageMult: 0.8, strafeChance: 0.5, headAim: 0.14,
    },
    hard: {
      label: 'Sulit', reaction: 0.26, spread: 0.024, shotGap: 400,
      viewDistance: 82, damageMult: 1.0, strafeChance: 0.7, headAim: 0.28,
    },
  },
};

export const BOT_NAMES = ['BYTE', 'FLUX', 'NEON', 'RIOT', 'VOID'];

export const STORAGE_KEYS = {
  settings: 'myfps:settings:v3',
  stats: 'myfps:stats:v3',
  layout: 'myfps:layout:v1',
};

export const DEFAULT_SETTINGS = {
  sensitivity: 1,
  volume: 70,
  muted: false,
  quality: 'auto',      // auto | high | low
  difficulty: 'normal',
  haptics: true,
  showFps: false,
};
