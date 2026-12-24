# Changelog

Semua perubahan penting pada proyek MY FPS dicatat di file ini.

## Belum dirilis — Port maps, karakter baru, dan spawn protection

### Spawn protection & karakter
- Spawn protection pemain memiliki halo HUD emas dan countdown; bot memiliki bubble emas transparan serta cincin pinggang yang pulse/fade tanpa menutup warna kostum atau aksen faksi.
- Tiga model humanoid GLB CC0 (Astronaut, Pirate, Hero) menggantikan robot default, memakai rig 22-bone yang sama dan alias animasi idle/run/jump/death.
- Aksen kecil teal/magenta menandai sekutu/musuh sementara palet karakter asli dipertahankan.
- Mode TIM menampilkan aksen bahu/dada yang lebih jelas, marker besar berbentuk berlian (sekutu)/segitiga (musuh) di atas bot yang depth-tested dan memudar setelah jarak jauh, serta legenda HUD teal/magenta. FFA tetap tanpa marker faksi.
- Sumber aset dan lisensi CC0 1.0 disertakan di `public/models/`.

### Map pelabuhan
- FFA menjadi **Breakwater Port** (104×80): Container Yard, Warehouse Row, Dry Dock 04, Fuel Pier, jalan servis dan rotasi terbuka.
- TIM menjadi **Tidal Works** (108×76): tiga lane, North Causeway, Lock Gate 7, South Pipeline, spawn berseberangan dan cross-links.
- Tema district ditampilkan di lantai/minimap; collision, NavGrid, spawn dan pickup mengikuti layout. Geometri gameplay tetap satu lantai.

### Pemeriksaan
- Tiga GLB diverifikasi: 1 mesh, 1 skin, 22 tulang, 10 klip bernama konsisten; build, sintaks JS, clearance titik, dan A* pairwise lulus.
- Smoke test Chrome headless 915×412 untuk menu, pemilih TIM, HUD, minimap, countdown dan match aktif lulus tanpa error console; traversal visual penuh serta FPS/termal Samsung A14 tetap harus diuji manual.

## Riwayat kontrol & flow UI (dibawa ke build aktif)

### Input & Flow UI
- Sentuhan pada separuh kiri layar khusus gerak dengan joystick mengambang; separuh kanan untuk aim. Drag tombol FIRE juga mengarahkan bidikan sambil menembak, dan multi-touch tetap mendukung jari kedua untuk aim.
- Pause → PENGATURAN mengganti panel pause, bukan resume; SELESAI/tutup kembali ke Pause. Layout Editor kembali ke Settings, lalu Pause.

### Dokumentasi
- `README.md`, `docs/GAME_DESIGN.md`, `docs/ARCHITECTURE.md`, dan `docs/TESTING.md` diperbarui untuk kontrol dan map baru.


## [3.1.0] — 2026-12-24 — Map lebih luas, mode TIM, warna lebih tenang

Umpan balik: map FFA terasa sempit dan bentuknya kurang cocok, warna map terlalu menyilaukan sehingga musuh sulit terlihat, dan ingin bisa memilih TIM atau FFA saat menekan MAIN.

### Map & Visual
- Map dirombak menjadi **88 × 64** (dari 68 × 48): plaza tengah dengan menara dan empat gerbang, lane tengah, dinding vertikal samping, **4 ruang pojok berbentuk L**, cover dekat zona tim, dan kubus diagonal. Spawn FFA 16 titik, pickup 12 titik.
- Palet diredam: tembok didesaturasi (body gelap + strip aksen tipis), lantai lebih gelap dengan grid halus, lampu netral tanpa warna yang memutihkan. Bot tetap magenta (musuh) / teal (sekutu) agar menonjol.
- Hamparan gelap di luar arena supaya horizon tidak tampak kosong.

### Mode TIM / FFA
- Menu kini punya pemilih **FFA / TIM** di atas tombol MAIN; hint menjelaskan aturan tiap mode.
- **FFA**: kamu vs 5 bot, 90 detik (seperti v3.0).
- **TIM (3v3)**: kamu + 2 sekutu (teal) vs 3 bot musuh (magenta), 120 detik, skor kill tim di HUD, rank dari margin kill, bonus +500 bila menang.
- Spawn tim di sisi berlawanan arena; `MAIN LAGI` mengulang mode yang sama.

### Teknis
- `models.js`: material per tim di-cache dan bisa ditukar (`setRobotTeam`) tanpa membuat ulang model. `Combatant` menyimpan `team`.
- `Game.js`: `_assignTeams`, `_spawnEntityTeam`, `teamKills`, hasil akhir TIM; `ui.js`: `setMode`, `setTeamScore`, `setModeTag`, hasil per mode.
- `navigation.js` otomatis menyesuaikan ukuran map (44 × 32 sel).

## [3.0.0] — 2026-12-24 — MY FPS ARCADE: Skor Attack (riwayat aset sebelum karakter Vuena)

Pivot desain ke **Krunker-like retro arcade**: satu loop skor 90 detik yang cepat, power-up, dash, layout tombol yang bisa diedit & dibagikan, plus perbaikan lag/delay di HP.

