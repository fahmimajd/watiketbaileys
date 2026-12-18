# 36: Lawet Kebumen, Bukti regresi Phase 3C

[Implementasi](34-LAWET-PHASE-3C-IMPLEMENTATION.md) · [Validasi dan pengukuran](35-LAWET-PHASE-3C-RELIABILITY-VALIDATION.md)

## Proteksi historis

| Pemeriksaan | Phase 3B disetujui | Phase 3C |
| --- | --- | --- |
| Vitest dan build produksi | [3/3, build lulus](phase-3c/before-validation/frontend-checks.txt) | [3/3, build lulus](phase-3c/after-validation/frontend-checks.txt) |
| Maintenance, skenario browser pertama | [Laporan](phase-3c/before-validation/maintenance.json) | [Laporan](phase-3c/after-validation/maintenance.json) · [cocok dengan lima acuan](phase-3c/after-validation/maintenance-comparison.txt) |
| Histori | [12/12; 122 REST, 101 socket](phase-3c/before-validation/parity/browser-parity.json) | [12/12; 118 REST, 101 socket](phase-3c/after-validation/parity/browser-parity.json) · [pembanding](phase-3c/after-validation/comparison.json) |
| Focused browser | [14/14](phase-3c/before-validation/refinement/measurements.json) | [14/14](phase-3c/after-validation/refinement/measurements.json) |
| Shell; Inbox | [Shell](phase-3c/before-validation/shell/measurements.json) · [Inbox](phase-3c/before-validation/inbox/measurements.json) | [Shell, 17 PNG](phase-3c/after-validation/shell/measurements.json) · [Inbox, 15 PNG](phase-3c/after-validation/inbox/measurements.json) |
| Conversation; Composer | [Conversation](phase-3c/before-validation/conversation/measurements.json) · [Composer](phase-3c/before-validation/composer/composer.json) | [Conversation, 19 PNG dilaporkan](phase-3c/after-validation/conversation/measurements.json) · [Composer, operator/admin](phase-3c/after-validation/composer/composer.json) |

Maintenance cocok persis dengan Phase 1.6, 2, 2.6, 3A, dan 3B setelah hanya `browser` tingkat atas dikeluarkan. Waktu fixture `13:00:00.000Z`, ambang `12:00:00.000Z`: hanya 101 dan 104, masing-masing 1 ms lebih tua, ditutup. 102/103/105/106 tidak berubah. Enam REST berurutan: GET tiket unread, GET open, GET pending, PUT 101 dengan `userId:21`, PUT 104 dengan `userId:null`, GET 102. Semua 200; `layoutOnly.rest`, `layoutOnly.socket`, dan `unexpected` kosong.

Selisih historis yang disengaja: `failedDraftRetained` berubah `false → true` pada “older transcript and failed then successful send”; driver membatalkan kutipan yang dipertahankan sebelum mengirim ulang teks kontrol tanpa kutipan. Empat `POST /messages/:id/read` 200 sebelum GET halaman 1 tidak lagi terjadi:

| Journey | Read prematur yang hilang |
| --- | --- |
| `current and off-thread incoming, outgoing suppression and read cleanup` | 102 |
| `open, pending and resolved tabs; ticket switching and cleanup` | 101, 102 |
| `staged attachment, rapid switches and ticket lifecycle` | 102 |

Mode historis lama dan acuan tidak diubah. Mode `--lawet-reliability` hanya mengakui empat penghapusan spesifik tersebut dan satu hasil draf di atas, selain perbandingan piksel yang sudah digunakan untuk Phase 3A. Multiset REST lain per journey, urutan REST yang saling bergantung, event socket dan siklus koneksi tetap cocok. JSON mentah tetap memuat perbedaan. [Run awal](phase-3c/after-validation/initial-journey-boundary-failure.log) gagal karena GET startup tercatat di journey layout. Driver sekarang menunggu GET startup yang tepat sebelum menutup journey deep link; tidak ada filtering atau perubahan comparator untuk menyembunyikannya. Run ulang historis memakai build yang sama, setelah maintenance sudah lulus.

