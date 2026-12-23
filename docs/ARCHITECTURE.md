# ARCHITECTURE — MY FPS v2.0

## 1. Gambaran Besar

Repo lama hanya berisi satu `index.html` (~1.500 baris) dengan semua hal bercampur dan Three.js dari CDN. v2.0 memecahnya menjadi modul ES yang di-bundle **Vite** dengan **Three.js dari npm** (tanpa CDN, tanpa file `three.min.js` terpisah).

```
index.html (shell DOM)
   │  styles.css + @fontsource/rajdhani
   ▼
src/main.js  ── bootstrap ──────────────────────────────────────────────
   │  - buat WebGLRenderer, Scene, Camera
   │  - World (arena) + NavGrid + Effects + Viewmodel
   │  - UI (layar/HUD) + Input + AudioManager + storage settings
   │  - loadRobotAsset('/models/robot.glb')
   │  - new Game(...) → game.start() → game.toMenu()
   ▼
src/game/Game.js  ── state machine + loop + simulasi ──────────────────
   ├─ Combatant[] (player + 7 bot)       ── src/game/combatant.js
   ├─ pickups[]                           ── dibuat dari MAP.pickups
   ├─ updatePlayer()  ── Input, World collision, Viewmodel, UI
   ├─ updateBotAI()   ── src/ai/ai.js ── NavGrid (A*), World LOS
   ├─ resolveShot()   ── World.raycastWalls + raySphere + applyDamage
   ├─ updatePickups()
   ├─ endMatch()      ── UI results + storage stats
   └─ _trackPerformance() ── adaptasi pixelRatio (mode Auto)
```

## 2. Tanggung Jawab Modul

### `src/core/`
| File | Isi |
| --- | --- |
| `config.js` | Semua konstanta gameplay: `CONFIG`, `DIFFICULTY`, `BOT_NAMES`, `DEFAULT_SETTINGS`, `STORAGE_KEYS`. |
| `storage.js` | Baca/tulis `localStorage` dengan fallback aman (`myfps:settings:v2`, `myfps:stats:v2`). |
| `audio.js` | `AudioManager`: Web Audio, master gain, noise buffer sekali, semua SFX prosedural (`shoot`, `hit`, `kill`, `hurt`, `pickup`, `jump`, `reload`, `empty`, `countdown`, `go`, `victory`, `defeat`, `ui`). Menghormati mute/volume. |
| `fullscreen.js` | `enterFullscreen()`, `exitFullscreen()`, `toggleFullscreen()`, `isFullscreen()`. Request fullscreen + `screen.orientation.lock('landscape')` dengan try/catch. |
| `input.js` | `Input`: keyboard, mouse pointer-lock, pointer events sentuh (joystick, drag aim, tombol FIRE/LOMPAT/RELOAD). Mendeteksi perangkat sentuh via `matchMedia('(pointer: coarse)')`. Mengakumulasi `lookDX/DY` yang dikonsumsi Game tiap frame. |

### `src/game/`
| File | Isi |
| --- | --- |
| `Game.js` | Orkestrator: state (`menu`, `countdown`, `playing`, `paused`, `ended`), render loop (`requestAnimationFrame`), timer & skor, spawn/respawn, AI context, hitscan (`resolveShot`, `_applyDamage`, `_killEntity`), pickup, hasil match, resize, kualitas adaptif. |
| `combatant.js` | Data satu petarung: posisi kaki (`pos`), HP, K/D/A, ammo/reload, spawn protection, model robot + health bar sprite, `resetForMatch()`. |
| `models.js` | `loadRobotAsset()` via `GLTFLoader`, normalisasi skala/bbox, `createRobotInstance()` via `SkeletonUtils.clone`, pewarnaan material per tim, `AnimationMixer` + helper `play()`. |
| `mapData.js` | Data murni: `MAP` (halfW/halfD, bounds, walls, pickups, spawns, basePads), `WALL_STYLE`, `wallColor`, `wallTopColor`. |
| `world.js` | `World`: lampu, lantai bertekstur canvas, base pad, tembok ter-merge, daftar collider AABB, `isBlocked(x,z,r)`, `raycastWalls()`, `buildMinimapBase()`, `minimapPoint()`. |
| `effects.js` | `Effects`: pool 24 tracer (`THREE.Line`) & 22 impact (`Mesh`), tanpa alokasi per tembakan; `spawnTracer`, `spawnImpact`, `update`, `clear`. |
| `viewmodel.js` | `Viewmodel`: senjata prosedural di kamera; `fire()`, `setReloading(progress)`, `setVisible()`, `update(dt, state)` untuk recoil, flash, sway, bob, animasi reload. |

### `src/ai/`
| File | Isi |
| --- | --- |
| `navigation.js` | `NavGrid` 2×2 unit (50×36), `blocked` bitmap, `nearestFree`, `lineFree`, `randomFreePoint`, `findPath()` A* 8 arah dengan MinHeap, buffer `_seen/_closedStamp/_g/_came` dipakai ulang, dan path smoothing. |
| `ai.js` | `createBotState`, `resetBotState`, `alertBot`, `updateBotAI`: persepsi FOV+LOS, state PATROL/SEARCH/COMBAT/HEAL, strafe & jaga jarak, lompat dodge, menembak dengan spread, deteksi stuck, gravitasi. |

