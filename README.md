# MY FPS ARCADE — Skor Attack

Arena shooter **retro arcade** di browser: pilih **FFA** atau **TIM**, sambung combo untuk menggandakan skor, rebut power-up, dash ke sana-kemari, dan pecahkan rekor skormu. Dibuat terutama untuk **HP Android landscape** (Samsung Galaxy A14) dan juga PC.

Dibangun dengan **Vite + Three.js**, karakter humanoid **GLB** beranimasi (Vuena CC0), dan seluruh suara prosedural via Web Audio.

> Live: [my-fpsgame.vercel.app](https://my-fpsgame.vercel.app) · Dibuat oleh [@rnscuy](https://instagram.com/rnscuy)

## Fitur Utama

- **Dua mode, pilih sebelum MAIN** — **FFA** (kamu vs 5 bot, 90 detik, semua saling serang) atau **TIM** (kamu + 2 sekutu vs 3 bot, 120 detik, menang dari jumlah kill tim). Di TIM, teal = sekutu (marker berlian), magenta = lawan (marker segitiga); legenda tampil di HUD dan marker tertutup tembok.
- **Skor Attack dengan combo** — kill **+100**, headshot **+50**, dan **combo** (kill berikutnya dalam 4 detik) mengali skor hingga **×8**. Ada popup `DOUBLE KILL` / `RAMPAGE!`.
- **Rank & rekor** — rank **S / A / B / C / D** dari total skor; rekor skor, rank, combo terbaik, dan statistik match terakhir tersimpan di `localStorage`; badge `NEW BEST!`.
- **Power-up** — **Medkit** (+40 HP), **Overdrive** (fire rate ×1,75 selama 8 detik), **Shield** (+50 perisai selama 12 detik / sampai habis). HP juga regen otomatis setelah 3,5 detik tanpa kena damage.
- **Dash** — burst cepat ke arah gerak/gerak maju dengan cooldown 1,7 detik, lengkap dengan FOV kick dan indikator cooldown di tombol.
- **Kontrol HP fleksibel** — sentuhan di separuh kiri hanya menggerakkan (joystick mengambang); separuh kanan membidik. Tahan dan geser **FIRE** untuk menembak sambil membidik dengan satu jempol, atau gunakan multi-touch.
- **Settings saat pause** — PENGATURAN mengganti panel pause; selesai atau tutup kembali ke pause tanpa menjalankan match.
- **Layout tombol bisa diedit & dibagikan** — di **Pengaturan → Atur Layout Tombol**: geser posisi FIRE/DASH/LOMPAT/joystick, atur ukuran, **RESET**, **UNDUH TEMPLATE** (`myfps-layout-YYYYMMDD.json`), dan **UPLOAD** template layout dari orang lain. Tersimpan otomatis di perangkat.
- **Landscape-first + fullscreen otomatis** — menekan **MAIN** langsung fullscreen + orientasi landscape (Android Chrome); tombol fullscreen manual selalu ada di sudut kanan atas. Di portrait muncul overlay "Putar HP ke Landscape" dan pertandingan auto-pause.
- **Dua map pelabuhan sesuai mode** — FFA memakai **Breakwater Port** (104×80), dengan container yard, warehouse row, dry dock, fuel pier, jalur servis dan rotasi luar; TIM memakai **Tidal Works** (108×76), tiga lane dengan lock-gate hub, causeway dan pipeline. Pemilihan map otomatis mengikuti mode.
- **Kebal spawn terbaca** — bot mendapat gelembung emas transparan dan cincin pinggang tanpa menutupi warna kostum/faksi; pemain mendapat halo HUD emas dan countdown singkat.
- **Retro arcade** — lantai gelap beraksen tipis supaya faksi menonjol, karakter humanoid GLB beraksen tim (sekutu teal / musuh magenta), font pixel **Press Start 2P** untuk judul/skor, HUD arcade.
- **Flow tanpa reload** — Loading → Menu → Countdown 3-2-1 → Main → Jeda → Hasil → **Main Lagi / Menu Utama**. Statistik tersimpan.
- **Performa untuk HP** — tanpa `backdrop-filter`, Auto tanpa MSAA + pixel ratio adaptif (mulai 0,92×, turun cepat bila FPS < 46), model low-poly, mesh obstacle di-merge, pickup 1 draw call per item, tracer/impact pooling, minimap 10 Hz, FPS meter opsional (`Pengaturan → Tampilkan FPS` atau `?debug=1`).

## Aturan & Skor

| Item | Nilai |
| --- | --- |
| Mode | Pilih di menu: **FFA** (pemain vs 5 bot) atau **TIM** (pemain + 2 sekutu vs 3 bot) |
| Durasi | 90 detik (FFA) · 120 detik (TIM) |
| HP | 100 · regen +16/detik setelah 3,5 detik tanpa damage |
| Damage | 34 (3 tembakan badan) · headshot ×2 = 68 (2 tembakan) |
| Fire rate | 150 ms · tanpa ammo/reload |
| Skor kill | +100 (body) / +150 (headshot), dikali combo (×1–×8) |
| Combo | Kill berikutnya dalam 4 detik; reset saat mati / waktu habis |
| Respawn | pemain 1,6 detik · bot 2 detik · spawn protection 1,5 detik |
| Power-up | Medkit +40 HP (respawn 12 dtk) · Overdrive 8 dtk / ×1,75 fire rate (respawn 16 dtk) · Shield 50 HP / 12 dtk (respawn 16 dtk) |
| Dash | kecepatan 27 selama 0,16 dtk · cooldown 1,7 dtk |
| Rank | FFA (skor): S ≥ 6.500 · A ≥ 4.200 · B ≥ 2.500 · C ≥ 1.200 · D < 1.200. TIM (margin kill tim): S ≥ 12 · A ≥ 7 · B ≥ 3 · C ≥ −2 · D lebih rendah |

## Kontrol

| Platform | Bergerak | Bidik | Tembak | Dash | Lompat |
| --- | --- | --- | --- | --- | --- |
| **HP Landscape** | Sentuh/geser separuh kiri layar | Geser separuh kanan layar | Tahan **FIRE** | **DASH** | **LOMPAT** |
| **PC** | `W` `A` `S` `D` | Mouse (klik kiri layar untuk lock kursor) | Klik kiri | `Shift` | `Spasi` |

Tombol kanan atas: **⏸ Jeda** (saat main), **suara (mute)**, **layar penuh**. Posisi & ukuran tombol sentuh bisa diubah di **Pengaturan → Atur Layout Tombol**.

### Template Layout Tombol

1. Buka **Pengaturan → ATUR LAYOUT TOMBOL**.
2. Geser tombol untuk memindahkan; ketuk tombol untuk memilih lalu atur **ukuran** dengan slider / tombol − +.
3. **UNDUH TEMPLATE** → tersimpan sebagai `myfps-layout-YYYYMMDD.json`.
4. Bagikan file ke teman; di perangkat lain buka editor → **UPLOAD** → pilih file tersebut. Layout langsung diterapkan & tersimpan.
5. **RESET** mengembalikan ke layout default.

## Menjalankan Lokal

Butuh Node.js ≥ 20.19.

```bash
npm install
npm run dev        # dev server (bisa diakses dari HP di jaringan yang sama)
npm run build      # build produksi ke dist/
npm run preview    # sajikan hasil build di http://localhost:4173
```

### Deploy

Push ke branch `main` → Vercel otomatis menjalankan `npm run build` (`vercel.json`) dan deploy ke [my-fpsgame.vercel.app](https://my-fpsgame.vercel.app).

## Struktur Proyek

```
my-fps/
├── index.html                    # shell UI: menu, HUD, modal, layout editor
├── package.json / package-lock.json
├── vite.config.js
├── vercel.json
├── public/
│   ├── favicon.svg
│   └── models/                   # Astronaut, Pirate, Hero GLB + lisensi CC0
├── src/
│   ├── main.js                   # bootstrap renderer, scene, asset, loop, handler UI
│   ├── styles.css                # retro neon, HUD, kontrol, layout editor
│   ├── core/
│   │   ├── config.js             # tuning Skor Attack, power-up, rank, difficulty
│   │   ├── storage.js            # localStorage settings, stats, rekor
│   │   ├── controlsLayout.js     # layout default, simpan/muat, apply, export/import JSON
│   │   ├── audio.js              # SFX prosedural Web Audio
│   │   ├── input.js              # keyboard/mouse + joystick, drag aim, FIRE/DASH/LOMPAT
│   │   └── fullscreen.js         # requestFullscreen + orientation lock
│   ├── game/
│   │   ├── Game.js               # state machine, Skor Attack, combo, power-up, dash
│   │   ├── combatant.js          # data petarung (ffaId/team) + health bar sprite
│   │   ├── models.js             # load & clone GLB karakter, aksen tim, alias animasi
│   │   ├── mapData.js            # Breakwater Port (FFA) & Tidal Works (TIM)
│   │   ├── world.js              # arena, collision, raycast, minimap base
│   │   ├── effects.js            # pool tracer & impact
│   │   └── viewmodel.js          # senjata first-person + recoil/muzzle flash/overdrive
│   ├── ai/
│   │   ├── navigation.js         # grid + A* pathfinding
│   │   └── ai.js                 # FOV, LOS, reaction, combat, strafe, cari medkit
│   └── ui/
│       ├── ui.js                 # layar, HUD skor/combo/buff, hasil, FPS meter
│       ├── minimap.js            # minimap 10 Hz
│       └── layoutEditor.js       # editor posisi/ukuran tombol + upload/download template
└── docs/
    ├── CHANGELOG.md
    ├── GAME_DESIGN.md
    ├── ARCHITECTURE.md
    └── TESTING.md
```

## Kredit & Lisensi

- Karakter: [Free Low-Poly Characters](https://github.com/Vuena/free-low-poly-characters-cc0) oleh Vuena (CC0 1.0); astronaut, pirate, hero. Asset dan lisensi tersimpan di `public/models/`.
- Font: **Rajdhani** & **Press Start 2P** (SIL Open Font License) via `@fontsource`.
- Library: [Three.js](https://threejs.org/) (MIT), [Vite](https://vite.dev/) (MIT).
- Kode game: milik pemilik repo. Belum ada lisensi terbuka eksplisit — hubungi pemilik repo untuk penggunaan ulang.
