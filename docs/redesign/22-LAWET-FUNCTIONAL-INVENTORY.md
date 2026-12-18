# 22: Lawet — Inventaris fungsional Phase 2.5B

Sumber: working tree aplikasi, bukan tangkapan desain. Nama komponen pada tabel merujuk ke `frontend/src/components/`, kecuali dinyatakan lain. `Aktif` = `open`, `Antrean` = `pending`, `Selesai` = `closed`. Peran di bawah ini menjelaskan visibilitas UI, bukan otorisasi server. Lihat [cakupan yang dijalankan](24-LAWET-FUNCTIONAL-COVERAGE.md) untuk membedakan simulasi dari integrasi.

## Tiket, Inbox, dan kontak

| Kontrol | Sumber dan aturan produksi | Penempatan prototipe |
| --- | --- | --- |
| Resolve / Selesaikan | `TicketActionButtons`: hanya `open`; `closed`, pemilik pengguna aktif, keluar dari thread setelah sukses. | Aksi utama di header. |
| Return / Kembalikan | `TicketActionButtons`: hanya `open`; `pending`, pemilik `null`, keluar dari thread. | Tombol netral langsung di desktop; di Aksi pada panel sempit. |
| Transfer / Alihkan | `TicketOptionsMenu`, `TransferTicketModal`: `open`, kedua peran; petugas memberi `userId`, unit memberi `queueId`. Unit tanpa petugas memindah ke `pending` dengan pemilik `null`; unit dipersempit berdasarkan keanggotaan petugas. Pilihan koneksi menggunakan `ticket-options:transferWhatsapp` (admin) dan mengisi `whatsappId`. Berhasil kembali ke daftar. `freeSolo` wajib diisi di sumber; mengetik nama bukan jaminan pemilihan ID. | Tombol netral langsung di desktop; di Aksi pada panel sempit. Dialog dengan pilihan eksplisit, batal, galat, dan coba ulang. |
| Accept / Ambil | `TicketActionButtons`, `TicketListItem`: hanya `pending`; mengubah ke `open` dan menetapkan pengguna aktif. Baris pending tidak memilih thread; tombol Ambil terpisah. Di sumber, handler daftar tetap menavigasi saat galat, berbeda dari header. | Tombol baris; aksi utama header pada fixture pending. Galat simulasi tidak membuka thread baru. |
| Reopen / Buka kembali | `TicketActionButtons`: hanya `closed`; `open`, pengguna aktif, mempertahankan thread saat sukses. | Aksi utama header Selesai. |
| Hapus tiket | `TicketOptionsMenu`, `rules.js`: `open`, `ticket-options:deleteTicket` (admin); konfirmasi sebelum hapus. | Opsi lainnya di desktop; di Aksi pada panel sempit. |
| Aktif / Antrean / Selesai / Cari | `TicketsManager`, `TicketsList`, `useTickets`: daftar, hitungan, terpilih, unread, paging, dan status kosong/muat/galat. Pemilik fetch open/pending hidup bersama; Selesai dan Cari terpisah. | Tab rata; badge lokal Aktif/Antrean, simulasi kosong/muat/galat. Tidak mengubah lifecycle produksi. |
| Unit layanan / Semua | `TicketsQueueSelect`, `TicketsManager`, `ListTicketsService`: multi-pilih dari keanggotaan; pilihan kosong tidak membatasi; tanpa unit tetap masuk ketika filter nonkosong. Admin Semua default aktif, hanya memengaruhi daftar open; tersembunyi di Cari bersama Baru. | Dialog checklist Unit layanan; checkbox Semua di Inbox. |
| Cari | `TicketsManager`, `ListTicketsService`: nama atau isi pesan, digit nomor; jeda 500 ms pada input sumber, mengosongkan kembali ke Inbox. | Pencarian fixture lokal, tidak mencari judul kasus. |
| Baru / Tambah kontak | `NewTicketModal`, `CreateTicketService`, `CheckContactOpenTickets`: cari kontak ≥3 karakter dengan jeda 500 ms; pilih atau tambah; buat `open` dengan pengguna aktif. Konflik untuk kontak dan koneksi yang sama jika sudah `open` atau `pending`. | Dialog Baru dan formulir kontak contoh; sukses membuka thread, konflik lokal tidak menambah baris. |
| Detail / Edit kontak | `ContactDrawer`, `ContactModal`: panel independen, identitas, nomor, metadata, edit, keadaan pemuatan; nomor dapat membuka telepon di produksi. | Tombol bernama di header; inline pada ruang cukup, dialog pada panel sempit; nama, nomor contoh, catatan dapat diedit. |

