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
- Pickup tersebar per map: kedua map memiliki 10 titik; sebaran tipe menyeimbangkan sustain (medkit/shield) dan rotasi (overdrive).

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

Map dipilih otomatis oleh mode match, tanpa selector map terpisah. Geometri gameplay tetap satu lantai karena collision dan navigation belum mendukung verticality dengan aman; gudang, dok, crane dan struktur pelabuhan menjadi landmark/cover, distrik dibedakan lewat marking lantai, warna dan bentuk prop.

### FFA — Breakwater Port (104 × 80)
- Batas `x ∈ [-52, 52]`, `z ∈ [-40, 40]`; 12 titik spawn mengitari kawasan luas, spawn awal pemain di sisi selatan.
- Empat distrik: Container Yard di barat-laut (stack dan sela), Warehouse Row di barat-daya (sheds/loading doors), Dry Dock 04 di timur-laut (basin terbuka dengan tepian dock), serta Fuel Pier di timur-daya.
- Yard tengah dan jalan servis luar menjadi ruang rotasi; cover terkelompok, bentuk bervariasi dan jalur terbuka menghindari kesan lorong tembok berulang.
- Sepuluh pickup menarik pemain melintasi distrik; semua titik spawn/pickup bebas collision dan terkoneksi oleh A*.

### TIM — Tidal Works (108 × 76)
- Batas `x ∈ [-54, 54]`, `z ∈ [-38, 38]`; enam titik spawn tiap faksi di sisi berlawanan dan tersebar sepanjang tiga lane.
- North Causeway berisi freight/container untuk duel menengah; tengah adalah Lock Gate 7 dengan piers dan beberapa akses; South Pipeline memakai service shed dan pipe-support cover.
- Jalur silang menghubungkan semua lane; ruang di sekitar cover tetap lebar agar rotasi flank dan pathfinding bot tidak buntu.
- Sepuluh pickup ditempatkan di hub, lane, dan dekat flank; spawn serta pickup lulus cek clearance dan A* pairwise.

### Rendering & Minimap
- Tema port memakai aksen amber/teal dan marka district; mesh obstacle dimerge per jenis, collider AABB mencakup cover gameplay serta support solid crane/tangki/gerbang, lantai dan minimap dibangun ulang saat map berubah.
- NavGrid memakai bounds map aktif (FFA 52×40, TIM 54×38 sel pada grid 2 unit).
- Minimap mengikuti map aktif; menampilkan tembok, pickup, bot sesuai tim, dan arah pemain.

## 8. Model 3D

- Bot: variasi `astronaut.glb`, `pirate.glb`, `hero.glb` dari [Vuena Free Low-Poly Characters](https://github.com/Vuena/free-low-poly-characters-cc0), CC0 1.0. Model humanoid satu mesh, satu skin, rig bersama 22 tulang dan klip idle/walk/run/jump/fall/death.
- Kostum mempertahankan palet aslinya; aksen kecil teal untuk sekutu dan magenta untuk musuh menjaga keterbacaan faksi.
- Mode TIM menambah panel dada dan aksen bahu teal/magenta, ikon besar di atas bot berbentuk berlian (sekutu) atau segitiga (lawan), dan legenda HUD. Ikon depth-tested sehingga tertutup dinding dan memudar setelah jarak jauh; FFA tidak menampilkan penanda faksi.
- Alias klip umum dinormalisasi ke state Idle, Running, Jump, Death (death clamp di akhir); clone skeleton tetap per bot dan frustum culling aktif.
- Viewmodel senjata prosedural dengan aksen cyan yang berubah emas saat Overdrive; muzzle flash, recoil, sway, bob.
- **Spawn protection:** shell kuning transparan dan torus pinggang pada bot (pulse/fade selama 1,5 detik); pemain melihat halo emas layar dan chip KEBAL countdown. Warna tim/kostum tidak ditimpa.
- **Catatan performa**: tiga aset low-poly berukuran sekitar 0,34–0,45 MB/model; satu mesh skinned per bot ditambah geometri aura yang hanya terlihat saat protection aktif. Tetap validasi FPS di HP.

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
