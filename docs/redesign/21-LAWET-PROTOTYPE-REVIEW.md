# 21: Review prototipe Lawet Kebumen

Phase 2.5 berhenti pada review visual. Phase 2 tetap acuan teknis, bukan desain yang disetujui. Artefak baru hanya di `docs/redesign/`; tidak ada perubahan pada frontend/backend, dependensi produksi, data, autentikasi atau kontrak API. Belum ada logo terpilih dan Phase 3 belum dimulai.

## Jalankan

Dari root repositori:

```sh
python -m http.server 4173 --bind 127.0.0.1 --directory docs/redesign/phase-2-5/prototype
```

Buka `http://127.0.0.1:4173/`. Untuk studi tanda, buka `/marks.html`. Parameter bisa digabung dengan `&`:

| Parameter | Yang ditampilkan |
| --- | --- |
| `?theme=dark`, `?nav=collapsed` | Tema gelap dan rail sempit; bisa juga diganti lewat UI. |
| `?view=login`, `?view=conversation` | Konsep Login atau thread awal (berguna pada ponsel). |
| `?role=operator` | Varian menu tanpa tiga tujuan admin. Hanya visibilitas, bukan otorisasi. |
| `?state=empty`, `?state=loading`, `?state=error` | Kondisi daftar Inbox, satu nilai per halaman. Di layar lebar, thread contoh independen tetap tampil. Pada galat pilih **Coba lagi**. |
| `?send=error` | Pengiriman pertama gagal; draf, kutipan dan nama lampiran tetap tersedia. Coba lagi dengan Kirim. |

Coba pilih baris belum dibaca, saring unit, ambil tiket antrean sebelum membalas, buka detail kontak, dan kembali ke Inbox di layar sempit. Cari menyaring nama dan topik fixture lokal, bukan nomor atau isi riwayat seperti kontrak produksi. Tujuan selain Percakapan hanya pratinjau baca. Login memakai nilai contoh readonly; lampiran hanya menampilkan nama, tidak membaca isi atau mengunggah berkas. Semua perubahan simulasi hilang saat muat ulang. CSP melarang koneksi aplikasi dan pengiriman formulir.

## Bukti pada ukuran asli

[PNG Lawet dan pengukuran](phase-2-5/captures/) · [Lembar perbandingan](phase-2-5/comparison/) · [Bukti teknis Phase 2](16-PHASE-2-VALIDATION.md).

| Permukaan | PNG Lawet | Lembar Phase 2 ↔ Lawet, 1:1 |
| --- | --- | --- |
| Laptop 1366×768 | Terang: [lebar](phase-2-5/captures/laptop-light.png), [rail](phase-2-5/captures/laptop-light-collapsed.png), [detail](phase-2-5/captures/laptop-light-inspector.png); gelap: [lebar](phase-2-5/captures/laptop-dark.png), [rail](phase-2-5/captures/laptop-dark-collapsed.png), [detail](phase-2-5/captures/laptop-dark-inspector.png) | [Inbox terang](phase-2-5/comparison/laptop-light.png), [gelap](phase-2-5/comparison/laptop-dark.png); [thread terang](phase-2-5/comparison/laptop-thread-light.png), [gelap](phase-2-5/comparison/laptop-thread-dark.png) |
| Desktop 1920×1080 | Terang: [lebar](phase-2-5/captures/desktop-light.png), [rail](phase-2-5/captures/desktop-light-collapsed.png), [detail](phase-2-5/captures/desktop-light-inspector.png); gelap: [lebar](phase-2-5/captures/desktop-dark.png), [rail](phase-2-5/captures/desktop-dark-collapsed.png), [detail](phase-2-5/captures/desktop-dark-inspector.png) | [Inbox terang](phase-2-5/comparison/desktop-light.png), [gelap](phase-2-5/comparison/desktop-dark.png); [thread terang](phase-2-5/comparison/desktop-thread-light.png) |
| Ponsel 390×844 | Terang: [Inbox](phase-2-5/captures/phone-390-light-inbox.png), [thread](phase-2-5/captures/phone-390-light-conversation.png), [detail](phase-2-5/captures/phone-390-light-inspector.png); gelap: [Inbox](phase-2-5/captures/phone-390-dark-inbox.png), [thread](phase-2-5/captures/phone-390-dark-conversation.png), [detail](phase-2-5/captures/phone-390-dark-inspector.png) | [Inbox](phase-2-5/comparison/phone-390-inbox.png), [thread](phase-2-5/comparison/phone-390-thread.png), [detail](phase-2-5/comparison/phone-390-inspector.png), semua terang |
| Ponsel 320×640 | Terang: [Inbox](phase-2-5/captures/phone-320-light-inbox.png), [thread](phase-2-5/captures/phone-320-light-conversation.png); gelap: [Inbox](phase-2-5/captures/phone-320-dark-inbox.png), [thread](phase-2-5/captures/phone-320-dark-conversation.png) | [Inbox gelap](phase-2-5/comparison/phone-320-inbox.png) |
| Login | 1366×768 [terang](phase-2-5/captures/login-light.png), [gelap](phase-2-5/captures/login-dark.png); 390×844 [terang](phase-2-5/captures/phone-390-login-light.png), [gelap](phase-2-5/captures/phone-390-login-dark.png) | [Login terang 1366×768](phase-2-5/comparison/login-light.png) |
| Tanda dan keadaan | [Tiga tanda](phase-2-5/captures/brand-marks.png), [kutipan + lampiran](phase-2-5/captures/laptop-light-composer.png), [kosong](phase-2-5/captures/state-empty.png), [memuat](phase-2-5/captures/state-loading.png), [galat](phase-2-5/captures/state-error.png) | Bukan padanan keadaan identik. |

