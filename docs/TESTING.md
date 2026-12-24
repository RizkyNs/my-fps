# TESTING — MY FPS ARCADE v3.1

## 1. Build & Pemeriksaan Statis

```bash
node --check src/main.js   # dan file JS lain di src/
npm run build
```

Build sukses pada pemeriksaan terakhir: JS ±693 KB (≈184 KB gzip), CSS ±50 KB (≈18 KB gzip), font, tiga karakter GLB CC0 (370–451 KB/asset), `favicon.svg`.

## 2. Validasi Revisi Aktif — Port Maps & Karakter

- `node --check` semua JS di `src/`, `npm.cmd run build`, dan `git diff --check` lulus setelah revisi.
- Smoke test Chrome headless 915×412: menu memuat tanpa exception; pemilih mode mengubah preview/tag ke `TIDAL WORKS`; match TIM menampilkan timer 02:00, HUD skor tim, minimap, dan beralih ke `playing` tanpa error console. Screenshot gameplay juga mengonfirmasi HUD serta dinding/cover aktif; audit kemudian menemukan satu frame gate dekoratif menutup jalan tengah dan penempatan diperbaiki agar frame sekarang di luar bukaan piers.
- Setelah perbaikan frame Lock Gate, smoke match TIM 15 dtk: state tetap `playing`, map `TIDAL WORKS`, timer berkurang, skor tim hidup, minimap tampil, dan tidak ada exception/console error; bot meraih satu kill. Uji A* ulang tetap 0 endpoint blocked dan 0 pair tak terjangkau. Screenshot sesi menunjukkan gameplay aktif di lane sisi, namun belum mencakup eksplorasi bebas ke seluruh distrik.
- Spawn protection pemain terlihat lewat `KEBAL` countdown dan halo emas HUD pada waktu match 0,8 s; class `body.spawn-protected` aktif.
- TIM menampilkan legenda HUD teal/magenta dan bot punya marker faksi berlian/segitiga di Chrome headless; FFA menyembunyikan legenda serta marker. Screenshot awal menunjukkan badge terlalu kecil/jauh memudar, lalu skala, ukuran dan jarak fade diperbaiki; screenshot headless terbaru memverifikasi karakter, tetapi uji occlusion dinding dari banyak sudut dan ukuran pada perangkat masih manual.
- Model Astronaut/Pirate/Hero tampil di preview 3D menu; ketiganya menggunakan klip terpetakan, tetapi animasi masing-masing dan strip faksi perlu uji eye-level secara visual.
- Metadata tiga file GLB Astronaut/Pirate/Hero: masing-masing 1 mesh, 1 skin, 22 tulang, 10 klip; `idle/run/walk/jump/fall/death` tersedia dan dipetakan ke nama state game.
- Clearance semua 23 endpoint per map (spawn, pickup, player spawn) lulus; A* semua pasangan endpoint lebih dari satu sel terhubung, termasuk clearance support solid landmark.
- Posisi showcase semua bot bebas collision. Map 104×80 (FFA) dan 108×76 (TIM), grid 52×40 dan 54×38.
- **Belum tervalidasi:** bubble bot secara eye-level, perilaku bot/pickup selama match panjang, keterbacaan landmark sepanjang rotasi bebas, serta FPS/termal dan kontrol pada Samsung A14. Jalankan checklist manual di bawah.

## 3. Riwayat Smoke Test Headless Chrome (CDP) — v3.1 sebelum revisi port

Hasil bagian ini berasal dari revisi sebelumnya. Nilai map, aset, dan geometri render di bawah bukan hasil tes build visual untuk map pelabuhan baru.

Diuji dengan Chrome headless (SwiftShader) terhadap `vite preview` di **915×412 DPR 2 (Android UA + touch emulation)** dan **1280×720 desktop**.

### A. Menu, Modal, Pengaturan
- State `menu`, `body.is-touch`, judul `MY FPS ARCADE — Skor Attack`, brand memakai font `Press Start 2P`.
- HUD/score/panel komputasi `backdrop-filter: none` (blur benar-benar dihapus).
- Settings dari menu kembali ke menu; Settings dari Pause (termasuk Escape/tutup) kembali ke Pause. Tes unit ringan untuk alur ini mempertahankan `app.dataset.state='paused'`.
- Modal Cara Bermain & Pengaturan tampil rapi dan muat di tinggi 412 px; pengaturan tersimpan & bertahan setelah reload (sensitivitas, volume, kualitas, kesulitan, haptics, showFps).

