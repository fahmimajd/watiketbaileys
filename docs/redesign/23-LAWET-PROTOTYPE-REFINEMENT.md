# 23: Lawet — Penyempurnaan prototipe Phase 2.5B

[Prototipe lokal](phase-2-5/prototype/index.html) · [Inventaris sumber](22-LAWET-FUNCTIONAL-INVENTORY.md) · [Hasil dan bukti](24-LAWET-FUNCTIONAL-COVERAGE.md)

## Keputusan interaksi

- **Header:** Selesaikan menjadi aksi primer; Kembalikan dan Alihkan tetap tombol netral langsung bila panel cukup lebar. Hapus ada di Opsi lainnya, khusus admin. Panel yang sempit menampilkan tombol **Aksi** untuk kontrol sekunder; Detail kontak dan aksi primer tetap langsung. Pending hanya menampilkan Ambil, Selesai hanya Buka kembali, di luar Detail kontak.
- **Thread dan Inbox:** batas 1.000 px dipilih di tengah rentang 900–1.100 px untuk transkrip dan composer; gelembung tetap dibatasi 590 px. Inbox mempertahankan baris padat dan tiga baris informasi; pilih unit secara jamak, baca status dari teks dan angka, bukan warna saja. Tata letak satu panel berlaku sampai 859 px; inspector menjadi panel inline mulai 1.480 px. Garis, palet dan gaya ikon mengikuti [V2](19-LAWET-DESIGN-SYSTEM-V2.md); nilai 760 px pada V2 adalah baseline sebelum percobaan ini. Sapuan tetap kandidat sementara.
- **Composer:** label Sign ON/OFF menyatakan efek pada teks. Emoji menambahkan karakter; pilihan `/jam` dan `/berkas` mengganti seluruh draf dengan nama kontak. Lampiran memakai nama berkas, bukan byte; teks, berkas, dan audio tidak digabung menjadi satu pesan. Untuk review, berkas yang berhasil dikirim tidak menghapus draf teks/kutipan; kegagalan mempertahankan input untuk coba lagi. Timer audio memakai ambang contoh 1,5 detik, bukan pemeriksaan besar blob.
- **Riwayat:** opsi pesan tetap memiliki slot yang sama saat hover, fokus, atau dihapus. Kutip, hapus pesan keluar dan retry media admin mengikuti scope fixture; tidak ada Forward. Preview dokumen hanya menunjukkan nama; ilustrasi gambar, tombol putar/jeda, kartu lokasi dan kontak menilai affordance, bukan pemutaran/unduh/peta nyata.
- **Shell:** role dan status adalah fixture URL, bukan identitas atau otorisasi. Notifikasi simulasi memuat unread milik petugas dan pending dari unit keanggotaannya (Dina berada di semua unit fixture), bukan hanya unit yang sedang dipilih di Inbox. Panel akun mengubah nama tampilan dan membuka layar login demo, tanpa kredensial asli. Panel non-workspace bukan implementasi administrasi. Perubahan data hilang saat reload, kecuali preferensi Sign pada origin yang sama.

## Menjalankan

Dari akar repo, dengan Python dan browser Chromium yang sudah tersedia:

```sh
python -m http.server 4173 --bind 127.0.0.1 --directory docs/redesign/phase-2-5/prototype
```

Buka <http://127.0.0.1:4173/>. Gunakan nomor contoh berawalan `000`; jangan gunakan data akun atau berkas asli. Parameter dapat digabung dengan `&`.

| Parameter | Fixture |
| --- | --- |
| `theme=dark`, `nav=collapsed`, `view=conversation` atau `view=login` | Tema, rail, thread ponsel atau layar masuk demo. |
| `ticket=116` / `ticket=118` | Header Pending / Selesai tanpa menjadikan baris pending dapat dipilih. |
| `ticketAction=error` / `send=error` | Percobaan perubahan status/pengalihan atau pengiriman pertama gagal; ulangi tindakan yang sama. |
| `role=operator` / `connection=offline` | Scope petugas dan peringatan koneksi lokal. |
| `sign=on` / `sign=off` | Nilai awal eksplisit untuk fixture; toggle menyimpan preferensi pada origin tersebut. |
| `scenario=media` | Gambar gagal, outgoing dengan variasi ack, video, audio, lokasi dan kontak contoh. |
| `state=empty` / `state=loading` / `state=error` | Daftar kosong, memuat, atau gagal dengan tombol Muat ulang. |

Driver bukti memakai browser dan server loopback sendiri, bukan server Python di atas:

```sh
node docs/redesign/phase-2-5/prototype/review.mjs
```

`PARITY_BROWSER` dapat menunjuk instalasi Chromium yang ada. Driver menulis PNG asli dan `measurements.json` ke `phase-2-5b/`; tidak menulis ke bukti sebelumnya. CSP `connect-src 'none'; form-action 'none'` tetap berlaku; halaman tidak membuat koneksi ke layanan produksi.
