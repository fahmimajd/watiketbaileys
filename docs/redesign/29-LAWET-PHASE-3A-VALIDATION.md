# 29: Lawet Kebumen — Validasi Phase 3A

[Implementasi](28-LAWET-PHASE-3A-IMPLEMENTATION.md) · [Review visual](30-LAWET-PHASE-3A-VISUAL-REVIEW.md) · [Artefak](phase-3a/README.md)

## Pembanding

Baseline adalah build produksi dari worktree Phase 2.6 yang telah disetujui, bukan checkout `HEAD`. [Vitest 3/3 dan build](phase-3a/validation/before-frontend-checks.txt); [12 journey, 14 pemeriksaan, 122 REST, 101 Socket.IO](phase-3a/validation/before-comparison.json). Seluruh pengujian browser memakai akun, tiket dan media sintetis lewat loopback. Pemeliharaan dimatikan kecuali pada skenario ambang yang khusus mengujinya.

Edge headless di host mengiklankan reduced motion secara bawaan. Pada baseline, Inbox tidak mencapai kondisi toast galat stabil dan Shell tidak menyelesaikan klik switch operator 320 px. Rerun Inbox dan Shell serial dengan `PARITY_MOTION=no-preference` lulus tanpa mengubah assertion historis. PNG pasangan memakai motion tersebut, bukan pengaturan host yang implisit.

## Kontrak pemeliharaan

Waktu fixture `2025-01-15T13:00:00.000Z`, `autoCloseHours=1`, cutoff `12:00:00.000Z`. Hanya tiket `101` dan `104` (−1 ms dari cutoff) ditutup. `102, 103, 105, 106` (tepat pada cutoff atau +1 ms) tetap. Ini efek REST di frontend setelah GET tiket Open berhasil, bukan perubahan dari socket atau pekerjaan server.

| Urutan | Request — HTTP 200, bearer sintetis |
| --- | --- |
| 1 | `GET /tickets?withUnreadMessages=true` |
| 2 | `GET /tickets?pageNumber=1&status=open&showAll=false&queueIds=[11]` |
| 3 | `GET /tickets?pageNumber=1&status=pending&queueIds=[11]` |
| 4 | `PUT /tickets/101` → `{"status":"closed","userId":21}` |
| 5 | `PUT /tickets/104` → `{"status":"closed","userId":null}` |
| 6 | `GET /tickets/102` tanpa query |

[JSON baseline](phase-3a/validation/before-maintenance.json) sama persis dengan hasil Phase 1.6, Phase 2, dan Phase 2.6 setelah hanya membuang `browser`; urutan `ticketCalls` dipertahankan. `layoutOnly` harus tetap `{"rest":[],"socket":[]}`.

Pada [percobaan kandidat pertama](phase-3a/validation/maintenance-first-attempt.json), keenam request sudah sesuai, tetapi kontrol layout belum tersedia saat diklik setelah resize. Driver kini menunggu kontrol sidebar dan tema terlihat; assertion dan fixture ambang tidak berubah. Pemeliharaan dijalankan sebagai uji browser pertama pada build final. [JSON final](phase-3a/validation/maintenance.json) cocok persis dan berurutan dengan [ketiga referensi](phase-3a/validation/maintenance-comparison.txt), hanya `browser` dikecualikan. `layoutOnly` kosong untuk REST dan Socket.IO.

## Pembanding transkrip

Mode `--lawet-shell` tetap tersedia sebagai pembanding ketat historis. Mode `--lawet-conversation` hanya mengecualikan `top`, `height`, dan `viewport` pada observasi scroll (termasuk duplikat angka tersebut dalam skenario layout dan paging); nilai mentah tetap dalam JSON. Mode ini mewajibkan node scroller dan gelembung terakhir yang sama, visibilitas pesan terbaru setelah perubahan layout, 20→28 pesan, dan permukaan scroll bertambah setelah paging. Pemeriksaan round-trip inspector pada `refinement.mjs` tetap membandingkan posisi scroll secara persis. Urutan kausal, payload, jumlah event, status, dan kontrak UI di luar geometri ini tidak dikecualikan.

