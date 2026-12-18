# 28: Lawet Kebumen — Integrasi percakapan Phase 3A

[Validasi](29-LAWET-PHASE-3A-VALIDATION.md) · [Review visual](30-LAWET-PHASE-3A-VISUAL-REVIEW.md)

Aplikasi Phase 2.6 yang telah disetujui adalah acuan perilaku; [prototipe Phase 2.5B](24-LAWET-FUNCTIONAL-COVERAGE.md) hanya acuan visual. Perubahan ini tidak menyentuh backend, database, dependensi, composer, atau inspector kontak.

## Header dan transkrip

Header menampilkan nama kontak, nomor tiket, petugas dari data tiket (atau status belum ditugaskan), dan status tiket. Tombol detail kontak tetap satu: ikon berbingkai dengan label teks di panel lebar. Pada panel minimal 620 px, Return dan Transfer tampil langsung sebagai aksi sekunder, Resolve sebagai aksi utama. Di bawah 620 px, Return dan Transfer pindah ke menu **Actions**; Resolve tetap terlihat. Delete masih khusus role yang berhak dan memerlukan konfirmasi. Pending menampilkan Accept, Resolved menampilkan Reopen. Tidak ada field subjek baru.

`#messagesList` tetap pemilik scroll, dengan jalur isi terpusat maksimal 1.000 px. Gelembung masuk memakai putih netral atau grafit; gelembung keluar memakai hijau redup sesuai tema. Kutipan, identitas pengirim grup, pemisah tanggal, spasi dan baris pesan tetap tampil. Waktu memakai elemen `time`. Ikon Lucide membedakan 0 mengirim, 1 terkirim, 2 dikonfirmasi, dan 3/4 dibaca. Kode 2 juga ditulis saat server mengakui pesan, jadi label tidak menjanjikan pesan sampai ke penerima. Tanda baca memakai ikon mata agar dapat dibedakan tanpa warna. Nilai lain tidak mendapat indikator; pesan terhapus dan media tidak tersedia bukan status gagal kirim.

Saat inspector berupa modal, Phase 3A menonaktifkan scroll anchoring bawaan agar resize tidak menggeser pesan. Jika halaman lama tiba saat modal masih terbuka, gelembung yang sudah ada tetap di posisi yang sama ketika pesan lama disisipkan di atasnya. Pratinjau lokasi memiliki ruang tetap sebelum gambar tiba, tanpa memotong gambar. Inspector inline, paging tanpa modal, dan pengguliran akibat pesan baru tetap memakai perilaku sebelumnya.

## Cakupan fungsi

| Permukaan | Perilaku yang dipertahankan |
| --- | --- |
| Status, transfer, hapus tiket | Payload status/petugas lama, satu dialog Transfer dengan pilihan petugas dan antrean, pilihan koneksi khusus role yang berhak, dan konfirmasi Delete. |
| Detail kontak dan composer | Pemicu inspector lama; composer dan provider kutipan tetap terpasang saat sidebar, tema, viewport, atau inspector berubah. |
| Aksi pesan | Reply, Delete untuk pesan keluar dengan konfirmasi, retry media hanya untuk admin pada pesan masuk yang memenuhi syarat. Pesan terhapus tidak dapat membuka aksi. Tidak ada Forward. |
| Teks, kutipan, emoji, tautan | Renderer Markdown, pengamanan tautan dan parsing tetap; kutipan memakai isi pesan dan nama pengirim yang ada. |
| Foto, audio/voice note, video | Pratinjau foto melalui blob, kontrol pemutaran native, dan penyimpanan laju audio tetap memakai komponen lama. |
| Dokumen, stiker, lokasi, vCard | Unduhan memakai handler dan validasi nama lama; stiker tetap memakai jalur unduhan yang tersedia. Lokasi membuka tautan yang ada. vCard tetap memakai pembuatan kontak dan pembukaan tiket yang ada. Tidak ada dukungan baru untuk `multi_vcard`. |
| Paging dan Socket.IO | Reducer, kunci/urutan pesan, sentinel, pemuatan halaman lama, room, receipt dan pembaruan pesan tidak dipindah ke pemilik baru. |

## Berkas

- `frontend/src/components/{TicketHeader,TicketInfo,TicketActionButtons,TicketOptionsMenu,TransferTicketModal}/index.jsx`: header, aksi, dan dialog.
- `frontend/src/components/MessagesList/index.jsx`, `frontend/src/theme.js`: jalur isi, gelembung, metadata, dan token.
- `frontend/src/components/{ModalImageCors,LocationPreview,VcardPreview,Audio}/index.jsx`: ukuran media mengikuti lebar gelembung.
- `frontend/src/translate/languages/{en,pt,es}.js`: label status, petugas, aksi, dan tanda terima pada locale yang sudah ada.
- `frontend/parity/{browser,fixture,conversation,run,compare-phase2,maintenance}.mjs`: skenario sintetis, pembanding Phase 3A, dan sinkronisasi kontrol maintenance setelah resize; mode pembanding historis tetap tersedia.

**Ditunda:** desain ulang composer, Sign, emoji, jawaban cepat, rekaman, lampiran keluar dan inspector, serta perbaikan draf hilang saat kirim gagal dan lompatan scroll saat paging. Tidak ada deploy, commit, push, atau pekerjaan Phase 3B/3C.
