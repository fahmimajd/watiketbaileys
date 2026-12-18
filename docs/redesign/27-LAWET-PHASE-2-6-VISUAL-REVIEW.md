# 27: Lawet Kebumen: Review visual Phase 2.6

[Implementasi](25-LAWET-PHASE-2-6-IMPLEMENTATION.md) · [Validasi](26-LAWET-PHASE-2-6-VALIDATION.md)

## Phase 2 → 2.6: perbandingan aplikasi

Pasangan Inbox memakai fixture dan jam tetap yang sama, viewport CSS dan tema yang sama, serta tiket aktif 101 dengan draf kosong di laptop/desktop. Frame ponsel menampilkan daftar tanpa thread terpilih. Semua tautan mengarah ke PNG asli, bukan montase.

| Keadaan | Phase 2 | Phase 2.6 |
| --- | --- | --- |
| 1366×768, terang / gelap | [Terang](phase-2/after/laptop-light.png) / [Gelap](phase-2/after/laptop-dark.png) | [Terang](phase-2-6/final/inbox/laptop-light.png) / [Gelap](phase-2-6/final/inbox/laptop-dark.png) |
| 1920×1080, terang / gelap | [Terang](phase-2/after/desktop-light.png) / [Gelap](phase-2/after/desktop-dark.png) | [Terang](phase-2-6/final/inbox/desktop-light.png) / [Gelap](phase-2-6/final/inbox/desktop-dark.png) |
| 390×844 terang / 320×640 gelap | [390](phase-2/after/phone-390.png) / [320](phase-2/after/phone-320.png) | [390](phase-2-6/final/inbox/phone-390.png) / [320](phase-2-6/final/inbox/phone-320.png) |
| Filter antrean / Pending / Accept memuat, 320 px | [Filter](phase-2/after/queue-filter-320.png) / [Pending](phase-2/after/pending-320.png) / [Accept](phase-2/after/accept-loading-320.png) | [Filter](phase-2-6/final/inbox/queue-filter-320.png) / [Pending](phase-2-6/final/inbox/pending-320.png) / [Accept](phase-2-6/final/inbox/accept-loading-320.png) |
| Cari kosong / hasil / Selesai | [Kosong](phase-2/after/search-empty.png) / [Hasil](phase-2/after/search-match.png) / [Selesai](phase-2/after/resolved.png) | [Kosong](phase-2-6/final/inbox/search-empty.png) / [Hasil](phase-2-6/final/inbox/search-match.png) / [Selesai](phase-2-6/final/inbox/resolved.png) |
| Memuat / galat | [Muat terang](phase-2/after/loading-light.png) / [Muat gelap](phase-2/after/loading-dark.png) · [Galat terang](phase-2/after/error-light.png) / [Galat gelap](phase-2/after/error-dark.png) | [Muat terang](phase-2-6/final/inbox/loading-light.png) / [Muat gelap](phase-2-6/final/inbox/loading-dark.png) · [Galat terang](phase-2-6/final/inbox/error-light.png) / [Galat gelap](phase-2-6/final/inbox/error-dark.png) |

| Viewport | Header Inbox Phase 2 → 2.6 | Tinggi daftar Phase 2 → 2.6 | Baris utuh Phase 2 → 2.6 |
| --- | ---: | ---: | ---: |
| 1366×768, kedua tema | 126 → 90 px | 594 → 630 px | 10 → 11 |
| 1920×1080, fixture 15 tiket | 126 → 90 px | 906 → 942 px | 15 → 15 |
| 390×844 | 126 → 142 px | 630 → 614 px | 11 → 10 |
| 320×640 | 126 → 142 px | 426 → 410 px | 7 → 7 |

Baris terpilih tetap 56 px; pitch 57 px dan avatar 30×30 px. Tab dan kontrol filter unit di ponsel 44 px; tinggi header bertambah 16 px dan satu baris utuh hilang di 390 px. Nama kontak 14 px, preview 12 px, waktu dan metadata 11 px. Teks panjang memakai elipsis, bukan memperlebar kolom; fixture panjang tidak menutupi stempel waktu atau badge. Rasio teks tab terendah yang diukur: 5,74:1 terang dan 6,30:1 gelap; teks sekunder baris terpilih 5,10:1 dan 4,83:1. Driver tidak menemukan overflow horizontal dokumen atau kontrol terukur di luar viewport. Ini bukan audit WCAG.

## Matriks shell dan lebar percakapan