**Asal panel Phase 2:** Inbox dari [after](phase-2/after/), dengan fixture teknis berbahasa Inggris. Thread/detail dari [refinement](phase-2/refinement/); laptop terang/gelap memakai `laptop-{light,dark}.png`, desktop memakai `desktop-workspace.png`, ponsel memakai `phone-thread.png` dan `phone-inspector.png`. Login terang adalah [tangkapan tambahan](phase-2-5/baseline/phase-2-login-light.png) dari build Phase 2 yang dipertahankan, sebelum autentikasi, tanpa REST/Socket.IO fixture. Setiap lembar mempertahankan piksel PNG sumber; buka ukuran asli karena penampil Markdown dapat memperkecilnya. Label menyatakan perbedaan fixture, shell, kutipan dan draf. Tidak ada padanan Phase 2 untuk sidebar lebar; baseline detail laptop/desktop kebanyakan setinggi 900 px, bukan 768/1080. Tidak ada pasangan Login gelap atau ponsel. Perbandingan ini bukan eksperimen dengan isi identik.

## Kepadatan dan lebar kerja

Angka px dibulatkan. Baris utuh berada sepenuhnya di scrollport, bukan sekadar bersinggungan dengan viewport. Ukuran Phase 2 berasal dari [Inbox](phase-2/after/measurements.json) dan [refinement](phase-2/refinement/measurements.json); Lawet dari [ukuran browser](phase-2-5/captures/measurements.json).

| Ukuran | Phase 2 | Lawet |
| --- | --- | --- |
| Laptop, baris utuh | 10 | **11** di kedua tema |
| Desktop, baris utuh | 15 | 15; fixture hanya berisi 15 baris aktif |
| Inbox 390 / 320 px, baris utuh | 11 / 7 | 11 / 8 |
| Header / scrollport Inbox laptop | 126 / 594 px | 117 / 622 px |
| Baris terukur laptop | 56 px; pitch 57 px | 54 px; pitch sekitar 55 px |
| Lebar ruang percakapan laptop | 982 px | 850 lebar / 982 rail; detail modal tidak mengambil kolom |
| Lebar ruang percakapan desktop | 1536 px | 1404 lebar / 1536 rail; 1124 dengan detail inline dan sidebar lebar |
| Tinggi transkrip laptop | ≈561 px, draf + kutipan | ≈597 kosong; ≈515 dengan kutipan + lampiran |
| Tinggi transkrip desktop | ≈873 px, draf + kutipan | ≈909 kosong |
| Tinggi transkrip 390 / 320 px | ≈557 dengan draf + kutipan / tidak diukur | ≈661 / 457, tanpa draf |

Sidebar berlabel memakan **132 px** dibanding rail. Menutup detail inline mengembalikan **280 px**; kolom desktop yang lebih lebar tidak memanjangkan baris pesan melampaui batas 760 px. Composer normal sekitar 113 px laptop dan 125 px di ponsel; 195 px dengan kutipan dan lampiran. Perbedaan tinggi transkrip tidak seluruhnya berasal dari desain: Phase 2 sudah berisi draf dan kutipan pada tangkapan thread. Penggantian MUI bukan prasyarat untuk perubahan visual ini.

## Pengujian dan batas bukti

```sh
node docs/redesign/phase-2-5/prototype/review.mjs
```

