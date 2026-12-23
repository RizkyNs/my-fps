# TESTING — MY FPS ARCADE v3.0

## 1. Build & Pemeriksaan Statis

```bash
node --check src/main.js   # dan file JS lain di src/
npm run build
```

Build sukses: JS ±674 KB (≈178 KB gzip), CSS ±48 KB (≈18 KB gzip), font, `models/robot.glb` (436 KB), `favicon.svg`.

## 2. Smoke Test Headless Chrome (CDP) — v3.0

Diuji dengan Chrome headless (SwiftShader) terhadap `vite preview` di **915×412 DPR 2 (Android UA + touch emulation)** dan **1280×720 desktop**.

### A. Menu, Modal, Pengaturan
- State `menu`, `body.is-touch`, judul `MY FPS ARCADE — Skor Attack`, brand memakai font `Press Start 2P`.
- HUD/score/panel komputasi `backdrop-filter: none` (blur benar-benar dihapus).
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

### C. Mulai Match & HUD
- Klik `MAIN` → `countdown` → `playing`; 6 entity (`ffaId` 0..5), 5 bot, 8 pickup (`medkit:4, overdrive:2, shield:2`).
- Pemain spawn `(0,0,20)` menghadap tengah; timer 01:30; HUD skor/combo/killfeed/minimap tampil; panel ammo/reload tidak ada lagi.
- Ukuran & posisi default (viewport 915×412): FIRE 112 px @ (841,340), DASH 78 px @ (734,357), LOMPAT 62 px @ (734,277), joystick 112 px @ (72,340) — tidak bertumpuk.
- Render: draw call ±84 saat awal bermain, ±10,4 rb segitiga, pixel ratio Auto mulai 0,92 lalu turun otomatis mengikuti FPS (headless SwiftShader: 58 FPS pada 0,64×).

### D. Kontrol HP (PointerEvent sintetis) & Dash
- Drag area bidik → `lookDX/lookDY` terakumulasi tanpa menembak.
- Drag di tombol FIRE → yaw/pitch berubah sambil tetap menembak (`firing=true`), jari kedua di area bidik ikut menggerakkan kamera.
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

### F. AI FFA (observasi 10–12 dtk)
- Bot bergerak 20–32 unit per 10 dtk (tidak stuck); total kill bot (termasuk bot vs bot) mencapai 9 dalam 10 dtk; state PATROL/COMBAT/dead-respawn berjalan; pemain yang diam bisa terkena damage/mati.
- Tidak ada error konsol di seluruh skenario mobile maupun desktop.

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
3. `MAIN` → fullscreen otomatis, countdown 3-2-1.
4. Joystick + FIRE (geser di FIRE untuk bidik) + DASH + LOMPAT terasa responsif; tombol DASH menampilkan cooldown.
5. Tembak bot → health bar pink muncul; headshot → `HEADSHOT` + `+150`; kill cepat beruntun → `DOUBLE KILL` / `RAMPAGE!` + combo pill ×2..×8.
6. Ambil medkit, overdrive (tembak jadi cepat, aksen senjata emas), shield (chip SHIELD, damage pertama memakan shield).
7. Mati → overlay TEWAS, respawn ±2 dtk, combo reset, HP penuh.
8. Biarkan 90 dtk → layar hasil: rank besar, skor, NEW BEST (jika rekor), statistik; coba `MAIN LAGI` dan `MENU UTAMA`.
9. Putar HP ke portrait saat main → overlay rotate + auto-pause; balik ke landscape → `LANJUT`.
10. Nyalakan **Tampilkan FPS** di Pengaturan untuk memantau performa.
