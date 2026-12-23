# GAME DESIGN — MY FPS v2.0

Dokumen ini menjelaskan alur permainan, aturan, kontrol, AI, peta, dan keputusan desain utama.

## 1. Tujuan & Pillar

- **Sekali buka langsung paham** — satu tombol utama `MAIN`, satu aturan sederhana: 4v4, 40 kill atau 3 menit.
- **Satu sesi HP = 3 menit** — cukup singkat untuk dites berulang, cukup panjang untuk terasa seperti pertandingan.
- **Landscape-first** — pengalaman utama adalah layar penuh mendatar dengan joystick kiri dan tombol aksi di kanan.
- **Umpan balik jelas** — setiap tembakan, kena, headshot, kill, dan respawn punya respons visual + audio + haptic.

## 2. Flow Permainan

```
Loading (muat model GLB)
   ↓
Main Menu ──► Cara Bermain / Pengaturan (modal)
   │
   └─► [MAIN] ──► enterFullscreen() + orientation lock
                     ↓
                 Countdown 3 · 2 · 1 · MULAI!  (bot & pemain dibekukan)
                     ↓
                 PLAYING ◄──────────────┐
                  │  │                  │
                  │  ├─► Paused ────► Resume / Pengaturan / Menu
                  │  │      (Esc / pindah tab / tombol jeda)
                  │  │
                  │  └─► Kematian pemain → respawn 3 detik (match tetap jalan)
                  │
                  └─► Skor ≥ 40 atau waktu habis
                           ↓
                      RESULTS (kedua tim, MVP, highlight pemain)
                        ├─► MAIN LAGI  → reset state, kembali ke Countdown (tanpa reload)
                        └─► MENU UTAMA → kembali ke Main Menu (tanpa reload)
```

Semua perpindahan layar terjadi di dalam satu halaman; tidak ada `location.reload()`.

## 3. Aturan Pertandingan

| Aturan | Nilai | Ada di |
| --- | --- | --- |
| Tim | Biru: pemain + 3 bot sekutu · Merah: 4 bot | `CONFIG.teamSize`, `BOT_NAMES` |
| Durasi | 180 detik | `CONFIG.matchDuration` |
| Target kill | 40 | `CONFIG.killTarget` |
| HP | 100 | `CONFIG.maxHealth` |
| Damage | 25 · headshot ×2 (50) | `CONFIG.weapon` |
| Fire rate pemain | 140 ms | `CONFIG.weapon.fireRate` |
| Magazine | 24 · reload 1,15 detik | `CONFIG.weapon` |
| Respawn | 3 detik | `CONFIG.respawnTime` |
| Spawn protection | 2,5 detik (tidak bisa dilukai, bot juga mengabaikan target kebal) | `CONFIG.spawnProtection` |
| Medkit | +35 HP, respawn 12 detik, 6 titik | `CONFIG.pickupHeal`, `MAP.pickups` |
| Skor pemain | `kill×10 + assist×5 − death×2` | `Combatant.scoreValue` |

Pemenang: tim dengan skor kill lebih tinggi saat waktu habis, atau tim pertama yang mencapai 40 kill. Skor sama = seri.

## 4. Kontrol

### HP (landscape, sentuh)
- **Joystick kiri** — bergerak relatif terhadap arah hadap kamera.
- **Area bidik (seluruh layar di luar tombol)** — geser untuk mengubah yaw/pitch. **Tidak** menembak.
- **Tombol FIRE** (besar, 108–116 px) — tahan untuk menembak otomatis sesuai fire rate, dan **geser di tombol FIRE untuk membidik sambil menembak** (satu jempol kanan). Bisa juga menahan FIRE dengan satu jari sementara jari lain menggeser area bidik.
- Sensitivitas sentuh default 0,0058 rad/px CSS (mouse 0,0021), dikali pengaturan Sensitivitas Aim (0,4–2,0×).
- **Tombol LOMPAT** — lompat (gravitasi 21, kecepatan lompat 7,2).
- **Tombol RELOAD** — isi ulang magazine; reload otomatis juga berjalan saat peluru habis.
- **Tombol jeda / mute / fullscreen** — pojok kanan atas.

