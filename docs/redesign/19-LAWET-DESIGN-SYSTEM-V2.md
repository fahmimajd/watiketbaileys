# 19: Lawet Design System V2

**Keputusan desain:** percakapan lebih menonjol daripada navigasi. Sidebar netral; garis pemisah menandai pergantian panel, bukan membingkai setiap bagian. Identitas berasal dari tanda lawet, bahasa pelayanan dan keteraturan ruang. Ini spesifikasi prototipe, bukan tema MUI baru.

## Dasar rujukan

| Rujukan | Prinsip yang dipakai | Yang tidak diambil |
| --- | --- | --- |
| [Linear: redesign](https://linear.app/now/how-we-redesigned-the-linear-ui), [design refresh](https://linear.app/now/behind-the-latest-design-refresh) | Navigasi tidak mendominasi, label sejajar, tab mengikuti isi, hierarki diuji dalam dua tema. | Tata letak atau identitas Linear. |
| [Chatwoot](https://www.chatwoot.com/) | Kotak masuk → percakapan → detail kontak; panel kontak tidak harus selalu terbuka. | Branding dan komponen milik Chatwoot. |
| [Rasayel](https://www.rasayel.io/shared-team-inbox) | Riwayat pesan familier; kutipan, lampiran dan balasan tetap satu konteks. | Aset, tampilan WhatsApp tiruan, dan pengiriman nyata. |
| [Lucide](https://lucide.dev/icons/) | Ikon garis konsisten; kontrol membawa nama aksesibel, bukan SVG dekoratif. | Impor seluruh katalog dan penggunaan logo kanal sebagai ikon Inbox. |

## Token warna

| Peran | Terang | Gelap |
| --- | --- | --- |
| Kanvas / transkrip | `#F6F7F8` | `#101113` |
| Permukaan / pesan masuk | `#FFFFFF` | `#17181B` |
| Sidebar | `#F1F2F3` | `#141517` |
| Pemisah dekoratif | `#E3E5E7` | `#292B30` |
| Teks utama | `#202327` | `#EDEEF0` |
| Teks sekunder / ikon netral | `#5C626A` | `#969AA3` |
| Aksen kirim, fokus, tanda merek | `#146B53` | `#4BB99A` |
| Teks di tombol aksen | `#FFFFFF` | `#101113` |
| Pesan keluar | `#E1F0E9` | `#203A32` |
| Batas kontrol | `#80868D` | `#696E78` |
| Hover / terpilih | `#EEF0F2` / `#E7EAED` | `#232529` / `#2B2E33` |
| Avatar inisial | `#E5E9EE` | `#2C323C` |
| Ikon galat | `#A3313B` | `#FFA0A7` |

Teks sekunder terang diperkuat dari `#6B7078` supaya masih terbaca di sidebar, hover dan baris terpilih. Pisahkan batas kontrol dari garis dekoratif yang lebih tenang. Hijau tidak menandai semua kanal atau pilihan; baris terpilih memakai bidang netral dan garis di kiri, belum dibaca memakai nama tebal dan hitungan. Galat memakai teks dan ikon; status tidak disampaikan oleh warna saja.

| Kontras terukur dari token CSS | Terang | Gelap |
| --- | ---: | ---: |
| Utama / permukaan | 15.78 | 15.29 |
| Sekunder / terpilih | 5.10 | 4.83 |
| Teks / pesan keluar | 13.40 | 10.56 |
| Teks tombol / aksen | 6.45 | 7.83 |
| Fokus / permukaan | 6.45 | 7.36 |
| Fokus / terpilih | 5.34 | 5.65 |
| Batas kontrol / permukaan | 3.68 | 3.47 |

Pengukuran 42 pasangan tersedia di [JSON bukti](phase-2-5/captures/measurements.json). Ambang yang digunakan: 4.5:1 untuk teks biasa, 3:1 untuk indikator yang diukur. Ini bukan audit WCAG.

## Tipografi, ruang dan komponen

Gunakan `system-ui`, dasar 14 px dengan tinggi baris 1.45. Judul Inbox sekitar 20 px (17 px di ponsel), nama kontak di header 15 px, pesan 13 px, waktu dan metadata sekitar 11 px. Kelompokkan ruang kecil pada 4–8 px dan padding panel umumnya 12–18 px. Radius 4–8 px untuk kontrol, kutipan dan gelembung; avatar bundar 30 px dengan inisial konsisten. Ikon navigasi 18 px, aksi 16 px, stroke 1.75 pada viewBox 24. Ukuran ikon bukan ukuran target: tombol ponsel utama minimal 44 px.

| Permukaan | Aturan |
| --- | --- |
| Sidebar | Urutan tujuan lama; tampilan lebar berlabel, rail sempit tetap bernama. Bagian admin hanya pada varian yang sesuai. Tema dan identitas petugas ditempatkan di bawah. |
| Inbox | Judul, Baru, tab Aktif/Antrean/Selesai/Cari, lalu filter Unit layanan. Angka Aktif dan Antrean adalah baris yang tersedia di scope; bukan jumlah backend. Nama, cuplikan, jam dan unit memakai posisi yang konsisten. |
| Thread | Header nama, unit, petugas, nomor kasus dan aksi. Gelembung masuk netral, keluar hijau redup; susun dengan jarak rapat dan metadata waktu terpisah. Lebar isi maksimal 760 px walau panel lebih besar. |
| Composer | Hanya tiket aktif dapat dibalas. Kutipan dan lampiran menempel pada formulir, dapat dihapus, dan tombol Kirim nonaktif untuk draf kosong. Galat mempertahankan draf. |
| Detail kontak | Inline pada ruang cukup; dialog bernama dengan Close/Escape dan pengembalian fokus di layar lebih sempit. Nomor kasus, topik, unit, petugas dan status dipisahkan dari transkrip. |
| Login | Nama lengkap, tagline, dan contoh formulir yang tidak menerima kredensial asli. Hirarki identitas konsisten dengan tanda di sidebar. |
| Status & fokus | Teks saat kosong, sibuk atau gagal; toast memiliki teks dan pengumuman. Fokus keyboard 2 px. Pemilih tab mendukung tombol arah serta Home/End. Tidak ada animasi dekoratif. |

## Reflow

- **≤859 px:** satu panel; Menu berlabel membuka navigasi modal. Memilih baris membuka percakapan; kembali memulihkan fokus ke baris jika masih ada.
- **860–1099 px:** rail 60 px secara awal, Inbox 304 px, percakapan memakai sisa ruang. Sidebar dapat diperlebar menjadi 176 px.
- **1100–1479 px:** sidebar 192/60 px, Inbox 324 px, detail kontak sebagai dialog.
- **≥1480 px:** detail 280 px inline bila dibuka. Ukuran yang diuji, kompromi lebar dan bukti visual: [review prototipe](21-LAWET-PROTOTYPE-REVIEW.md).