### B. Layout Editor & Template
- Dari Pengaturan → **Atur Layout Tombol**: `body.layout-editing` aktif, `#touch-controls` terlihat.
- **Drag** DASH (−40, −20 px): `layout.controls.dash` berubah dari `{x:0.802,y:0.867}` → `{x:0.7583,y:0.7691}` dan tersimpan di `localStorage`.
- **Pilih JUMP + slider 130%**: lebar tombol 62 → 80 px, `scale=1.3`.
- **Import** file template `{app:'myfps', type:'control-layout', controls:{fire:{x:0.85,y:0.75,scale:1.1}, ...}}`: layout diterapkan & tersimpan; file tidak valid (`{bukan json`) menampilkan toast error dan tidak mengubah layout.
- **Download**: klik tombol `UNDUH TEMPLATE` memicu unduhan blob `myfps-layout-20261224.json` (428 byte, event `Browser.downloadWillBegin` + progress 428/428) — pada headless file diarahkan ke folder download khusus.
- **Reset**: layout kembali ke default (`fire 0.919, 0.825, 1`).
- **Persistensi reload**: setelah reload, membuka editor kembali menunjukkan layout tersimpan diterapkan (contoh fire `x 0.8, y 0.7009, scale 1.2`, lebar 134 px, posisi 80%/70.1%).
- Editor juga berfungsi di desktop (mouse drag, kontrol tetap muncul).

### C. Mulai Match, Map & HUD
- Pilih FFA → hint/map tag `BREAKWATER PORT`; pilih TIM → hint/map tag `TIDAL WORKS`. Preview menu dan map aktif ikut berganti tanpa selector map tambahan.
- Klik `MAIN` → `countdown` → `playing`; 6 entity, 5 bot, map-specific pickups. Mode FFA (`ffaId` 0..5), grid nav 52×40; map 104×80.
- TIM: `ffaId` entity `[0,0,0,1,1,1]`, tim `[blue,blue,blue,red,red,red]`, durasi 120 dtk; pemain dan 2 sekutu muncul di barat, musuh di timur; nav grid 54×38; map 108×76.
- Pickup: Breakwater Port 10 titik; Tidal Works 10 titik.
- Timer 01:30 FFA; HUD skor/combo/killfeed/minimap tampil; panel ammo/reload tidak ada lagi.
- Ukuran & posisi default (viewport 915×412): FIRE 112 px @ (841,340), DASH 78 px @ (734,357), LOMPAT 62 px @ (734,277), joystick 112 px @ (72,340) — tidak bertumpuk.
- Render: draw call ±84 saat awal bermain, ±10,4 rb segitiga, pixel ratio Auto mulai 0,92 lalu turun otomatis mengikuti FPS (headless SwiftShader: 58 FPS pada 0,64×).

### D. Kontrol HP (PointerEvent sintetis) & Dash
- Drag sisi kiri di luar posisi joystick → `moveX/moveY` berubah dan joystick mengambang mengikuti titik sentuh; `lookDX/lookDY` tetap 0.
- Drag sisi kanan → `lookDX/lookDY` berubah tanpa menembak dan gerak tetap 0.
- Tahan lalu drag FIRE → `firing=true` dan `lookDX/lookDY` berubah; tombol mengarahkan bidikan sambil menembak.
- FIRE + pointer kedua pada sisi kanan → menembak sambil membidik dengan dua jari. Sintetis PointerEvent mengonfirmasi aim melalui FIRE, pemisahan gerak kiri, dan aim+fire multi-touch.
- Tombol **DASH**: `z 20 → 17,55` dalam 60 ms, FOV 72 → 77, `dashUntil > now`, tombol class `cooldown`, label `1.6s`; setelah 320 ms total `z 14,63`, FOV kembali 72.
- PC: `W` 400 ms → z 20 → 15,39; `Shift` → dash (z 20 → 17,75 dalam 70 ms, FOV 77); `Spasi` → `pos.y 0,78`; menahan tembak 600 ms → 4 tembakan (tanpa panel ammo); jeda/ lanjut berfungsi.

