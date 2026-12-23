# GAME DESIGN — MY FPS ARCADE v3.0

Dokumen ini menjelaskan arah desain, alur, aturan, kontrol, AI, map, dan keputusan performa.

## 1. Arah Desain: Krunker-like Retro Arcade

Bukan CS mini. Fokus pada **satu loop sederhana yang nagih**:

- **Cepat & responsif** — gerak 11 unit/dtk dengan akselerasi hampir instan, tanpa reload/ammo, TTK cepat (3 tembakan badan / 2 headshot), respawn 1,6 detik.
- **Kejar skor** — satu sesi 90 detik, combo multiplier hingga ×8, rank S/A/B/C/D, rekor tersimpan.
- **Retro arcade** — arena neon kecil, robot GLB magenta, font pixel, HUD skor/combo, popup `DOUBLE KILL` / `RAMPAGE!`.
- **Satu tombol untuk mulai** — `MAIN` langsung fullscreen + countdown; `MAIN LAGI` instan di layar hasil.

## 2. Flow Permainan

```
Loading (muat model GLB)
   ↓
Main Menu ──► Cara Bermain / Pengaturan ──► Atur Layout Tombol
   │
   └─► [MAIN] ──► enterFullscreen() + orientation lock
                     ↓
                 Countdown 3 · 2 · 1 · MULAI!
                     ↓
                 PLAYING (90 detik, FFA vs 5 bot) ◄──┐
                  │  ├─► Paused (Esc / tab / portrait / tombol jeda)
                  │  ├─► Player mati → respawn 1,6 dtk (match jalan terus)
                  │  └─► Waktu habis
                  │           ↓
                  │      RESULTS: rank, skor, NEW BEST, kill/mati/combo/akurasi
                  │        ├─► MAIN LAGI  → reset & countdown (tanpa reload)
                  │        └─► MENU UTAMA → menu (tanpa reload)
```

## 3. Aturan Skor Attack

| Aturan | Nilai | Sumber |
| --- | --- | --- |
| Lawan | 5 bot FFA (semua saling serang, termasuk bot vs bot) | `CONFIG.botCount`, `BOT_NAMES` |
| Durasi | 90 detik | `CONFIG.matchDuration` |
| HP | 100, regen 16/dtk setelah 3,5 dtk tanpa damage | `CONFIG.maxHealth`, `regenDelay`, `regenRate` |
| Damage | 34 badan · headshot ×2 (68) | `CONFIG.weapon` |
| Fire rate | 150 ms (Overdrive ÷1,75) | `CONFIG.weapon.fireRate` |
| Ammo | Tak terbatas, tanpa reload | — |
| Respawn | pemain 1,6 dtk · bot 2,0 dtk · spawn protection 1,5 dtk | `CONFIG.respawnTime`, `botRespawnTime`, `spawnProtection` |
| Dash | 27 unit/dtk selama 0,16 dtk, cooldown 1,7 dtk | `CONFIG.player` |
| Skor kill | `(100 + 50 headshot) × combo` | `CONFIG.score` |
| Combo | Naik bila kill berikutnya dalam 4 dtk; maks ×8; reset saat mati/waktu habis | `comboWindow`, `maxCombo` |
| Multi-kill | 2+ kill dalam 1,6 dtk → `DOUBLE KILL`; 3+ → `RAMPAGE!` | `multiKillWindow` |
| Rank | S ≥ 6.500 · A ≥ 4.200 · B ≥ 2.500 · C ≥ 1.200 · D | `CONFIG.score.ranks` |
| Akurasi | `hit / shotsFired` (maks 100%) | `Game.shotsFired/shotsHit` |

## 4. Power-up

| Jenis | Efek | Respawn | Visual |
| --- | --- | --- | --- |
| **Medkit** | +40 HP langsung (pemain & bot) | 12 dtk | Kubus hijau ikon palang |
| **Overdrive** | Fire rate ×1,75 selama 8 dtk; aksen senjata jadi emas | 16 dtk | Kubus emas ikon petir |
| **Shield** | +50 perisai selama 12 dtk; menyerap damage sebelum HP | 16 dtk | Kubus cyan ikon perisai |

- Pemain bisa mengambil ketiganya; bot hanya mengambil **Medkit** saat HP ≤ 70.
- HUD menampilkan chip `OVERDRIVE 7.7s` dan `SHIELD 50`.
- 8 titik pickup di arena: 4 medkit, 2 overdrive, 2 shield (simetris).

## 5. Kontrol

### HP Landscape
- **Joystick kiri** — gerak relatif kamera.
- **Geser area layar** — bidik (tanpa menembak).
- **FIRE** — tahan untuk menembak; **geser di tombol FIRE** untuk membidik sambil menembak (satu jempol kanan). Multi-touch: jari lain tetap bisa menggeser area bidik.
- **DASH** — dash ke arah gerak; bila diam, dash ke depan. Tombol menampilkan sisa cooldown (`1.3s`) dan abu-abu saat belum siap.
- **LOMPAT** — lompat.
- Layout default (pada 915×412): FIRE 112 px kanan-bawah, DASH 78 px di kiri FIRE, LOMPAT 62 px di atas DASH, joystick 112 px kiri-bawah. Semua **bisa digeser & diubah ukurannya** di layout editor.

### PC
- `W A S D` gerak · Mouse bidik (klik kiri layar untuk pointer lock) · Klik kiri tembak · `Shift` dash · `Spasi` lompat · `Esc` jeda.

### Fullscreen & Orientasi
- `MAIN` memanggil `requestFullscreen()` sinkron di user gesture, lalu `screen.orientation.lock('landscape')` (Android Chrome); semua kegagalan ditangkap.
- Tombol fullscreen manual di sudut kanan atas sejak menu.
- HP portrait → overlay "PUTAR HP KE LANDSCAPE"; saat playing otomatis jeda.
- Pindah tab/aplikasi (`visibilitychange`) → auto-pause.

