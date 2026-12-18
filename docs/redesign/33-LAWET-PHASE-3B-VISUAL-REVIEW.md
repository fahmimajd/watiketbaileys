# 33: Lawet Kebumen — Review visual Phase 3B

[Implementasi](31-LAWET-PHASE-3B-IMPLEMENTATION.md) · [Validasi](32-LAWET-PHASE-3B-VALIDATION.md) · [Bukti](phase-3b/README.md)

## Perbandingan visual

Dari [prototype Phase 2.5B](phase-2-5b/laptop-light-composer.png): satu bingkai ringkas, toolbar di dalam bingkai, Sign eksplisit, Kirim beraksen, dan Return/Transfer netral. Phase 3B memakai kontrol aplikasi yang nyata: balasan cepat dari API, emoji-mart, lampiran dengan nama file pertama, dan timer serta encoder rekaman. Tidak meniru lampiran atau perekaman simulasi prototype. Dibanding Phase 3A, editor tidak lagi berbentuk pil yang terpisah dari toolbar.

| Kondisi | Phase 3A | Phase 3B |
| --- | --- | --- |
| Desktop 1920×1080 | [Terang](phase-3b/before/desktop-light-empty.png) · [Gelap](phase-3b/before/desktop-dark-empty.png) | [Terang](phase-3b/after/desktop-light-empty.png) · [Gelap](phase-3b/after/desktop-dark-empty.png) |
| Laptop 1366×768 | [Terang](phase-3b/before/laptop-light-empty.png) · [Gelap](phase-3b/before/laptop-dark-empty.png) | [Terang](phase-3b/after/laptop-light-empty.png) · [Gelap](phase-3b/after/laptop-dark-empty.png) |
| Multiline dan Sign | [Multiline](phase-3b/before/laptop-light-multiline.png) · [ON](phase-3b/before/laptop-light-sign-on.png) · [OFF](phase-3b/before/laptop-light-sign-off.png) | [Multiline](phase-3b/after/laptop-light-multiline.png) · [ON](phase-3b/after/laptop-light-sign-on.png) · [OFF](phase-3b/after/laptop-light-sign-off.png) |
| Picker | [Emoji](phase-3b/before/laptop-light-emoji.png) · [Balasan](phase-3b/before/laptop-light-quick-replies.png) | [Emoji](phase-3b/after/laptop-light-emoji.png) · [Balasan](phase-3b/after/laptop-light-quick-replies.png) |
| Pratinjau | [Kutipan](phase-3b/before/laptop-light-quote.png) · [Lampiran](phase-3b/before/laptop-light-attachment.png) | [Kutipan](phase-3b/after/laptop-light-quote.png) · [Lampiran](phase-3b/after/laptop-light-attachment.png) |
| Status composer | [Rekaman](phase-3b/before/laptop-light-recording.png) · [Mengirim](phase-3b/before/laptop-light-sending.png) · [Tertutup](phase-3b/before/laptop-light-disabled.png) | [Rekaman](phase-3b/after/laptop-light-recording.png) · [Mengirim](phase-3b/after/laptop-light-sending.png) · [Tertutup](phase-3b/after/laptop-light-disabled.png) |
| Ponsel dan menu 320 px | [390](phase-3b/before/width-390-quote-draft.png) · [320](phase-3b/before/width-320-quote-draft.png) · [Composer](phase-3b/before/phone-320-composer-actions.png) | [390](phase-3b/after/width-390-quote-draft.png) · [320](phase-3b/after/width-320-quote-draft.png) · [Composer](phase-3b/after/phone-320-composer-actions.png) |
| Header, menu dan kartu | [Media/header](phase-3b/before/laptop-light-media.png) · [Menu aktif](phase-3b/before/phone-320-ticket-actions.png) · [Selama PUT](phase-3b/before/phone-320-ticket-actions-loading.png) | [Media/header](phase-3b/after/laptop-light-media.png) · [Menu aktif](phase-3b/after/phone-320-ticket-actions.png) · [Selama PUT](phase-3b/after/phone-320-ticket-actions-loading.png) |

PNG asli tanpa crop atau anotasi. Ke-26 pasangan memakai operator, tema, viewport, tiket dan jangkar setara; mayoritas di dasar transkrip, media dijangkar pada lokasi `North entrance`. Pada pratinjau lampiran, baseline melepas editor dari DOM dan kandidat menyembunyikannya; keduanya mempertahankan draf. Timer berjalan saat tangkapan, jadi angka detik tidak disamakan. Sprite emoji baseline diblokir CSP loopback; gambar asli tidak diperbaiki. Bukti tambahan khusus kandidat: [emoji 320](phase-3b/after/phone-320-emoji.png), [emoji tablet](phase-3b/after/tablet-768-emoji.png), dan [balasan tablet](phase-3b/after/tablet-768-quick-replies.png).

Pada tangkapan kosong awal, bingkai Phase 3B memakai garis aksen karena editor sudah fokus setelah tiket terbuka selesai dimuat; baseline belum memperoleh fokus pada titik yang sama.