### Game Design Baru
- Mode utama diganti dari TDM 4v4 menjadi **Skor Attack FFA**: pemain vs **5 bot** yang juga saling serang, durasi **90 detik**.
- **Combo & skor**: kill +100, headshot +50, combo (kill berikutnya dalam 4 dtk) mengali skor hingga ×8; reset saat mati/waktu habis; popup `DOUBLE KILL` / `RAMPAGE!`, killfeed, combo pill dengan bar waktu.
- **Rank S/A/B/C/D** dari total skor; rekor skor/rank/combo, akurasi, dan statistik match terakhir disimpan di `localStorage` (`myfps:stats:v3`); badge `NEW BEST!`; menu menampilkan rekor.
- **Tanpa ammo & reload** — fire rate 150 ms, damage 34 (3 tembakan badan / 2 headshot), TTK cepat; tombol RELOAD dan panel ammo dihapus.
- **HP regen** +16/dtk setelah 3,5 dtk tanpa kena damage; respawn pemain 1,6 dtk, bot 2 dtk, spawn protection 1,5 dtk.
- **Power-up**:
  - **Medkit** — +40 HP (respawn 12 dtk), juga dicari bot saat HP rendah.
  - **Overdrive** — fire rate ×1,75 selama 8 dtk (aksen senjata berubah emas, chip HUD).
  - **Shield** — +50 perisai selama 12 dtk, menyerap damage sebelum HP (chip HUD).
- **Dash** — burst 27 unit/dtk selama 0,16 dtk ke arah gerak (atau ke depan bila diam), cooldown 1,7 dtk, FOV kick, tombol DASH dengan label `SIAP` / sisa cooldown; di PC pakai `Shift`.
- **Gerak lebih responsif**: speed 11, damping 22 (hampir tanpa delay), look langsung diterapkan.

### Layout Tombol: Edit, Unduh & Upload Template
- **Layout editor** baru (Pengaturan → Atur Layout Tombol): geser FIRE, DASH, LOMPAT, dan JOYSTICK; ketuk kontrol untuk memilih; atur ukuran 70–145% lewat slider / tombol − +; clamp otomatis agar tidak menutupi toolbar.
- Layout disimpan di `localStorage` (`myfps:layout:v1`), ikut resize/rotasi, dan diterapkan untuk semua perangkat (posisi ternormalisasi 0..1 + skala relatif tinggi layar).
- **UNDUH TEMPLATE** → `myfps-layout-YYYYMMDD.json` (berisi `app, type, version, exportedAt, controls`).
- **UPLOAD** → Import file template JSON: validasi + clamp + toast sukses/gagal; bisa dibagikan ke pemain lain.
- **RESET** → kembali ke layout default.
- Posisi default kanan disusun ulang: FIRE 112 px paling kanan-bawah, DASH 78 px di kirinya, LOMPAT 62 px di atas DASH.

### Arena, Model & Tampilan Retro Arcade
- Map baru **68×48** neon: lantai grid ungu/biru + cincin magenta, pilar tengah, cover simetris, 10 titik spawn FFA, 8 titik power-up.
- Tema **retro neon arcade**: font pixel **Press Start 2P** untuk judul/skor/rank, HUD baru (skor + timer, combo pill, chip buff), menu baru dengan rekor, layar hasil dengan badge rank besar + statistik.
- Riwayat model sebelum revisi aktif memakai karakter GLB lama; karakter aktif sekarang Astronaut, Pirate, dan Hero dari Vuena (lihat catatan belum dirilis di atas).
- Viewmodel senjata dengan aksen cyan yang berubah emas saat Overdrive.
- Audio: SFX baru `dash`, `overdrive`, `shieldUp`, `combo`, `newBest`.

### Performa — Perbaikan Lag & Delay di HP
- **Menghapus semua `backdrop-filter: blur()`** dari HUD, tombol, dan modal (penyebab utama frame drop di Android).
- **Kualitas Auto**: tanpa MSAA, pixel ratio mulai 0,92× (dari DPR 2 dengan AA), adaptif turun 0,14 bila FPS < 46 (cooldown 1,1 dtk, lantai 0,58); preset Hemat 0,75×, Tinggi 1,75× + AA.
- Bot dikurangi 7 → **5**, arena lebih kecil, frustum culling aktif, geometry tembok tetap di-merge, pickup 1 draw call per item → draw call turun ke kisaran **84–130 DC** (sebelumnya 200+).
- Input: posisi/radius joystick diukur sekali saat sentuhan mulai (tidak tiap pointermove); tidak ada smoothing kamera; gerak lebih instan.
- **FPS meter** opsional: Pengaturan → Tampilkan FPS, atau tambah `?debug=1` di URL (`FPS · pixelRatio · DC`).

### Dokumen
- `README.md`, `docs/GAME_DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/TESTING.md`, dan changelog diperbarui untuk v3.0.

## [2.0.1] — 2026-12-23 — Perbaikan Kontrol Tembak & Bidik di HP

- **Tombol FIRE diperbesar** dari 80–88 px menjadi **108–116 px** (dengan label "geser untuk bidik"), posisi LOMPAT & RELOAD disesuaikan agar tidak bertabrakan.
- **Geser di tombol FIRE untuk membidik sambil menembak** — pointer capture pada tombol FIRE kini juga mengakumulasi `lookDX/lookDY`, jadi satu jempol kanan bisa menahan tembakan sekaligus mengarahkan bidikan.
- Pointer lain tetap bisa menggeser area bidik secara bersamaan (multi-touch).
- **Sensitivitas sentuh dinaikkan** dari 0,0042 → 0,0058 rad/px CSS (dipindah ke `CONFIG.controls.touchLook`), tetap bisa diatur lewat slider Sensitivitas Aim.
- Teks Cara Bermain & dokumentasi diperbarui.

## [2.0.0] — 2026-12-23 — Rombak Total (Vite + Modular + Flow Baru; riwayat aset sebelum karakter Vuena)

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
- Riwayat implementasi awal memakai karakter robot GLB CC0; aset itu bukan model yang dipakai gameplay aktif.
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
