# Dokumentasi Lengkap KasKeluarga

Panduan penggunaan, integrasi cloud (**Google Drive & Google Sheets**), sinkronisasi **WhatsApp**, deploy **Vercel**, serta instalasi **Android (PWA & APK)** untuk aplikasi **KasKeluarga**.

---

## Daftar Isi

1. [Tangkapan Layar Antarmuka](#tangkapan-layar-antarmuka)
2. [Struktur Menu & Fitur](#struktur-menu--fitur)
3. [Menu Pengaturan Terpadu](#menu-pengaturan-terpadu)
   - [1. Akun Login & Android](#1-akun-login--android)
   - [2. Data & Cadangan (Google Drive, Google Sheets, CSV, JSON)](#2-data--cadangan-google-drive-google-sheets-csv-json)
   - [3. Sinkron WhatsApp (Webhook, Share HP, Export .txt, Laporan WA)](#3-sinkron-whatsapp-webhook-share-hp-export-txt-laporan-wa)
4. [Deploy Online ke Vercel (`vercel.app`)](#deploy-online-ke-vercel-vercelapp)
5. [Build Aplikasi Android `.APK` (Capacitor)](#build-aplikasi-android-apk-capacitor)
6. [Referensi Endpoint API Server](#referensi-endpoint-api-server)

---

## Tangkapan Layar Antarmuka

### 1. Ringkasan Dashboard & Filter Kategori
![Ringkasan Dashboard KasKeluarga](./screenshots/dashboard-ringkasan.jpg)

### 2. E-Wallet & Anggaran Bulanan
![E-Wallet dan Anggaran KasKeluarga](./screenshots/ewallet-anggaran.jpg)

### 3. Menu Pengaturan & Sinkronisasi WhatsApp
![Pengaturan dan Sinkronisasi WhatsApp](./screenshots/pengaturan-sinkron-whatsapp.jpg)

---

## Struktur Menu & Fitur

Navigasi utama aplikasi terdiri dari menu berikut:

| Menu | Fungsi Utama |
| --- | --- |
| **Ringkasan** | Ringkasan Total Saldo, Pemasukan, Pengeluaran, Sisa Anggaran, filter kategori, komposisi kategori, dan perbandingan dompet Bersama vs Pribadi. |
| **E-Wallet** | Pengelolaan saldo dompet digital (GoPay, OVO, DANA, ShopeePay, LinkAja, dll.), fitur Top Up saldo, dan sinkronisasi transaksi keluar. |
| **Transaksi** | Riwayat lengkap pemasukan & pengeluaran dengan pencarian teks serta filter Bulan, Kategori, Jenis Transaksi, Anggota Keluarga, dan Kas (Bersama/Pribadi). |
| **Anggaran** | Batas pengeluaran bulanan per kategori dengan indikator status **Aman**, **Mendekati Batas** ($\ge 80\%$), dan **Melewati Batas** ($\ge 100\%$). |
| **Tagihan** | Pengingat tagihan rutin keluarga (PLN, PDAM, Internet, BPJS, SPP) lengkap dengan tenggat jatuh tempo dan tombol pelunasan otomatis. |
| **Analitik** | Grafik tren arus kas 6 bulan terakhir, rasio tabungan, serta kontribusi pengeluaran/pemasukan per anggota keluarga. |
| **Keluarga** | Manajemen 3 profil anggota keluarga (**Suami**, **Istri**, dan **Anak**) beserta pemisahan keuangan **Bersama** vs **Pribadi**. |
| **Pengaturan** | Pusat konfigurasi yang menyatukan **Akun Login & Android**, **Data & Cadangan (Google Drive & Sheets)**, dan **Sinkron WhatsApp**. |

---

## Menu Pengaturan Terpadu

Seluruh pengaturan akun, cadangan data cloud/lokal, dan integrasi WhatsApp kini berada di satu halaman **Pengaturan** dengan 3 submenu di bagian atas.

### 1. Akun Login & Android

- **2 Akun Keluarga**: Mendukung akun **`@suami`** dan **`@istri`** untuk berpindah pengguna dengan cepat atau mengunci aplikasi kembali ke layar login.
- **PIN Keamanan Opsional**: Setiap akun dapat memasang PIN lokal yang di-hash menggunakan Web Crypto API (**SHA-256 + random salt**) di `localStorage` tanpa menyimpan kata sandi mentah di kode sumber.
- **Instalasi PWA & Panduan APK**: Tombol pasang PWA langsung di perangkat dan panduan ringkas membangun APK Android menggunakan Capacitor.

---

### 2. Data & Cadangan (Google Drive, Google Sheets, CSV, JSON)

#### A. Cadangan Cloud Google Drive
1. Buka **Pengaturan → Data & Cadangan**.
2. Klik **Sign in with Google** dan berikan izin akses **Google Drive** & **Google Sheets**.
3. Pilih **Cadangkan ke Google Drive Sekarang** untuk mengunggah file JSON terstruktur lengkap (transaksi, anggaran, anggota, tagihan, e-wallet).
4. Untuk memulihkan data di perangkat baru atau saat ganti HP, pilih daftar file cadangan di panel Google Drive, pilih mode **Gabung (Merge)** atau **Timpa (Replace)**, lalu klik **Pulihkan**.

#### B. Pencatatan Otomatis ke Google Sheets
1. Setelah login Google, klik **Buat Spreadsheet Baru** (atau tempel URL / Spreadsheet ID yang sudah ada).
2. Aktifkan opsi **Catat Otomatis Setiap Transaksi Baru ke Google Sheets**.
3. Setiap transaksi baru dari input manual, input WhatsApp, atau pelunasan tagihan akan otomatis ditambahkan ke lembar spreadsheet terkait.
4. Anda juga dapat menekan **Sinkronkan Laporan Lengkap** kapan saja untuk memperbarui ringkasan bulan, anggaran, e-wallet, dan daftar transaksi.

#### C. Ekspor & Impor Lokal (CSV & JSON)
- **Ekspor CSV**: Mengunduh riwayat transaksi berformat UTF-8 BOM yang siap dibuka di Microsoft Excel atau Google Sheets.
- **Ekspor/Impor JSON**: Mengunduh atau memulihkan seluruh basis data lokal `localStorage` dalam mode gabung maupun ganti penuh.

---

### 3. Sinkron WhatsApp (Webhook, Share HP, Export .txt, Laporan WA)

Fitur **Sinkron WhatsApp** memungkinkan pencatatan dua arah antara WhatsApp keluarga dan KasKeluarga:

#### A. Webhook Real-Time (`/api/whatsapp/webhook`)
1. Buka **Pengaturan → Sinkron WhatsApp**.
2. Pilih **Mode Balasan Bot WhatsApp** sesuai kebutuhan:
   - **Balasan Teks Rapi** *(Disarankan / Default)*: Membalas ringkasan transaksi yang dicatat dalam format teks WhatsApp rapi, dan otomatis diam (`204 No Content`) untuk laporan keluar KasKeluarga atau chat biasa tanpa nominal.
   - **Senyap (Tanpa Balasan Chat)** (`&reply=silent`): Mengantrekan transaksi tanpa mengirim balasan apa pun ke chat.
   - **Format AutoResponder WA** (`&reply=autoresponder`): Menghasilkan format JSON `{"replies":[{"message":"..."}]}`.
   - **JSON Mentah** (`&reply=json`): Untuk integrasi API / developer.
3. Salin **URL Webhook Sinkronisasi** yang sudah berisi `token` unik milik Anda.
4. Pilih metode integrasi yang Anda gunakan:
   - **Android Gratis (MacroDroid / Tasker)**:
     - Trigger: *Notification Received* dari aplikasi **WhatsApp**.
     - Action: *HTTP Request (`POST`)* ke URL Webhook Anda dengan body JSON:
       ```json
       {
         "sender": "{not_title}",
         "message": "{not_text}",
         "provider": "android"
       }
       ```
   - **AutoResponder for WA / WhatsAuto**:
     - Tempel URL Webhook di pengaturan *Connect to Web Server / Webhook* dan pilih Mode Balasan **Format AutoResponder WA** (atau **Senyap** untuk WhatsAuto tanpa balasan).
   - **Fonnte / Wablas**:
     - Tempel URL Webhook di pengaturan *Webhook URL / Incoming Message Webhook* pada dashboard perangkat Anda.
   - **WhatsApp Business Cloud API (Meta)**:
     - Masukkan Callback URL pada panel **WhatsApp → Configuration** di Meta for Developers.
     - Atur environment variable `WHATSAPP_VERIFY_TOKEN` (dan opsional `WHATSAPP_APP_SECRET` untuk verifikasi signature HMAC) di server atau Vercel.
5. Gunakan panel **Uji Coba Kirim Pesan Webhook Langsung** untuk memastikan pesan uji coba masuk ke **Kotak Masuk Sinkronisasi WhatsApp**.
6. Anda dapat mengaktifkan **Auto-Sync (tiap 15 detik)** dan **Catat Otomatis Tanpa Konfirmasi** apabila ingin setiap pesan valid langsung masuk ke daftar transaksi (dan Google Sheets).

#### B. Bagikan Langsung dari HP Android (PWA Share Target)
Setelah menginstal KasKeluarga sebagai PWA di Chrome Android:
1. Buka pesan transaksi di WhatsApp → ketuk **Bagikan (Share)**.
2. Pilih ikon **KasKeluarga**.
3. Pesan otomatis terbuka dan terurai di modal input transaksi untuk langsung disimpan tanpa salin-tempel manual.

#### C. Impor File Chat Ekspor `.txt` & Anti-Duplikasi
- Klik **Tempel / Unggah .txt** untuk memasukkan riwayat ekspor chat WhatsApp.
- Sistem otomatis mendeteksi tanggal, nominal (`50rb`, `150.000`, `1.2jt`), kategori, metode bayar, pengirim (berdasarkan pemetaan nomor HP **Suami / Istri / Anak**), dan mencegah catatan ganda dengan *fingerprint* pesan.

#### D. Kirim Laporan & Pengingat ke WhatsApp (`wa.me`)
Di bagian bawah submenu **Sinkron WhatsApp**, Anda dapat mengirim 3 jenis laporan instan ke nomor tujuan utama atau langsung ke kontak/grup WhatsApp:
1. **Laporan Bulan Ini** (total pemasukan, pengeluaran, selisih kas, dan ringkasan kategori).
2. **Pengingat Tagihan** (daftar tagihan jatuh tempo dan status lunas).
3. **Saldo E-Wallet** (posisi saldo masing-masing dompet digital keluarga).

---

## Deploy Online ke Vercel (`vercel.app`)

Proyek ini menggunakan **`vercel.json`** dan **`api/whatsapp.ts`** agar frontend Vite SPA maupun endpoint sinkronisasi WhatsApp berjalan bersamaan di Vercel:

1. **Resolusi Dependensi**: File `.npmrc` (`legacy-peer-deps=true`) dan `installCommand` di `vercel.json` mencegah error `ERESOLVE` antara Vite 8 dan plugin ekosistem.
2. **Routing API & SPA**:
   - `/api/whatsapp/:action` diarahkan ke `/api/whatsapp?action=:action` (`health`, `webhook`, `inbox`).
   - Route lainnya diarahkan ke `/index.html` kecuali aset statis & file Service Worker PWA.
3. **Environment Variables (Opsional untuk Meta Cloud API)**:
   - `WHATSAPP_VERIFY_TOKEN`
   - `WHATSAPP_APP_SECRET`
4. **Google OAuth / Firebase Authorized Domains**:
   - Tambahkan domain `nama-aplikasi-anda.vercel.app` ke daftar **Authorized Domains** di **Firebase Console → Authentication → Settings** agar login **Google Drive & Google Sheets** berfungsi di domain produksi Vercel.

---

## Build Aplikasi Android `.APK` (Capacitor)

```bash
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

Konfigurasi aplikasi Android dikelola melalui `capacitor.config.json` (`appId: id.kaskeluarga.app`, `appName: KasKeluarga`, `webDir: dist`).

---

## Referensi Endpoint API Server

Endpoint tersedia baik saat dijalankan dengan Express (`server.ts`) maupun di Vercel Serverless (`api/whatsapp.ts`):

| Method & Path | Keterangan |
| --- | --- |
| `GET /api/health` atau `/api/whatsapp/health` | Mengecek status kesiapan server webhook bridge. |
| `GET /api/whatsapp/webhook` | Verifikasi challenge webhook Meta WhatsApp Cloud API (`hub.mode`, `hub.verify_token`, `hub.challenge`). |
| `POST /api/whatsapp/webhook?token=...` | Menerima pesan masuk dari Meta Cloud API, Fonnte, Wablas, atau Android MacroDroid/Tasker. |
| `GET /api/whatsapp/inbox` | Mengambil antrean pesan masuk yang cocok dengan `Authorization: Bearer <syncToken>`. |
| `DELETE /api/whatsapp/inbox?id=...` | Menghapus satu pesan atau mengosongkan antrean kotak masuk untuk token terkait. |
