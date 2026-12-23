# MY FPS — Arena 4v4

Arena shooter **4 vs 4** melawan bot AI yang cepat dimainkan langsung di browser — terutama di **HP Android (landscape)** dan juga PC. Dibangun dengan **Three.js + Vite**, model bot **GLB** beranimasi, dan seluruh suara dibuat prosedural via Web Audio (tanpa aset audio).

> Live: [my-fpsgame.vercel.app](https://my-fpsgame.vercel.app) · Dibuat oleh [@rnscuy](https://instagram.com/rnscuy)

## Fitur Utama

- **Match ringkas 4v4** — kamu + 3 sekutu vs 4 bot musuh. Menang bila mencapai **40 kill** atau skor tertinggi saat **3 menit** habis.
- **Landscape-first + fullscreen otomatis** — menekan **MAIN** langsung masuk layar penuh dan mengunci orientasi landscape (Android Chrome). Ada juga tombol fullscreen manual di sudut kanan atas sejak layar menu.
- **Kontrol HP yang jelas** — joystick kiri untuk bergerak, geser layar untuk membidik (**tanpa** ikut menembak), tombol **FIRE** besar yang **bisa digeser untuk membidik sambil menembak**, plus tombol **LOMPAT** dan **RELOAD** terpisah. (Di PC: WASD + mouse, klik kiri tembak, Spasi lompat, R reload.)
- **Flow lengkap tanpa reload halaman** — Loading → Menu → Countdown 3-2-1 → Main → Jeda → Hasil → **Main Lagi / Menu Utama**. Statistik match terakhir tersimpan di `localStorage`.
- **Model GLB beranimasi** — bot memakai model robot low-poly `robot.glb` dengan warna tim biru/merah, animasi Idle, Running, Jump, dan Death.
- **AI dengan pathfinding A*** — bot punya FOV, line-of-sight, reaction time, memori target, strafing, mencari medkit saat HP rendah, dan 3 level kesulitan (Mudah / Sedang / Sulit).
- **Peta simetris berbasis data** — 3 lane dengan cover, barikade base, base pad biru/merah, dan 6 titik medkit yang di-render ke minimap.
- **Combat** — hitscan terpadu untuk pemain & bot, **headshot ×2**, magazine 24 peluru + reload, spread saat bergerak/lompat, recoil, muzzle flash, tracer & impact pooling, spawn protection 2,5 detik, health bar bot saat terluka.
- **Game feel** — hitmarker (putih / emas headshot / merah kill), popup `HEADSHOT` / `KILL` / `+35 HP`, arah serangan, vignette damage, killfeed, getaran HP (haptic), SFX Web Audio, tombol mute.
- **Pengaturan tersimpan** — sensitivitas aim, volume, kualitas grafis (Auto / Tinggi / Hemat), kesulitan bot, getaran.
- **Performa mobile** — kualitas grafis adaptif (auto menurunkan resolusi render bila FPS turun), geometry tembok di-merge, effects pooling, minimap 10 Hz, tanpa shadow map.

## Aturan Match

| Item | Nilai |
| --- | --- |
| Format | 4v4 (pemain + 3 sekutu vs 4 bot) |
| Durasi | 3 menit |
| Target menang | 40 kill |
| HP | 100 |
| Damage | 25 (headshot ×2 = 50) |
| Magazine | 24 peluru · reload 1,15 detik |
| Respawn | 3 detik + spawn protection 2,5 detik |
| Medkit | +35 HP, muncul lagi setelah 12 detik |

## Kontrol

| Platform | Bergerak | Bidik | Tembak | Lompat | Reload |
| --- | --- | --- | --- | --- | --- |
| **HP Landscape** | Joystick kiri | Geser layar (area bidik) atau geser di tombol **FIRE** | Tahan tombol **FIRE** | **LOMPAT** | **RELOAD** |
| **PC** | `W` `A` `S` `D` | Mouse (klik kanan layar untuk mengunci kursor) | Klik kiri | `Spasi` | `R` |

Tombol di sudut kanan atas: **⏸ Jeda**, **suara (mute)**, **layar penuh**. Di HP portrait akan muncul layar "Putar HP ke landscape"; pertandingan otomatis dijeda bila HP diputar ke portrait.

## Menjalankan Secara Lokal

Butuh Node.js ≥ 20.19.

```bash
npm install
npm run dev        # server pengembangan (bisa diakses dari HP di jaringan yang sama)
npm run build      # build produksi ke folder dist/
npm run preview    # menyajikan hasil build di http://localhost:4173
```

Atau buka langsung versi live di [my-fpsgame.vercel.app](https://my-fpsgame.vercel.app).

### Deploy ke Vercel

Repo terhubung ke Vercel; setiap push ke branch `main` otomatis build (`npm run build`) dan deploy ke [my-fpsgame.vercel.app](https://my-fpsgame.vercel.app). Konfigurasi build ada di `vercel.json`.

## Struktur Proyek

```
my-fps/
├── index.html                 # shell UI: layar, HUD, tombol
├── package.json               # Vite + three + font Rajdhani
├── vite.config.js
├── vercel.json                # buildCommand + outputDirectory
├── public/
│   ├── favicon.svg
│   └── models/robot.glb       # model bot GLB (CC0)
├── src/
│   ├── main.js                # bootstrap: renderer, asset, loop, handler UI
│   ├── styles.css             # semua styling (menu, HUD, modal, kontrol sentuh)
│   ├── core/
│   │   ├── config.js          # tuning gameplay, kesulitan, default settings
│   │   ├── storage.js         # localStorage (settings & statistik)
│   │   ├── audio.js           # SFX prosedural Web Audio
│   │   ├── input.js           # keyboard/mouse + joystick, drag aim, tombol sentuh
│   │   └── fullscreen.js      # requestFullscreen + orientation lock
│   ├── game/
│   │   ├── Game.js            # state machine, match loop, hitscan, respawn, skor
│   │   ├── combatant.js       # data petarung + health bar sprite
│   │   ├── models.js          # load & clone GLB, pewarnaan tim, animasi
│   │   ├── mapData.js         # definisi map, spawn, pickup (data-driven)
│   │   ├── world.js           # bangun arena, collision, raycast, minimap base
│   │   ├── effects.js         # pool tracer & impact
│   │   └── viewmodel.js       # senjata first-person + recoil/reload/muzzle flash
│   ├── ai/
│   │   ├── navigation.js      # grid + A* pathfinding
│   │   └── ai.js              # FOV, LOS, reaction, combat, strafe, heal, patrol
│   └── ui/
│       ├── ui.js              # manajemen layar, HUD, hasil, toast
│       └── minimap.js         # render minimap 10 Hz
└── docs/
    ├── CHANGELOG.md
    ├── GAME_DESIGN.md
    ├── ARCHITECTURE.md
    └── TESTING.md
```

## Kredit & Lisensi

- Model bot: **RobotExpressive** oleh [Quaternius](https://quaternius.com) (CC0), diambil dari contoh resmi three.js.
- Font UI: **Rajdhani** (SIL Open Font License) via `@fontsource/rajdhani`.
- Library: [Three.js](https://threejs.org/) (MIT), [Vite](https://vite.dev/) (MIT).
- Kode game: dibuat oleh pemilik repo. Belum ada lisensi terbuka eksplisit — hubungi pemilik repo untuk penggunaan ulang.
