# Changelog

Semua perubahan penting pada proyek MY FPS dicatat di file ini.

## [2.0.1] — 2026-12-23 — Perbaikan Kontrol Tembak & Bidik di HP

- **Tombol FIRE diperbesar** dari 80–88 px menjadi **108–116 px** (dengan label "geser untuk bidik"), posisi LOMPAT & RELOAD disesuaikan agar tidak bertabrakan.
- **Geser di tombol FIRE untuk membidik sambil menembak** — pointer capture pada tombol FIRE kini juga mengakumulasi `lookDX/lookDY`, jadi satu jempol kanan bisa menahan tembakan sekaligus mengarahkan bidikan.
- Pointer lain tetap bisa menggeser area bidik secara bersamaan (multi-touch).
- **Sensitivitas sentuh dinaikkan** dari 0,0042 → 0,0058 rad/px CSS (dipindah ke `CONFIG.controls.touchLook`), tetap bisa diatur lewat slider Sensitivitas Aim.
- Teks Cara Bermain & dokumentasi diperbarui.

## [2.0.0] — 2026-12-23 — Rombak Total (Vite + Modular + Flow Baru)

Rombak menyeluruh: arsitektur, alur permainan, UI, AI, map, model 3D, kontrol HP, dan performa.

### Arsitektur & Tooling
- Migrasi dari satu `index.html` (~1.500 baris) menjadi modul ES di `src/` yang di-bundle **Vite 7**.
- **Three.js 0.180 dari npm** (dibundel) — tidak ada lagi CDN; file `three.min.js` lokal dihapus.
- Font **Rajdhani** di-bundle via `@fontsource/rajdhani` (subset latin).
- `package.json` (scripts `dev`, `build`, `preview`; engines Node ≥ 20.19), `vite.config.js`, `vercel.json`, `.gitignore`, `public/favicon.svg`.
- Dokumentasi baru: `README.md`, `docs/GAME_DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/TESTING.md`, dan changelog ini.

### Flow & Game Design
- Aturan match lebih ringkas: **4v4** (pemain + 3 sekutu vs 4 bot), **3 menit**, target **40 kill**.
- State machine penuh: `menu → countdown → playing ⇄ paused → ended`, tanpa `location.reload()`.
- **Countdown 3-2-1-MULAI!**, spawn protection 2,5 detik, spawn point aman (jauh dari musuh, tidak menumpuk).
- Layar hasil menampilkan **kedua tim** (8 baris), MVP, highlight pemain, alasan selesai, ringkasan K/D/A + waktu; tombol **MAIN LAGI** (reset state) dan **MENU UTAMA**.
- Auto-pause saat pindah tab/aplikasi (`visibilitychange`), saat pointer lock lepas (`Esc`), dan saat HP diputar ke portrait.
- Statistik match terakhir & rekor kill tersimpan di `localStorage`.

### Menu, HUD & UX
- Menu utama baru: badge aturan, judul, tagline, pemilih kesulitan (Mudah/Sedang/Sulit), tombol `MAIN`, modal **CARA BERMAIN** dan **PENGATURAN**, statistik match terakhir; latar 3D arena dengan kamera orbit & bot idle.
- Pengaturan tersimpan: sensitivitas aim (0,4–2,0×), volume, kualitas grafis (Auto/Tinggi/Hemat), kesulitan bot, getaran HP.
- HUD baru: pill skor–timer–target, panel HP + KDA, panel ammo, killfeed, minimap baru (base pad + pickup + panah pemain), pill spawn protect, hint reload dengan progress bar, overlay kematian, arah serangan, vignette damage.
- **Landscape-first**: overlay "Putar HP ke Landscape" di perangkat sentuh portrait; layout dipadatkan otomatis pada tinggi ≤ 480px (Galaxy A14) dan aman terhadap notch (`safe-area-inset`).
- Tombol utility pojok kanan atas: jeda (hanya saat main), mute, dan **fullscreen manual sejak menu**.

### Fullscreen & Orientasi
- Menekan **MAIN** memanggil `requestFullscreen()` secara sinkron dalam user gesture → layar penuh otomatis, lalu `screen.orientation.lock('landscape')` bila didukung (semua kegagalan ditangani).
- Tombol fullscreen manual untuk toggle masuk/keluar; ikon berubah sesuai status.

