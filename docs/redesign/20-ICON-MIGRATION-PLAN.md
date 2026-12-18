# 20: Rencana migrasi ikon Lawet

**Usulan setelah persetujuan:** pin `lucide-react@1.86.0` dan mulai dari shell, Inbox dan Login. Jangan menambah paket ke produksi pada Phase 2.5. Prototipe memakai [sprite SVG lokal](phase-2-5/prototype/icons.svg), bukan React atau MUI.

## Inventaris saat ini

`frontend/package.json` memakai Material UI v4 (`@material-ui/core`, `@material-ui/icons`, `@material-ui/lab`). Audit `frontend/src` menemukan **47 ekspor MUI unik** di **21 berkas**: 40 binding subpath (32 unik) dan 28 binding dalam sembilan impor barrel (19 unik). `MoreVert`, `Edit`, `CheckCircle`, `DeleteOutline` dipakai melalui kedua pola; `QuickAnswers` memiliki kedua jenis impor. Tidak ditemukan SVG ikon inline buatan aplikasi, font ikon, atau `SvgIcon` khusus. Angka ini tidak mencakup ikon bawaan MUI, diagram, emoji, kontrol media asli, gambar kontak, QR, atau gambar kanal.

| Area | Berkas di `frontend/src` | Pemetaan awal |
| --- | --- | --- |
| P0 · Navigasi | `layout/MainListItems.jsx` | `DashboardOutlined` → `LayoutDashboard`; `SyncAlt` → `Unplug`; `WhatsApp` di `/tickets` → `Inbox`; `ContactPhoneOutlined` → `ContactRound`; `QuestionAnswerOutlined` → `MessagesSquare`; `PeopleAltOutlined` → `Users`; `AccountTreeOutlined` → `ListTree`; `SettingsOutlined` → `Settings`; `Menu` → `Menu`, `Close` → `X`. |
| P0 · Toolbar, notifikasi, Inbox | `layout/index.jsx`, `components/{NotificationsPopOver,TicketsManager}/index.jsx` | `Brightness4` → `Moon`; `AccountCircle` → `CircleUserRound`; `Chat` → `MessageSquare`; `Add` → `Plus`; `Search` → `Search`. Badge tetap dimiliki kontrol, bukan glyph. |
| P0 · Masuk | `pages/{Login,Signup}/index.jsx`, `components/UserModal/index.jsx` | `Visibility`/`VisibilityOff` → `Eye`/`EyeOff`. Gembok avatar Login diganti tanda Lawet hanya setelah dipilih; `Lock` bila tetap dibutuhkan sebagai ikon generik. |
| P1 · Header dan kontak | `components/{TicketHeader,TicketInfo,ContactDrawer,TicketActionButtons}/index.jsx` | `ArrowBack` → `ArrowLeft`; chevron → `ChevronRight`; `MoreVert` → `EllipsisVertical`; `Close` → `X`; `Replay` → `RotateCcw` (buka kembali) / `Undo2` (kembali ke antrean). `PanelRight` adalah alternatif prototipe, bukan tombol tambahan yang diwajibkan. |
| P1 · Riwayat dan composer | `components/{MessagesList,MessageInput}/index.jsx` | `AccessTime` → `Clock`; `Done`/`DoneAll` → `Check`/`CheckCheck`; `GetApp` → `Download`; `ExpandMore` → `ChevronDown`; `Block` → `Ban`; `AttachFile` → `Paperclip`; `Mood` → `Smile`; `Mic` → `Mic`; `Send` → `Send`; `Clear` → `X`; `Cancel`/`HighlightOff` → `CircleX`; `CheckCircleOutline` → `CircleCheck`. |
| P2 · Tabel dan dialog | `pages/{Contacts,Users,QuickAnswers,Queues,Connections,Dashboard}/index.jsx`, `components/{ContactModal,QueueModal}/index.jsx` | `Edit` → `SquarePen`; `DeleteOutline` → `Trash2`; `Colorize` → `Pipette`; `CropFree` → `QrCode` untuk status, bukan QR aktual; `SignalCellularConnectedNoInternet0Bar` / `SignalCellularConnectedNoInternet2Bar` / `SignalCellular4Bar` → `SignalZero` / `SignalMedium` / `Signal`; `CheckCircle` → `CircleCheck`; `PeopleAlt` → `Users`; `HourglassEmpty` → `Hourglass`; `Person` → `UserRound`. |

