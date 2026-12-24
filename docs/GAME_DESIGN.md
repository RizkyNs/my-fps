# GAME DESIGN — MY FPS ARCADE v3.1

Dokumen ini menjelaskan arah desain, alur, aturan, kontrol, AI, map, dan keputusan performa.

## 1. Arah Desain: Krunker-like Retro Arcade

Bukan CS mini. Fokus pada **satu loop sederhana yang nagih**:

- **Cepat & responsif** — gerak 11 unit/dtk dengan akselerasi hampir instan, tanpa reload/ammo, TTK cepat (3 tembakan badan / 2 headshot), respawn 1,6 detik.
- **Kejar skor** — sesi 90 detik (FFA) atau 120 detik (TIM), combo multiplier hingga ×8, rank S/A/B/C/D, rekor tersimpan.
- **Retro arcade** — arena gelap beraksen tipis, robot GLB (sekutu teal / musuh magenta), font pixel, HUD skor/combo, popup `DOUBLE KILL` / `RAMPAGE!`.
- **Pilih mode lalu satu tombol untuk mulai** — FFA atau TIM dipilih di menu, `MAIN` langsung fullscreen + countdown; `MAIN LAGI` mengulang mode yang sama.

## 2. Flow Permainan

```
Loading (muat model GLB)
   ↓
Main Menu ──► pilih FFA / TIM ──► Cara Bermain / Pengaturan ──► Atur Layout Tombol
   │
   └─► [MAIN] ──► enterFullscreen() + orientation lock
                     ↓
                 Countdown 3 · 2 · 1 · MULAI!
                     ↓
                 PLAYING (FFA 90 dtk / TIM 120 dtk) ◄──┐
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
| Lawan | FFA: 5 bot semua saling serang · TIM: 2 sekutu + 3 musuh | `CONFIG.botCount`, `teamAllies`, `BOT_NAMES` |
| Durasi | 90 detik (FFA) · 120 detik (TIM) | `CONFIG.matchDuration`, `teamMatchDuration` |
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

### Mode TIM (3v3)
- Pemain berbagi `ffaId 0` dengan 2 sekutu bot (warna teal); 3 bot musuh memakai `ffaId 1` (magenta).
- Skor tim = jumlah kill tim: `teamKills.blue` vs `teamKills.red`, ditampilkan di HUD (`BIRU n vs m MERAH`).
- Rank TIM dari **margin** (kill biru − kill merah): S ≥ 12 · A ≥ 7 · B ≥ 3 · C ≥ −2 · D; menang memberi bonus **+500** skor.
- Sekutu dan musuh memakai zona spawn tim masing-masing, sehingga pertanyaan selalu arah depan-belakang arena.

## 4. Power-up

| Jenis | Efek | Respawn | Visual |
| --- | --- | --- | --- |
| **Medkit** | +40 HP langsung (pemain & bot) | 12 dtk | Kubus hijau ikon palang |
| **Overdrive** | Fire rate ×1,75 selama 8 dtk; aksen senjata jadi emas | 16 dtk | Kubus emas ikon petir |
| **Shield** | +50 perisai selama 12 dtk; menyerap damage sebelum HP | 16 dtk | Kubus cyan ikon perisai |

- Pemain bisa mengambil ketiganya; bot hanya mengambil **Medkit** saat HP ≤ 70.
- HUD menampilkan chip `OVERDRIVE 7.7s` dan `SHIELD 50`.
- Pickup tersebar per map: Scrapyard memiliki 9 titik dan Reactor Yard 10; sebaran tipe menyeimbangkan sustain (medkit/shield) dan rotasi (overdrive).

## 5. Kontrol

### HP Landscape
- **Separuh kiri layar** — khusus gerak; sentuh di mana saja memunculkan joystick mengambang di bawah jempol. Sentuhan kiri tidak pernah mengubah kamera.
- **Separuh kanan layar** — geser di area kosong untuk membidik tanpa menembak.
- **FIRE** — tahan untuk menembak dan geser tombol FIRE untuk membidik sambil menembak dengan satu jempol. Multi-touch tetap didukung: jari kedua dapat menggeser sisi kanan.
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

## 7. Map per Mode

Map dipilih otomatis oleh mode match, tanpa selector map terpisah. Geometri tetap satu lantai karena collision dan navigation belum mendukung verticality dengan aman; variasi datang dari jalur, jarak engagement, landmark, dan kepadatan cover.

### FFA — Scrapyard Circuit (72 × 56)
- Batas `x ∈ [-36, 36]`, `z ∈ [-28, 28]`; 12 titik spawn di kantong perimeter, spawn awal pemain di selatan menghadap arena.
- Loop luar selalu tersambung mengelilingi yard pusat; workshop utara lebih rapat, depot selatan zig-zag untuk close-range, dan cross-cut samping menawarkan flank.
- Landmark tengah memutus line-of-sight panjang; pickup di yard/lane samping menarik rotasi tanpa menaruhnya di balik cover.
- Skor FFA menghindari spawn tepat di musuh, tetapi memilih jarak engagement sedang alih-alih selalu spawn sejauh mungkin.

### TIM — Reactor Yard (88 × 60)
- Batas `x ∈ [-44, 44]`, `z ∈ [-30, 30]`; biru spawn dari barat dan merah dari timur, dengan tiga kantong spawn per lane dan cadangan untuk respawn.
- Tiga lane barat-timur punya karakter berbeda: tengah untuk perebutan reaktor, utara untuk duel jarak sedang, selatan lebih rapat untuk push/flank.
- Cross-link utara/selatan menghubungkan lane; reaktor ber-cover tersegmentasi sehingga ada beberapa pintu masuk dan grid nav tetap terhubung.
- Spawn TIM memilih titik aman dari musuh sambil menghindari penumpukan dengan sekutu.

### Rendering & Minimap
- Tema redup dibedakan aksen amber scrapyard vs teal reactor; tembok di-merge per jenis, collider AABB, lantai dan minimap dibangun ulang saat map berubah.
- NavGrid memakai bounds map aktif (FFA 36×28 sel, TIM 44×30 sel pada grid 2 unit).
- Minimap mengikuti map aktif; menampilkan tembok, pickup, bot sesuai tim, dan arah pemain.

## 8. Model 3D

- Bot: `robot.glb` (RobotExpressive, CC0) yang sudah dipruning (satu skin, 59 node, 14 animasi).
- Pewarnaan bot musuh: material `Main` → magenta `#ff4fa3` (+ emissive ungu), `Grey` → violet `#8b7bd8`, `Black` tetap gelap.
- Pewarnaan tim: mode TIM memakai material per tim yang di-cache (`blue`: main teal `#5eead4`, `red`: magenta), diganti saat match mulai tanpa membuat ulang model.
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
- 5 bot (bukan 7) dan tembok ter-merge → draw call turun (≈ 84–130 DC vs 200+).
- Input: posisi joystick diukur sekali saat sentuhan mulai; kecepatan gerak memakai damping 22 (hampir instan); look langsung diterapkan.
- FPS meter opsional: `Pengaturan → Tampilkan FPS` atau tambahkan `?debug=1` di URL untuk melihat `FPS · pixelRatio · draw call`.

## 11. Roadmap

- Mode tambahan (mis. TDM kilat / Endless).
- Leaderboard online / kode tantangan.
- PWA installable + main offline.
- Skin robot / variasi senjata.
