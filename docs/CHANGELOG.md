# Changelog

Semua perubahan penting pada proyek My FPS dicatat di file ini.

## [1.1.0] — 2026-12-23 — Game Feel & Feedback

Fokus: meningkatkan rasa menembak dan umpan balik ke pemain, diprioritaskan untuk **HP Samsung Galaxy A14** (layar sentuh, WebGL mobile).

### Ditambahkan

- **Audio SFX prosedural (`AudioFX`)** — efek suara dibuat dengan Web Audio API, tanpa file eksternal:
  - `shoot()` — noise lowpass + tone sawtooth, diputar saat pemain menembak.
  - `hit(head)` — nada square pendek; headshot menambah nada triangle yang lebih tinggi.
  - `kill()` — arpeggio 3 nada (523 → 784 → 1046 Hz).
  - `hurt()` — noise + nada sawtooth menurun saat pemain terkena tembakan.
  - `pickup()` — arpeggio 3 nada saat mengambil kotak HP.
  - `jump()` — nada naik saat melompat.
- **Tombol mute (`♪`)** di HUD dengan status tersimpan selama sesi; ikon berubah menjadi `✕` saat suara mati.
  - `AudioFX.unlock()` dipanggil saat pertandingan dimulai dan saat layar sentuh bidik pertama kali disentuh agar audio berjalan di browser mobile (kebijakan autoplay).
- **Hitmarker crosshair** (`#hitmarker`):
  - Putih saat mengenai musuh.
  - Emas saat headshot.
  - Merah saat kill.
  - Crosshair juga membesar dan berubah kuning sesaat ketika menembak.
- **Popup feedback** (`#shot-feedback`): teks `KILL` dan `HEADSHOT` muncul di bawah crosshair.
- **Headshot** — jika titik bidik mengenai bagian atas silinder bot (local `y > 0.75`), damage menjadi **×2 (50)**.
- **Muzzle flash & recoil** — kotak kuning menyala di ujung laras dan senjata mundur/berotasi saat menembak, lalu kembali mulus ke posisi semula.
- **Efek benturan peluru** — percikan kuning kecil saat peluru mengenai tembok atau benda mati; maksimal 24 efek aktif sekaligus agar performa mobile tetap stabil.
- **Health bar di atas kepala bot** — sprite canvas 64×10 yang diletakkan di atas tiap bot, berwarna biru (sekutu) atau merah (musuh), otomatis diperbarui saat damage, respawn, dan disembunyikan saat bot mati.
- **Haptic feedback** (`navigator.vibrate`) saat menembak, kena, headshot, kill, pickup, dan terkena; pola lebih panjang saat pemain tewas.
- **Dokumentasi** — `README.md` dan `docs/CHANGELOG.md`.

### Diperbaiki

- **Posisi tombol mute** tidak lagi bertabrakan dengan tombol `⏸ PAUSE` pada layout portrait (`right: 175px`) maupun landscape/desktop (`right: 290px`).
- **Pointer lock aman** — semua pemanggilan `requestPointerLock()` / `exitPointerLock()` dibungkus helper `safeLock()` dengan `try/catch` dan `.catch()` sehingga tidak memunculkan error di WebView/headless browser.

### Catatan Teknis

- Hitmarker dan popup memakai timer `setTimeout` (180 ms untuk hitmarker, 650 ms untuk popup) sehingga feedback tetap terasa cepat tanpa membebani render loop.
- Health bar bot memakai satu `CanvasTexture` per bot (13 bot) dengan `NearestFilter` agar tampilan tetap tajam dan hemat memori di HP.
- Efek recoil dan muzzle flash diperbarui di `animate()` dengan `delta` time agar konsisten di berbagai refresh rate.

### Verifikasi

- `node --check` pada script inline: lolos.
- Uji headless Chrome (SwiftShader) pada viewport **412×915** (portrait Galaxy A14) dan **915×412** (landscape):
  - 13 bot dan 13 health bar terbentuk.
  - Tombol mute toggle berfungsi.
  - Headshot terdeteksi: 100 → 50 HP, hitmarker `head`, popup `HEADSHOT`, muzzle flash terlihat, recoil aktif.
  - 0 error konsol.

## [1.0.0] — Sebelumnya

Versi awal dari repo [RizkyNs/my-fps](https://github.com/RizkyNs/my-fps):

- FPS 7v7 melawan bot AI dengan Three.js r128.
- Match 5 menit / 150 kill, HP 100, damage 25.
- Pickup heal +25, minimap, killfeed, indikator arah tembakan.
- Kontrol PC (WASD + mouse) dan mobile (joystick + touch look), layout portrait dan landscape.
- Layar akhir dengan peringkat MVP hingga Bronze.
