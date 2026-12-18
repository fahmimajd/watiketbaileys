# Bukti Lawet Phase 3B

[Laporan implementasi](../31-LAWET-PHASE-3B-IMPLEMENTATION.md) · [Validasi](../32-LAWET-PHASE-3B-VALIDATION.md) · [Review visual](../33-LAWET-PHASE-3B-VISUAL-REVIEW.md)

- [`before/`](before/) — 26 PNG asli dari build Phase 3A yang dibekukan sebelum perubahan.
- [`after/`](after/) — 26 pasangan PNG dan 3 tangkapan tambahan popup sempit dari build Phase 3B. [Daftar pasangan dan pengukuran](validation/pairs.json).
- [`validation/baseline/`](validation/baseline/) — cek build/dependensi, gerbang pemeliharaan, komparator historis, dan hasil composer sebelum perubahan.
- [`validation/attempt-1/`](validation/attempt-1/) — pemeliharaan lulus, pemeriksaan aksesibilitas composer 390 px gagal. Bukti percobaan dipisahkan dari hasil akhir.
- [`validation/attempt-2/`](validation/attempt-2/) — arsip PNG dan bukti kandidat kedua: pemeliharaan dan paritas historis lulus; [tiga cek review](validation/attempt-2/review-checks.json) gagal sebelum perbaikan akhir.
- [Komparator historis](validation/comparison.json), [log eksekusi](validation/historical.log), dan [jejak browser](validation/browser-parity.json), [fokus](validation/refinement-measurements.json), [Inbox](validation/inbox-measurements.json), [Shell](validation/shell-measurements.json), [Conversation](validation/conversation-measurements.json).
- [Pemeliharaan](validation/maintenance.json) dan [perbandingan empat laporan](validation/maintenance-comparison.txt); [composer](validation/composer.json) dan [perbandingan jejak composer](validation/composer-comparison.json).
- [Kontras sampel](validation/contrast.json) dan [ukuran entry JS/CSS](validation/bundle.json).

PNG disalin tanpa perubahan. Matriks memakai akun dan media sintetis lokal; tidak ada bukti perangkat fisik atau layanan produksi.