### PC (keyboard + mouse)
- `W A S D` / panah: gerak · Mouse: bidik (klik kanan kiri pada layar untuk lock kursor) · Klik kiri: tembak · `Spasi`: lompat · `R`: reload.
- `Esc` melepas pointer lock dan otomatis menjeda pertandingan.

### Fullscreen & orientasi
- Menekan **MAIN** memanggil `document.documentElement.requestFullscreen()` secara sinkron di dalam handler klik (user gesture), lalu mencoba `screen.orientation.lock('landscape')` (Android Chrome). Semua kegagalan ditangkap tanpa error.
- Tombol fullscreen manual selalu tersedia di sudut kanan atas sejak menu.
- Di HP portrait, overlay "Putar HP ke Landscape" menutupi layar; jika pertandingan sedang berjalan, game otomatis dijeda.
- `visibilitychange` (pindah aplikasi/tab) saat playing → otomatis jeda.

## 5. Model 3D

- **Bot**: `public/models/robot.glb` (RobotExpressive, CC0) — 14 bagian skinned mesh, 14 klip animasi (Idle, Running, Jump, Death, dll.).
- Setiap bot memakai clone skeleton (`SkeletonUtils.clone`) dan material yang di-clone per tim:
  - Material `Main` → warna utama tim (biru `#38bdf8`, merah `#fb7185`) + emissive tipis.
  - Material `Grey` → armor bernuansa tim.
  - Material `Black` → gelap.
- Orientasi model: menghadap `+Z`; `root.rotation.y = yaw` dengan `forward = (sin yaw, 0, cos yaw)`.
- Skala dinormalisasi agar tinggi bot = 2,7 unit.
- **Viewmodel pemain**: senjata low-poly prosedural yang menempel di kamera (receiver, handguard, laras, stock, grip, magazine, sight, aksen tim), dengan muzzle flash, recoil, sway, bob, dan animasi reload.

## 6. Peta

- Ukuran arena: **100 × 72 unit** (`x ∈ [-50, 50]`, `z ∈ [-36, 36]`), simetris antara biru (`z+`) dan merah (`z−`).
- Layout 3 lane: tengah (dua pemisah vertikal + crate), kiri/kanan (cover vertikal + blok sudut), serta barikade di depan masing-masing base dengan celah tengah dan samping.
- Base pad biru di `z = +30`, merah di `z = −30`, dengan tekstur hazard bergaris warna tim.
- 6 titik medkit: tengah-utara/selatan, side lane kiri/kanan, dan dua di tengah.
- Seluruh definisi ada di `src/game/mapData.js` dan dirender ke 3D oleh `world.js` (tembok di-merge per jenis) serta ke minimap statis.

## 7. Sistem Tempur

- **Hitscan terpadu** (`Game.resolveShot`) dipakai pemain dan bot:
  1. Hitung jarak tembok terdekat dengan ray-AABB matematis (`World.raycastWalls`).
  2. Untuk setiap musuh hidup, uji ray terhadap dua bola: badan (`y=1.15, r=0.82`) dan kepala (`y=2.25, r=0.44`).
  3. Target valid = yang paling dekat sebelum tembok. Kepala lebih dekat → headshot ×2.
  4. Target dengan spawn protection menghentikan peluru tanpa damage (percikan biru).
- **Spread** pemain: 0,0022 dasar + 0,012 saat bergerak + 0,028 saat di udara.
- **Recoil**: kick kamera 0,012 rad per tembakan + dorongan viewmodel.
- **Reload**: manual (`RELOAD`/`R`) atau otomatis saat ammo habis.
- **Amplop suara & efek**: tracer pool 24, impact pool 22, muzzle flash 2 bidang menyilang, popup damage/headshot/kill.

## 8. AI Bot

State: `PATROL`, `SEARCH`, `COMBAT`, `HEAL`.

