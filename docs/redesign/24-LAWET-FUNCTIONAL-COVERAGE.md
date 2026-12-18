# 24: Lawet — Cakupan fungsional Phase 2.5B

[Inventaris sumber](22-LAWET-FUNCTIONAL-INVENTORY.md) · [Keputusan dan cara menjalankan](23-LAWET-PROTOTYPE-REFINEMENT.md) · [Prototipe](phase-2-5/prototype/index.html)

## Matriks cakupan prototipe

| Area | Jalur dalam driver browser | Bukti visual (PNG asli) |
| --- | --- | --- |
| Header status | Resolve keluar; Return memindah ke Antrean; Accept baris, header, dan notifikasi Dasbor; retry setelah sidebar dirender ulang; Reopen mempertahankan thread. Hasil aksi yang tertunda tidak menutup thread atau dialog yang baru dipilih. | [Aktif](phase-2-5b/laptop-light.png) · [Pending](phase-2-5b/pending-accept.png) · [Selesai](phase-2-5b/resolved-actions.png) |
| Transfer dan Hapus tiket | Pilih petugas/unit/koneksi, batal, gagal lalu coba ulang, unit tanpa petugas kembali ke Antrean; hapus admin dengan konfirmasi, tidak tersedia bagi operator. | [Transfer](phase-2-5b/transfer.png) |
| Composer | Sign dan persistensi, Emoji, `/` dengan Tab/Enter, Shift+Enter, draf spasi, kutipan, lampiran dan paste, galat/coba ulang, audio pendek/batal/kirim; preview tetap terbuka dan fokus pulih saat kirim selesai. | [Sign ON](phase-2-5b/sign-on.png) · [Sign OFF](phase-2-5b/sign-off.png) · [Emoji](phase-2-5b/emoji-open.png) · [Jawaban cepat](phase-2-5b/quick-reply-open.png) · [Kutipan dan staging](phase-2-5b/laptop-light-composer.png) · [Preview lampiran](phase-2-5b/quote-attachment-preview.png) · [Rekaman 320 px](phase-2-5b/phone-320-recording.png) |
| Riwayat | Slot aksi tetap saat hover dan fokus, hapus keluar, pesan masuk tidak dapat dihapus, opsi nonaktif setelah hapus, retry media admin, label ack. | [Thread aktif](phase-2-5b/desktop-light.png) |
| Inbox dan shell | Cari isi, kosongkan kembali ke Aktif; multi-unit, Semua, scope operator, keadaan kosong/muat/galat dan retry; unread independen dari filter Inbox, gangguan, profil, kontak baru dan konflik duplikat. | [Kosong](phase-2-5b/state-empty.png) · [Memuat](phase-2-5b/state-loading.png) · [Galat](phase-2-5b/state-error.png) · [Login](phase-2-5b/login-dark.png) |
| Layout dan fokus | Desktop/laptop terang-gelap, sidebar berlabel dan rail, inspector inline/dialog, Escape dan fokus kembali, simpan/batal edit kontak lintas breakpoint, Aksi/Emoji dan rekam audio dengan sentuhan. | [Laptop terang](phase-2-5b/laptop-light.png) · [Laptop gelap](phase-2-5b/laptop-dark.png) · [Desktop terang](phase-2-5b/desktop-light.png) · [Desktop gelap](phase-2-5b/desktop-dark.png) · [Inspector](phase-2-5b/desktop-dark-inspector.png) · [390 px](phase-2-5b/phone-390-dark-conversation.png) · [320 px](phase-2-5b/phone-320-light-conversation.png) · [Aksi sentuh](phase-2-5b/phone-320-action-menu.png) |

Pasangan terkontrol: Sign ON/OFF memakai tiket 101, draf “Terima kasih, Bu Ratri.” dan viewport 1366×768 yang sama; tema dibandingkan pada ukuran/fixture yang sama; lebar desktop dibandingkan dengan laptop pada tema, status dan draf kosong yang sama. Pending/Selesai dan sebelum/sesudah staging adalah keadaan berbeda, bukan perbandingan paritas. Lembar Phase 2↔2.5 terdahulu berbeda fixture/draf dan tidak dipakai sebagai kontrol.

## Hasil pengujian

**GO untuk review prototipe tersendiri. NO-GO untuk produksi atau Phase 3.** Edge `158.0.4370.45` melewati 31 kelompok perilaku, 42 pasangan kontras token dan 41 tangkapan resolusi asli. Resource Timing hanya mencatat navigasi dan aset lokal yang diizinkan; monitor REST/socket, request halaman yang diblokir, dan galat browser kosong. Data per frame ada di [measurements.json](phase-2-5b/measurements.json).

| Viewport / keadaan | Sidebar | Panel percakapan | Lebar isi transkrip | Baris Inbox utuh |
| --- | ---: | ---: | ---: | ---: |
| 1366×768, terang dan gelap | 192 px | 850 px | 835 px | 11 |
| 1366×768, rail terang | 60 px | 982 px | 967 px | 11 |
| 1920×1080, gelap | 192 px | 1404 px | 1000 px | 15 |
| 1920×1080, gelap dengan inspector 280 px | 192 px | 1124 px | 1000 px | 15 |
| 390×844, percakapan gelap | — | 390 px | 375 px | — |
| 320×640, percakapan terang | — | 320 px | 305 px | — |

