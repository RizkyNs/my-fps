# TESTING — MY FPS v2.0

## 1. Build

```bash
npm install
npm run build
```

Hasil yang diharapkan: build sukses tanpa error TypeScript/sintaks; aset masuk `dist/` (JS ±662 KB / ±174 KB gzip, CSS ±27 KB, font Rajdhani, `models/robot.glb`, `favicon.svg`).

## 2. Smoke Test Headless Chrome (CDP)

Pengujian dilakukan dengan Chrome headless (`--use-gl=angle --use-angle=swiftshader`) terhadap `vite preview` (`dist/`), menggunakan `Emulation.setDeviceMetricsOverride` + `Network.setUserAgentOverride` + touch emulation. Empat skenario:

### A. Mobile landscape — Galaxy A14 (915 × 412, DPR 2, Android UA, touch)
- Menu tampil: `data-state=menu`, `body.is-touch`, `body.is-portrait=false`, tombol play & modal berfungsi.
- Screenshot: menu, cara bermain, pengaturan, countdown, gameplay, pause, hasil.
- Klik `MAIN` → state `countdown` → setelah ±3 dtk state `playing`; HUD tampil, 8 entity (1 pemain + 7 bot), 7 robot GLB visible, 0 health bar terlihat saat semua full HP.
- Kamera pemain di `(0, 0, 33)` menghadap tengah arena; tidak ada bot yang menghalangi pandangan saat countdown.
- Minimap sudah terisi sejak countdown.
- **Kontrol sentuh sintetis** (PointerEvent):
  - joystick: `moveX/moveY` berubah sesuai arah, reset ke 0 saat dilepas;
  - drag area bidik: `lookDX/lookDY` terakumulasi dan `input.firing` tetap `false` (tidak menembak saat membidik);
  - FIRE: `firing=true` saat ditekan, ammo 24 → 21 setelah ±380 ms, `crosshair` mendapat class `firing`, `firing=false` saat dilepas;
  - **drag di tombol FIRE**: `pointermove` pada pointer yang sama menambah `lookDX/lookDY` sehingga kamera berputar sambil tetap menembak; ukuran tombol FIRE ≥ 108 px (CSS) di viewport 915×412;
  - LOMPAT: `player.pos.y ≈ 0,8–0,9` setelah 120 ms (naik lalu jatuh);
  - RELOAD: reloading true, hint tampil, setelah 1,3 dtk ammo kembali 24.
- **Combat** via `resolveShot` ke bot musuh dari ruang terbuka:
  - 4 tembakan badan 25 damage: 100 → 75 → 50 → 25 → 0;
  - tembakan ke-4: popup `KILL` (class `show kill`), hitmarker `show kill`, skor biru +1, `player.kills` +1, bot mati.
- **Hasil**: `matchTimer = 0,05` → state `ended`, layar results aktif, judul `KEMENANGAN`, 8 baris tabel, kartu tinggi 306 px < 412 px, tidak perlu scroll, semua baris terlihat.
- **MAIN LAGI**: langsung state `countdown`, skor & K/D/A kembali 0, modal hasil tertutup.
- **Kembali ke Menu**: menu aktif, teks match terakhir tersimpan dan tampil.

### B. AI observation (12 detik, mobile)
- Sampling tiap detik: perpindahan kumulatif tiap bot (interval hidup) 26–50 unit → tidak ada bot yang diam/nyangkut.
- Skor tim berkembang (mis. 2–3) dan state bot mencakup PATROL, COMBAT, serta dead/respawn.
- Killfeed menampilkan entri termasuk `◆ HS` untuk headshot.

### C. Portrait (412 × 915, touch)
- `body.is-touch` & `body.is-portrait` aktif; `#rotate-overlay` tampil (`display:flex`) dengan pesan "Putar HP ke Landscape".
- Saat playing lalu berputar ke portrait, game otomatis `paused`.

### D. Desktop (1280 × 720)
- `body.is-touch=false`, kontrol sentuh disembunyikan, util bar di pojok kanan atas.
- `MAIN` → playing; `keydown KeyW` 500 ms → pemain bergerak maju (z 33 → 30,13; velocity −5,19); `Spasi` → `pos.y ≈ 0,77`.
- `input.firing=true` 520 ms → ammo 24 → 21 (fire rate 140 ms).
- Tombol jeda: state `paused`, tombol pause tersembunyi; `LANJUT` → `playing`.
- Tidak ada error konsol.

## 3. Catatan Pengujian di Perangkat Asli

Beberapa hal tidak bisa divalidasi penuh di headless Chrome dan perlu dicek manual di HP (Samsung Galaxy A14):

- **Auto-fullscreen & orientation lock** — di headless, `requestFullscreen()`/`orientation.lock()` bisa ditolak tanpa error (ditangkap try/catch). Di Android Chrome, request dipanggil sinkron di handler klik `MAIN` sehingga seharusnya masuk fullscreen dan mengunci landscape; tombol fullscreen manual tersedia bila gagal.
- **Audio** — Web Audio baru benar-benar berbunyi setelah interaksi pengguna; `AudioFX.unlock()` dipanggil saat klik `MAIN` dan sentuhan pertama area bidik.
- **Haptic** — `navigator.vibrate` hanya berjalan di perangkat yang mendukung.
- **FPS nyata** — SwiftShader headless tidak mewakili Mali-G52; mode Auto akan menurunkan pixel ratio otomatis bila FPS < 42. Jika masih berat, pilih kualitas **Hemat** di Pengaturan.
- **Tampilan notch / gesture bar** — gunakan `viewport-fit=cover` + `env(safe-area-inset-*)`; cek posisi joystick & tombol FIRE di HP.

## 4. Daftar Cek Manual Cepat (setelah deploy Vercel)

1. Buka [my-fpsgame.vercel.app](https://my-fpsgame.vercel.app) di HP landscape → menu tampil rapi tanpa terpotong.
2. Tap **MAIN** → layar penuh otomatis + orientasi landscape; countdown 3-2-1 muncul.
3. Geser layar kanan → kamera berputar, **tidak** menembak. Tahan **FIRE** → peluru, muzzle flash, suara, recoil, ammo berkurang.
4. Kena bot → hitmarker putih/emas, health bar bot muncul; headshot → popup `HEADSHOT`; kill → popup `KILL`, skor bertambah.
5. Habiskan peluru → reload otomatis; tekan **RELOAD** → animasi senjata menunduk & progress bar.
6. Biarkan bot bertarung → mereka bergerak memutar tembok, menembak dari balik cover, tidak menumpuk.
7. Tekan **⏸** → jeda; buka **PENGATURAN** → ubah sensitivitas/kualitas/volume → tutup → lanjut.
8. Biarkan 3 menit atau capai 40 kill → layar hasil muncul; coba **MAIN LAGI** dan **MENU UTAMA** tanpa reload halaman.
9. Putar HP ke portrait → muncul overlay "Putar HP ke Landscape" dan game dijeda.
10. Refresh halaman → setelan & statistik match terakhir tetap tersimpan.

## 5. Perintah Pemeriksaan Statis

```bash
node --check src/main.js
node --check src/game/Game.js
node --check src/ai/ai.js
npm run build
```

Semua harus lolos tanpa error.