- **Persepsi** diperbarui tiap ±0,1–0,17 detik (stagger per bot): musuh dalam `viewDistance`, berada dalam FOV ±57,5° (kecuali jarak < 8), dan tidak terhalang tembok. Target dengan spawn protection diabaikan.
- **Reaction time**: saat target baru terlihat, bot menunggu `difficulty.reaction × 0,8–1,2` sebelum boleh menembak.
- **COMBAT**: menghadap target, menjaga jarak (maju bila > 24, mundur bila < 8), strafe kiri/kanan periodik, sesekali lompat dodge; menembak dengan spread & damage multiplier sesuai kesulitan.
- **SEARCH**: menuju posisi terakhir terlihat via A*; menyerah setelah ±2,4 detik tidak terlihat.
- **HEAL**: bila HP ≤ 52, cari medkit aktif terdekat dan tempuh dengan A*.
- **PATROL**: jelajah titik acak bebas via A*; mendeteksi stuck dan memilih ulang tujuan.
- **Navigasi**: grid 2×2 unit (50×36 sel), A* 8 arah tanpa memotong sudut, path smoothing berbasis line-of-sight grid, buffer pencarian dipakai ulang tanpa alokasi besar.
- **Difficulties** (`CONFIG.difficulty`):

| Level | Reaction | Spread | Shot gap | View | Damage | Strafe | Head aim |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mudah | 0,72 s | 0,075 | 720 ms | 62 | ×0,75 | 0,35 | 8% |
| Sedang | 0,44 s | 0,038 | 500 ms | 80 | ×1 | 0,55 | 18% |
| Sulit | 0,26 s | 0,020 | 380 ms | 95 | ×1 | 0,75 | 32% |

## 9. UI/UX

- **Menu**: badge aturan, judul besar, tagline, pemilih kesulitan, tombol `MAIN` (auto-fullscreen), `CARA BERMAIN`, `PENGATURAN`, statistik match terakhir, footer kredit. Latar belakang 3D arena dengan kamera orbit dan bot idle.
- **HUD**: skor & timer & target di tengah atas; HP + KDA + ammo + killfeed di kiri atas; minimap, jeda/mute/fullscreen di kanan atas; crosshair/hitmarker/popup di tengah; pill spawn protect di bawah skor; overlay kematian & vignette damage.
- **Kontrol sentuh** hanya muncul di perangkat pointer kasar (`pointer: coarse`) dan hanya saat state `playing`.
- **Hasil**: judul menang/kalah/seri, skor, ringkasan K/D/A + waktu, tabel kedua tim (8 baris, highlight pemain, MVP), tombol `MAIN LAGI` & `MENU UTAMA`.
- **Responsif**: aman untuk notch (`env(safe-area-inset-*)`), layout dipadatkan pada tinggi layar ≤ 480px (mis. Galaxy A14 915×412), modal bisa di-scroll bila perlu.

## 10. Kualitas Grafis & Performa

| Mode | Antialias (saat init) | Pixel ratio cap | Adaptif |
| --- | --- | --- | --- |
| Auto (default) | Ya | `min(dpr, 1.25)` | Ya — turun 0,12 bila FPS < 42, naik 0,06 bila > 57 |
| Tinggi | Ya | `min(dpr, 2)` | Tidak |
| Hemat | Tidak | `min(dpr, 1) × 0,8` | Tidak |

- Tanpa shadow map, tanpa CDN (Three.js dibundel Vite), tanpa file audio.
- Tembok di-merge per jenis; pickup 1 draw call; tracer & impact di-pool; minimap 10 Hz; frustum culling bot aktif; array vektor sementara di AI untuk mengurangi GC; penulisan DOM HUD di-cache agar tidak terjadi tiap frame.
- Font di-bundle via `@fontsource/rajdhani` (subset latin dimuat otomatis oleh browser).

## 11. Rencana Lanjutan (belum dikerjakan)

- Latihan/tutorial terpisah (range tembak) & pilihan mode.
- Variasi senjata / loadout.
- Papan skor tengah-match.
- PWA (manifest + service worker) untuk instalasi ke home screen dan main offline.
- Model/varian bot tambahan & skin.