| Viewport / mode | Sidebar / Inbox | Panel percakapan / area transkrip | Bukti akhir |
| --- | ---: | ---: | --- |
| 1366×768 berlabel | 192 / 324 px | 850 / 844 px | [Terang](phase-2-6/final/shell/laptop-light-expanded.png) · [Gelap](phase-2-6/final/shell/laptop-dark-expanded.png) |
| 1366×768 rail | 60 / 324 px | 982 / 976 px | [Terang](phase-2-6/final/shell/laptop-light-rail.png) · [Gelap](phase-2-6/final/shell/laptop-dark-rail.png) |
| 1920×1080 berlabel | 192 / 324 px | 1404 / 1398 px | [Terang](phase-2-6/final/shell/desktop-light-expanded.png) · [Gelap](phase-2-6/final/shell/desktop-dark-expanded.png) |
| 1920×1080 rail | 60 / 324 px | 1536 / 1530 px | [Terang](phase-2-6/final/shell/desktop-light-rail.png) · [Gelap](phase-2-6/final/shell/desktop-dark-rail.png) |
| 1920×1080 berlabel, inspector inline | 192 / 324 px | 1404 / 1098 px | [Inspector gelap](phase-2-6/final/shell/desktop-dark-inspector.png) |
| 768×900 rail / berlabel | 60 atau 192 / 324 px | 384 / 378 px atau 252 / 246 px | [Rail](phase-2-6/final/shell/tablet-768.png) · [Berlabel](phase-2-6/final/shell/tablet-768-expanded.png) · [Inspector terang](phase-2-6/final/refinement/tablet-inspector-light.png) · [Inspector gelap](phase-2-6/final/refinement/tablet-inspector-dark.png) |
| 390×844 gelap | 0 / 390 px (Inbox) | 390 / 384 px (thread) | [Inbox](phase-2-6/final/shell/phone-390-dark-inbox.png) · [Menu](phase-2-6/final/shell/phone-390-dark-menu.png) · [Thread](phase-2-6/final/shell/phone-390-dark-thread.png) |
| 320×640 terang | 0 / 320 px | Hanya Inbox pada frame ini | [Inbox](phase-2-6/final/shell/phone-320-light-inbox.png) · [Menu](phase-2-6/final/shell/phone-320-light-menu.png) |

Aplikasi Phase 2 menyediakan 982 px untuk panel percakapan di 1366 dan 1536 px di 1920; mode rail 2.6 mempertahankan lebar itu, mode berlabel memakai 132 px lebih banyak untuk navigasi. Pada 768 px kedua mode menampilkan 13 baris utuh; mode berlabel menyisakan 252 px di kanan, sehingga label assignment dan placeholder composer legacy lebih mudah terpotong. Posisi aksi header tetap untuk Phase 3. Ukuran dan tema per frame: [Phase 2](phase-2/refinement/measurements.json) · [Inbox akhir](phase-2-6/final/inbox/measurements.json) · [Shell akhir](phase-2-6/final/shell/measurements.json).

## Phase 2.5B: acuan visual, bukan fixture kontrol

[Prototipe laptop terang](phase-2-5b/laptop-light.png) · [Prototipe desktop gelap dengan inspector](phase-2-5b/desktop-dark-inspector.png) · [Login aplikasi dengan Sapuan](phase-2-6/final/shell/login-light.png)

Aplikasi mengikuti palet netral/grafit, aksen hijau, navigasi berlabel/rail dan ritme Inbox dari [Phase 2.5B](24-LAWET-FUNCTIONAL-COVERAGE.md). Keduanya menampilkan 11 baris utuh di laptop, tetapi pitch aplikasi tetap 57 px, bukan 53,67 px. Inspector aplikasi tetap 300 px, bukan 280 px; transkrip tidak mengadopsi batas 1000 px. Nama kontak, bahasa, toolbar, tab bertingkat dan data berbeda karena aplikasi tetap memakai perilaku asli; perbandingan ini bukan paritas piksel.

## Catatan untuk review

- Posisi aksi header, bubble, jarak/scroll transkrip, aksi pesan dan status kirim, serta composer (Sign, emoji, suara, jawaban cepat, lampiran) masih memakai tampilan lama. Perbaikan retensi draf saat kirim gagal dan restorasi scroll transkrip tidak termasuk.
- Search masih dapat mempertahankan hasil lama selama input berubah; driver merekam perilaku Phase 2 yang sama. Sapuan tetap sementara. Review manusia atas PNG masih diperlukan; ini bukan persetujuan visual dari pemilik desain.
- **GO untuk mempertimbangkan Phase 3 setelah review Phase 2.6. NO-GO untuk rilis.** Backend, WhatsApp aktif, media nyata, notifikasi OS, perangkat fisik dan teknologi bantu belum divalidasi. Phase 3 belum dimulai.
