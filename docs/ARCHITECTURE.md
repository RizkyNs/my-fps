# ARCHITECTURE — MY FPS ARCADE v3.1

## 1. Gambaran Besar

Aplikasi statis Vite + Three.js yang seluruhnya modular di `src/`. Tidak ada backend; state persisten memakai `localStorage`.

```
index.html (shell DOM: menu, HUD, modal, layout editor, touch controls)
   │  styles.css + font Rajdhani & Press Start 2P
   ▼
src/main.js  ── bootstrap ───────────────────────────────────────────────
   │  - WebGLRenderer (antialias hanya untuk kualitas "high")
   │  - Scene, Camera (fov 72), World, NavGrid, Effects, Viewmodel
   │  - UI, Input, LayoutEditor, AudioManager, storage settings
   │  - loadRobotAsset() untuk karakter Astronaut / Pirate / Hero CC0
   │  - applyLayout(getLayout()) + resize/orientation/visibility listener
   │  - new Game(...) → start() → toMenu()
   ▼
src/game/Game.js ── state machine + loop + simulasi ────────────────────
   ├─ Combatant[] (FFA: player ffaId 0 + 5 bot ffaId 1..5)
   │                 (TIM: player+2 sekutu ffaId 0, 3 musuh ffaId 1)
   ├─ pickups[] (medkit / overdrive / shield)
   ├─ _updatePlayer()  → look, dash, gerak, lompat, regen, shield, tembak
   ├─ _updateBotAI()   → src/ai/ai.js → NavGrid A*, World LOS
   ├─ resolveShot()    → World.raycastWalls + raySphere + _applyDamage
   ├─ _killEntity()    → skor, combo, popup, killfeed, respawn
   ├─ _updatePickups() → efek power-up
   ├─ endMatch()       → rank, simpan rekor, layar hasil
   └─ _trackPerformance()/_raf() → render + kualitas adaptif + FPS
```

## 2. Tanggung Jawab Modul

### `src/core/`
| File | Isi |
| --- | --- |
| `config.js` | `CONFIG` (mode Skor Attack, weapon, player+dash, bot, score/combo/rank, powerups, difficulty), `BOT_NAMES`, `STORAGE_KEYS`, `DEFAULT_SETTINGS`. |
| `storage.js` | Baca/tulis aman `localStorage`: settings (`myfps:settings:v3`), stats & rekor (`myfps:stats:v3`), `saveLastMatch()` mengembalikan `{ stats, isNewBest }`. |
| `controlsLayout.js` | Layout default kontrol (`x,y` 0..1, `scale` 0.7–1.45), `normalizeLayout`, `loadLayout`, `saveLayoutToStorage`, `resetLayout`, `applyLayout` (set posisi/ukuran/font inline), `controlPixelSize`, `layoutToJSON`, `parseLayoutJSON`, `downloadLayoutFile`. |
| `audio.js` | `AudioManager` Web Audio: SFX prosedural (shoot, hit, kill, hurt, pickup, jump, dash, overdrive, shieldUp, combo, newBest, death, victory, defeat, countdown, go, ui, empty, reload). Master gain mengikuti volume/mute. |
| `fullscreen.js` | `enterFullscreen`, `exitFullscreen`, `toggleFullscreen`, `isFullscreen`; request fullscreen + `screen.orientation.lock('landscape')` dengan try/catch. |
| `input.js` | `Input`: keyboard/mouse pointer-lock (termasuk `Shift` dash), separuh kiri untuk joystick gerak mengambang, separuh kanan dan drag pada FIRE untuk aim; FIRE tetap menembak saat di-drag dan multi-touch didukung. Menyediakan `consumeLook/Jump/Dash`, `getMoveAxes`. |