Pembanding ketat [tetap tidak cocok](phase-3a/validation/strict-comparison.txt): dimensi scroll berubah dan laporan kandidat memuat pemeriksaan jangkar tambahan. Pembanding [Phase 3A](phase-3a/validation/after-comparison.json) lulus: 12/12 journey, 122 REST, 101 Socket.IO, alur kausal dan siklus koneksi cocok. Pemeriksaan fokus lulus 14/14; [jejak mentah](phase-3a/validation/browser-parity.json) dan [hasil fokus](phase-3a/validation/focused-measurements.json) disimpan. Draf setelah kirim gagal tetap tidak tertahan; target kutipan tetap `101-19`.

### Regresi scroll saat resize dengan inspector terbuka

[Rerun sebelum perbaikan](phase-3a/validation/layout-anchor-attempt.txt) lulus 11/12. Pesan terbaru keluar dari viewport meski node scroller, node gelembung, 20 pesan, draf dan kutipan tetap sama. Tidak ada REST atau Socket.IO selama rangkaian layout. [JSON kegagalan](phase-3a/validation/layout-anchor-attempt.json) dan [keluaran pembanding](phase-3a/validation/layout-anchor-comparator.txt) disimpan.

[Trace resize dan fokus](phase-3a/validation/layout-anchor-events.json) menunjukkan `scrollTop` turun dari 678 ke 535 px saat lebar berubah dari 1366 ke 768 px dengan modal inspector terbuka; tinggi isi tetap 1.384 px. Resize tanpa inspector tidak menggeser posisi. [Probe CSS di browser](phase-3a/validation/layout-anchor-probe.json), bukan build final, mempertahankan `scrollTop` di 678 px dan pesan terbaru terlihat setelah kembali ke desktop.

Build final menonaktifkan scroll anchoring bawaan hanya pada scroller di dalam root `inert`. [Run final](phase-3a/validation/browser-parity.json) dan [pengulangan dengan motion biasa](phase-3a/validation/layout-anchor-repeat.json) masing-masing lulus 12/12. Pada keduanya `scrollTop` tetap 678 px, pesan terbaru terlihat setelah kembali ke desktop, node scroller dan gelembung sama, draf dan kutipan tetap, dan tidak ada REST atau Socket.IO tambahan. Uji fokus mencatat round-trip inspector 698→698 px. Saat paging tanpa modal, 20→28 pesan dan tinggi isi 1.384→1.955 px; lompatan bawaan tetap ditunda.

### Halaman lama tiba saat inspector modal terbuka

Driver menahan GET halaman 2 hingga inspector terbuka, lalu mengukur pesan pertama yang sudah terlihat sebelum dan sesudah delapan pesan lama ditambahkan. Posisi diukur dari tepi atas scroller, bukan dibandingkan piksel demi piksel antar desain.

| Build / kontrol | Posisi pesan sebelum → sesudah | Perubahan |
| --- | ---: | ---: |
| [Baseline Phase 2.6](phase-3a/validation/modal-paging-baseline.json) | 76,00 → 92,02 px | +16,02 px |
| [Kandidat dengan anchoring modal dinonaktifkan](phase-3a/validation/modal-paging-attempt.txt) | 56,72 → 628,44 px | +571,72 px |
| [Kontrol diagnostik: anchoring diaktifkan kembali](phase-3a/validation/modal-paging-css-control.json) | 56,72 → 60,44 px | +3,72 px |
| [Build dengan koreksi sisip halaman lama](phase-3a/validation/modal-paging-fixed.json) | 56,72 → 56,44 px | −0,28 px |

Build tersebut mempertahankan node pesan dan scroller yang sama. Tinggi isi bertambah 3.449→4.021 px, pesan tetap terlihat, dan urutan request tetap GET halaman 2 lalu POST tanda baca. Koreksi ini hanya berlaku ketika respons halaman lama tiba saat modal terbuka. [Percobaan driver awal](phase-3a/validation/modal-paging-driver-attempt.txt) gagal karena pencarian elemen mengabaikan node di balik modal; pengukuran berikutnya membaca DOM tanpa melepas `inert`.

Uji final menunggu pesan halaman pertama dari tiket yang dibuka ulang, lalu menahan respons halaman 2 dan thumbnail lokasi secara terpisah. [Sebelum ukuran thumbnail ditetapkan](phase-3a/validation/modal-thumbnail-attempt.json), pesan bergeser 57,03→79,69 px saat gambar tiba, sehingga [assertion gagal](phase-3a/validation/modal-thumbnail-attempt.txt). [Build final](phase-3a/after/measurements.json) mencatat posisi 56,72→56,69→56,69 px: sebelum penyisipan, sesudah penyisipan, dan sesudah thumbnail termuat. Tinggi isi bertambah 3.449→4.129 px saat halaman ditambahkan, lalu tetap 4.129 px setelah gambar tiba. Node pesan dan scroller tetap sama, pesan tetap terlihat, dan inspector tetap modal.

