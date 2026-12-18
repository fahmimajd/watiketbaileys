# Watiket

Platform tiket berbasis WhatsApp yang membantu tim layanan mengelola percakapan pelanggan dalam satu tempat. Proyek ini merupakan penerus Whaticket dengan backend yang telah dimigrasikan ke [`@whiskeysockets/baileys`](https://github.com/WhiskeySockets/Baileys) sehingga tidak lagi membutuhkan Chromium/puppeteer.

## Pembaruan Terbaru
- Integrasi resmi dengan Baileys multi-device (lebih ringan, tanpa browser headless).
- Struktur penyimpanan sesi baru (`.baileys-*`) dan dukungan variabel `BAILEYS_AUTH_DIR`.
- Skrip pengembangan: `npm run dev` (hot reload) dan `npm run build && npm start` untuk mode produksi.
- Penyesuaian env frontend: `REACT_APP_BACKEND_URL` dan `REACT_APP_HOURS_CLOSE_TICKETS_AUTO`.

## Fitur Utama
- Multi pengguna dalam satu atau banyak nomor WhatsApp.
- Tiket otomatis untuk setiap percakapan masuk.
- Entri kontak manual serta dukungan kirim/terima teks, media, dan balasan terkutip.
- Notifikasi dan pembaruan status percakapan secara real time via WebSocket.

## Tumpukan Teknologi
- **Backend:** Node.js, Express, Sequelize, MySQL/MariaDB, Baileys.
- **Frontend:** React (Create React App + Material UI).
- **Database:** MySQL/MariaDB (disarankan ≥ 10.5) atau kompatibel dengan konfigurasi Sequelize.

## Prasyarat
- Node.js 24 (gunakan versi pada `.nvmrc` untuk build lokal). Backend dan frontend memakai `npm ci` dari lockfile masing-masing.
- npm yang disertakan dengan Node.js 24.
- MySQL/MariaDB dengan akses `utf8mb4`.
- Git.

## Struktur Proyek
- `backend/` – API, worker, dan integrasi Baileys.
- `frontend/` – aplikasi React.
- `docker-compose.yaml` – orkestrasi backend, frontend, dan database untuk pengujian cepat.
- `images/` – materi promosi & tangkapan layar.

## Menjalankan secara Lokal

### 1. Kloning repositori
```
git clone <repo-url>
cd watiket
```

### 2. Siapkan database
Gunakan instalasi MySQL/MariaDB lokal atau jalankan kontainer sederhana:
```
docker run --name watiket-mysql \
  -e MYSQL_ROOT_PASSWORD=strongpassword \
  -e MYSQL_DATABASE=waticket \
  -p 3306:3306 \
  -d mariadb:10.6 \
  --character-set-server=utf8mb4 \
  --collation-server=utf8mb4_bin
```
Sesuai kebutuhan, buat user tambahan dan berikan hak akses ke database `waticket`.

### 3. Konfigurasi backend
```
cd backend
cp .env.example .env
```
Isi `.env` sesuai kebutuhan:
```
NODE_ENV=development
BACKEND_URL=http://localhost:8080
FRONTEND_URL=http://localhost:3000
PORT=8080

DB_DIALECT=mysql
DB_HOST=127.0.0.1
DB_USER=waticket
DB_PASS=waticket
DB_NAME=waticket
DB_PORT=3306

JWT_SECRET=ubah_ini
JWT_REFRESH_SECRET=ubah_ini_juga
MEDIA_RECOVERY_KEY=isi_dengan_32_byte_acak_dalam_base64
# Hanya untuk folder lama yang pemiliknya sudah diverifikasi:
# BAILEYS_AUTH_DIR=.baileys
# BAILEYS_AUTH_LEGACY_CONNECTION_ID=<ID koneksi pemilik>
```
Instal dependensi dari lockfile dan siapkan database **lokal terisolasi** (kompilasi diperlukan agar migration/seed tersedia di `dist/`):
```
npm ci
npm run build
npx sequelize db:migrate
```

Instalasi backend otomatis menerapkan patch Baileys untuk antrean pesan offline di atas 100 pesan. Jika memakai `npm ci --ignore-scripts`, jalankan `npm run postinstall` sesudahnya.

Selama pengembangan gunakan hot reload:
```
npm run dev
```
Untuk menjalankan build hasil kompilasi:
```
npm start
```

### 4. Konfigurasi frontend
```
cd ../frontend
cp .env.example .env
```
Perbarui nilai sesuai backend yang berjalan, contohnya:
```
REACT_APP_BACKEND_URL=http://localhost:8080/
REACT_APP_HOURS_CLOSE_TICKETS_AUTO=48
```
Lalu instal dependensi dan jalankan server pengembangan Vite:
```
npm ci
npm start
```
Aplikasi akan tersedia di http://localhost:3000.
Jalankan `npm test` untuk tes frontend atau `npm run build` untuk menghasilkan aset produksi di `frontend/build/`. Docker tetap membaca `REACT_APP_*` saat container dimulai, tanpa build ulang.

### 5. Langkah pertama di aplikasi
1. Dari `backend/`, masukkan email dan kata sandi admin melalui environment proses, lalu jalankan `npm run db:admin`. Di Bash:
   ```bash
   read -r -p 'Email admin: ' BOOTSTRAP_ADMIN_EMAIL
   read -r -s -p 'Kata sandi admin: ' BOOTSTRAP_ADMIN_PASSWORD; printf '\n'
   export BOOTSTRAP_ADMIN_EMAIL BOOTSTRAP_ADMIN_PASSWORD
   npm run db:admin
   unset BOOTSTRAP_ADMIN_EMAIL BOOTSTRAP_ADMIN_PASSWORD
   ```
   Gunakan kata sandi unik, minimal 16 karakter dan maksimal 72 byte. Pendaftaran publik nonaktif secara default dan hanya membuat akun operator jika diaktifkan. Pada instalasi lama, audit akun admin dan rotasi atau hapus akun bawaan sebelum membuka akses publik; migrasi tidak mengubah akun yang sudah ada.
2. Masuk, buka menu **Connections**, tambah koneksi WhatsApp baru.
3. Tekan tombol QR Code, pindai menggunakan aplikasi WhatsApp.
4. Setelah status **CONNECTED**, pesan masuk akan otomatis membuat tiket.

## Menjalankan dengan Docker Compose
Compose ini menyiapkan **instalasi baru**. Jangan jalankan pada volume database lama sebelum akun dan hak aksesnya ditinjau. Database, media, dan auth Baileys memakai volume terpisah milik proyek; Compose tidak membuka port database atau backend ke host.

Gunakan dua hostname di situs yang sama, misalnya `lawet.example.com` dan `api.example.com`. Letakkan sertifikat tepercaya beserta kuncinya di `frontend/{fullchain,privkey}.pem` dan `backend/{fullchain,privkey}.pem` di bawah `LAWET_TLS_DIR`. Buat file `.env` lokal dengan izin terbatas:

```dotenv
FRONTEND_SERVER_NAME=lawet.example.com
BACKEND_SERVER_NAME=api.example.com
FRONTEND_BIND=127.0.0.1
FRONTEND_SSL_PORT=443
LAWET_TLS_DIR=/path/privat/ssl
MYSQL_DATABASE=waticket
MYSQL_ROOT_PASSWORD=<kata sandi unik>
LAWET_DB_RUNTIME_PASSWORD=<openssl rand -hex 32>
LAWET_DB_MIGRATE_PASSWORD=<openssl rand -hex 32 yang berbeda>
JWT_SECRET=<nilai acak unik, minimal 32 karakter>
JWT_REFRESH_SECRET=<nilai acak lain, minimal 32 karakter>
MEDIA_RECOVERY_KEY=<openssl rand -base64 32>
```

Untuk setiap kata sandi role, gunakan hasil terpisah dari `openssl rand -hex 32 | tr -d '\r\n'`. Skrip awal memeriksa format dan perbedaan kata sandi sebelum MariaDB membuka volume. Proxy tidak terhubung ke jaringan SQL.

Jalankan `docker compose up -d --build`. Backend baru mulai setelah layanan `migrate` selesai. Migrasi mengisi Settings yang kosong tanpa mengubah nilai lama. Untuk membuat admin, buka `docker compose exec backend bash`, masukkan variabel admin seperti di atas, lalu jalankan `./node_modules/.bin/sequelize db:seed --seed 20200904070004-create-default-users.js`.

Token integrasi tidak dibuat otomatis. Jika integrasi disetujui, admin dapat mengatur `userApiToken` melalui `PUT /settings/userApiToken` dengan JSON `{"value":"<token unik>"}` lewat HTTPS. Simpan token di penyimpanan rahasia, bukan di baris perintah, log, atau tangkapan layar. Rotasi dengan nilai acak baru melalui endpoint yang sama; token lama tidak berlaku setelah perubahan tersimpan.

Setelah membuat koneksi, isi `BAILEYS_AUTH_CONNECTION_IDS` dengan ID yang sudah diverifikasi dan buat ulang kontainer backend sebelum memindai QR. Backend mengunci volume auth; jangan skala backend atau berbagi volume antardeployment. Jangan salin folder Baileys lama ke volume ini tanpa verifikasi kepemilikan dan rencana pemulihan.

Untuk pemulihan, hentikan backend sebelum menyalin auth atau mengganti database. Simpan cadangan database, media, dan auth secara privat dan terenkripsi; pulihkan dulu ke deployment terisolasi. Pertahankan pemilik UID 1000 dan izin direktori `0700` untuk auth dan media. Simpan versi image sebelumnya. Mengganti image frontend tidak membatalkan perubahan tiket atau pesan yang sudah terkirim; jangan jadikan penghapusan tabel sesi atau Settings sebagai langkah rollback rutin.

## Variabel Lingkungan Penting
- `BACKEND_URL` – origin publik API untuk tautan media, termasuk port jika bukan port standar. Compose membentuknya dari hostname API dan port HTTPS yang dipublikasikan.
- `FRONTEND_URL` – origin publik frontend yang boleh mengirim permintaan lintas origin dan membuka Socket.IO.
- `PORT` – port dengar backend (default 8080).
- `JWT_SECRET` & `JWT_REFRESH_SECRET` – wajib, berbeda, dan minimal 32 karakter masing-masing dalam mode produksi. Cookie sesi produksi membutuhkan HTTPS; tempatkan frontend dan API pada situs yang sama agar `SameSite=Lax` mengizinkan refresh.
- `MEDIA_RECOVERY_KEY` – 32 byte acak dalam base64 (contoh perintah pembangkit ada di `backend/.env.example`); simpan tetap sama agar metadata gagal unduh bisa didekripsi. Migrasi database harus dijalankan sebelum backend dimulai.
- Tanpa override, Baileys memakai `.baileys-{id}` di root backend. ID yang dipetakan selalu memakai folder privatnya sendiri. Jika `BAILEYS_AUTH_DIR` diisi, dari koneksi yang tidak dipetakan hanya pemilik lama yang diverifikasi lewat `BAILEYS_AUTH_LEGACY_CONNECTION_ID` boleh membuka dan memperbarui kredensial di folder itu. Koneksi lain ditolak; folder lama tidak boleh dipindah, direset, atau dipakai oleh koneksi pengganti.
- `BAILEYS_AUTH_CONNECTION_IDS` berisi daftar ID yang dipisahkan koma. Koneksi tersebut memakai subfolder `<BAILEYS_AUTH_ROOT>/<id>` di direktori privat absolut yang sudah ada. Reset QR hanya boleh menghapus subfolder yang dipetakan ini; folder lama tidak dipindah atau dihapus.
- `REACT_APP_BACKEND_URL` – base URL API untuk frontend.
- `REACT_APP_HOURS_CLOSE_TICKETS_AUTO` – durasi auto-close tiket (jam).

## Tips & Troubleshooting
- **Sesi hilang setelah restart**: periksa bahwa direktori auth koneksi berada pada volume persisten dan tetap memakai ID yang sama.
- **Foto gagal diunduh** – backend mencoba tiga kali. Jika tetap gagal, pesan tetap terlihat. Admin dapat mencoba unduh ulang dari menu pesan selama tujuh hari bila metadata media tersimpan dan `MEDIA_RECOVERY_KEY` tersedia. Percobaan ini memperbarui pesan lama, bukan membuat tiket atau pesan baru. Foto lama tanpa metadata tidak dapat dipulihkan melalui menu; minta pengirim mengirim ulang.
- **Nama kontak otomatis** – pesan keluar tidak memakai nama akun sebagai nama penerima; kontak baru sementara memakai nomor dan memakai nama pengirim saat pesan masuk. Nama yang sudah disimpan manual tetap.
- **Kontak WhatsApp tampil sebagai angka LID** – bila Baileys sudah menyimpan pemetaan LID ke nomor telepon, pesan berikutnya memakai kontak nomor telepon yang sama. LID yang belum memiliki pemetaan tetap memakai identitas LID sampai WhatsApp menyediakan pemetaannya.
- **Database migration gagal** – cek kredensial DB dan pastikan karakter set `utf8mb4` diaktifkan.
- **Port bentrok** – ubah `FRONTEND_SSL_PORT` untuk Compose, atau `PORT` dan `BACKEND_URL` untuk backend pengembangan.
- **Node versi lama** – gunakan Node.js 24 sesuai `.nvmrc`; build frontend lama masih membutuhkan `--openssl-legacy-provider` (sudah ada di skrip npm).

## Catatan Penting
- Penggunaan integrasi WhatsApp non-resmi selalu memiliki risiko pemblokiran akun. Gunakan dengan tanggung jawab Anda sendiri.
- Proyek ini tidak berafiliasi dengan WhatsApp Inc. atau Meta Platforms.
- Pastikan untuk mematuhi hukum dan kebijakan privasi setempat saat mengelola data pelanggan.