## Balasan dan riwayat

| Kontrol | Sumber dan aturan produksi | Penempatan prototipe |
| --- | --- | --- |
| Teks / kirim | `MessageInput`: aktif saja; trim; Enter kirim, Shift+Enter baris baru; kutipan opsional. | Form di kaki thread; input nonaktif di pending/closed, guard IME, busy dan retry lokal. |
| Sign ON/OFF | `MessageInput`: `signOption` default aktif; format produksi `*Nama:*` di baris pertama teks. Bukan bagian dari kirim berkas/audio. Preferensi masih dapat diubah pada toolbar biasa meski tiket tidak aktif. | Toggle berlabel dan `aria-pressed`; nama tampil pada pesan lokal jika aktif. |
| Emoji / jawaban cepat | `MessageInput`: emoji ditambahkan; `/` awal memicu pencarian; jawaban mengganti draf dan mengisi `{name}`. | Dialog emoji contoh; panel pilihan punya urutan Tab dan operasi Enter. |
| Lampiran / tempel | `MessageInput`: pilih beberapa file; tempel mengambil file pertama; preview dan batal; kirim melalui jalur terpisah. | Nama berkas saja; preview modal tanpa membaca atau mengunggah file. |
| Rekam / batal / kirim audio | `MessageInput`: tombol saat draf kosong, timer/cancel/send; blob <10.000 byte ditolak; jalur terpisah. | Timer dan ambang durasi simulasi; tidak membuka mikrofon atau menyimpan audio. |
| Opsi pesan / kutip | `MessagesList`, `MessageOptionsMenu`: tersedia lintas status, nonaktif untuk pesan dihapus. Mengutip tidak mengaktifkan kirim pada tiket non-open. | Tombol stabil di samping metadata; kutipan masuk staged. |
| Hapus pesan / retry media | `MessageOptionsMenu`: hapus hanya pesan keluar milik petugas dengan konfirmasi; retry hanya admin untuk pesan masuk belum dihapus, tanpa URL, dan badan galat unduh yang cocok. | Opsi bersyarat; pesan terhapus tetap di posisi; retry mengganti fixture dengan ilustrasi lokal. |
| Media / ack | `MessagesList`: image, audio, video, dokumen, lokasi, vCard; `multi_vcard` hanya komentar. Ack pesan keluar 0 tunggu, 1 terkirim, 2 diterima, 3/4 dibaca. | Preview nama/ilustrasi, kontrol simulasi, metadata dan ikon berlabel. Tidak ada Forward berbasis sumber. |

## Shell dan batas audit

- `frontend/src/layout/index.jsx`, `layout/MainListItems.jsx`, `NotificationsPopOver`, `rules.js`: panel akun (Profil/Keluar), tema, peringatan koneksi, serta unread dengan owner sendiri/pending dan scope unit atau tanpa unit. Pending memakai Ambil; lainnya membuka thread. Layout produksi meminta notifikasi OS, mendengarkan socket, dan dapat memutar suara. Prototipe hanya memberi pemberitahuan lokal.
- Dashboard, Koneksi, Tiket, Kontak dan Jawaban Cepat untuk kedua peran; Pengguna, Antrean administrasi dan Pengaturan khusus admin. Halaman selain workspace tetap panel orientasi sintetis; lihat [inventaris lintas rute](02-UI-INVENTORY.md), bukan klaim pemulihan CRUD, laporan, QR, autentikasi atau hak akses server.
- Tidak ditemukan Forward yang aktif, kontrol BOT/HUMAN/PAUSED per tiket, atau rute laporan terpisah. Tidak ditambahkan berdasarkan dugaan.