### E. Power-up & Combat
- **Medkit**: HP 40 → 85 (setelah +40 dan regen sebagian), popup `+40 HP`, pickup nonaktif.
- **Overdrive**: durasi tersisa 7,7 dtk, chip `OVERDRIVE 7.7s` tampil, aksen viewmodel `fde047`; 600 ms menembak → **7 tembakan** (vs **4 tembakan** tanpa overdrive).
- **Shield**: ambil shield → `shield=50`, chip `SHIELD 50`; damage 34 → shield 16, HP tetap 100, chip `SHIELD 16`; damage 34 lagi → shield 0, HP 82, chip tersembunyi.
- **Regen**: HP 40 dengan `lastDamageAt` 5 dtk lalu → 56 setelah 1 dtk.
- **Combo & skor** (headshot 2×68 damage per kill):
  - kill 1: skor 150 (combo 1, popup `HEADSHOT`, sub `+150`);
  - kill 2 (≤1,6 dtk): skor 450 (+300, `DOUBLE KILL`, sub `+300 ×2`), combo pill muncul (`COMBO ×2`, bar 95%);
  - kill 3: skor 900 (+450, `RAMPAGE!`, `×3`);
  - kill 4: skor 1.500 (+600, `×4`), UI skor `1.500`; killfeed `KAMU ◆ HS BYTE`; KDA `KILL 4 · MATI 0`.
  - Setelah >4 dtk tanpa kill: combo kembali 0, pill tersembunyi, skor tetap.
- **Kematian & respawn**: damage 500 → `alive=false`, overlay TEWAS, combo reset, hitungan respawn; setelah 1,7 dtk hidup lagi HP 100 dengan spawn protection.
- **Hasil**: skor 1.500 → rank **C**, `NEW BEST!` tampil, statistik `KILL 4 / MATI 1 / COMBO TERBAIK ×4 / AKURASI`, tersimpan di `myfps:stats:v3` (`bestScore 1500, bestRank C, bestCombo 4`). `MAIN LAGI` → countdown dengan skor/kill/combo kembali 0; `MENU UTAMA` menampilkan rekor di menu.

### F. AI & Map (observasi 10–12 dtk)
- Breakwater Port: grid 52×40; Tidal Works: grid 54×38. Semua spawn/pickup lolos clearance bot; uji A* pairwise pada semua endpoint bebas path lulus.
- Ketiga model CC0 sudah diinspeksi dari metadata GLB: masing-masing 1 mesh, 1 skin, rig 22 tulang, klip `idle/walk/run/jump/fall/death` dan total 10 animasi. Mapping animasi di code dinormalisasi ke state game.
- Spawn shield bot diperiksa via unit/state: shell transparan kuning dan torus pinggang mengikuti protection 1,5 detik; palet karakter tidak ditimpa. Efek HUD pemain countdown+halo emas terhubung dengan timer protection.
- Observasi bot 12 dtk pada kedua map dan pengambilan pickup saat runtime masih perlu diverifikasi manual.
- Tidak ada error konsol lintas seluruh skenario mobile maupun desktop (manual/regresi browser penuh masih perlu dijalankan ulang untuk revisi map saat ini).

### F2. Mode TIM (3v3)
- Menu: memilih TIM mengubah hint menjadi `TIDAL WORKS · kamu + 2 sekutu vs 3 bot · 2 menit` dan preview/map tag ke `TIDAL WORKS`.
- Saat mulai: `ffaId` entity `[0,0,0,1,1,1]`, tim `[blue,blue,blue,red,red,red]`, durasi 120 dtk, pemain spawn di zona biru sisi barat, HUD skor tim tampil `BIRU 0 vs 0 MERAH`.
- Kill tim menambah skor tim (mis. `0:1`); hasil menampilkan `SKOR ATTACK · TIM`, eyebrow pemenang (`TIM BIRU MENANG` / `TIM MERAH MENANG` / `SERI`), rank margin, dan statistik `TIM BIRU n / TIM MERAH m`.
- `MAIN LAGI` mengulang mode TIM.