## 6. Layout Editor & Template

- Dibuka dari **Pengaturan → ATUR LAYOUT TOMBOL**; overlay penuh dengan grid dan kontrol asli (WYSIWYG).
- Setiap kontrol menyimpan `{ x, y, scale }`:
  - `x`, `y` = posisi pusat ternormalisasi 0..1 terhadap viewport (portabel antar resolusi).
  - `scale` = 0,7–1,45 dari ukuran dasar (fraksi tinggi layar: fire 0,272 · dash 0,19 · jump 0,15 · joystick 0,272).
- Drag memakai pointer capture + clamp agar tidak menutupi toolbar atas, hint, atau bar ukuran bawah (hanya bila kolom horizontalnya bertabrakan).
- Disimpan di `localStorage` (`myfps:layout:v1`) dan diterapkan ulang saat resize/rotasi.
- **UNDUH TEMPLATE** → file JSON:
  ```json
  { "app": "myfps", "type": "control-layout", "version": 1, "exportedAt": "...",
    "controls": { "fire": {"x":0.919,"y":0.825,"scale":1}, "dash": {...}, "jump": {...}, "joystick": {...} } }
  ```
- **UPLOAD** → file dibaca, divalidasi & di-clamp (`parseLayoutJSON`), lalu diterapkan & disimpan. File tidak valid menampilkan toast error tanpa mengubah layout.
- **RESET** → kembali ke layout default.

## 7. Map: Retro Neon Arena (68 × 48)

- Batas `x ∈ [-34, 34]`, `z ∈ [-24, 24]`; 10 titik spawn FFA di pinggir, pemain mulai di `(0, 20)` menghadap tengah.
- 15 objek interior: pilar tengah 4×4, 4 kubus diagonal, 4 cover horizontal, 2 dinding lane samping, 4 cover depan-belakang — semuanya simetris dan mudah dihafal.
- Tema: lantai grid neon ungu/biru + cincin magenta di tengah, tembok biru-ungu dengan strip cyan, kubus magenta dengan strip pink, pilar ungu dengan strip kuning.
- Tembok di-merge per jenis (4 body + 4 cap = 8 draw call untuk seluruh arena).
- Minimap: tembok berwarna neon, pickup berwarna sesuai jenis (hijau/emas/cyan), bot magenta, pemain panah cyan.

## 8. Model 3D

- Bot: `robot.glb` (RobotExpressive, CC0) yang sudah dipruning (satu skin, 59 node, 14 animasi).
- Pewarnaan bot musuh: material `Main` → magenta `#ff4fa3` (+ emissive ungu), `Grey` → violet `#8b7bd8`, `Black` tetap gelap.
- Animasi: Idle, Running, Jump, Death (clamp di akhir); frustum culling aktif dengan bounding sphere diperbesar 1,6×.
- Viewmodel senjata prosedural dengan aksen cyan yang berubah emas saat Overdrive; muzzle flash, recoil, sway, bob.
- **Catatan performa**: model asli memiliki 14 node / 19 primitif per bot; karena bagian-bagiannya rigged ke bone berbeda, draw call tidak bisa digabung tanpa merusak animasi. Penghematan utama berasal dari 5 bot (bukan 7), frustum culling, penghapusan blur, tanpa MSAA, DPR adaptif, dan merger tembok. Lihat `docs/TESTING.md` untuk hasil ukur.

## 9. AI Bot (FFA)

- Semua combatant dengan `ffaId` berbeda adalah musuh → bot juga saling tembak.
- Persepsi tiap 0,1–0,17 dtk: jarak pandang, FOV ±60°, LOS raycast; target dengan spawn protection diabaikan.
- Reaction time sebelum menembak, spread & damage multiplier per kesulitan, strafe & jaga jarak, lompat dodge, A* pathfinding, cari medkit saat HP ≤ 55.
- Sulit: reaction 0,26 dtk, spread 0,024, gap 400 ms, view 82, damage ×1, headAim 28%.
- Sedang: 0,44 dtk, 0,042, 540 ms, 70, ×0,8, 14%.
- Mudah: 0,72 dtk, 0,08, 760 ms, 58, ×0,62, 5%.

## 10. Performa (Target 45–60 FPS di A14)

| Kualitas | Antialias (saat load) | Pixel ratio | Adaptif |
| --- | --- | --- | --- |
| Auto (default) | Tidak | `min(dpr, 1.0) × pixelScale` (mulai 0,92) | Ya: turun 0,14 bila FPS < 46 (cooldown 1,1 dtk, lantai 0,58); naik 0,05 bila > 57 |
| Tinggi | Ya | `min(dpr, 1.75)` | Tidak |
| Hemat | Tidak | `min(dpr, 1.0) × 0,75` | Tidak |

Perubahan kunci dibanding v2:
- Semua `backdrop-filter: blur()` dihapus (penyebab utama frame drop di Android).
- 5 bot (bukan 7) & arena lebih kecil → draw call turun (≈ 84–130 DC vs 200+).
- Input: posisi joystick diukur sekali saat sentuhan mulai; kecepatan gerak memakai damping 22 (hampir instan); look langsung diterapkan.
- FPS meter opsional: `Pengaturan → Tampilkan FPS` atau tambahkan `?debug=1` di URL untuk melihat `FPS · pixelRatio · draw call`.

## 11. Roadmap

- Mode tambahan (mis. TDM kilat / Endless).
- Leaderboard online / kode tantangan.
- PWA installable + main offline.
- Skin robot / variasi senjata.
