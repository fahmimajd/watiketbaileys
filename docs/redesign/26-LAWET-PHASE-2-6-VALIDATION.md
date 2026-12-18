# 26: Lawet Kebumen: Validasi Phase 2.6

[Implementasi](25-LAWET-PHASE-2-6-IMPLEMENTATION.md) · [Review visual](27-LAWET-PHASE-2-6-VISUAL-REVIEW.md)

Acuan perilaku: aplikasi Phase 2 yang diterima. Edge `158.0.4370.45`, Node `24.13.0`, dan fixture sintetis pada loopback. Auto-close dinonaktifkan pada semua perjalanan selain uji maintenance. Tidak ada koneksi ke layanan produksi.

| Gate | Hasil | Bukti |
| --- | --- | --- |
| Preflight dan 2.6A | Keduanya lulus: 3 tes Vitest, build, 12 perjalanan, 14 pemeriksaan browser, dan maintenance. | [Preflight](phase-2-6/baseline/comparison.json) · [Checkpoint A](phase-2-6/checkpoint-a/comparison.json) |
| Build akhir | 3/3 tes dalam dua berkas; Vite `8.4.1` menghasilkan build. Peringatan ukuran chunk >500 kB masih ada. | [Log Vitest, build, dan npm ls](phase-2-6/final/frontend-checks.txt) |
| Perjalanan Phase 2 | 12/12; hasil setiap skenario, 122 event REST dan 101 event Socket.IO cocok. Comparator memeriksa isi/payload, urutan mutasi, paging Open, transkrip, retry, lifecycle koneksi dan urutan per koneksi. ID koneksi dinormalisasi; comparator tidak mengharuskan urutan global operasi independen. | [Hasil perjalanan](phase-2-6/final/parity/browser-parity.json) · [Comparator](phase-2-6/final/comparison.json) |
| Pemeriksaan terfokus | 14/14; zoom browser 200%, navigasi dan fokus, inspector inline/modal, draf/kutipan, staging lampiran sintetis dan posisi transkrip. | [Pemeriksaan browser](phase-2-6/final/refinement/measurements.json) |
| Inbox | Keadaan Open/Pending/Selesai/Cari, filter unit, buka dialog New dan pulihkan fokus, avatar cadangan, unread, dan pemulihan setelah dua galat. Admin All hanya memicu ulang Open. Enter berulang saat Accept memuat menghasilkan satu `PUT /tickets/103` dan membuka tiket. Jejak akhir: 31 REST identik dalam urutan penuh, 38 socket identik setelah field `connection` diabaikan. | [Inbox](phase-2-6/final/inbox/measurements.json) · [Perbandingan jejak](phase-2-6/final/trace-comparison.json) |
| Shell dan ikon | Operator/admin melihat rute sesuai role. Glyph nav 18 px dengan stroke 1,75 dan `aria-hidden`; link tetap bernama. Collapse/expand, resize, pergantian tema dan buka/tutup inspector tidak mengganti pemilik state atau menambah REST/socket pada skenario layout-only. Menu ponsel mendukung Enter, Tab, Escape dan pengembalian fokus. Switch tema 44×44 px di 320/390: hit-test, klik tepi, Space, fokus, identitas saat 768→767, dan persistensi setelah reload. | [Shell](phase-2-6/final/shell/measurements.json) |

`lucide-react@1.86.0` adalah satu-satunya dependensi baru. Metadata paket menyatakan peer React `^16.5.1 || ^17.0.0 || ^18.0.0 || ^19.0.0`; `npm ls` mengonfirmasi React dan ReactDOM tetap `16.14.0`. [Lockfile](../../frontend/package-lock.json) mengunci versi dan integritas tarball; [notis lisensi](../../frontend/public/LUCIDE-LICENSE.txt) berasal dari paket. Di 2.6A dua request startup independen (`/users/22` dan `/whatsapp`) bertukar urutan; rangkaian akhir Inbox cocok penuh. Maintenance tidak memakai pengecualian urutan tersebut.

## Maintenance: sama persis dengan Phase 1.6 dan Phase 2

[Hasil akhir](phase-2-6/final/maintenance.json) sama dengan [Phase 1.6](phase-1-6/maintenance.json) dan [Phase 2](phase-2/maintenance.json) setelah mengabaikan **hanya** field informasional `browser`. Jam fixture `13:00 UTC`, ambang 1 jam, cutoff `2025-01-15T12:00:00.000Z`. Hanya **101 dan 104** pada cutoff−1 ms ditutup; **102, 103, 105, 106** pada cutoff atau +1 ms dipertahankan. Urutan tetap unread → daftar Open → daftar Pending → tutup 101 (`userId:21`) → tutup 104 (`userId:null`) → baca 102. Query, status, payload dan hasil cocok; REST dan socket layout-only sama-sama `[]`.

## Ukuran entry

Byte aktual dari JS/CSS yang dirujuk `index.html`; gzip dihitung dengan default Node `zlib.gzipSync`, bukan estimasi Vite.

| Entry (byte) | [Preflight](phase-2-6/baseline/bundle.json) | [2.6A](phase-2-6/checkpoint-a/bundle.json) | [Akhir 2.6B](phase-2-6/final/bundle.json) | Delta akhir vs preflight |
| --- | ---: | ---: | ---: | ---: |
| JS minified | 2.265.763 | 2.262.616 | 2.265.944 | +181 |
| JS gzip | 574.315 | 573.717 | 574.470 | +155 |
| CSS minified | 14.821 | 14.821 | 14.821 | 0 |
| CSS gzip | 3.089 | 3.089 | 3.089 | 0 |

## Reproduksi

Gunakan direktori absolut kosong untuk `$build` dan `$out`; jangan arahkan ke bukti yang tersimpan. Browser Chromium lokal dapat dipilih dengan `PARITY_BROWSER`.

```sh
(cd frontend && npm test -- --reporter=verbose && npm run build -- --outDir "$build" --bypass-lock)
ref=docs/redesign/phase-2
node frontend/parity/run.mjs "$build" "$out/parity" "$ref/parity/browser-parity.json"
node frontend/parity/refinement.mjs "$build" "$out/refinement"
node frontend/parity/inbox.mjs "$build" "$out/inbox" "$ref/before/measurements.json"
node frontend/parity/maintenance.mjs "$build" "$out/maintenance.json" --lawet-shell
node frontend/parity/lawet-shell.mjs "$build" "$out/shell"
node frontend/parity/compare-phase2.mjs "$ref" "$out" --lawet-shell
```

**Batas bukti:** pengujian browser ini tidak memvalidasi backend, WhatsApp aktif, transfer media nyata, notifikasi OS, perangkat fisik, atau teknologi bantu. Sesi fixture memakai UI English; tidak ada klaim cakupan semua locale atau konformitas WCAG.
