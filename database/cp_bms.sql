-- ==============================================================================
-- CAHAYA PURNAMA BUSINESS MANAGEMENT SYSTEM (CP-BMS)
-- Database Schema & Initial Seed Data (MySQL 8.0+ / MariaDB 10.4+)
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS `cp_bms`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `cp_bms`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `komentar_produk`;
DROP TABLE IF EXISTS `keranjang`;
DROP TABLE IF EXISTS `pengiriman`;
DROP TABLE IF EXISTS `pembayaran`;
DROP TABLE IF EXISTS `detail_pesanan`;
DROP TABLE IF EXISTS `pesanan`;
DROP TABLE IF EXISTS `metode_pengiriman`;
DROP TABLE IF EXISTS `detail_transaksi_kasir`;
DROP TABLE IF EXISTS `transaksi_kasir`;
DROP TABLE IF EXISTS `mengelola`;
DROP TABLE IF EXISTS `produk`;
DROP TABLE IF EXISTS `kategori`;
DROP TABLE IF EXISTS `pelanggan`;
DROP TABLE IF EXISTS `admin`;

SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------------------------
-- 1. Tabel admin (Pemilik Toko / Admin / Kasir)
-- ------------------------------------------------------------------------------
CREATE TABLE `admin` (
  `id_akun` INT(11) NOT NULL AUTO_INCREMENT,
  `nama` VARCHAR(50) NOT NULL,
  `email` VARCHAR(50) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('admin') NOT NULL DEFAULT 'admin',
  `mode_tampilan` ENUM('light', 'dark') NOT NULL DEFAULT 'light',
  `status` ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_akun`),
  UNIQUE KEY `uq_admin_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 2. Tabel pelanggan
-- ------------------------------------------------------------------------------
CREATE TABLE `pelanggan` (
  `id_pelanggan` INT(11) NOT NULL AUTO_INCREMENT,
  `nama` VARCHAR(50) NOT NULL,
  `no_hp` VARCHAR(20) NOT NULL,
  `email` VARCHAR(50) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `alamat` TEXT NULL,
  `kodepos` VARCHAR(10) NULL,
  `mode_tampilan` ENUM('light', 'dark') NOT NULL DEFAULT 'light',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pelanggan`),
  UNIQUE KEY `uq_pelanggan_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 3. Tabel kategori
-- ------------------------------------------------------------------------------
CREATE TABLE `kategori` (
  `id_kategori` INT(11) NOT NULL AUTO_INCREMENT,
  `nama_kategori` VARCHAR(50) NOT NULL,
  `slug` VARCHAR(100) NOT NULL,
  `deskripsi` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_kategori`),
  UNIQUE KEY `uq_kategori_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 4. Tabel produk
-- ------------------------------------------------------------------------------
CREATE TABLE `produk` (
  `id_produk` INT(11) NOT NULL AUTO_INCREMENT,
  `id_kategori` INT(11) NOT NULL,
  `nama_produk` VARCHAR(50) NOT NULL,
  `slug` VARCHAR(100) NOT NULL,
  `deskripsi` TEXT NULL,
  `harga` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `stok` INT(11) NOT NULL DEFAULT 0,
  `gambar` VARCHAR(100) NULL,
  `status` ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_produk`),
  UNIQUE KEY `uq_produk_slug` (`slug`),
  KEY `idx_produk_kategori` (`id_kategori`),
  KEY `idx_produk_status_stok` (`status`, `stok`),
  CONSTRAINT `fk_produk_kategori`
    FOREIGN KEY (`id_kategori`) REFERENCES `kategori` (`id_kategori`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 5. Tabel mengelola (Riwayat Pergerakan / Penyesuaian Stok)
--    id_akun NULLABLE agar pengurangan otomatis dari checkout pelanggan tercatat
-- ------------------------------------------------------------------------------
CREATE TABLE `mengelola` (
  `id_kelola` INT(11) NOT NULL AUTO_INCREMENT,
  `id_akun` INT(11) NULL,
  `id_produk` INT(11) NOT NULL,
  `jenis` ENUM('masuk', 'keluar', 'penyesuaian') NOT NULL,
  `sumber` ENUM('manual', 'pos', 'online', 'pembatalan') NOT NULL DEFAULT 'manual',
  `jumlah` INT(11) NOT NULL,
  `stok_setelah` INT(11) NOT NULL,
  `keterangan` TEXT NULL,
  `tanggal` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_kelola`),
  KEY `idx_mengelola_produk_tgl` (`id_produk`, `tanggal`),
  KEY `idx_mengelola_akun` (`id_akun`),
  CONSTRAINT `fk_mengelola_akun`
    FOREIGN KEY (`id_akun`) REFERENCES `admin` (`id_akun`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `fk_mengelola_produk`
    FOREIGN KEY (`id_produk`) REFERENCES `produk` (`id_produk`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 6. Tabel transaksi_kasir (Header Transaksi POS)
--    id_pelanggan NULLABLE untuk pelanggan walk-in
--    kembalian dihitung di backend (derived attribute)
-- ------------------------------------------------------------------------------
CREATE TABLE `transaksi_kasir` (
  `id_transaksi` INT(11) NOT NULL AUTO_INCREMENT,
  `nomor_transaksi` VARCHAR(40) NOT NULL,
  `id_akun` INT(11) NOT NULL,
  `id_pelanggan` INT(11) NULL,
  `tgl_transaksi` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `total` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `jumlah_bayar` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `metode_bayar` ENUM('tunai', 'transfer') NOT NULL DEFAULT 'tunai',
  `catatan` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_transaksi`),
  UNIQUE KEY `uq_transaksi_nomor` (`nomor_transaksi`),
  KEY `idx_transaksi_tgl` (`tgl_transaksi`),
  KEY `idx_transaksi_akun` (`id_akun`),
  KEY `idx_transaksi_pelanggan` (`id_pelanggan`),
  CONSTRAINT `fk_transaksi_akun`
    FOREIGN KEY (`id_akun`) REFERENCES `admin` (`id_akun`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_transaksi_pelanggan`
    FOREIGN KEY (`id_pelanggan`) REFERENCES `pelanggan` (`id_pelanggan`)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 7. Tabel detail_transaksi_kasir (Relasi Memuat: Produk <-> Transaksi_Kasir)
--    subtotal dihitung di backend (jumlah * harga_satuan)
-- ------------------------------------------------------------------------------
CREATE TABLE `detail_transaksi_kasir` (
  `id_detail_transaksi` INT(11) NOT NULL AUTO_INCREMENT,
  `id_transaksi` INT(11) NOT NULL,
  `id_produk` INT(11) NOT NULL,
  `jumlah` INT(11) NOT NULL,
  `harga_satuan` DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (`id_detail_transaksi`),
  KEY `idx_dtk_transaksi` (`id_transaksi`),
  KEY `idx_dtk_produk` (`id_produk`),
  CONSTRAINT `fk_dtk_transaksi`
    FOREIGN KEY (`id_transaksi`) REFERENCES `transaksi_kasir` (`id_transaksi`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_dtk_produk`
    FOREIGN KEY (`id_produk`) REFERENCES `produk` (`id_produk`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 8. Tabel metode_pengiriman (Dikelola internal, tanpa API ekspedisi/same-day)
-- ------------------------------------------------------------------------------
CREATE TABLE `metode_pengiriman` (
  `id_metode_pengiriman` INT(11) NOT NULL AUTO_INCREMENT,
  `nama_metode` VARCHAR(50) NOT NULL,
  `kode` VARCHAR(40) NOT NULL,
  `tipe` ENUM('ekspedisi', 'ambil_toko') NOT NULL DEFAULT 'ekspedisi',
  `estimasi` VARCHAR(50) NULL,
  `biaya_kirim` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `deskripsi` TEXT NULL,
  `status` ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_metode_pengiriman`),
  UNIQUE KEY `uq_metode_kode` (`kode`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 9. Tabel pesanan (Header Pesanan Online)
-- ------------------------------------------------------------------------------
CREATE TABLE `pesanan` (
  `id_pesanan` INT(11) NOT NULL AUTO_INCREMENT,
  `kode_pesanan` VARCHAR(40) NOT NULL,
  `id_pelanggan` INT(11) NOT NULL,
  `id_metode_pengiriman` INT(11) NOT NULL,
  `tgl_pesanan` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `nama_penerima` VARCHAR(50) NOT NULL,
  `hp_penerima` VARCHAR(20) NOT NULL,
  `email_penerima` VARCHAR(50) NOT NULL,
  `alamat_kirim` TEXT NOT NULL,
  `kodepos_penerima` VARCHAR(10) NOT NULL,
  `biaya_kirim` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_produk` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `catatan` TEXT NULL,
  `status_pesanan` ENUM('menunggu', 'diproses', 'dikirim', 'selesai', 'dibatalkan') NOT NULL DEFAULT 'menunggu',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pesanan`),
  UNIQUE KEY `uq_pesanan_kode` (`kode_pesanan`),
  KEY `idx_pesanan_pelanggan` (`id_pelanggan`),
  KEY `idx_pesanan_status_tgl` (`status_pesanan`, `tgl_pesanan`),
  KEY `idx_pesanan_metode` (`id_metode_pengiriman`),
  CONSTRAINT `fk_pesanan_pelanggan`
    FOREIGN KEY (`id_pelanggan`) REFERENCES `pelanggan` (`id_pelanggan`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_pesanan_metode`
    FOREIGN KEY (`id_metode_pengiriman`) REFERENCES `metode_pengiriman` (`id_metode_pengiriman`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 10. Tabel detail_pesanan (Relasi Memesan: Produk <-> Pesanan)
--     subtotal dihitung di backend (jumlah * harga_satuan)
-- ------------------------------------------------------------------------------
CREATE TABLE `detail_pesanan` (
  `id_detail` INT(11) NOT NULL AUTO_INCREMENT,
  `id_pesanan` INT(11) NOT NULL,
  `id_produk` INT(11) NOT NULL,
  `jumlah` INT(11) NOT NULL,
  `harga_satuan` DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (`id_detail`),
  KEY `idx_dp_pesanan` (`id_pesanan`),
  KEY `idx_dp_produk` (`id_produk`),
  CONSTRAINT `fk_dp_pesanan`
    FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_dp_produk`
    FOREIGN KEY (`id_produk`) REFERENCES `produk` (`id_produk`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 11. Tabel pembayaran (1:N terhadap pesanan agar histori penolakan terjaga)
-- ------------------------------------------------------------------------------
CREATE TABLE `pembayaran` (
  `id_pembayaran` INT(11) NOT NULL AUTO_INCREMENT,
  `id_pesanan` INT(11) NOT NULL,
  `metode` ENUM('transfer_manual') NOT NULL DEFAULT 'transfer_manual',
  `nama_bank` VARCHAR(50) NOT NULL,
  `nama_pengirim` VARCHAR(50) NOT NULL,
  `jumlah_bayar` DECIMAL(12,2) NOT NULL,
  `bukti_bayar` VARCHAR(100) NOT NULL,
  `status_bayar` ENUM('menunggu', 'valid', 'ditolak') NOT NULL DEFAULT 'menunggu',
  `alasan_tolak` TEXT NULL,
  `tgl_bayar` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `id_akun_verifikasi` INT(11) NULL,
  `tgl_verifikasi` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pembayaran`),
  KEY `idx_pembayaran_pesanan` (`id_pesanan`),
  KEY `idx_pembayaran_status` (`status_bayar`),
  KEY `idx_pembayaran_verifier` (`id_akun_verifikasi`),
  CONSTRAINT `fk_pembayaran_pesanan`
    FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_pembayaran_verifier`
    FOREIGN KEY (`id_akun_verifikasi`) REFERENCES `admin` (`id_akun`)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 12. Tabel pengiriman (1:N terhadap pesanan sesuai ERD)
-- ------------------------------------------------------------------------------
CREATE TABLE `pengiriman` (
  `id_pengiriman` INT(11) NOT NULL AUTO_INCREMENT,
  `id_pesanan` INT(11) NOT NULL,
  `ekspedisi` VARCHAR(50) NOT NULL,
  `no_resi` VARCHAR(50) NULL,
  `biaya_kirim` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `status_kirim` ENUM('diproses', 'diserahkan_kurir', 'dalam_perjalanan', 'diterima') NOT NULL DEFAULT 'diproses',
  `catatan_kirim` TEXT NULL,
  `tgl_kirim` DATETIME NULL,
  `tgl_diterima` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pengiriman`),
  KEY `idx_pengiriman_pesanan` (`id_pesanan`),
  KEY `idx_pengiriman_resi` (`no_resi`),
  CONSTRAINT `fk_pengiriman_pesanan`
    FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 13. Tabel keranjang (Persistensi keranjang belanja per pelanggan)
-- ------------------------------------------------------------------------------
CREATE TABLE `keranjang` (
  `id_keranjang` INT(11) NOT NULL AUTO_INCREMENT,
  `id_pelanggan` INT(11) NOT NULL,
  `id_produk` INT(11) NOT NULL,
  `jumlah` INT(11) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_keranjang`),
  UNIQUE KEY `uq_keranjang_pelanggan_produk` (`id_pelanggan`, `id_produk`),
  KEY `idx_keranjang_produk` (`id_produk`),
  CONSTRAINT `fk_keranjang_pelanggan`
    FOREIGN KEY (`id_pelanggan`) REFERENCES `pelanggan` (`id_pelanggan`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_keranjang_produk`
    FOREIGN KEY (`id_produk`) REFERENCES `produk` (`id_produk`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 14. Tabel komentar_produk (Prioritas Could Have - UI-14)
-- ------------------------------------------------------------------------------
CREATE TABLE `komentar_produk` (
  `id_komentar` INT(11) NOT NULL AUTO_INCREMENT,
  `id_produk` INT(11) NOT NULL,
  `id_pelanggan` INT(11) NOT NULL,
  `isi_komentar` TEXT NOT NULL,
  `status` ENUM('tampil', 'disembunyikan') NOT NULL DEFAULT 'tampil',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_komentar`),
  KEY `idx_komentar_produk` (`id_produk`),
  KEY `idx_komentar_pelanggan` (`id_pelanggan`),
  CONSTRAINT `fk_komentar_produk`
    FOREIGN KEY (`id_produk`) REFERENCES `produk` (`id_produk`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_komentar_pelanggan`
    FOREIGN KEY (`id_pelanggan`) REFERENCES `pelanggan` (`id_pelanggan`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- SEED DATA AWAL (Non-akun — akun demo di-seed lewat `npm run seed` agar hash
-- bcrypt dibuat valid oleh Node.js)
-- ==============================================================================
