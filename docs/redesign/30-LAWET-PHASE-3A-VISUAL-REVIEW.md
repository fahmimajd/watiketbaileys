# 30: Lawet Kebumen — Review visual Phase 3A

[Implementasi](28-LAWET-PHASE-3A-IMPLEMENTATION.md) · [Validasi](29-LAWET-PHASE-3A-VALIDATION.md)

## PNG resolusi asli

Fixture operator, waktu, viewport dan tema sama di tiap pasangan; tiket Open `101`, Pending `103`, Resolved `104`. Kedua percakapan ponsel membawa draf dan kutipan yang sama. Frame panjang/kutipan dan media memakai jangkar pesan, bukan nilai `scrollTop` yang dipaksakan sama. Semua frame memakai motion biasa.

| Keadaan | Phase 2.6 | Phase 3A |
| --- | --- | --- |
| 1366×768 terang, berlabel / rail | [Berlabel](phase-3a/before/laptop-light-expanded.png) · [Rail](phase-3a/before/laptop-light-rail.png) | [Berlabel](phase-3a/after/laptop-light-expanded.png) · [Rail](phase-3a/after/laptop-light-rail.png) |
| 1366×768 gelap, berlabel / rail | [Berlabel](phase-3a/before/laptop-dark-expanded.png) · [Rail](phase-3a/before/laptop-dark-rail.png) | [Berlabel](phase-3a/after/laptop-dark-expanded.png) · [Rail](phase-3a/after/laptop-dark-rail.png) |
| 1920×1080 terang, berlabel / rail | [Berlabel](phase-3a/before/desktop-light-expanded.png) · [Rail](phase-3a/before/desktop-light-rail.png) | [Berlabel](phase-3a/after/desktop-light-expanded.png) · [Rail](phase-3a/after/desktop-light-rail.png) |
| 1920×1080 gelap, berlabel / rail | [Berlabel](phase-3a/before/desktop-dark-expanded.png) · [Rail](phase-3a/before/desktop-dark-rail.png) | [Berlabel](phase-3a/after/desktop-dark-expanded.png) · [Rail](phase-3a/after/desktop-dark-rail.png) |
| Inspector inline gelap | [Sebelum](phase-3a/before/desktop-dark-inspector.png) | [Sesudah](phase-3a/after/desktop-dark-inspector.png) |
| Pesan panjang dan kutipan | [Sebelum](phase-3a/before/laptop-light-long-quote.png) | [Sesudah](phase-3a/after/laptop-light-long-quote.png) |
| Media | [Sebelum](phase-3a/before/laptop-light-media.png) | [Sesudah](phase-3a/after/laptop-light-media.png) |
| Menu pesan | [Sebelum](phase-3a/before/laptop-light-message-menu.png) | [Sesudah](phase-3a/after/laptop-light-message-menu.png) |
| 390×844, thread / Actions | [Thread](phase-3a/before/phone-390-conversation.png) · [Menu](phase-3a/before/phone-390-ticket-actions.png) | [Thread](phase-3a/after/phone-390-conversation.png) · [Menu](phase-3a/after/phone-390-ticket-actions.png) |
| 320×720, thread / Actions | [Thread](phase-3a/before/phone-320-conversation.png) · [Menu](phase-3a/before/phone-320-ticket-actions.png) | [Thread](phase-3a/after/phone-320-conversation.png) · [Menu](phase-3a/after/phone-320-ticket-actions.png) |
| Dialog Transfer | [Sebelum](phase-3a/before/laptop-light-transfer.png) | [Sesudah](phase-3a/after/laptop-light-transfer.png) |
| Pending / Resolved | [Pending](phase-3a/before/laptop-light-pending.png) · [Resolved](phase-3a/before/laptop-light-resolved.png) | [Pending](phase-3a/after/laptop-light-pending.png) · [Resolved](phase-3a/after/laptop-light-resolved.png) |

## Acuan desain

[Prototipe laptop](phase-2-5b/laptop-light.png) · [Prototipe desktop gelap](phase-2-5b/desktop-dark-inspector.png) · [Menu ponsel prototipe](phase-2-5b/phone-320-action-menu.png)