Pada pasangan media, tombol `Visualizar` dan `Conversar` menjadi `Open location` dan `Start chat` pada locale `en`. Teks mentah lokasi tetap terlihat di bawah kartu pada kedua build. Avatar ungu yang tampak di percakapan adalah foto SVG fixture yang berhasil dimuat, bukan fallback; yang berubah menjadi netral adalah fallback vCard.

## Geometri responsif

Kutipan + draf, posisi di dasar transkrip. Tinggi dalam px, Phase 3A → Phase 3B; angka tabel dibulatkan ke 0,1 px.

| Viewport | Tinggi strip composer | Tinggi transkrip | Pesan utuh |
| --- | ---: | ---: | ---: |
| 1920×1080 | 105,0 → 114,5 | 866,0 → 864,5 | 8 → 8 |
| 1440×900 | 105,0 → 114,5 | 686,0 → 684,5 | 6 → 7 |
| 1366×768 | 105,0 → 114,5 | 554,0 → 552,5 | 5 → 5 |
| 1024×768 | 105,0 → 114,5 | 506,0 → 506,5 | 5 → 5 |
| 768×900 | 145,0 → 130,0 | 598,0 → 623,0 | 5 → 5 |
| 390×844 | 105,0 → 130,0 | 542,0 → 527,0 | 5 → 5 |
| 320×720 | 125,0 → 130,0 | 398,0 → 403,0 | 4 → 4 |

Di laptop, editor satu hingga lima baris **17–85 → 21–105 px**, strip kosong hingga multiline **57–125 → 76,5–160,5 px**, dan bingkai kandidat **65,5–149,5 px**. Mode lampiran lebih pendek: strip **57 → 55 px**, bingkai kandidat **44 px**. Ruang baca laptop kosong berkurang 11,5 px dan multiline 27,5 px; hitungan pesan utuh tetap 6 dan 5. Ruang baca 390 px berkurang 15 px saat menu menggantikan tombol sekunder; lima pesan tetap utuh. Di 320 px, header yang lebih ringkas menambah 5 px pada skenario kutipan. [Rekaman 320 px](phase-3b/after/phone-320-recording.png) mempertahankan enam pesan utuh dan menampilkan mic dalam bentuk timer, batal, dan Kirim audio.

Bingkai rata dengan kedua tepi lajur pada tiket Open (offset 0/0); Closed tanpa scrollbar menyisakan 6 px di ujung kanan. Tidak terukur overflow horizontal pada dokumen, strip, atau transkrip kandidat; tombol yang diukur tidak melewati bingkai. Menu, mic/kirim dan aksi rekaman sempit memakai target 44 px. Popup emoji muat secara horizontal pada 320 dan panel tablet 252 px; isi emoji tetap digulir di dalam picker. Kutipan panjang dielipsis dengan sengaja. Placeholder panjang pada ponsel hanya terlihat sebagian; akses balasan cepat tetap tersedia lewat menu. [Data pasangan](phase-3b/validation/pairs.json).

## Kontras dan ukuran aset

Rasio sampel dari warna tema, warna kontrol, dan permukaan PNG; bukan audit kepatuhan WCAG. Untuk Sign ON, sampel PNG laptop memakai `#EEF0F2` (terang) dan `#232529` (gelap). Tangkapan saat animasi pergantian tema tidak mewakili keadaan akhir: Sign ON tersampel **3,28:1** pada multiline terang dan **1,28:1** pada desktop gelap. PNG asli tetap dipertahankan.

| Pasangan warna | Terang | Gelap |
| --- | ---: | ---: |
| Teks editor / permukaan | 15,78:1 | 15,29:1 |
| Kontrol netral / permukaan | 6,16:1 | 6,30:1 |
| Batas bingkai / permukaan | 3,68:1 | 3,47:1 |
| Aksen fokus / permukaan | 6,45:1 | 7,36:1 |
| Ikon Kirim / tombol | 6,45:1 | 7,83:1 |
| Sign ON / latar kontrol | 5,64:1 | 6,36:1 |

| Entry | Phase 3A byte mentah / gzip | Phase 3B byte mentah / gzip | Selisih |
| --- | ---: | ---: | ---: |
| JS | 2.268.718 / 575.511 | 2.267.308 / 575.422 | −1.410 / −89 |
| CSS | 14.821 / 3.089 | 14.821 / 3.089 | 0 / 0 |

[Kontras](phase-3b/validation/contrast.json) · [Aset entry dari `index.html`, diukur dengan `node:zlib.gzipSync`](phase-3b/validation/bundle.json).

## Keputusan

**GO untuk Phase 3C setelah persetujuan manusia atas Phase 3B; bukan persetujuan deploy.** Build akhir lulus gerbang pemeliharaan, komparator historis, dan validasi kedua peran, termasuk tiga regresi fokus dan popup. Review manusia perlu menilai tinggi strip pada desktop dan 390 px serta kontras Sign sesaat saat tema berganti. Draf setelah kirim gagal, lompatan paging, dan render ganda teks lokasi tetap merupakan perilaku bawaan; inspector tidak didesain ulang. Tidak diuji pada perangkat fisik, keyboard perangkat lunak, teknologi bantu, atau WhatsApp aktif. Pekerjaan berhenti di Phase 3B.