[Pembanding Composer](phase-3c/after-validation/composer/comparison.json) terpisah dari 122 → 118: operator 40 → 39 REST, admin 37 → 36. Masing-masing kehilangan satu read 104 sebelum GET halaman 1, tetapi mempertahankan read sesudahnya; socket identik. Payload teks, `quickQueries`, Sign default, `composer-fixture.txt` (24 byte), dan `1736946000000.mp3` (23.040 byte, `audio/mp3`, frame sync) sama. Enter kosong operator tetap `\n` tanpa POST, dan IME sintetis menghasilkan payload yang sama. Gagal kirim tidak lagi mengosongkan draf. Panggilan mic fixture operator 5 → 3; izin/keadaan yang belum siap tidak memulai rekaman kedua.

## PNG asli dan jurnal

| Bukti | Phase 3B | Phase 3C |
| --- | --- | --- |
| 1366×768, draf berkutip → 413 → sukses kontrol | [Draf](phase-3c/before/submission/quoted-before.png) · [413](phase-3c/before/submission/quoted-rejected.png) · [Sukses](phase-3c/before/submission/send-success.png) | [Draf](phase-3c/after/submission/quoted-before.png) · [413](phase-3c/after/submission/quoted-rejected.png) · [Sukses](phase-3c/after/submission/send-success.png) |
| 1366×768, anchor ketika socket dan halaman 3 tertahan | [Sebelum](phase-3c/before/scroll/prepend-3-reader-moved.png) · [Socket](phase-3c/before/scroll/prepend-3-incoming-before-response.png) · [Prepend](phase-3c/before/scroll/prepend-3-after.png) | [Sebelum](phase-3c/after/scroll/prepend-3-reader-moved.png) · [Socket](phase-3c/after/scroll/prepend-3-incoming-before-response.png) · [Prepend](phase-3c/after/scroll/prepend-3-after.png) |
| 1366×768, prepend saat media tertahan | [Sebelum](phase-3c/before/scroll/prepend-2-waiting.png) · [Prepend](phase-3c/before/scroll/prepend-2-after.png) · [Media](phase-3c/before/scroll/prepend-2-media-released.png) | [Sebelum](phase-3c/after/scroll/prepend-2-waiting.png) · [Prepend](phase-3c/after/scroll/prepend-2-after.png) · [Media](phase-3c/after/scroll/prepend-2-media-released.png) |
| Sign ON, terang → gelap | [Transisi](phase-3c/before/visual/sign-on-light-to-dark-opening.png) · [Stabil](phase-3c/before/visual/sign-on-light-to-dark-settled.png) | [Transisi](phase-3c/after/visual/sign-on-light-to-dark-opening.png) · [Stabil](phase-3c/after/visual/sign-on-light-to-dark-settled.png) |
| Sign ON, gelap → terang | [Transisi](phase-3c/before/visual/sign-on-dark-to-light-opening.png) · [Stabil](phase-3c/before/visual/sign-on-dark-to-light-settled.png) | [Transisi](phase-3c/after/visual/sign-on-dark-to-light-opening.png) · [Stabil](phase-3c/after/visual/sign-on-dark-to-light-settled.png) |
| Sign OFF, stabil | [Gelap](phase-3c/before/visual/sign-off-light-to-dark-settled.png) · [Terang](phase-3c/before/visual/sign-off-dark-to-light-settled.png) | [Gelap](phase-3c/after/visual/sign-off-light-to-dark-settled.png) · [Terang](phase-3c/after/visual/sign-off-dark-to-light-settled.png) |
| Menu 320×720, terang, tiket terbuka | [Mulai](phase-3c/before/visual/menu-320-light-open-ticket-opening.png) · [Stabil](phase-3c/before/visual/menu-320-light-open-ticket-settled.png) | [Mulai](phase-3c/after/visual/menu-320-light-open-ticket-opening.png) · [Stabil](phase-3c/after/visual/menu-320-light-open-ticket-settled.png) |
| Menu 390×844, gelap, tiket tertutup | [Mulai](phase-3c/before/visual/menu-390-dark-closed-ticket-opening.png) · [Stabil](phase-3c/before/visual/menu-390-dark-closed-ticket-settled.png) | [Mulai](phase-3c/after/visual/menu-390-dark-closed-ticket-opening.png) · [Stabil](phase-3c/after/visual/menu-390-dark-closed-ticket-settled.png) |