Phase 3A mengikuti hirarki prototipe: Resolve menonjol, Return dan Transfer netral, menu Actions berlabel pada lebar sempit, dan jalur pesan terpusat. Gelembung keluar hijau redup menggantikan ungu; permukaan masuk pada tema gelap memakai grafit. Composer dan inspector lama tetap tampil. Data, bahasa, dan panjang pesan pada prototipe berbeda, jadi pembandingan ini hanya menilai arah desain, bukan kesetaraan piksel atau perilaku.

## Geometri yang terukur

Ukuran dalam px, dibulatkan ke bilangan bulat. Pesan utuh berarti seluruh gelembung berada di dalam area scroll, bukan sekadar sebagian teks terlihat. Lihat [pengukuran baseline](phase-3a/before/measurements.json) dan [kandidat](phase-3a/after/measurements.json).

| Frame | Jalur isi | Tinggi header | Tinggi transkrip | Pesan utuh |
| --- | ---: | ---: | ---: | ---: |
| 1366×768, sidebar berlabel | 850 → 796 | 54 → 61 | 609 → 602 | 6 → 6 |
| 1366×768, rail | 982 → 928 | 54 → 61 | 609 → 602 | 6 → 6 |
| 1920×1080, sidebar berlabel | 1404 → 1000 | 54 → 61 | 921 → 914 | 8 → 8 |
| 1920×1080, rail | 1536 → 1000 | 54 → 61 | 921 → 914 | 8 → 8 |
| 1920×1080, inspector gelap | 1236 → 1000 | 54 → 61 | 921 → 914 | 8 → 8 |
| 390×844, ponsel | 390 → 368 | 94 → 109 | 557 → 542 | 5 → 5 |
| 320×720, ponsel | 320 → 298 | 94 → 109 | 413 → 398 | 5 → 4 |
| 1366×768, dialog Transfer | 982 → 928 | 54 → 61 | 561 → 554 | 6 → 5 |

Enam sela pesan bergantian menyusut dari 18 px menjadi 6 px. Pada 320 px, kontrol yang lebih mudah ditemukan dan header dua baris mengurangi satu pesan utuh; satu gelembung dan satu media yang tadinya melewati jalur kini muat. Di 19 frame kandidat tidak ada overflow horizontal dokumen, transkrip, gelembung, media, atau tombol header. Pada lebar viewport 768 px dengan sidebar terbuka, panel 252 px dan client width transkrip 246 px juga tidak meluap. Pesan yang terpotong di batas atas transkrip bukan kontrol yang terpotong.

Di 320/390 px, Actions dan Resolve terlihat tanpa hover; draf dan pratinjau kutipan masih tampak di composer lama. Teks panjang membungkus di dalam gelembung; kutipan memakai panel inset bergaris. Frame media memperlihatkan video, dokumen, stiker dan sebagian kartu lokasi di batas bawah transkrip. Uji interaksi mencakup foto, audio, lokasi dan vCard tanpa mengandalkan satu frame.

Geometri frame tidak menggantikan uji urutan resize. [Validasi scroll](29-LAWET-PHASE-3A-VALIDATION.md#regresi-scroll-saat-resize-dengan-inspector-terbuka) mencatat perbaikan resize serta uji terpisah ketika halaman lama dan thumbnail lokasi tiba di balik modal. Lompatan bawaan saat paging tanpa modal tetap ditunda.

## Kontras terukur

Rasio dihitung dari warna foreground dan background yang dirender di browser. [Gelembung dan waktu](phase-3a/validation/rendered-contrast.json) · [Kontrol, kutipan dan tautan](phase-3a/validation/rendered-contrast-controls.json). Baseline teks dan waktu keluar 4,47:1 pada kedua tema.

| Sampel Phase 3A | Terang | Gelap |
| --- | ---: | ---: |
| Teks masuk / keluar | 15,78 / 13,40 | 15,29 / 10,56 |
| Waktu masuk / keluar | 6,16 / 5,23 | 6,30 / 5,14 |
| Ikon Read / Acknowledged | 5,48 / 5,23 | 5,08 / 5,14 |
| Petugas / teks kutipan | 6,16 / 5,39 | 6,30 / 5,44 |
| Tautan masuk / keluar | 6,45 / 5,48 | 7,36 / 5,08 |
| Ikon opsi pesan | 5,23 | 5,14 |
| Resolve normal / hover | 6,45 / 10,20 | 7,83 / 9,41 |

Sampel Resolve dikendalikan dengan pointer keluar/masuk dan menunggu transisi. Rasio ini tidak menyatakan kepatuhan aksesibilitas seluruh aplikasi.