Inbox menghasilkan 16 PNG dan Shell 17 PNG. [Inbox final](phase-3a/validation/inbox-measurements.json) lulus pembanding historis. [Perbandingan final](phase-3a/validation/inbox-comparison.txt) juga cocok persis untuk 31 REST berurutan dan 38 event Socket.IO berurutan (hanya `connection` dikecualikan) dengan kedua referensi. [Run sebelumnya](phase-3a/validation/inbox-earlier-comparison.txt) mencatat pertukaran urutan dua GET awal yang independen; login dan request berikutnya tetap cocok. [Shell](phase-3a/validation/shell-measurements.json) mempertahankan pemilik state; pada viewport 768 px dengan sidebar terbuka, panel 252 px dan lebar client transkrip 246 px.

## Percobaan driver percakapan

1. [Geometri tablet](phase-3a/validation/conversation-first-attempt.txt): driver menyamakan `scrollWidth` dengan `clientWidth`. Sekarang keduanya diukur sesuai peran: lebar client dan selisih overflow diperiksa terpisah.
2. [vCard](phase-3a/validation/conversation-second-attempt.txt): klik terjadi sebelum tombol **Conversar** aktif; kini driver menunggu `:enabled` dan tetap menuntut payload pembuatan tiket serta navigasi.
3. [Transfer ponsel](phase-3a/validation/conversation-third-attempt.txt): skenario masih mencari tombol desktop setelah resize. Sekarang membuka Actions → Transfer pada lebar 320 px dan membandingkan payload yang sama.
4. [Penghapusan tiket](phase-3a/validation/conversation-fourth-attempt.txt): fixture lookup kontak memakai posisi tiket dalam array. Setelah penghapusan, ID kontak tidak lagi cocok dengan indeks. Lookup kini memakai ID; pemeriksaan request tak dikenal tetap berlaku.

## Hasil akhir

Enam driver `.mjs` lulus `node --check`. [Vitest 3/3, build Vite, dan versi dependensi](phase-3a/validation/after-frontend-checks.txt) lulus. React/ReactDOM 16.14.0, Material UI 4.12.4/JSS dan Lucide 1.86.0 tetap. Peringatan chunk >500 kB sudah ada pada baseline.

[Skenario percakapan](phase-3a/validation/conversation.txt) lulus untuk operator dan admin: payload Return, Resolve, Accept, Reopen, dan Transfer; hak admin untuk koneksi, retry media, dan konfirmasi hapus; tiket tak tersedia tanpa Accept; ack 0–4 dan kode tidak dikenal; kutipan, kontak grup, teks multi-baris, preview foto, pemutaran audio/video, persistensi laju audio, unduhan dokumen/stiker, lokasi, dan vCard. Escape mengembalikan fokus menu pada 320/390 px. Reduced motion diuji terpisah. Tema, sidebar, inspector dan resize mempertahankan draf, kutipan, node composer dan pemilik scroll tanpa request REST baru atau perubahan room.

| Aset entry | Baseline byte / gzip | Phase 3A byte / gzip | Selisih |
| --- | ---: | ---: | ---: |
| JavaScript | 2.265.944 / 574.470 | 2.268.718 / 575.511 | +2.774 / +1.041 |
| CSS | 14.821 / 3.089 | 14.821 / 3.089 | 0 / 0 |

[Ukuran mentah](phase-3a/validation/bundle.json) dihitung dari entry yang dirujuk `index.html`; kedua sisi memakai `gzipSync` yang sama.

**Rekomendasi: GO ke Phase 3B hanya setelah review manusia menyetujui Phase 3A.** Scroll jump saat paging dan hilangnya draf setelah gagal kirim tetap ditunda. Deploy produksi tetap diblokir.

Verifikasi ini memakai Edge headless dan fixture loopback, bukan pengujian perangkat fisik, teknologi bantu, produksi, WhatsApp aktif, atau media pelanggan. Rasio yang diukur berlaku untuk sampel yang dicatat, bukan klaim kepatuhan WCAG.
