# 35: Lawet Kebumen, Validasi reliabilitas Phase 3C

[Implementasi](34-LAWET-PHASE-3C-IMPLEMENTATION.md) · [Bukti dan cara ulang](36-LAWET-PHASE-3C-REGRESSION-EVIDENCE.md)

## Kirim pesan

[Phase 3B: 12 gagal, 3 lulus](phase-3c/before/submission/submissions.json) · [Phase 3C: 15 lulus](phase-3c/after/submission/submissions.json). Kedua laporan memuat urutan REST/Socket.IO, event XHR, dan payload sintetis.

| Skenario | Phase 3B | Phase 3C |
| --- | --- | --- |
| Kutipan + HTTP 413 | Draf kosong, kutipan hilang | Draf `  Synthetic quoted draft  ` utuh, kutipan `101-0` dan fokus tetap, toast penolakan. Satu POST ke 101; payload tetap `*Fixture Operator:*\nSynthetic quoted draft`. |
| Socket mendahului timeout | Draf dan kutipan hilang | XHR `timeout`, status klien `0`; pesan echo sudah ada. Draf dan kutipan `101-1` tetap, Sign OFF tidak menambah awalan, toast menyarankan cek percakapan. Satu POST; `200` dalam jurnal fixture adalah respons yang dilepas setelah timeout, bukan sukses yang diterima klien. |
| Empat pemicu saat satu kiriman | Satu POST | Enter pertama menahan POST; dua klik tombol dan satu Enter berikutnya tidak menambah POST. HTTP 200 membersihkan kiriman; echo sesudah respons tampil sekali. Ini kontrol, bukan cacat duplikasi Phase 3B yang direproduksi. |
| Memilih kutipan lain saat POST tertahan | HTTP 200 menghapus pilihan baru | POST memuat `101-0`; sukses membersihkan teks lama dan mempertahankan kutipan `101-1`. |
| Pindah 101 → 102, 200/400 lama | Composer 102 ikut terkunci | Dua POST, masing-masing satu per tiket. Hasil 101 tidak membuka kunci, mengganti draf, atau memicu toast pada aksi 102. Kembali ke tiket yang sama setelah unmount adalah kontrol yang juga lulus di Phase 3B. |
| Status tiket | Metadata Open lama masih bisa mengaktifkan editor | Tujuan tertutup tetap nonaktif saat GET tertahan. Update Closed saat snapshot Open masih tertahan juga menang. Lampiran yang sudah dipilih tetap ada tetapi tidak bisa dikirim saat tiket ditutup; kontrol ini lulus di kedua build. |
| Lampiran 400/timeout | File hilang | `reliability.txt` 20 byte tetap siap; membatalkan pratinjau mengembalikan draf teks. Urutan multipart `fromMe`, `medias`, `body` tetap. 400 `ERR_SENDING_WAPP_MSG` dan timeout diperlakukan sebagai hasil tak pasti. |
| Izin mic setelah pindah/tutup; MP3 gagal | Stream terlantar atau draf suara hilang | Izin lama tidak memulai rekaman dan track berhenti. MP3 yang sudah jadi tetap dapat dikirim; operator menekan kirim lagi secara eksplisit. Dua POST, 400 lalu 200, dengan nama dan metadata multipart yang sama; tanpa mic kedua. |

## Posisi transkrip

[Phase 3B](phase-3c/before/scroll/measurements.json): 7 dari 19 kasus memiliki kegagalan assertion. [Phase 3C](phase-3c/after/scroll/measurements.json): 19/19 lulus. Offset di bawah relatif terhadap tepi atas `#messagesList`, bukan terhadap jendela.

| Skenario | Phase 3B (CSS px) | Phase 3C (CSS px) |
| --- | ---: | ---: |
| Halaman 2, sebelum → prepend → gambar selesai decode | 56,71875 → 57,1875 → 57,1875 | 56,71875 → 57,1875 → 57,1875 |
| Halaman 3, pembaca bergeser → socket masuk → prepend → socket berikutnya | −111,28125 → −1376,28125 → −1376,5625 → −1438,5625 | −111,28125 → −111,28125 → −111,5625 → −111,5625 |
| Halaman 4, inspector modal tetap terbuka, update socket baris belum dimuat | 56,71875 → −2102,5625; update hilang | 56,71875 → 56,4375; update tetap tampil |
| Composer satu baris → lima → satu, tinggi viewport | 591 → 507 → 591 | 591 → 507 → 591; anchor tetap |

Simpangan terbesar kandidat **0,46875 CSS px**. Ambang uji 2 CSS px memberi ruang bagi pembulatan `scrollTop` dan geometri subpiksel; node anchor yang sama juga harus tetap terlihat. Mengubah kutipan, lampiran, sidebar, inspector, atau viewport tidak menambah GET transkrip dan tidak mengganti baris. Muatan awal kembali ke dasar; pesan masuk dari jarak 24 px turun ke 0 px. Pesan keluar baru kembali ke dasar, sementara pesan masuk saat membaca riwayat tidak menarik viewport.

GET lama 200/500 tidak memasukkan baris atau menampilkan toast pada tiket lain. Hasil halaman lama juga ditolak saat kembali ke ID yang sama. Gagal halaman 2 lalu menggulir lagi meminta `2 → 2`, bukan `2 → 3`. Socket yang mendahului halaman 1 tidak menduplikasi baris dan tetap menghasilkan satu read yang sah. Jika halaman 1 gagal, satu pesan socket baru kembali memicu satu read untuk tiket aktif; tidak ada read dari baris tiket sebelumnya. [Kandidat pra-koreksi review](phase-3c/before-validation/review-candidate-scroll.json) menangkap read yang hilang setelah GET 500.

## Sign dan menu

[Frame Phase 3B](phase-3c/before/visual/visual.json) · [Frame Phase 3C](phase-3c/after/visual/visual.json). Rasio dihitung dari warna CSS/opacity tersampel, bukan audit konformitas.

| Pengukuran | Phase 3B | Phase 3C |
| --- | ---: | ---: |
| Minimum Sign ON, terang → gelap dan gelap → terang | 1,212:1 / 1,023:1 | 5,642:1 / 5,642:1 |
| Sign ON stabil, gelap dan terang | 6,363:1 / 5,642:1 | 6,363:1 / 5,642:1 |
| Minimum Sign OFF, kedua arah | 6,158:1 | 6,158:1 |
| Sign OFF stabil, gelap dan terang | 6,296:1 / 6,158:1 | 6,296:1 / 6,158:1 |
| Opacity menu mulai terbuka | 0 | 1 |
| Kontras efektif minimum aksi aktif saat membuka, terang/gelap | 1:1 / 1:1 | 15,776:1 / 15,292:1 |
| Viewport → scroll width, menu 320/390 | 320 → 320 / 390 → 390 | 320 → 320 / 390 → 390 |

Semua delapan kombinasi lebar × tema × status tiket lulus pada kandidat. Label masuk di barisnya; aksi aktif dapat diklik; hanya Sign aktif pada tiket tertutup. Space membuka menu, ArrowDown melewati aksi nonaktif, indikator fokus terlihat dan Escape mengembalikan fokus ke pemicu. Sign ON/OFF berlabel dan bertanda checked sesuai pilihan. Kondisi stabil bukan sumber cacat; animasi pembukaan dan transisi warna yang gagal di Phase 3B.
