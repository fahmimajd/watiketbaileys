# 32: Lawet Kebumen — Validasi Phase 3B

[Implementasi](31-LAWET-PHASE-3B-IMPLEMENTATION.md) · [Review visual](33-LAWET-PHASE-3B-VISUAL-REVIEW.md) · [Bukti](phase-3b/README.md)

Baseline diambil dari build produksi worktree Phase 3A yang disetujui, bukan `HEAD`. Semua browser memakai Edge headless, akun/tiket sintetis, media loopback, waktu fixture, dan `PARITY_MOTION=no-preference` kecuali skenario reduced motion tersendiri. Tidak ada pengujian terhadap WhatsApp aktif atau data produksi.

| Pemeriksaan | Hasil |
| --- | --- |
| Vitest dan build produksi | [3/3 tes, 2 berkas; build lulus](phase-3b/validation/frontend-checks.txt). React/ReactDOM 16.14.0, MUI 4.12.4, Lucide 1.86.0, Vite 8.4.1. Peringatan ukuran chunk tetap ada. |
| 12 skenario historis | [12/12, 122 REST, 101 Socket.IO](phase-3b/validation/comparison.json). Isi dan urutan kausal per skenario serta siklus koneksi cocok; hasil cocok kecuali angka scroll yang memang dikecualikan oleh mode Phase 3A. Pemilik scroller dan node gelembung terakhir sama, pesan terbaru tetap terlihat, paging memuat 20→28 pesan. [Jejak mentah](phase-3b/validation/browser-parity.json). |
| Pemeriksaan fokus | [14/14](phase-3b/validation/refinement-measurements.json). Percobaan pertama [13/14](phase-3b/validation/attempt-1/focused-measurements.json): trigger `Message actions` tidak muncul pada 390 px. Ambang isi panel dinaikkan dari 360 ke 380 px; assertion AX `hasPopup=menu` tetap. |
| Inbox dan Shell | [Inbox](phase-3b/validation/inbox-measurements.json) lulus dengan 15 PNG; [Shell](phase-3b/validation/shell-measurements.json) lulus dengan 17 PNG, termasuk peran, keyboard, pemilik UI, dan geometri. |
| Conversation Phase 3A | [Lulus untuk operator dan admin](phase-3b/validation/conversation-measurements.json), 19 PNG. Bukti meliputi transfer/status, perbedaan izin hapus dan retry, modal, pesan, serta aktivasi lokasi, vCard, unduhan dan media sintetis. Panel 252 px tidak overflow. |
| Composer | [Phase 3A](phase-3b/validation/baseline/composer.json) dan [Phase 3B](phase-3b/validation/composer.json) lulus untuk kedua peran. |

## Matriks fungsi composer