Pertahankan **mark WhatsApp** pada aksi Kontak yang benar-benar membuat tiket kanal WhatsApp; jangan gunakan tanda Lawet atau ikon umum sebagai penggantinya. Pertahankan label kanal, QR yang dapat dipindai, peringatan `!` koneksi, placeholder avatar, spinner dan indikator unread. Akui perbedaan ack `0` jam, `1` satu cek, `2` dua cek, `3/4` dua cek berwarna; jangan hilangkan semantiknya saat mengganti bentuk. Teks pembaca layar untuk ack dan nama aksesibel yang saat ini hilang pada beberapa tombol tabel perlu persetujuan sebagai perbaikan tersendiri.

## React 16, lisensi dan ukuran

- [Metadata rilis](https://registry.npmjs.org/lucide-react/1.86.0) mendeklarasikan peer React `^16.5.1 || ^17.0.0 || ^18.0.0 || ^19.0.0`; React 16.14.0 tercakup. Ekspor ESM, `sideEffects: false`. Ukuran unpacked 37.201.019 byte **bukan** byte yang dikirim ke browser.
- [Tarball pin](https://registry.npmjs.org/lucide-react/-/lucide-react-1.86.0.tgz) dibongkar di direktori sementara, tidak dipasang ke aplikasi. React/ReactDOM **16.14.0** dari instalasi yang sudah ada berhasil merender 33 ekspor ke SVG dengan `renderToStaticMarkup`, ukuran 18/16, `stroke-width="1.75"` dan `aria-hidden="true"`. Ini bukan ujian mount/hidrasi aplikasi.
- Vite **8.4.1** yang sudah ada membundel entri ESM terminifikasi di direktori sementara, dengan React eksternal; setiap glyph dipakai. Pengukuran mencakup chunk JS saja, tanpa sourcemap, dengan gzip/Brotli Node.

| Entri scratch | Raw (B) | Gzip (B) | Brotli (B) |
| --- | ---: | ---: | ---: |
| Kontrol tanpa ikon | 155 | 159 | 133 |
| Delapan ikon navigasi | 8.806 | 3.057 | 2.735 |
| 33 ekspor | 16.265 | 4.687 | 4.019 |

Selisih gzip terhadap kontrol: **2.898 B** untuk navigasi, **4.528 B** untuk 33. Bukan delta produksi: chunk, minifier, ekspor, duplikasi dan sisa MUI dapat berbeda. Ukur ulang aplikasi setelah batch pertama disetujui. Jangan menjumlahkan ukuran paket registry atau asumsi penghematan MUI.

Salin [notis ISC dan MIT Feather](phase-2-5/prototype/LUCIDE-LICENSE.txt) dari rilis persis dan pertahankan [MIT proyek](../../LICENSE). Gunakan named import statis sesuai [panduan Lucide React](https://lucide.dev/guide/packages/lucide-react); hindari `import *`, registry semua ikon dan lookup dinamis. Ukuran, stroke dan warna diwariskan lewat prop SVG Lucide, bukan prop `MuiSvgIcon`; verifikasi target kontrol dan nama aksesibel terpisah. Biarkan ikon internal Select/Checkbox/Autocomplete dan dependensi MUI tetap ada sampai semua konsumen yang dibutuhkan dipetakan.

## Batas perubahan

Urutkan batch P0 → P1 → P2. Pertahankan route, `Can`, label, `aria-current`, warning, tooltip, fokus modal dan perilaku klik. Periksa tema, mode collapsed, zoom, tanda status, dan penggunaan keyboard tiap batch. Jangan gabungkan migrasi ikon dengan upgrade React/MUI, perubahan akses, atau restrukturisasi request. Gate akhir tercatat di [review prototipe](21-LAWET-PROTOTYPE-REVIEW.md).
