# My FPS — 7v7 Arena Shooter

Game FPS 7 vs 7 melawan bot AI berbasis **Three.js r128**, dibuat untuk dimainkan langsung di browser — terutama di **HP Android** (portrait maupun landscape) dan juga PC.

> Dibuat oleh [@rnscuy](https://instagram.com/rnscuy) · Live: [my-fps-ebon.vercel.app](https://my-fps-ebon.vercel.app)

## Fitur

- **Mode 7v7** — 1 pemain + 6 bot sekutu (Tim Biru) vs 7 bot musuh (Tim Merah) dengan AI seimbang.
- **Aturan match** — durasi 5 menit atau hingga salah satu tim mencapai **150 kill**.
- **Kontrol ganda** — mouse + keyboard untuk PC, joystick sentuh + geser layar untuk HP (layout otomatis portrait/landscape).
- **Sistem tempur** — HP 100, damage 25 per tembakan, **headshot damage ×2 (50)**, fire rate 150 ms.
- **Kesehatan & pickup** — kotak heal hijau memulihkan +25 HP dan muncul kembali setelah 10 detik.
- **HUD lengkap** — skor tim, timer, HP bar, K/D/A, minimap, killfeed, indikator arah tembakan musuh.
- **Game feel (update terbaru)**:
  - Efek suara 8-bit via Web Audio (tembak, kena, headshot, kill, terkena, pickup, lompat) + tombol mute.
  - Hitmarker di crosshair (putih = kena, emas = headshot, merah = kill) dan popup `HEADSHOT` / `KILL`.
  - Muzzle flash, recoil senjata, dan efek benturan peluru di tembok.
  - Health bar di atas kepala setiap bot.
  - Getaran HP (`navigator.vibrate`) saat menembak, kena, headshot, kill, pickup, dan terkena.
- **Respawn** — pemain respawn otomatis setelah 3 detik; bot setelah 3 detik.
- **Layar akhir** — peringkat MVP, Diamond, Gold, Silver, Bronze, dan statistik K/D/A.

## Kontrol

| Platform | Bergerak | Bidik | Tembak | Lompat |
| --- | --- | --- | --- | --- |
| **PC** | `W` `A` `S` `D` | Mouse | Klik kiri | `Spasi` |
| **HP Landscape** | Joystick kiri | Geser area kanan layar | Otomatis saat area kanan disentuh/digeser | Tombol `LOMPAT` |
| **HP Portrait** | Gamepad bawah (1:1) | Area bidik di gamepad bawah | Otomatis saat area bidik disentuh/digeser | Tombol `LOMPAT` |

Tombol `♪` di HUD untuk menonaktifkan/mengaktifkan suara. Tombol `⏸ PAUSE` untuk menjeda pertandingan.

## Cara Menjalankan

### Online
Buka langsung: <https://my-fps-ebon.vercel.app>

### Lokal
Karena seluruh game ada di satu file, kamu bisa membukanya langsung:

```powershell
# Cara 1: buka langsung di browser
start index.html

# Cara 2: jalankan server lokal (disarankan untuk HP di jaringan yang sama)
python -m http.server 8080
# lalu buka http://<IP-PC>:8080 di browser HP
```

Atau salin folder ini ke HP lalu buka `index.html`.

> **Catatan:** Three.js r128 saat ini dimuat dari CDN (`cdnjs.cloudflare.com`), jadi dibutuhkan koneksi internet saat game pertama kali dibuka. File `three.min.js` lokal sudah tersedia di repo dan bisa dipakai untuk mode offline pada pengembangan berikutnya.

## Struktur Proyek

```
my-fps/
├── index.html       # Seluruh game: HTML, CSS, dan JavaScript (gameplay, AI, audio, UI)
├── three.min.js     # Library Three.js r128 (lokal, belum dipakai — masih via CDN)
├── README.md        # Dokumentasi utama
└── docs/
    └── CHANGELOG.md # Catatan perubahan tiap versi
```

## Konfigurasi Utama

Semua pengaturan gameplay ada di objek `CONFIG` di dalam `index.html`:

```js
const CONFIG = {
    playerSpeed: 40.0, botSpeed: 35.0, jumpForce: 16.0, gravity: 45.0,
    maxHealth: 100, weaponDamage: 25, fireRate: 150,
    mapBoundary: 120,
    matchDuration: 300, maxKills: 150
};
```

## Teknologi

- [Three.js r128](https://threejs.org/) — rendering 3D WebGL.
- **Canvas 2D** — minimap dan health bar bot.
- **Web Audio API** — efek suara prosedural tanpa file audio eksternal.
- **Vibration API** — haptic feedback di HP yang mendukung.
- HTML/CSS/JS murni tanpa build step.

## Roadmap

- [ ] Kontrol HP dioptimalkan untuk Samsung Galaxy A14 (tombol tembak terpisah, sensitivitas aim).
- [ ] Pindah ke `three.min.js` lokal agar bisa dimainkan offline.
- [ ] Siapkan struktur siap APK Android (Capacitor / WebView).
- [ ] Variasi peta, model bot lebih menarik, dan senjata tambahan.

## Lisensi

Belum ditentukan. Hubungi pemilik repo untuk penggunaan ulang.
