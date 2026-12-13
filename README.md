# KasKeluarga

Aplikasi manajemen keuangan pribadi dan keluarga yang modern, responsif untuk HP maupun laptop, menggunakan format **Rupiah (IDR)**, antarmuka berbahasa Indonesia, penyimpanan lokal (`localStorage`), cadangan cloud **Google Drive & Google Sheets**, sinkronisasi **WhatsApp**, serta dukungan **PWA** & build **Android APK**.

📖 **[Baca Dokumentasi Lengkap (`docs/DOKUMENTASI.md`)](./docs/DOKUMENTASI.md)**

---

## Tangkapan Layar (Screenshots)

| Ringkasan Dashboard & Filter | E-Wallet & Anggaran Bulanan | Pengaturan & Sinkron WhatsApp |
| :---: | :---: | :---: |
| ![Dashboard KasKeluarga](./docs/screenshots/dashboard-ringkasan.jpg) | ![E-Wallet dan Anggaran](./docs/screenshots/ewallet-anggaran.jpg) | ![Pengaturan dan Sinkron WhatsApp](./docs/screenshots/pengaturan-sinkron-whatsapp.jpg) |

---

## Fitur Utama

### 1. Dashboard Ringkas & Filter Kategori
- Ringkasan **Total Saldo**, **Pemasukan Bulan Ini**, **Pengeluaran Bulan Ini**, dan **Sisa Anggaran**.
- Grafik komposisi pengeluaran per kategori secara interaktif dan perbandingan dompet **Bersama** vs **Pribadi**.
- **Filter Kategori** langsung di dashboard maupun daftar transaksi terbaru.

### 2. Menu E-Wallet Terintegrasi
- Kelola saldo dompet digital (**GoPay**, **OVO**, **DANA**, **ShopeePay**, **LinkAja**, dan lainnya) untuk kas bersama maupun pribadi.
- Fitur **Top Up** saldo serta pencatatan transaksi keluar yang otomatis memperbarui saldo E-Wallet terkait.

### 3. Pencatatan Transaksi, Riwayat & Filter Lengkap
- Tambah, ubah, dan hapus pemasukan maupun pengeluaran dengan pilihan nominal cepat, tanggal, kategori, metode bayar (`QRIS`, `Transfer Bank`, `Tunai`, `E-Wallet`, `Kartu Debit/Kredit`), anggota keluarga, dan kepemilikan kas (**Bersama** / **Pribadi**).
- Cari transaksi berdasarkan catatan dan saring per **bulan**, **kategori**, **jenis transaksi**, **anggota keluarga**, dan **jenis kas**.

### 4. Anggaran Bulanan, Tagihan & Analitik
- Atur batas anggaran bulanan per kategori dengan indikator status otomatis (**Aman**, **Mendekati Batas** $\ge 80\%$, dan **Melewati Batas** $\ge 100\%$).
- Kelola jadwal tagihan rutin (Listrik PLN, PDAM, BPJS, SPP anak, dll.) dengan status jatuh tempo, pusat notifikasi dalam aplikasi & browser, serta pencatatan otomatis saat ditandai lunas.
- Grafik analitik arus kas **6 bulan terakhir**, profil **3 anggota keluarga** (`Suami`, `Istri`, `Anak`), serta dukungan **Mode Terang** & **Mode Gelap**.

### 5. Menu Pengaturan Terpadu (`Pengaturan`)
Seluruh pengaturan akun, cadangan data, dan integrasi pesan digabungkan ke dalam satu halaman **Pengaturan** dengan 3 submenu:

1. **Akun Login & Android**
   - Manajemen 2 akun keluarga (`@suami` & `@istri`), ganti akun, kunci layar, serta **PIN keamanan opsional** (disimpan lokal dengan hash SHA-256 bersalt).
   - Tombol instalasi **PWA** di HP/desktop dan panduan build **Android APK**.
2. **Data & Cadangan (Lokal + Cloud Google Drive & Sheets)**
   - **Google Drive**: Login Google (`Sign in with Google`) untuk mencadangkan dan memulihkan snapshot data keluarga secara aman ke Google Drive.
   - **Google Sheets**: Buat/tautkan spreadsheet laporan dan aktifkan **pencatatan otomatis** setiap transaksi baru ke Google Sheets.
   - **Ekspor & Impor Lokal**: Unduh dan pulihkan riwayat via **CSV** (UTF-8 BOM untuk Excel) maupun **JSON** penuh.
