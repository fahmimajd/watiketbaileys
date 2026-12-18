# 31: Lawet Kebumen — Implementasi Phase 3B

[Validasi](32-LAWET-PHASE-3B-VALIDATION.md) · [Review visual](33-LAWET-PHASE-3B-VISUAL-REVIEW.md)

Phase 3B mengubah cara menulis pesan, bukan cara pesan dikirim. Acuan visualnya Phase 2.5B: editor berbingkai, toolbar di dalam bingkai, tombol bantu netral, status tanda tangan eksplisit, dan Kirim sebagai aksi utama. Acuan perilakunya build produksi Phase 3A dari worktree yang sudah disetujui, bukan `HEAD`.

| Fungsi | Implementasi dan kontrak |
| --- | --- |
| Draf | `MessageInput` tetap memiliki satu `InputBase` dan satu draf; editor tidak diganti saat resize atau pratinjau lampiran. Maksimum lima baris; isi lebih panjang dapat digulir. Enter mengirim draf nonkosong, Shift+Enter menambah baris. Enter kosong tidak memanggil API. Uji CDP menghasilkan pengiriman yang sama pada kedua build: Enter menyelesaikan teks komposisi `中` dan mengirim draf. |
| Tanda tangan | Tombol pena menampilkan `Sign ON`/`Sign OFF` pada `en`. Menu sempit memakai status centang. Kunci `signOption`, nilai baku `true`, format `*Nama:*\n`, dan payload tetap. Preferensi tetap dapat diubah pada tiket yang tidak terbuka. |
| Emoji | Picker `emoji-mart` yang sama, memakai glif platform alih-alih sprite dari CDN. Emoji ditambahkan di akhir draf seperti sebelumnya. Kontrol bisa dibuka dari menu panel sempit. |
| Balasan cepat | `/` tetap memanggil `/quickAnswers/` dengan nilai draf sebelumnya; pencocokan dan substitusi `{name}` tidak berubah. Tombol toolbar membuka pilihan tanpa menulis `/` ke draf. Memilih balasan mengisi draf dan mengembalikan fokus ke editor; respons yang terlambat tidak membuka kembali daftar setelah beralih ke Emoji. |
| Kutipan | `ReplyMessageContext` tetap pemilik kutipan. Bingkai memakai garis aksen, nama pengirim jika tersedia, cuplikan elipsis, dan tombol batal berlabel. Pesan utuh tetap menjadi `quotedMsg`. |
| Lampiran | Satu input file, tetap mendukung beberapa file dan file pertama dari clipboard. Pratinjau tetap berupa nama file pertama, bukan galeri baru. Batal mempertahankan draf; urutan field multipart tidak berubah. |
| Rekaman | Mic, durasi, batal, dan kirim memakai recorder MP3 yang sama. Penolakan izin, batas minimum 10.000 byte, urutan multipart, dan penanganan error tetap. |
| Layout | Lebar bingkai maksimal 1.000 px dan mengikuti lajur transkrip. Pada lebar isi panel ≤380 px, kontrol bantu masuk ke menu berlabel; mic/kirim dan aksi rekaman tetap terlihat. Tidak ada perubahan pemilik scroll atau inspector. |
| Fokus | Editor menerima fokus setelah tiket terbuka selesai dimuat. Jika panel melebar saat menu composer terbuka, menu menutup dan fokus berpindah ke kontrol toolbar yang terlihat. |

## Penyesuaian percakapan

- Return dan Transfer tetap aksi sekunder dengan ikon Lucide; Resolve tetap primer. Layout header dipadatkan tanpa mengubah ambang panel 620 px, izin, atau handler.
- Lingkaran ungu pada tangkapan Phase 3A adalah SVG fixture `data:image/svg+xml` yang berhasil dimuat (`frontend/parity/fixture.mjs`), bukan warna fallback. Avatar vCard memakai warna fallback netral; URL foto tetap dipakai tanpa tint. Inbox dan header sudah memakai token yang sama.
- Tombol lokasi, vCard, dan unduhan memakai locale `en`, `pt`, dan `es`. Jarak kartu dipadatkan tanpa mengganti player, thumbnail yang dicadangkan, lightbox, atau byte dan nama unduhan.
- Lokasi: `MessagesList` merender kartu dari `image|destination|description`, lalu secara terpisah menyerahkan `body` yang sama ke Markdown. `MarkdownWrapper` menyaring `data:image/`, bukan path loopback dalam fixture. Jadi fixture menampakkan jalur render bawaan; teks, interpretasi payload, dan tujuan lokasi tidak diubah atau disembunyikan.

## Berkas yang berubah untuk Phase 3B

| Area | Berkas |
| --- | --- |
| Composer | `frontend/src/components/MessageInput/index.jsx` |
| Header dan kartu | `frontend/src/components/{TicketActionButtons,TicketHeader,LocationPreview,VcardPreview,MessagesList}/index.jsx` |
| Locale | `frontend/src/translate/languages/{en,pt,es}.js` |
| Validasi | `frontend/parity/composer.mjs`; penyesuaian locator historis di `run.mjs`, `refinement.mjs`, `conversation.mjs` |
| Dokumentasi | Laporan 31–33 dan bukti di `docs/redesign/phase-3b/` |

Tidak ada dependensi, perubahan backend/database, migrasi framework, atau alur baru. Draf yang hilang setelah kirim gagal, lompatan paging historis, interpretasi lokasi, dan desain inspector tetap di luar cakupan.