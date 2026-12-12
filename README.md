# KasKeluarga

Aplikasi web manajemen keuangan pribadi dan keluarga yang modern, responsif untuk HP maupun laptop, menggunakan format **Rupiah (IDR)**, antarmuka berbahasa Indonesia, serta penyimpanan lokal (`localStorage`) lengkap dengan fitur PWA dan konfigurasi build Android APK.

---

## Fitur Utama

### 1. Dashboard Ringkas & Filter Kategori
- Ringkasan **Total Saldo**, **Pemasukan Bulan Ini**, **Pengeluaran Bulan Ini**, dan **Sisa Anggaran**.
- Grafik komposisi pengeluaran per kategori secara interaktif.
- **Filter Kategori** langsung di dashboard maupun daftar transaksi terbaru serta ringkasan dompet bersama dan pribadi.

### 2. Pencatatan Transaksi Cepat & Input dari WhatsApp
- Tambah, ubah, dan hapus pemasukan maupun pengeluaran dengan pilihan nominal cepat, tanggal, kategori, metode bayar (`QRIS`, `Transfer Bank`, `Tunai`, `E-Wallet`, `Kartu Debit/Kredit`), anggota keluarga, dan kepemilikan kas (**Bersama** / **Pribadi**).
- **Input dari WhatsApp**: Tempel satu atau beberapa baris pesan chat WhatsApp keluarga untuk mendeteksi nominal (`50rb`, `150.000`, `1.2jt`), kategori, anggota, dan metode bayar secara otomatis sebelum disimpan.

### 3. Menu E-Wallet Terintegrasi
- Kelola saldo dompet digital (**GoPay**, **OVO**, **DANA**, **ShopeePay**, **LinkAja**, dan lainnya) untuk kas bersama maupun pribadi.
- Fitur **Top Up** saldo serta pencatatan transaksi keluar yang otomatis menyinkronkan saldo E-Wallet terkait.

### 4. Anggaran Bulanan & Peringatan
- Atur batas anggaran bulanan per kategori pengeluaran.
- Indikator status otomatis saat pemakaian **Aman**, **Mendekati Batas** ($\ge 80\%$), atau **Melewati Batas** ($\ge 100\%$).

### 5. Riwayat & Filter Lengkap
- Cari transaksi berdasarkan catatan, lalu saring per **bulan**, **kategori** (termasuk bar filter kategori cepat), **jenis transaksi** (Masuk/Keluar), **anggota keluarga**, dan **jenis kas** (Bersama/Pribadi).

### 6. Pengingat Tagihan & Notifikasi
- Kelola jadwal tagihan rutin (Listrik PLN, PDAM, BPJS, SPP anak, dll.) lengkap dengan status jatuh tempo dan pencatatan otomatis saat ditandai lunas.
- Pusat notifikasi dalam aplikasi dan dukungan notifikasi browser untuk peringatan tagihan maupun anggaran.

### 7. Profil 3 Anggota Keluarga & Keuangan Bersama
- Dukungan profil untuk **Suami**, **Istri**, dan **Anak** lengkap dengan kontribusi pemasukan, total pengeluaran, dan pemisahan kas **Bersama** vs **Pribadi**.

### 8. Grafik Analitik & Mode Tampilan
- Visualisasi tren arus kas 6 bulan terakhir (pemasukan, pengeluaran, rasio tabungan, dan distribusi per anggota).
- Tersedia **Mode Terang** dan **Mode Gelap** yang tersimpan otomatis.

### 9. Menu Login 2 Akun (Suami & Istri)
- Layar login dan menu pengelola 2 akun keluarga (`@suami` dan `@istri`) untuk berpindah akun, mengubah nama tampilan/username, mengunci aplikasi, serta memasang **PIN keamanan opsional** (disimpan lokal menggunakan hash SHA-256 bersalt).

### 10. Penyimpanan Lokal, Ekspor & Impor Data
- Seluruh data tersimpan otomatis di `localStorage` browser tanpa perlu server eksternal.
- Mendukung **Ekspor CSV** (kompatibel Excel dengan UTF-8 BOM) serta **Ekspor/Impor Cadangan JSON** penuh (transaksi, anggaran, anggota keluarga, pengingat tagihan, dan E-Wallet).

---

## Teknologi yang Digunakan

- **Frontend**: React 19, TypeScript, Vite
- **Styling & Ikon**: Tailwind CSS v4, Lucide React
- **PWA & Offline**: `vite-plugin-pwa` (Web App Manifest & Workbox Service Worker)
- **Packaging Android**: Capacitor (`capacitor.config.json`)

---

