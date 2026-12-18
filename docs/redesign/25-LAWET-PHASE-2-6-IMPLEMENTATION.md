# 25: Lawet Kebumen: Implementasi Phase 2.6

[Referensi visual Phase 2.5B](24-LAWET-FUNCTIONAL-COVERAGE.md) · [Validasi](26-LAWET-PHASE-2-6-VALIDATION.md) · [Review visual](27-LAWET-PHASE-2-6-VISUAL-REVIEW.md)

## 2.6A: Fondasi

- Lawet Kebumen, nama pendek Lawet, dan tagline **Ruang komunikasi pelayanan masyarakat** dipakai pada permukaan merek. Sapuan tetap tanda sementara; sumber SVG dapat diganti dan ikon statis mengikuti bentuk yang sama. Atribusi upstream dipertahankan; [lisensi Lucide](../../frontend/public/LUCIDE-LICENSE.txt) disertakan.
- Palet V2 terang dan grafit gelap masuk ke tema MUI yang sudah ada. Preferensi `darkMode`, font sistem, fokus terlihat, dan reduced motion tetap berlaku. Line-height V2 dibatasi agar tidak menggeser transkrip yang belum dimigrasikan.
- `lucide-react@1.86.0` dipin tanpa mengganti React/ReactDOM 16.14.0, MUI 4/JSS, atau Vite. Impor bernama untuk ikon yang dimigrasikan; ikon MUI di luar cakupan dan tanda WhatsApp yang mewakili penyedia tetap.

## 2.6B: Shell dan Inbox

- Sidebar desktop punya mode label 192 px dan rail 60 px. Toggle mengubah presentasi, bukan mengganti link atau pemilik state. Menu ponsel tetap modal dengan Escape dan pengembalian fokus. Rute, locale, hak akses per role, dan penanda gangguan koneksi tetap berasal dari aplikasi.
- Inbox desktop 324 px, dengan tab tampilan dan subtab Open/Pending tetap terpisah. Filter unit mempertahankan identitas elemen; admin **Show all** tetap hanya memengaruhi Open. Baris memakai metadata, unread, avatar, status, dan assignee dari tiket sebenarnya, bukan data prototipe.
- Tema, notifikasi, dan akun tetap di toolbar. Profil dan Logout tetap tindakan lama. Notifikasi tidak memakai filter Inbox; tidak ada fetch baru untuk meniru demo.
- Lebar breakpoint satu panel tetap 767/768 px; inspector inline mulai 1440 px. Ini mempertahankan perilaku produksi, bukan breakpoint prototipe.

## Berkas aplikasi

| Berkas (relatif ke `frontend/`) | Perubahan |
| --- | --- |
| `index.html`, `public/manifest.json`, `public/sapuan.svg`, `public/{favicon.ico,favicon-16x16.png,favicon-32x32.png,mstile-150x150.png,android-chrome-192x192.png,apple-touch-icon.png}` | Judul, nama manifest, dan tanda Lawet; SVG adalah sumber tanda yang dapat diganti. |
| `package.json`, `package-lock.json`, `public/LUCIDE-LICENSE.txt`, `src/theme.js` | Pin Lucide, notis lisensi, token V2, dan toast galat khusus Inbox. |
| `src/pages/{Login,Signup}/index.jsx` | Identitas aplikasi dan glyph visibilitas kata sandi. |
| `src/layout/{index,MainListItems}.jsx`, `src/translate/languages/{en,es,pt}.js` | Lebar sidebar, kontrol berlabel, dan ikon; rute, role, profil, notifikasi, serta fokus modal tetap memakai pemilik lama. |
| `src/pages/Tickets/index.jsx`, `src/components/{TicketsManager,TicketsQueueSelect,TicketListItem,NotificationsPopOver}/index.jsx` | Lebar Inbox, hierarki tab, filter, baris, dan glyph lonceng. |

`TicketsList` dan `useTickets` tidak berubah. Open/Pending tetap terpasang bersama, Selesai/Cari punya daftar sendiri, dan filter unit tetap di luar panel tab. `NotificationsPopOver` tetap memiliki fetch unread. Driver validasi baru memeriksa identitas DOM dan trafik saat layout berubah; tidak ada fixture di source aplikasi.

## Batas pekerjaan

Tidak mengubah backend, database, API, event Socket.IO, kontrak autentikasi, atau identitas paket/layanan. Header percakapan, transkrip dan scroll, aksi pesan/status kirim, composer, Sign, emoji, audio, balasan cepat, lampiran dan retensi draf gagal kirim belum dimigrasikan. Tidak ada deploy atau pengujian terhadap layanan produksi.