3. **Sinkron WhatsApp**
   - **Webhook Real-Time (`/api/whatsapp/webhook`)**: Terhubung dengan **Android MacroDroid/Tasker**, **Fonnte**, **Wablas**, maupun **WhatsApp Business Cloud API (Meta)** lengkap dengan token sinkronisasi, pemetaan nomor HP anggota keluarga, opsi **Auto-Sync**, dan alat uji coba langsung.
   - **Bagikan dari HP Android (PWA Share Target)**: Kirim pesan transaksi dari WhatsApp HP langsung ke aplikasi KasKeluarga.
   - **Impor Chat `.txt` & Anti-Duplikasi**: Tempel teks chat atau unggah file ekspor `.txt` WhatsApp untuk deteksi otomatis nominal (`50rb`, `150.000`, `1.2jt`), kategori, anggota, dan metode bayar.
   - **Kirim Laporan ke WhatsApp**: Kirim ringkasan kas bulanan, pengingat tagihan jatuh tempo, dan posisi saldo e-wallet langsung via `wa.me`.

---

## Teknologi yang Digunakan

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend / Webhook Bridge**: Express (`server.ts`) & Vercel Serverless Function (`api/whatsapp.ts`)
- **Integrasi Cloud**: Firebase Authentication + Google Drive REST API & Google Sheets API
- **PWA & Share Target**: `vite-plugin-pwa` (Web App Manifest, Workbox Service Worker, Android `share_target`)
- **Packaging Android**: Capacitor (`capacitor.config.json`)

---

## Cara Menjalankan di Komputer Lokal

Pastikan **Node.js** (disarankan versi 20 ke atas) sudah terpasang, lalu jalankan perintah berikut:

```bash
# 1. Instal seluruh dependensi (gunakan --legacy-peer-deps bila diperlukan)
npm install

# 2. (Opsional) Salin .env.example menjadi .env jika memakai webhook Meta Cloud API
# cp .env.example .env

# 3. Jalankan server Express + Vite di port 3000
npm run dev

# 4. Periksa tipe TypeScript
npm run lint

# 5. Build versi produksi ke folder dist/
npm run build

# 6. Jalankan server produksi Express
npm start
```

Buka `http://localhost:3000` di browser untuk mengakses aplikasi.

---

## Deploy Online ke Vercel (`vercel.app`)

Proyek ini sudah dilengkapi konfigurasi **`.npmrc`**, **`vercel.json`**, dan **`api/whatsapp.ts`** agar instalasi dependensi, build Vite, routing SPA, PWA Service Worker, serta endpoint Webhook WhatsApp berjalan langsung di Vercel.