Runner memakai Node 24 dan Edge 158.0.4370.45 yang sudah terpasang, dengan driver lokal Phase 2. Hasil: 24 kelompok perilaku, 31 PNG asli, 42 pasangan kontras, tanpa request aplikasi atau galat browser teramati. Termasuk navigasi operator, fokus saat daftar dimuat ulang atau panel berubah ukuran, notifikasi yang tidak menutupi tab ponsel, balasan multibaris dan urutan Inbox, pembatasan kirim untuk tiket aktif, kutipan panjang di 320 px, kegagalan kirim lalu retry, dan tiga SVG pada 16×16. Runner juga memeriksa reflow pada 768, 860, 1479, dan 1480 px dengan tinggi 900 px, serta 1024×768, tanpa menyimpan PNG tambahan. Tidak ada pembuktian perangkat fisik, keyboard layar, pembaca layar, zoom native Phase 2.5, Safari/Firefox, locale produksi, atau audit WCAG. PNG tersedia untuk inspeksi manusia; ukuran dan status browser bukan persetujuan visual.

## Yang berubah jika penerapan produksi disetujui

1. Identitas, shell, Inbox dan Login lebih dahulu: [inventaris merek](18-LAWET-BRAND-IDENTITY.md), [token dan komponen](19-LAWET-DESIGN-SYSTEM-V2.md), [batch ikon dan ukuran](20-ICON-MIGRATION-PLAN.md). Setelah itu thread/composer/detail lalu tabel pengelolaan. Pertahankan kontrak React 16.14/MUI 4, route, role, provider, signup, dan aksi status. Pilih breakpoint produksi secara eksplisit, jangan menyalin breakpoint demo.
2. Pertahankan `TicketsManager`: Working on (`open`) dan Queue (`pending`) tetap memiliki owner yang terpasang bersamaan di Inbox; Resolved dan Search mempertahankan batas mount masing-masing; Queues persisten dan Show all hanya masuk Working on. Jangan petakan empat tab demo menjadi empat owner produksi baru. Search demo bebas dari hasil lama; itu bukan perbaikan Search produksi yang dapat menahan hasil sebelumnya.
3. Risiko tertinggi adalah auto-close dari browser, bukan sekadar ukuran layout. `useTickets` mendebounce `GET /tickets` 500 ms. Pertahankan effect dependencies `searchParam`, `pageNumber`, `status`, `date`, `showAll`, `queueIds`, `withUnreadMessages`. Hanya hasil `open` dengan `getHoursCloseTicketsAuto() > 0` mengecek tiket nonclosed dengan `new Date(ticket.updatedAt) < cutoff`. Setiap tiket basi memicu `PUT /tickets/:id` `{ status: "closed", userId: ticket.userId || null }`. Sama dengan cutoff tidak basi. Satu fetch `open` tambahan dapat menutup tiket nyata. `errorClassName` Phase 2 hanya untuk presentasi toast.

### Gate regresi setelah persetujuan produksi

Ulangi langkah [validasi Phase 2](16-PHASE-2-VALIDATION.md) terhadap build di direktori sementara dengan fixture loopback. Pakai threshold `0` untuk perjalanan biasa. Simpan hasil parity, refinement, Inbox dan maintenance di direktori kandidat baru. Jangan utak-atik hasil Phase 2 yang menjadi acuan. Jalankan gate maintenance secara terpisah:

```sh
node frontend/parity/maintenance.mjs <build> <scratch>/maintenance.json
node frontend/parity/compare-phase2.mjs docs/redesign/phase-2 <scratch>
```

Bandingkan [maintenance Phase 2](phase-2/maintenance.json) dan [Phase 1.6](phase-1-6/maintenance.json); perbedaannya hanya label browser yang informasional. Pada jam fixture `2025-01-15T13:00:00.000Z` dan threshold **1 jam**, cutoff `12:00:00.000Z`: hanya **101** dan **104** (−1 ms) ditutup. Body berturut-turut `{ "status": "closed", "userId": 21 }` dan `{ "status": "closed", "userId": null }`. **102, 103, 105, 106** di cutoff atau +1 ms tetap terbuka. Urutan persis: `GET /tickets` unread → `GET /tickets` open → `GET /tickets` pending → `PUT /tickets/101` → `PUT /tickets/104` → `GET /tickets/102`. Perubahan layout saja harus menghasilkan nol REST/Socket.IO; tolak selisih jumlah, urutan mutasi, atau request tak terduga. Gate umum menjaga 12 perjalanan, 122 REST dan 101 Socket.IO; Inbox bersama 27 REST dan 29 Socket.IO, serta cek fokus/refinement. Tidak ada alasan menjalankan mutation gate untuk prototipe statis ini.

**Keputusan pengguna:** pilih Sapuan, Cabang, Iris, atau minta revisi tanda. Setujui atau revisi workspace terpisah (kepadatan, rail, detail kontak, kedua tema, ponsel dan Login). Penerapan produksi memerlukan izin tersendiri.