### `src/ui/`
| File | Isi |
| --- | --- |
| `ui.js` | Semua manipulasi DOM: layar loading/menu/pause/results, modal howto/settings, tombol util (jeda/mute/fullscreen), sinkronisasi settings, HUD (health, ammo, skor, timer, KDA, spawn protect, reload, hitmarker, popup, killfeed, damage arrow, death overlay), hasil match. Cache `_c` mencegah penulisan DOM berulang. |
| `minimap.js` | `Minimap`: menyimpan canvas statis hasil `world.buildMinimapBase()` lalu menggambar pickup, entitas, dan panah pemain; dipanggil 10 Hz. |

### `src/main.js`
- Impor font & CSS.
- Membuat renderer (`antialias` sesuai kualitas awal, `powerPreference: 'high-performance'`), scene, kamera (order rotasi `YXZ`), world, nav, effects, viewmodel.
- Membuat `UI` dengan handler (`onPlay` memanggil `enterFullscreen()` sinkron lalu `game.startMatch()`), lalu `Input` dengan callback `onPointerLockLost`.
- Loading GLB dengan progress bar; bila gagal menampilkan pesan error.
- Listener `resize`, `orientationchange`, `visibilitychange`; class `is-touch` (dari Input) & `is-portrait` di `<body>`; auto-pause bila HP diputar ke portrait saat main.
- Debug hook `window.__MYFPS` untuk smoke test.

## 3. State Machine

| State | `#app[data-state]` | HUD | Touch controls | Pointer lock | Update loop |
| --- | --- | --- | --- | --- | --- |
| Loading | `loading` | tidak | tidak | - | belum mulai |
| Menu | `menu` | tidak | tidak | - | kamera orbit + bot idle |
| Countdown | `countdown` | ya | tidak | diminta | countdown 3→1, mixer idle |
| Playing | `playing` | ya | ya (touch) | aktif (desktop) | simulasi penuh |
| Paused | `paused` | ya (blur) | tidak | lepas | dibekukan |
| Ended | `ended` | tidak | tidak | lepas | dibekukan, modal hasil |

Transisi penting:
- `startMatch()` dipanggil dari klik `MAIN` / `MAIN LAGI` → meminta fullscreen (hanya dari `MAIN` di `main.js`), reset semua entity/pickup/efek/HUD, spawn awal, masuk `countdown`.
- `beginPlaying()` → beri spawn protection 2,5 dtk, aktifkan input, `MULAI!`.
- `pauseGame()` dari tombol jeda, `Esc` (pointer lock hilang), pindah tab, atau rotasi portrait.
- `endMatch(reason)` → hitung hasil, simpan statistik, tampilkan results; tidak pernah reload halaman.

## 4. Simulasi per Frame (`playing`)

1. Kurangi `matchTimer`; update teks timer hanya bila detik berubah; cek waktu habis.
2. `_updatePlayer`:
   - konsumsi `lookDX/DY` → `yawView/pitchView` (skala 0,0042 touch / 0,0021 mouse × sensitivitas);
   - reload (progress → HUD + viewmodel);
   - bila mati: hitung mundur respawn;
   - gerak: vektor maju/samping dari yaw, velocity smoothing `1 − e^(−11·dt)`, collision sumbu-X lalu sumbu-Z (`world.isBlocked`);
   - lompat & gravitasi; posisi kamera = kaki + `eyeHeight`, rotasi = pitch (+ camKick), yaw;
   - firing: cek fireRate, panggil `_shootPlayer` → spread, viewmodel.fire, audio, recoil, `resolveShot`, auto-reload saat ammo 0.
3. Loop bot: bila mati → update mixer Death & cek respawn; bila hidup → catat posisi, `updateBotAI`, sinkronkan posisi/rotasi/animation (Jump/Running/Idle), mixer update.
4. Pickup: animasi, cek overlap (radius 1,7) untuk entity hidup dengan HP < max → heal +35, respawn 12 dtk.
5. Efek update; viewmodel update (sway/bob/recoil/reload); minimap 10 Hz.
6. Render + `_trackPerformance` (adaptasi pixelRatio di mode Auto).

## 5. Data & Collision

- **Collider**: array AABB `{minX,maxX,minZ,maxZ,h,kind}` dibangun dari `MAP.walls` (termasuk tutup tipis 0,09).
- **Movement collision**: 2D (`isBlocked`) — bounds arena + AABB diperluas radius entity; gerak per sumbu agar bisa meluncur di tembok.
- **Ray-AABB** (`raycastWalls`): slab intersection di 3 sumbu dengan tinggi tembok; dipakai untuk hitscan, LOS bot, dan impact.
- **Hitbox entity**: dua bola (badan & kepala) relatif terhadap `pos.y` (kaki). Tidak bergantung pada mesh GLB sehingga konsisten dan murah.
- **Navigasi**: sel 2 unit diblokir bila `world.isBlocked(center, botRadius + 0,18)`; A* diagonal tidak boleh memotong sudut.

## 6. Penyimpanan (`localStorage`)

- `myfps:settings:v2`: `{ sensitivity, volume, muted, quality, difficulty, haptics }`.
- `myfps:stats:v2`: `{ lastMatch: { result, blueScore, redScore, kills, deaths, assists, date }, bestKills }`.

Semua akses dibungkus try/catch agar tetap jalan di mode privat.

## 7. Build & Deploy

- `npm run dev` — Vite dev server (`--host` agar bisa dibuka dari HP di LAN).
- `npm run build` — output ke `dist/` (JS ±660 KB / ±174 KB gzip; CSS ±27 KB).
- `vercel.json`: `buildCommand: npm run build`, `outputDirectory: dist`.
- Model & favicon ada di `public/` sehingga disalin apa adanya ke `dist/`.
