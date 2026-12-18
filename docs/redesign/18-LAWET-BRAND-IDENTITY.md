# 18: Identitas Lawet Kebumen

**Nama lengkap:** Lawet Kebumen. **Nama ringkas:** Lawet. **Tagline:** Ruang komunikasi pelayanan masyarakat.

Nama merujuk pada burung lawet; bukan singkatan. Gunakan nama lengkap pada layar masuk, judul dokumen dan nama aplikasi. Gunakan Lawet ketika ruang navigasi terbatas. Tagline cukup pada layar masuk atau materi pengenalan, bukan pada setiap layar kerja.

## Tiga konsep

| Konsep | Bentuk | Pertimbangan |
| --- | --- | --- |
| [Sapuan](phase-2-5/prototype/sapuan.svg) | Satu siluet bersudut, sayap panjang, arah terbang menyamping | Dipakai sementara. Siluet utuh tidak bergantung pada garis tipis atau celah. Sudut ekor masih perlu dinilai pada skala kecil. |
| [Cabang](phase-2-5/prototype/cabang.svg) | Bentang sayap simetris dan ekor bercabang | Simetri cocok untuk ikon kotak; pada 16 px perlu dinilai apakah masih terbaca sebagai burung, bukan huruf. |
| [Iris](phase-2-5/prototype/iris.svg) | Dua bidang miring dengan ruang negatif | Pemisahan bidang memberi arah gerak; celah paling rentan hilang pada raster kecil. |

![Tiga konsep pada 16, 24 dan 64 px](phase-2-5/captures/brand-marks.png)

[Lembar ukuran asli](phase-2-5/prototype/marks.html) merender masing-masing SVG pada 16 dan 24 CSS px; ubin 86 px memakai bidang tanda 64 px setelah padding dan bingkai. Chromium memuat ketiga gambar 16×16 pada DPR 1. Ini memeriksa rasterisasi, bukan keterbacaan oleh panel pengguna atau tampilan favicon pada semua browser. Sapuan juga tersedia sebagai [favicon SVG](phase-2-5/prototype/sapuan.svg), tampak di [navigasi](phase-2-5/captures/laptop-light.png) dan [layar masuk](phase-2-5/captures/login-light.png). Gunakan satu warna datar, ruang kosong sekitar tanda, dan jangan tambahkan garis luar, gradasi, perisai, atau lambang instansi. Belum ada pemilihan logo, persetujuan pemakaian, atau pemeriksaan merek dagang.

## Inventaris untuk migrasi setelah persetujuan

| Permukaan saat ini | Lokasi | Perubahan yang diusulkan / batas |
| --- | --- | --- |
| Header autentikasi: `WhaTicket` sebagai teks | `frontend/src/layout/index.jsx` | Gunakan Lawet dan tanda yang dipilih. Tetap noninteraktif; Dasbor tetap pemilik `/`. |
| Login dan Signup: avatar gembok dan judul lokal | `frontend/src/pages/Login/index.jsx`, `frontend/src/pages/Signup/index.jsx` | Identitas Lawet Kebumen bersisian dengan judul aksi. Pertahankan akses Signup, formulir, visibilitas kata sandi, fokus, redirect dan pemberitahuan. Prototipe hanya meninjau Login. |
| Judul, favicon dan touch icon | `frontend/index.html`; `frontend/public/{favicon.ico,apple-touch-icon.png,android-chrome-192x192.png}` | Ganti judul dan artwork aktif bersama-sama. Uji ICO 16/24/32/64, touch 180 dan Android 192; jangan sekadar memperbesar raster 16 px. `favicon-16x16.png`, `favicon-32x32.png`, `mstile-150x150.png` ada tetapi tidak ditemukan referensi dari HTML atau manifest; periksa konsumen sebelum menghapus. |
| Manifest nama panjang/ringkas sama-sama `WhaTicket` | `frontend/public/manifest.json` | `name: Lawet Kebumen`, `short_name: Lawet`. Pertahankan `start_url` dan `display`. Jangan menjanjikan instalasi/offline hanya karena manifest terhubung. |
| Loader, kosong dan galat | `BackdropLoading`, `TicketsList`, `TicketsListSkeleton`, `MessagesList`, `pages/Tickets` di `frontend/src` | Tetap netral; jangan ganti progress dengan logo. Pertahankan kondisi tampil dan `aria-busy`. Kesalahan Search lama dibahas terpisah; kosong pada mock bukan perbaikannya. |
| Notifikasi dalam aplikasi dan desktop | `frontend/src/components/NotificationsPopOver/index.jsx`, `frontend/src/assets/sound.mp3` | Ikon aksi dapat diganti; nama pengirim, foto kontak, suara, tag tiket, badge, penyaringan dan link tetap. Foto pengirim bukan ikon aplikasi. |
| Kamus antarmuka | `frontend/src/translate/i18n.js`, `frontend/src/translate/languages/{en,es,pt}.js` | Nama produk tidak diterjemahkan. Prototipe berbahasa Indonesia; produksi belum memiliki kamus `id`. Persetujuan copy/locale terpisah dari penggantian tanda. |
| Aset dan atribusi | [`LICENSE`](../../LICENSE), [`README.md`](../../README.md), `frontend/src/assets/` | Pertahankan MIT Canove dan riwayat Watiket/Whaticket. Footer Canove di Login/Signup saat ini dikomentari, bukan pemberitahuan yang tampil. Audio dan foto kontak tidak ikut diganti. Lihat juga [lisensi Lucide](phase-2-5/prototype/LUCIDE-LICENSE.txt). |

Jangan lakukan penggantian string global: route, endpoint, identitas package/Docker/database, kunci penyimpanan, seed, konfigurasi dan isi percakapan bukan permukaan merek. WhatsApp tetap identitas kanal, bukan merek Inbox.