### Kontrol HP
- **Tombol FIRE terpisah** (tahan untuk menembak) — menggeser layar untuk membidik **tidak lagi otomatis menembak**.
- Tombol **LOMPAT** dan **RELOAD** terpisah; joystick diperbaiki dengan pointer capture.
- Deteksi perangkat sentuh via `pointer: coarse` (bukan `ontouchstart`).
- Sensitivitas aim dapat diatur; kontrol sentuh hanya tampil saat state `playing`.

### Model 3D & Viewmodel
- Bot memakai **model GLB** `public/models/robot.glb` (RobotExpressive, CC0): skinned mesh, pewarnaan material per tim (biru/merah), 4 animasi (Idle, Running, Jump, Death), clone skeleton via `SkeletonUtils`.
- Health bar bot: sprite canvas yang hanya muncul saat bot terluka, diposisikan tepat di atas kepala.
- Viewmodel senjata first-person baru (prosedural) dengan muzzle flash, recoil, sway, bob, dan animasi reload.

### Map
- Arena baru **100 × 72** yang simetris dan berbasis data (`mapData.js`): 3 lane, cover tengah/samping, blok sudut, barikade base dengan celah, base pad berteks hazard biru/merah, 6 titik medkit.
- Lantai bertekstur grid prosedural; pencahayaan hemisphere + 2 directional.
- Tembok digabung (merge) per jenis → ~12 draw call.

### Combat
- Hitscan **terpadu** untuk pemain & bot (`resolveShot`): ray-AABB ke tembok + uji bola badan/kepala; headshot damage ×2.
- Magazine 24 peluru + reload 1,15 detik (manual & otomatis); spread dasar/bergerak/di udara; recoil kamera.
- Spawn protection benar-benar memblokir damage (dan bot mengabaikan target yang kebal).
- Medkit +35 HP, respawn 12 detik; health bar bot, killfeed, dan assist dihitung dari attacker terakhir.

### AI
- Bot tidak lagi berupa silinder / jalan lurus: **A\* pathfinding** di grid 2×2 dengan path smoothing, FOV + line-of-sight, reaction time, memori target, state PATROL/SEARCH/COMBAT/HEAL.
- Strafing & jaga jarak saat duel, lompat dodge sesekali, mencari medkit saat HP ≤ 52, deteksi stuck yang memilih ulang tujuan.
- 3 preset kesulitan (reaction, spread, shot gap, jarak pandang, damage, akurasi bidik kepala).

### Performa
- Renderer `powerPreference: 'high-performance'`; kualitas Auto dengan **pixel ratio adaptif** (turun saat FPS < 42, naik saat > 57), preset Hemat (tanpa antialias, DPR 0,8), Tinggi (DPR 2).
- Object pooling untuk tracer (24) & impact (22); tidak ada alokasi geometry/material per tembakan.
- Raycast tembok berbasis matematika (bukan `raycaster.intersectObjects` ke `scene.children`), LOS bot di-throttle.
- Geometri tembok di-merge, pickup 1 draw call, frustum culling bot aktif.
- Minimap dirender 10 Hz di atas layer statis; penulisan DOM HUD di-cache; audio noise buffer dibuat sekali.

### Audio & Haptic
- SFX lebih lengkap: tembakan, kosong, reload, kena, headshot, kill, sakit, pickup, lompat, mati, countdown, mulai, menang, kalah, UI.
- Master gain mengikuti volume/mute; getaran HP diatur lewat pengaturan.

### Verifikasi
Lihat `docs/TESTING.md` — build Vite sukses, smoke test headless Chrome (mobile 915×412, portrait 412×915, desktop 1280×720) tanpa error konsol.

## [1.1.0] — 2026-12-23 — Game Feel & Feedback

- Audio SFX Web Audio + tombol mute.
- Hitmarker (kena/headshot/kill), popup `HEADSHOT`/`KILL`, crosshair pulse.
- Headshot ×2, muzzle flash + recoil, impact peluru, health bar bot, getaran HP.
- Perbaikan posisi tombol mute & `safeLock` untuk pointer lock.

## [1.0.0] — Sebelumnya

Versi awal dari repo [RizkyNs/my-fps](https://github.com/RizkyNs/my-fps): FPS 7v7 Three.js r128 dari CDN dalam satu file `index.html`.
