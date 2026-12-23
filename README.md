# Cahaya Purnama Business Management System (CP-BMS)

Sistem informasi manajemen toko dan e-commerce berbasis web untuk **Toko Cahaya Purnama** (Klien: Farhan Purnomo) dengan arsitektur:

`React.js (Vite) -> Express.js (REST API) -> MySQL (mysql2)`

## Status Pengerjaan
- **Tahap 1 (Analisis Dokumen & Draw.io):** Selesai
- **Fondasi (Database 14 Tabel, Backend Express, Autentikasi JWT `httpOnly` & RBAC):** Selesai
- **Sprint 1 (Produk, Kategori, Stok & UI Admin/Pelanggan dasar):** Selesai
- **Sprint 2 (Katalog, Keranjang, Checkout, Pembayaran Manual, Bukti Transfer & Pesanan):** Selesai
- **Sprint 3 (Kasir POS, Riwayat Kasir, Struk Thermal PDF & Resi Pengiriman PDF):** Selesai
- **Should & Could Have (Dashboard Analitik, Laporan Penjualan PDF/Excel, Moderasi Komentar, Kelola Akun Internal):** Selesai

## Struktur Folder
```text
CP-BMS/
├── database/
│   └── cp_bms.sql              # Skema 14 tabel MySQL (password VARCHAR(255))
├── backend/
│   ├── config/                 # env.js, db.js (pool + withTransaction)
│   ├── controllers/            # auth, category, product, inventory, cart, shipping, order, payment, pos, report, comment, adminAccount
│   ├── middleware/             # auth.js (JWT + RBAC), validate.js (Zod), upload.js, errorHandler.js
│   ├── routes/                 # index.js + semua route REST API
│   ├── scripts/                # seed.js (akun Admin & Kasir dengan hash bcrypt)
│   ├── services/               # pdfService.js (struk thermal 80mm & resi A6)
│   ├── uploads/                # products/, payments/
│   ├── utils/                  # ApiError.js, response.js, jwt.js, slug.js
│   ├── validators/             # Zod schema per modul
│   ├── app.js
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/         # Toast, ConfirmDialog, ProtectedRoute
│   │   ├── context/            # ThemeContext (light/dark), AuthContext
│   │   ├── layouts/            # CustomerLayout, AdminLayout
│   │   ├── pages/admin/        # Login, Dashboard, Produk, Kategori, Stok, Pesanan, Pembayaran, POS, Riwayat Kasir, Laporan, Komentar, Akun
│   │   ├── pages/customer/     # Home, Katalog, Detail Produk (+ Komentar), Login, Daftar, Keranjang, Checkout, Pesanan, Profil
│   │   ├── services/           # api.js (axios + withCredentials)
│   │   ├── styles/             # theme.css
│   │   ├── utils/              # format.js
│   │   └── App.jsx
│   ├── vite.config.js          # Proxy /api & /uploads ke backend
│   └── package.json
├── .env.example
└── README.md
```

## Cara Menjalankan (Lokal)

1. **Jalankan MySQL & Import Database**
   - Nyalakan MySQL melalui XAMPP Control Panel (atau layanan MySQL lokal).
   - Import file `database/cp_bms.sql` melalui phpMyAdmin atau terminal:
     ```bash
     mysql -u root -p < database/cp_bms.sql
     ```
   - Pastikan kolom `password` pada tabel `admin` dan `pelanggan` bertipe `VARCHAR(255)` (bukan `VARCHAR(50)`) agar hash `bcrypt` tidak terpotong.

2. **Konfigurasi Environment**
   - Pastikan file `backend/.env` tersedia (bisa disalin dari `.env.example` jika belum ada).
   - Sesuaikan `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, serta info rekening toko.

3. **Backend — Install, Seed & Jalankan**
   ```bash
   cd backend
   npm install
   npm run seed
   npm run dev
   ```
   Cek kesehatan API di `http://localhost:5000/api/health`.

4. **Frontend — Install & Jalankan**
   Buka terminal baru:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Akses aplikasi pelanggan di `http://localhost:5173` dan portal admin di `http://localhost:5173/admin/login`.

## Akun Internal (dari `npm run seed`)
| Role | Nama | Email | Password |
| :--- | :--- | :--- | :--- |
| Admin (Pemilik Toko) | Farhan Purnomo | `farhan@cpur.id` | `Admin123!` |

> **Catatan:** Akun demo pelanggan sengaja tidak dibuat. Pelanggan dapat mendaftar sendiri melalui halaman `/daftar`.

## Ringkasan Endpoint REST API
| Prefix | Modul & Akses |
| :--- | :--- |
| `/api/health` | Status API & konfigurasi |
| `/api/auth` | Register, login terpadu, login admin, logout, profil, ubah password, tema `light`/`dark` |
| `/api/categories` | CRUD kategori (Admin) & daftar publik |
| `/api/products` | CRUD produk + upload foto (Admin) & katalog/detail publik |
| `/api/inventory` | Riwayat pergerakan stok (`mengelola`) & penyesuaian stok manual (Admin) |
| `/api/cart` | Keranjang belanja Pelanggan |
| `/api/shipping` | Daftar metode pengiriman |
| `/api/orders` | Checkout atomik, riwayat & detail pesanan, konfirmasi diterima, ubah status/resi, unduh Resi PDF |
| `/api/payments` | Upload bukti transfer manual, stream bukti terproteksi, verifikasi/tolak (Admin) |
| `/api/pos` | Transaksi kasir POS, riwayat kasir & cetak Struk Thermal PDF 80mm |
| `/api/dashboard` | KPI ringkasan, grafik tren & analitik Admin (`UI-02`) |
| `/api/reports` | Laporan penjualan, ekspor PDF (`pdfkit`) & Excel (`exceljs`) (`UI-12`) |
| `/api/comments` | Daftar/kirim komentar produk & moderasi Admin (`UI-14`) |
| `/api/admins` | Kelola akun internal khusus role `admin` (`UI-15`) |