### Cara 1: Lewat GitHub + Dashboard Vercel (Disarankan)
1. Push seluruh kode proyek ke repositori GitHub Anda.
2. Buka [vercel.com](https://vercel.com), login, lalu klik **Add New... → Project**.
3. Pilih repositori proyek **KasKeluarga**.
4. Vercel akan otomatis membaca `vercel.json` (`Install Command: npm install --legacy-peer-deps`, `Build Command: npm run build`, `Output Directory: dist`).
5. *(Opsional)* Tambahkan Environment Variables `WHATSAPP_VERIFY_TOKEN` dan `WHATSAPP_APP_SECRET` jika menggunakan Meta WhatsApp Cloud API.
6. Klik **Deploy** hingga mendapatkan URL aktif `*.vercel.app`.
7. **Penting untuk Google Drive & Sheets**: Tambahkan domain `*.vercel.app` Anda ke **Authorized Domains** di *Firebase Console → Authentication → Settings*.

### Cara 2: Lewat Vercel CLI
```bash
npm install
npx vercel login
npx vercel --prod
```

---

## Instalasi di Android (PWA & Build APK)

### Opsi 1: Instal Langsung sebagai PWA (Paling Cepat)
1. Buka aplikasi di **Google Chrome** pada HP Android.
2. Tekan tombol **Install Aplikasi** di header atau di menu **Pengaturan → Akun Login & Android** (atau pilih *Tambahkan ke Layar Utama* dari menu Chrome).
3. Setelah terpasang, Anda juga bisa memakai menu **Bagikan (Share)** dari WhatsApp ke **KasKeluarga**.

### Opsi 2: Kompilasi File `.APK` Menggunakan Capacitor
Proyek ini sudah menyertakan `capacitor.config.json` (`appId: id.kaskeluarga.app`, `webDir: dist`). Untuk menghasilkan file `.apk`, jalankan perintah berikut di komputer yang sudah memiliki **Java JDK** dan **Android Studio / Android SDK**:

```bash
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

File APK hasil kompilasi akan tersedia di:
`android/app/build/outputs/apk/debug/app-debug.apk`

---

## Format Contoh Input WhatsApp

Di modal **Input WhatsApp** maupun webhook, pesan seperti berikut akan terurai otomatis:

```text
[12/12/2026, 09:15] Istri: Belanja sayur dan lauk dapur 145rb QRIS
[12/12/2026, 12:30] Suami: Isi bensin Pertamax 150.000 e-wallet pribadi
[12/12/2026, 15:00] Anak: Beli buku sekolah 85rb tunai
Gaji bonus lembur masuk 1.2jt transfer bank
```

---

## Struktur Proyek

```text
├── .env.example                # Contoh variabel lingkungan (GEMINI_API_KEY, APP_URL, WhatsApp Webhook)
├── .npmrc                      # Konfigurasi legacy-peer-deps untuk kompatibilitas npm install / Vercel
├── capacitor.config.json       # Konfigurasi Capacitor untuk build Android APK
├── firebase-applet-config.json # Konfigurasi Firebase Authentication untuk Google Drive & Sheets
├── server.ts                   # Server Express (Vite dev middleware, API WhatsApp Webhook/Inbox, produksi)
├── vercel.json                 # Konfigurasi deploy Vercel (installCommand, API rewrite, SPA fallback, PWA cache)
├── index.html                  # Entry HTML & meta tag PWA
├── metadata.json               # Metadata aplikasi KasKeluarga
├── package.json                # Skrip dan daftar dependensi
├── vite.config.ts              # Konfigurasi Vite, Tailwind CSS v4, & VitePWA (termasuk share_target)
├── api/
│   └── whatsapp.ts             # Serverless function Vercel untuk /api/whatsapp/:action
├── docs/
│   ├── DOKUMENTASI.md          # Panduan lengkap fitur, integrasi WA, Google Drive/Sheets, & deployment
│   └── screenshots/            # Tangkapan layar aplikasi untuk dokumentasi
├── public/                     # Ikon PWA (SVG, 192px, 512px, maskable, Apple touch)
└── src/
    ├── App.tsx                 # State utama, navigasi, auto-sync WhatsApp/Sheets, & localStorage
    ├── index.css               # Konfigurasi Tailwind CSS v4 & dark mode
    ├── types/finance.ts        # Definisi tipe TypeScript (transaksi, akun, pengaturan, WA, Sheets)
    ├── constants/finance.ts    # Kategori, metode bayar, seed data, konfigurasi WA, & storage keys
    ├── hooks/usePWAInstall.ts  # Hook deteksi & prompt instalasi PWA
    ├── server/
    │   └── whatsappStore.ts    # Penyimpanan antrean pesan webhook WhatsApp & validasi token
    ├── services/
    │   ├── googleAuth.ts       # Autentikasi Google (Firebase Auth Popup + token Drive & Sheets)
    │   ├── googleWorkspace.ts  # API Google Drive (backup/restore) & Google Sheets (log otomatis/laporan)
    │   └── whatsappSync.ts     # Client sinkronisasi inbox WhatsApp, health check, & test webhook
    ├── utils/
    │   ├── auth.ts             # Hashing & verifikasi PIN SHA-256 bersalt (Web Crypto)
    │   └── format.ts           # Format IDR, parser WhatsApp/anti-duplikasi, generator laporan WA, CSV & JSON
    └── components/
        ├── AccountLoginView.tsx
        ├── AnalyticsView.tsx
        ├── BackupView.tsx
        ├── BillsView.tsx
        ├── BudgetsView.tsx
        ├── CategoryChart.tsx
        ├── CategoryIcon.tsx
        ├── CloudBackupPanel.tsx
        ├── DashboardView.tsx
        ├── EWalletsView.tsx
        ├── FamilyView.tsx
        ├── GoogleSignInButton.tsx
        ├── LoginScreen.tsx
        ├── NotificationCenter.tsx
        ├── SettingsView.tsx
        ├── TransactionModal.tsx
        ├── TransactionsView.tsx
        ├── WhatsAppModal.tsx
        └── WhatsAppSyncView.tsx
```

---

## Catatan Privasi & Keamanan

- Tidak ada kata sandi, PIN bawaan, maupun API key rahasia yang ditanam di kode sumber frontend.
- PIN pengguna diproses secara lokal menggunakan Web Crypto API (**SHA-256 dengan random salt**) sebelum disimpan di `localStorage`.
- Endpoint `/api/whatsapp/inbox` hanya mengembalikan pesan yang sesuai dengan **Bearer Sync Token** milik pengguna.
- Disarankan melakukan **Cadangan Google Drive** atau **Ekspor JSON** secara berkala di menu **Pengaturan → Data & Cadangan**.