Target ≥10 baris utuh pada 1366×768 tercapai; tinggi baris terukur 53,67 px. Batas 1000 px tercapai di desktop, termasuk saat inspector terbuka, dan menyusut mengikuti panel di laptop/ponsel. Driver tidak menemukan overflow horizontal halaman atau kontrol yang melewati tepi kanan pada frame yang diukur. Review PNG mengonfirmasi label aksi dan composer terbaca di desktop serta panel Aksi 320 px berada di dalam viewport.

Pemeriksaan HTTP terpisah melalui Python di loopback: 10 path mengembalikan HTTP 200, Edge merender fixture Ratri dan composer, dan CSP tetap `connect-src 'none'` / `form-action 'none'`.

## Batas integrasi

- Transfer memakai pilihan lokal, bukan pencarian petugas `freeSolo`/API. Baru mencari fixture tanpa jeda jaringan. Perbedaan navigasi saat galat Accept dari daftar disengaja: simulasi tidak mengganti thread apabila perubahan gagal. Bentuk tab rata bukan perubahan lifecycle fetch.
- Form kontak/profil hanya menyimpan nama, nomor contoh, dan catatan yang relevan untuk review. Tidak ada pengaturan akun yang nyata, sinkronisasi, otorisasi server, paging, atau listener Socket.IO. Navigasi non-workspace adalah pratinjau, bukan CRUD, QR, atau dashboard fungsional.
- Sign hanya format balasan contoh. Lampiran dan paste tidak membaca isi; retry media hanya memasang ilustrasi lokal; audio tidak mengakses mikrofon. Pemutaran, unduh, peta, vCard, telepon dan notifikasi OS tidak terhubung. State tiket tidak bertahan saat reload; hanya preferensi Sign disimpan pada origin. Tidak ada Forward berbasis sumber.
- Pengujian browser ini bukan audit aksesibilitas menyeluruh, bukan uji browser lintas mesin, dan bukan bukti paritas produksi.

## Gate produksi: maintenance dipicu fetch

**Jangan jalankan pada fase prototipe.** `frontend/src/hooks/useTickets/index.js` menunda GET daftar 500 ms dan bergantung pada `searchParam`, `pageNumber`, `status`, `date`, `showAll`, `queueIds`, `withUnreadMessages`. Ketika `status === "open"` dan `getHoursCloseTicketsAuto()` positif, hasil GET nonclosed dengan `new Date(ticket.updatedAt) < cutoff` ditutup lewat `PUT /tickets/:id`. Nilai yang tepat sama dengan cutoff **tidak** ditutup. Ini efek fetch browser, bukan reopen inbound di backend; menambah/menduplikasi pemilik fetch open dapat memutasi tiket nyata. Perubahan hook Phase 2 hanya meneruskan `errorClassName` ke `toastError`.

Pertahankan lifecycle yang sekarang: open dan pending dipasang bersamaan di Inbox, Selesai dan Cari memiliki owner masing-masing; filter Unit layanan di luar panel. Admin Semua default aktif dan hanya diteruskan ke open; pending tidak menerima `showAll`; Selesai dan Cari selalu `showAll=true`. Unread memiliki owner terpisah. Jangan memindahkan, menambah, atau menduplikasi fetch untuk mengejar hasil visual prototipe.

Bukti historis: [Phase 1.6](phase-1-6/maintenance.json) dan [Phase 2](phase-2/maintenance.json) cocok selain label browser; tindakan layout-only menghasilkan REST `[]` dan socket `[]`. Gate berikut hanya untuk build fixture terisolasi setelah persetujuan terpisah. Pakai threshold `0` pada pemeriksaan normal; khusus maintenance, jam tetap `2025-01-15T13:00:00.000Z`, threshold `1h`, cutoff `2025-01-15T12:00:00.000Z`.

| Urutan | Request | Query/body yang harus sama |
| --- | --- | --- |
| 1 | `GET /tickets` | `withUnreadMessages=true` |
| 2 | `GET /tickets` | `pageNumber=1`, `status=open`, `showAll=false`, `queueIds=[11]` |
| 3 | `GET /tickets` | `pageNumber=1`, `status=pending`, `queueIds=[11]` |
| 4 | `PUT /tickets/101` | `{"status":"closed","userId":21}` |
| 5 | `PUT /tickets/104` | `{"status":"closed","userId":null}` |
| 6 | `GET /tickets/102` | Tanpa query |

Tutup hanya **101 dan 104** (cutoff−1 ms); **102, 103, 105, 106** pada cutoff atau +1 ms tetap. Setelah output parity/refinement tersedia, jalankan perintah ini hanya pada fase yang diotorisasi:

```sh
node frontend/parity/maintenance.mjs <build> <scratch>/maintenance.json
node frontend/parity/compare-phase2.mjs docs/redesign/phase-2 <scratch>
```

Tolak beda jumlah, urutan, query, body atau mutasi. Persetujuan prototipe tidak melewati gate ini.