## Cara Menjalankan di Komputer Lokal

Pastikan **Node.js** (disarankan versi 20 ke atas) sudah terpasang, lalu jalankan perintah berikut:

```bash
# 1. Instal seluruh dependensi
npm install

# 2. Jalankan server pengembangan di port 3000
npm run dev

# 3. Periksa tipe TypeScript
npm run lint

# 4. Build versi produksi ke folder dist/
npm run build

# 5. Pratinjau hasil build produksi
npm run preview
```

Buka `http://localhost:3000` di browser untuk mengakses aplikasi.

---

## Deploy Online ke Vercel (`vercel.app`)

Proyek ini sudah dilengkapi konfigurasi **`vercel.json`** agar build Vite, routing SPA, serta Service Worker PWA berjalan lancar di Vercel tanpa perlu pengaturan Environment Variable tambahan.

### Cara 1: Lewat GitHub + Dashboard Vercel (Disarankan)
1. Push seluruh kode proyek ke repositori GitHub Anda.
2. Buka [vercel.com](https://vercel.com), login, lalu klik **Add New... → Project**.
3. Pilih repositori proyek **KasKeluarga**.
4. Vercel akan otomatis membaca `vercel.json` (`Framework: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
5. Klik **Deploy** dan tunggu proses selesai hingga mendapatkan URL aktif `*.vercel.app`.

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
2. Tekan tombol **Install Aplikasi** di header/sidebar atau di menu **Akun Login & Android** (atau pilih *Tambahkan ke Layar Utama* dari menu Chrome).
3. Aplikasi akan terpasang dengan ikon sendiri dan berjalan seperti aplikasi Android native.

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

Di menu **Input WhatsApp**, Anda dapat menempel pesan chat seperti berikut:

```text
[12/12/2026, 09:15] Istri: Belanja sayur dan lauk dapur 145rb QRIS
[12/12/2026, 12:30] Suami: Isi bensin Pertamax 150.000 e-wallet pribadi
[12/12/2026, 15:00] Anak: Beli buku sekolah 85rb tunai
Gaji bonus lembur masuk 1.2jt transfer bank
```

---

## Struktur Proyek

```text
├── capacitor.config.json       # Konfigurasi Capacitor untuk build Android APK
├── vercel.json                 # Konfigurasi deploy Vercel (Vite, SPA rewrite, cache PWA)
├── index.html                  # Entry HTML & meta tag PWA
├── metadata.json               # Metadata aplikasi KasKeluarga
├── package.json                # Skrip dan daftar dependensi
├── vite.config.ts              # Konfigurasi Vite, Tailwind, & VitePWA
├── public/                     # Ikon PWA (SVG, 192px, 512px, maskable, Apple touch)
└── src/
    ├── App.tsx                 # State utama, navigasi, dan sinkronisasi localStorage
    ├── index.css               # Konfigurasi Tailwind CSS v4 & dark mode
    ├── types/finance.ts        # Definisi tipe TypeScript (transaksi, akun, e-wallet, dll.)
    ├── constants/finance.ts    # Kategori, metode bayar, seed data, & storage keys
    ├── hooks/usePWAInstall.ts  # Hook deteksi & prompt instalasi PWA
    ├── utils/
    │   ├── auth.ts             # Hashing & verifikasi PIN SHA-256 bersalt (Web Crypto)
    │   └── format.ts           # Format IDR, parser WhatsApp, ekspor/impor CSV & JSON
    └── components/
        ├── AccountLoginView.tsx
        ├── AnalyticsView.tsx
        ├── BackupView.tsx
        ├── BillsView.tsx
        ├── BudgetsView.tsx
        ├── CategoryChart.tsx
        ├── CategoryIcon.tsx
        ├── DashboardView.tsx
        ├── EWalletsView.tsx
        ├── FamilyView.tsx
        ├── LoginScreen.tsx
        ├── NotificationCenter.tsx
        ├── TransactionModal.tsx
        ├── TransactionsView.tsx
        └── WhatsAppModal.tsx
```

---

## Catatan Privasi & Keamanan

- Tidak ada kata sandi atau PIN bawaan yang ditanam di dalam kode sumber; akun pengguna dimulai tanpa PIN dan pengguna dapat mengatur PIN masing-masing lewat menu **Akun Login & Android**.
- PIN pengguna diproses secara lokal menggunakan Web Crypto API (SHA-256 dengan random salt) sebelum disimpan di `localStorage`.
- Disarankan melakukan **Ekspor JSON** secara berkala di menu **Data & Cadangan** agar riwayat keuangan tetap aman saat berpindah perangkat atau membersihkan data browser.