### `src/game/`
| File | Isi |
| --- | --- |
| `Game.js` | State machine (`menu`, `countdown`, `playing`, `paused`, `ended`), loop rAF, timer Skor Attack, map aktif sesuai mode, skor/combo/rank, power-up, dash/FOV kick, regen, respawn, hitscan, hasil, kualitas adaptif, FPS meter. |
| `combatant.js` | Data petarung: `ffaId`, posisi kaki, HP, shield/overdrive/dash timer, statistik kill/death, bubble + cincin spawn protection, model GLB + health bar sprite. |
| `models.js` | `loadRobotAsset` (GLTFLoader + normalisasi tinggi + bounding sphere ×1,6), `createRobotInstance` (SkeletonUtils.clone, mixer + `play()`), variasi Astronaut/Pirate/Hero, aksen bahu/dada, dan marker tim depth-tested serta distance-faded. |
| `mapData.js` | Data murni dua layout: `breakwater-port` FFA (104×80) dan `tidal-works` TIM (108×76), masing-masing dengan distrik tematik, bounds, collider, pickup dan spawn. |
| `models.js` | Memuat 3 variasi humanoid GLB CC0 dengan rig bersama; alias animasi idle/run/jump/death dan aksen faksi yang menjaga palet karakter. |
| `world.js` | Lampu netral, lantai dan distrik bertema, obstacle ter-merge per jenis, crane/tangki/lock gate/pipa dekoratif beserta collider support solid, `setMap`, `isBlocked`, `raycastWalls`, minimap base per map. |
| `effects.js` | Pool 24 tracer (`Line`) & 22 impact (`Mesh`), tanpa alokasi per tembakan. |
| `viewmodel.js` | Senjata prosedural di kamera: `fire()`, `setOverdrive()`, `update(dt, {lookDX,lookDY,moving,grounded})` untuk recoil/flash/sway/bob. |

### `src/ai/`
| File | Isi |
| --- | --- |
| `navigation.js` | `NavGrid` sel 2 unit mengikuti bounds world aktif, bitmap blocked, A* 8 arah + MinHeap + buffer reuse + path smoothing; rebuild saat mode mengganti map. |
| `ai.js` | `updateBotAI`: persepsi FOV+LOS (abaikan target kebal), state PATROL/SEARCH/COMBAT/HEAL, strafe & spacing, dodge jump, menembak dengan spread/damage kesulitan, cari **medkit** saja, deteksi stuck. Faksi memakai `ffaId`. |

### `src/ui/`
| File | Isi |
| --- | --- |
| `ui.js` | Semua DOM UI: loading, menu, best stats, modal howto/settings, util bar, HUD (skor, timer, combo pill, HP, buff, killfeed, spawn protect, dash cooldown, hitmarker, popup + sub skor, damage arrows, death overlay), hasil (rank, skor, NEW BEST, statistik), FPS meter, toast. Cache `_c` mencegah tulis DOM berulang. |
| `minimap.js` | Layer statis + titik pickup berwarna, bot magenta, panah pemain; dipanggil 10 Hz. |
| `layoutEditor.js` | Mode `body.layout-editing`: kontrol asli bisa di-drag (pointer capture), pilih kontrol, atur skala via slider/−+, clamp terhadap toolbar/hint/bar bawah, reset, unduh template, upload template + validasi, simpan. |

## 3. State Machine

| State | `#app[data-state]` | HUD | Touch controls | Pointer lock | Loop |
| --- | --- | --- | --- | --- | --- |
| `loading` | `loading` | tidak | tidak | - | belum mulai |
| `menu` | `menu` | tidak | tidak | - | kamera orbit + bot/pickup idle |
| `countdown` | `countdown` | ya | tidak | diminta | mixer idle + angka 3-2-1 |
| `playing` | `playing` | ya | ya (touch) | aktif (desktop) | simulasi penuh |
| `paused` | `paused` | ya (di belakang modal) | tidak | lepas | dibekukan |
| `ended` | `ended` | tidak | tidak | lepas | beku + modal hasil |