| Skenario | Observasi baseline dan kandidat |
| --- | --- |
| Draf kosong, multiline, IME | Enter pada draf kosong tidak mengirim; editor mendapat `\n` pada kedua build. Shift+Enter menambah baris; tujuh baris dipertahankan, lima terlihat. Skenario CDP komposisi `中` + Enter mengirim payload yang sama; tidak menyimpulkan perilaku semua IME. |
| Tanda tangan | Nilai baku `true`; `localStorage.signOption` bernilai `false` sebelum kirim, dan kontrol masih menampilkan OFF setelah navigasi ulang ke tiket. Kirim tanpa tanda tangan menghasilkan `unsigned fixture`; dengan tanda tangan menghasilkan `*Fixture Operator:*\nsigned fixture` atau `*Fixture Admin:*\nsigned fixture`. `read:1`, `fromMe:true`, `mediaUrl:""`, kutipan `101-32` saat dipakai. Editor dan mic nonaktif pada tiket tertutup; preferensi Sign tetap dapat dioperasikan. |
| Emoji dan fokus | Pemilihan `👍` menambahkannya di akhir `Paired capture draft`; fokus kembali ke editor dan posisi caret `[22,22]` di kedua build. Kandidat: tap pada 320 px dan panel tablet 768 px membuka picker yang muat; fokus masuk ke pencarian. Sprite pihak ketiga yang diblokir CSP pada baseline tidak diminta lagi oleh kandidat. |
| Balasan cepat | `/`, lalu `ho` dan `u`, menghasilkan `searchParam` berurutan `["", "", "ho"]`. Pilihan mengisi `Hello Fixture Avery, pickup is at 14:30.` dan fokus kembali ke editor. Tombol baru memanggil GET yang sama dengan parameter `""`, membuka daftar tanpa mengubah draf, dan diuji di panel tablet. |
| Kutipan dan layout | Kutipan dibuat dan dibatalkan. Resize tujuh lebar, sidebar buka/tutup, inspector buka/tutup, dan menu tidak menambah REST atau Socket.IO. Draf dan seleksi `[2,7]` bertahan; node editor dan scroller sama. Ganti tiket membersihkan draf sebagaimana baseline. |
| Lampiran | Pemilihan, pratinjau, batal tanpa kehilangan draf, dan kirim. Multipart: `fromMe=true`, `medias` berisi `composer-fixture.txt` (`text/plain`, 24 byte), lalu `body` berisi nama file; urutan, nama dan isi sama. Tes fokus juga menahan pratinjau saat inspector/viewport berubah. |
| Rekaman | Penolakan izin sintetis menampilkan galat; batal pada 320 px tidak mengirim. Timer dan tombol kirim terlihat. Sinyal AudioContext sintetis masuk ke encoder yang ada dan menghasilkan `audio/mp3`, dengan header frame MP3 dan ukuran ≥10.000 byte. Multipart `medias`, `body`, `fromMe` berurutan. Lima panggilan mic fixture per build. |
| Kirim, loading, status | Tahan POST untuk memeriksa editor nonaktif dan kontrol kirim. Pada 320 px, Return/Transfer tersedia; keduanya `aria-disabled=true` selama PUT Resolve tertahan (`{status:"closed",userId:21}`). PUT fixture sengaja berakhir 400 agar tiket tetap terbuka. Kirim pesan yang gagal tetap menghapus draf seperti baseline. |
| Regresi temuan review | GET tiket ditahan: editor nonaktif saat menunggu, lalu memperoleh fokus tanpa interaksi operator/admin. Menu dibuka pada 768 px dan panel dilebarkan ke 1366 px: menu tertutup dan fokus sampai ke Emoji. GET balasan cepat ditahan sampai Emoji terbuka: respons tidak memunculkan daftar di bawah picker. Ketiga assertion gagal pada [kandidat kedua](phase-3b/validation/attempt-2/review-checks.json). |

[Pembanding khusus composer](phase-3b/validation/composer-comparison.json): operator **40 REST / 17 Socket.IO**, admin **37 REST / 16 Socket.IO** pada masing-masing build. Isi REST termasuk duplikat, urutan non-GET, dan urutan Socket.IO sama. Pada run akhir, urutan mentah REST juga sama; [kandidat kedua](phase-3b/validation/attempt-2/composer-comparison.json) memperlihatkan bahwa GET independen dapat selesai dalam urutan berbeda. GET balasan cepat, PUT yang ditahan, dan multipart diperiksa terpisah di matriks, bukan dianggap bagian dari komparator historis 122/101.

## Gerbang pemeliharaan

Tes browser pertama pada baseline dan setiap kandidat. `now=2025-01-15T13:00:00.000Z`, ambang satu jam, cutoff `12:00:00.000Z`. Hanya `101` dan `104` (−1 ms) ditutup; `102`, `103`, `105`, dan `106` tetap. Keenam panggilan HTTP 200 memakai bearer sintetis:

| Urutan | Panggilan |
| --- | --- |
| 1 | `GET /tickets?withUnreadMessages=true` |
| 2 | `GET /tickets?pageNumber=1&status=open&showAll=false&queueIds=[11]` |
| 3 | `GET /tickets?pageNumber=1&status=pending&queueIds=[11]` |
| 4 | `PUT /tickets/101` → `{"status":"closed","userId":21}` |
| 5 | `PUT /tickets/104` → `{"status":"closed","userId":null}` |
| 6 | `GET /tickets/102` tanpa query |

[Laporan kandidat akhir](phase-3b/validation/maintenance.json) sama persis dan berurutan dengan Phase 1.6, 2, 2.6, dan 3A setelah **hanya** `browser` dikeluarkan; [hasil pembanding](phase-3b/validation/maintenance-comparison.txt). `layoutOnly.rest`, `layoutOnly.socket`, dan `unexpected` kosong. Laporan [baseline](phase-3b/validation/baseline/maintenance.json), [kandidat pertama](phase-3b/validation/attempt-1/maintenance.json), dan [kandidat kedua](phase-3b/validation/attempt-2/maintenance.json) tetap tersedia.

**Batas bukti:** emulasi viewport dan input sentuh browser, bukan perangkat fisik atau keyboard perangkat lunak; CDP dan AX tree, bukan uji teknologi bantu; media loopback, bukan kamera/mikrofon fisik. Tidak ada perubahan dependensi, backend, atau database.