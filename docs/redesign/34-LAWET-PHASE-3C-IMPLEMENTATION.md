# 34: Lawet Kebumen, Implementasi Phase 3C

[Validasi](35-LAWET-PHASE-3C-RELIABILITY-VALIDATION.md) · [Bukti](36-LAWET-PHASE-3C-REGRESSION-EVIDENCE.md)

Baseline adalah worktree Phase 3B yang disetujui, bukan `HEAD`. [Status awal](phase-3c/before-validation/preflight-status.txt) mencatat 45 file termodifikasi dan tujuh entri belum terlacak. Perubahan tersebut dipertahankan. Tidak ada perubahan backend, database, dependensi, layanan produksi, atau kontrak REST. Composer, reducer transkrip, dan pemilik scroll `#messagesList` tetap tunggal.

| Sumber | Akar masalah dan koreksi |
| --- | --- |
| `frontend/src/components/MessageInput/index.jsx` | Hasil gagal menghapus isi yang dicoba. Hasil lama juga bisa membuka kunci composer yang salah atau menghapus kutipan yang baru dipilih. Satu kunci sinkron dipakai oleh aksi teks, lampiran, dan suara; hanya aksi yang masih berlaku pada kunjungan yang boleh mengubah draf, fokus, atau notifikasi. Sukses menghapus teks dan kutipan yang benar-benar dikirim, bukan pilihan kutipan yang lebih baru. |
| `frontend/src/components/Ticket/index.jsx` | Metadata Open dari rute lama dapat membuat composer tiket berikutnya aktif. Izin kirim menunggu GET kunjungan aktif; pembaruan status yang diterima selama GET tidak ditimpa snapshot lama. |
| `frontend/src/components/MessageInput/index.jsx` | Tahap izin mic yang tertunda bisa memulai rekaman setelah pindah atau setelah tiket ditutup. Stream lama dihentikan; kirim audio memeriksa status lagi setelah encoding. Setelah gagal, file lampiran dan MP3 siap-kirim tetap tersedia tanpa merekam ulang atau mencoba kirim otomatis. |
| `frontend/src/components/MessagesList/index.jsx` | Koreksi scroll berbasis tinggi daftar tidak tahu baris mana yang sedang dibaca. Tepat sebelum prepend, ambil gelembung yang berpotongan dengan viewport; setelah commit, pulihkan offset node yang sama. Abaikan hasil dari kunjungan lama, termasuk saat kembali ke ID yang sama. Halaman gagal tidak memajukan nomor. Update socket saat GET tertahan menang atas snapshot halaman. |
| `frontend/src/components/MessageInput/index.jsx` | Transisi warna MUI mencampur warna dua tema pada Sign ON; permukaan menu memakai animasi opacity dan skala. Sign tidak lagi menganimasikan warna teks/latar. Hanya menu composer yang dibuka tanpa transisi visual. Status ON/OFF, keyboard, dan pemulihan fokus dipertahankan. |
| `frontend/src/translate/languages/{en,es,pt}.js` | Menambah pesan hasil kirim tak pasti dan status rekaman siap atau terlalu pendek pada locale yang ada. |
| `frontend/parity/` | Driver `reliability-{submit,scroll,visual}.mjs` menahan respons dan mengendalikan urutan socket, izin mic, atau frame. `fixture.mjs` menyediakan event socket sintetis. Mode opsional `--lawet-reliability` pada `run.mjs`/`compare-phase2.mjs` dan `--reliability` pada `composer.mjs` tidak mengganti hasil acuan historis. |

## Perilaku operator

- **HTTP 2xx:** composer menerima sukses REST. Ini bukan bukti pesan tersimpan atau diterima oleh tujuan. Editor memang nonaktif selama kirim; tidak ada skenario mengetik draf baru yang didukung saat POST tertahan. Kutipan masih bisa dipilih dari transkrip; pilihan baru tidak terhapus oleh sukses lama.
- **Penolakan terkonfirmasi (fixture HTTP 413):** notifikasi error biasa, draf teks persis termasuk spasi, kutipan, dan konteks tiket tetap. Kontrak kirim tetap memangkas teks dan hanya memberi awalan tanda tangan saat Sign ON. Lampiran dan suara tetap memakai multipart tanpa kutipan, dengan urutan field dan nama MP3 epoch-ms yang sama.
- **Tidak pasti:** timeout, koneksi gagal, HTTP 408/5xx, dan `ERR_SENDING_WAPP_MSG`. Backend bisa sudah meneruskan pesan sebelum gagal memperbarui tiket atau membersihkan file; batch lampiran bisa berhasil sebagian. Draf tetap ada dan operator diminta memeriksa percakapan sebelum mengirim ulang. Tidak ada retry pengiriman baru; replay autentikasi bawaan tetap terpisah.
- **Batas draf:** hanya selama kunjungan composer, tanpa penyimpanan baru atau pemulihan lintas tiket. Stream aktif, izin ditolak, encoding gagal, dan MP3 di bawah 10.000 byte bukan draf siap-kirim. Payload audio bukan verifikasi pemutaran WhatsApp.
- **Follow latest:** muatan awal dan pesan keluar baru mengikuti dasar. Pesan masuk mengikuti dasar bila jarak sebelum insert ≤50 CSS px. Di riwayat, pesan masuk tidak menarik viewport ke bawah. Read receipt tetap berlaku pada baris kunjungan aktif, termasuk pesan socket setelah halaman awal gagal. Baris lama tidak lagi memicu read pada tiket baru.
- **Keyboard:** Enter pada draf kosong tetap menambah baris tanpa POST, seperti Phase 3B. Shift+Enter tetap menambah baris pada draf yang berisi teks.

Paginasi offset tidak menjamin tidak ada celah bila data server berubah di antara halaman. Pengiriman ulang eksplisit masih bisa menduplikasi pesan, khususnya saat hasil tak pasti atau batch berhasil sebagian. Phase 4 belum dimulai; produksi tetap diblokir.