### F3. Pause → Pengaturan
- Tekan Escape/tombol jeda, pilih PENGATURAN; panel pause tergantikan settings tanpa resume.
- SELESAI/tutup mengembalikan panel pause; timer, posisi, bot, pickup, dan countdown tidak maju selama flow ini.
- Dari Settings buka Layout Editor, SELESAI kembali ke Settings, lalu SELESAI kembali ke Pause; tes alur screen terisolasi lulus. Verifikasi browser/perangkat penuh tetap manual.

### G. Portrait / Orientasi
- Saat playing lalu viewport diubah ke portrait: `body.is-portrait` aktif, overlay "PUTAR HP KE LANDSCAPE" tampil, game otomatis `paused` dan modal jeda muncul; kembali ke landscape overlay hilang dan `LANJUT` melanjutkan permainan.
- Di portrait sejak awal (412×915): overlay rotate tampil di menu.

## 3. Yang Perlu Dicek Manual di HP (A14)

- **Auto-fullscreen & orientation lock** — di headless API fullscreen ditolak tanpa error; di Android Chrome seharusnya masuk fullscreen + landscape saat `MAIN` ditekan. Bila tidak, gunakan tombol fullscreen manual.
- **FPS nyata & rasa gerak** — nyalakan **Tampilkan FPS** (atau buka `...?debug=1`) untuk melihat angka `FPS · skala · DC`. Target 45–60 FPS. Bila masih terasa berat, pilih kualitas **Hemat**.
- **Unduh template** — di Chrome Android file masuk folder Download; pastikan file `myfps-layout-YYYYMMDD.json` bisa di-upload kembali/dibagikan.
- **Haptic & audio** — tergantung dukungan perangkat; audio baru aktif setelah interaksi pertama.

## 4. Daftar Cek Manual Cepat

1. Refresh `my-fpsgame.vercel.app` di HP landscape → menu arcade neon tampil, rekor terlihat.
2. **Pengaturan → Atur Layout Tombol**: geser FIRE/DASH/LOMPAT, ubah ukuran, **UNDUH TEMPLATE**, lalu **UPLOAD** file yang sama → posisi kembali sesuai.
3. Pilih **FFA** atau **TIM** di menu, lalu `MAIN` → fullscreen otomatis, countdown 3-2-1.
4. Sentuh kiri di beberapa posisi: hanya gerak dan joystick muncul di bawah jempol. Geser kanan: aim. Tahan/geser FIRE untuk menembak sambil membidik; uji juga FIRE + jari kedua untuk bidik multi-touch, serta DASH/LOMPAT tanpa mengubah aim.
5. Saat baru spawn, pastikan bot terlihat di dalam gelembung kuning transparan dengan cincin pinggang, lalu efek hilang/memudar sekitar 1,5 detik; warna kostum/faksi tetap terbaca. Pemain melihat halo HUD dan chip KEBAL.
6. Tembak bot → health bar muncul; headshot → `HEADSHOT` + `+150`; kill cepat beruntun → `DOUBLE KILL` / `RAMPAGE!` + combo pill ×2..×8.
7. Ambil medkit, overdrive (tembak jadi cepat, aksen senjata emas), shield (chip SHIELD, damage pertama memakan shield).
8. Mati → overlay TEWAS, respawn ±2 dtk, combo reset, HP penuh.
9. Jelajahi tiap distrik Breakwater Port dan tiga lane Tidal Works; lihat apakah tema, orientasi dan jalur balik terbaca dari perspektif pemain.
10. Biarkan waktu habis → layar hasil: rank besar, skor, NEW BEST (jika rekor), statistik (TIM juga menampilkan skor tim); coba `MAIN LAGI` dan `MENU UTAMA`.
11. Putar HP ke portrait saat main → overlay rotate + auto-pause; balik ke landscape → `LANJUT`.
12. Nyalakan **Tampilkan FPS** di Pengaturan untuk memantau performa.
13. Cek keterlihatan semua model Astronaut/Pirate/Hero: kostum dan strip faksi teal/magenta harus jelas; cek performa dan kontrol landscape manual di Samsung A14.
