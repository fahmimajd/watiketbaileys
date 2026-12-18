# Bukti sintetis Phase 3A

- `before/`: 19 PNG asli dan pengukuran dari build beku worktree Phase 2.6 yang telah disetujui; bukan `HEAD`.
- `after/`: 19 PNG asli dari build final dan [pengukuran percakapan](after/measurements.json), termasuk posisi pesan saat halaman lama dan thumbnail tiba di balik inspector modal. Lihat [indeks pasangan](../30-LAWET-PHASE-3A-VISUAL-REVIEW.md) dan [pengukuran resize](validation/layout-anchor-repeat.json).
- `fixtures/`: foto, video dan audio sintetis serta dokumen teks untuk `conversation.mjs`. Tidak ada isi pelanggan.
- `validation/`: hasil build final, jejak browser, perbandingan pemeliharaan, pengukuran kontras dan bundle, serta bukti kegagalan dan probe scroll sebelum perbaikan.
- [Regresi thumbnail sebelum perbaikan](validation/modal-thumbnail-attempt.json): pengukuran posisi pesan sebelum dan sesudah gambar lokasi terlambat tiba.
- [Laporan validasi](../29-LAWET-PHASE-3A-VALIDATION.md): perbandingan historis, hasil uji, dan batas cakupan.

Untuk mengambil ulang percakapan, jalankan dari root repositori dengan build frontend terlebih dahulu. Gunakan direktori keluaran baru agar hasil unduhan dan tangkapan tidak berasal dari run lama.

```sh
node frontend/parity/conversation.mjs <direktori-build> <keluaran-baru> docs/redesign/phase-3a/fixtures after
```

Gunakan `before` dengan build Phase 2.6 untuk pasangan pembanding. Driver menjalankan Edge/Chrome melalui loopback dan memblokir host luar; `PARITY_BROWSER` dapat menunjuk executable browser setempat. Waktu dan fixture tetap. Mode motion untuk tangkapan adalah `no-preference`; uji interaksi `reduce` terpisah dari tangkapan.