JSON di [laporan 35](35-LAWET-PHASE-3C-RELIABILITY-VALIDATION.md) memuat seluruh matriks frame dan jurnal berurutan. Ke-366 PNG cocok byte per byte dengan keluaran browser; tidak ada potongan atau anotasi. Fixture hanya memakai loopback dan data sintetis; permintaan non-fixture pada uji isolasi sengaja ditolak. Login dan autentikasi dilaporkan sebagai data yang disamarkan. Respons 400/413/500 dan timeout yang direncanakan bukan error harness. [Sidik build kandidat review](phase-3c/before-validation/review-candidate-build.json) memisahkan kegagalan kandidat perantara dari bukti Phase 3B.

## Bundle produksi

| Entri | Phase 3B byte | Phase 3C byte | Selisih |
| --- | ---: | ---: | ---: |
| JS mentah | 2.267.308 | 2.269.927 | +2.619 |
| JS gzip | 575.422 | 576.402 | +980 |
| CSS mentah | 14.821 | 14.821 | 0 |
| CSS gzip | 3.089 | 3.089 | 0 |

[Manifest](phase-3c/bundle.json): aset entri dari `index.html`, `node:zlib.gzipSync` default, dan SHA-256. Peringatan ukuran chunk >500 kB juga ada pada baseline. React/ReactDOM 16.14.0, MUI 4.12.4 dan Lucide 1.86.0 tetap.

## Cara ulang

Jalankan dari root repo, dengan browser lokal yang didukung `frontend/parity/browser.mjs`. Simpan build baseline dari worktree Phase 3B yang disetujui, bukan `HEAD`. Jalankan langkah build dan gate berikut pada **tiap build baru**, sebelum browser suite lain. Bila gate gagal, simpan build/laporannya dan berhenti.

```bash
set -e
export PARITY_MOTION=no-preference
out="$PWD/.phase-3c-check"  # pilih direktori baru di luar frontend
mkdir "$out"
build="$out/build"
(cd frontend; npm test -- --reporter=verbose; npm run build -- --outDir "$build" --bypass-lock)
node frontend/parity/maintenance.mjs "$build" "$out/maintenance.json" --lawet-shell
node - "$out/maintenance.json" <<'NODE'
const fs = require('node:fs'), assert = require('node:assert/strict');
const read = file => { const { browser, ...report } = JSON.parse(fs.readFileSync(file)); return report; };
const actual = read(process.argv[2]);
assert.equal(actual.status, 'pass');
for (const path of ['phase-1-6/maintenance.json', 'phase-2/maintenance.json',
  'phase-2-6/final/maintenance.json', 'phase-3a/validation/maintenance.json',
  'phase-3b/validation/maintenance.json']) assert.deepEqual(actual, read('docs/redesign/' + path), path);
NODE
```

Lalu, dengan variabel yang sama, jalankan perintah kandidat berikut. Untuk reproduksi kegagalan baseline, pakai driver `reliability-*` yang sama pada build Phase 3B yang sudah lulus gate; jalankan satu per satu karena ketiganya harus menghasilkan laporan dan status nonnol. Jangan ubah fixture atau jalankan ulang gate pada build yang sama.

```bash
node frontend/parity/reliability-submit.mjs "$build" "$out/submission"
node frontend/parity/reliability-scroll.mjs "$build" "$out/scroll"
node frontend/parity/reliability-visual.mjs "$build" "$out/visual"
node frontend/parity/run.mjs "$build" "$out/parity" docs/redesign/phase-2/parity/browser-parity.json --lawet-reliability
node frontend/parity/refinement.mjs "$build" "$out/refinement"
node frontend/parity/compare-phase2.mjs docs/redesign/phase-2 "$out" --lawet-reliability
node frontend/parity/lawet-shell.mjs "$build" "$out/shell"
node frontend/parity/inbox.mjs "$build" "$out/inbox"
node frontend/parity/conversation.mjs "$build" "$out/conversation" docs/redesign/phase-3a/fixtures after
node frontend/parity/composer.mjs "$build" "$out/composer" after --reliability
```

## Keputusan

**GO untuk Phase 4 setelah persetujuan manusia; NO-GO untuk deployment produksi.** Phase 4 belum dimulai. Pengujian tidak membuktikan exactly-once, persistensi backend, atau penerimaan pesan di perangkat tujuan. Kirim ulang setelah hasil tak pasti dan batch berhasil sebagian masih bisa menduplikasi pesan. Paginasi offset masih bisa melewatkan baris bila urutan server berubah. Draf tidak bertahan setelah kunjungan berakhir. Pengujian memakai browser desktop dengan viewport emulasi, tanpa perangkat fisik, teknologi asistif, atau klaim konformitas WCAG.