`body.layout-editing` menampilkan `#touch-controls` di atas backdrop & menampilkan `#screen-layout` (editor) di perangkat apa pun; `util-bar` & rotate overlay disembunyikan.

## 4. Alur Frame `playing`

1. Timer berkurang; teks timer berubah tiap detik; `<= 0` → `endMatch()`.
2. `_updatePlayer`:
   - konsumsi look (skala 0,0058 touch / 0,0021 mouse × sensitivitas) → yaw/pitch;
   - jika mati: hitung mundur respawn; kembali.
   - regen HP; expiry shield/overdrive (ubah warna aksen viewmodel);
   - dash: konsumsi `dashQueued` → set `dashUntil/dashReadyAt/dashDir`; selama dash velocity = dashSpeed×dir, selain itu smoothing `1 − e^(−22·dt)`;
   - collision per sumbu (`world.isBlocked`), lompat & gravitasi, kamera + FOV kick;
   - firing (tanpa reload): interval `fireRate / (overdrive ? 1.75 : 1)` → `_shootPlayer`;
   - update HUD: spawn protect, dash cooldown, buff, combo expiry + progress.
3. Loop bot: mati → mixer Death + cek respawn; hidup → `updateBotAI`, sinkron posisi/rotasi, animasi Jump/Running/Idle, mixer.
4. `_updatePickups`: animasi bob; pemain mengambil medkit/overdrive/shield; bot hanya medkit saat HP ≤ 70; respawn timer.
5. `effects.update`, `viewmodel.update`, minimap 10 Hz, FPS meter 2 Hz (bila aktif).
6. `renderer.render` + `_trackPerformance` (Auto: pixelScale adaptif).

## 5. Combat & Skor

- **Hitscan terpadu** (`resolveShot`): semua entity dengan `ffaId` berbeda diuji bola badan (y 1,15 r 0,82) & kepala (y 2,25 r 0,44) terhadap ray; target terdekat sebelum tembok menang; kepala → damage ×2. Origin pemain = mata kamera; arah = yaw/pitch + spread (0,0018 dasar + 0,008 bergerak + 0,022 udara).
- **Shield pemain** menyerap damage sebelum HP; sisa damage masuk ke HP.
- **Kematian** (`_killEntity`): bila pembunuh adalah pemain → combo naik/turun, skor `(100 + 50 headshot) × combo`, popup (`KILL`/`HEADSHOT`/`DOUBLE KILL`/`RAMPAGE!`) + sub `+nilai ×combo`; killfeed; korban bot main Death + respawn 2 dtk; korban pemain → overlay TEWAS + respawn 1,6 dtk & combo reset.
- **Akhir match**: rank dari ambang `CONFIG.score.ranks`, simpan `{score, rank, kills, deaths, bestCombo, accuracy, date}` lewat storage; `NEW BEST` jika melebihi rekor.

## 6. Layout & Template

- Default layout & ukuran dasar ada di `controlsLayout.js`.
- `applyLayout()` menulis inline `left/top/width/height/font-size/transform` pada `#btn-fire`, `#btn-dash`, `#btn-jump`, `#joystick-zone`; dipanggil saat boot, resize, perubahan editor/import/reset.
- `#touch-controls` berada di luar `#hud` agar bisa ditampilkan di mode editor tanpa HUD.
- File template JSON: `{ app, type, version, exportedAt, controls }`; importer menerima juga objek `controls` mentah, melakukan clamp & fallback ke default per kontrol.

## 7. Build & Deploy

- `npm run dev` / `npm run build` (Vite 7) / `npm run preview`.
- `vercel.json`: `buildCommand: npm run build`, `outputDirectory: dist`.
- Dependensi runtime: `three`, `@fontsource/rajdhani`, `@fontsource/press-start-2p`; dev: `vite`.
- Aset publik: `public/models/{astronaut,pirate,hero}.glb` (Vuena CC0) dan `CC0-LICENSE.txt`, `public/favicon.svg`.
