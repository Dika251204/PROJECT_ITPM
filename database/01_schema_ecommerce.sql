-- PROJECT_ITPM - baseline e-commerce v1
-- MySQL 8.4.7. Import once into a new database only.
-- Existing PHP uses one row per user/product in keranjang.
-- detail_keranjang normalization and Print & Jilid are deferred.
-- No DROP, TRUNCATE, or seed credentials.
CREATE DATABASE IF NOT EXISTS `uinma_merch_printhub`
    CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE `uinma_merch_printhub`;

CREATE TABLE `users` (
    `id_user` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(150) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `role` ENUM('admin','penjual','user') NOT NULL DEFAULT 'user',
    `nomor_telepon` VARCHAR(25) NULL,
    `status_akun` ENUM('aktif','nonaktif') NOT NULL DEFAULT 'aktif',
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id_user`),
    UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `kategori` (
    `id_kategori` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama_kategori` VARCHAR(100) NOT NULL,
    PRIMARY KEY (`id_kategori`),
    UNIQUE KEY `uq_kategori_nama` (`nama_kategori`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `produk` (
    `id_produk` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_kategori` INT UNSIGNED NOT NULL,
    `id_penjual` INT UNSIGNED NULL,
    `nama_produk` VARCHAR(150) NOT NULL,
    `deskripsi` TEXT NOT NULL,
    `harga` DECIMAL(15,2) NOT NULL,
    `stok` INT NOT NULL DEFAULT 0,
    `gambar` VARCHAR(255) NOT NULL DEFAULT '',
    `status` ENUM('menunggu','disetujui','ditolak') NOT NULL DEFAULT 'disetujui',
    PRIMARY KEY (`id_produk`),
    KEY `idx_produk_kategori` (`id_kategori`),
    KEY `idx_produk_penjual` (`id_penjual`),
    CONSTRAINT `fk_produk_kategori` FOREIGN KEY (`id_kategori`) REFERENCES `kategori` (`id_kategori`) ON DELETE RESTRICT,
    CONSTRAINT `fk_produk_penjual` FOREIGN KEY (`id_penjual`) REFERENCES `users` (`id_user`) ON DELETE RESTRICT,
    CONSTRAINT `ck_produk_harga` CHECK (`harga` >= 0),
    CONSTRAINT `ck_produk_stok` CHECK (`stok` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `keranjang` (
    `id_keranjang` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_user` INT UNSIGNED NOT NULL,
    `id_produk` INT UNSIGNED NOT NULL,
    `jumlah` INT NOT NULL DEFAULT 1,
    PRIMARY KEY (`id_keranjang`),
    UNIQUE KEY `uq_keranjang_user_produk` (`id_user`,`id_produk`),
    KEY `idx_keranjang_produk` (`id_produk`),
    CONSTRAINT `fk_keranjang_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE CASCADE,
    CONSTRAINT `fk_keranjang_produk` FOREIGN KEY (`id_produk`) REFERENCES `produk` (`id_produk`) ON DELETE CASCADE,
    CONSTRAINT `ck_keranjang_jumlah` CHECK (`jumlah` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `pesanan` (
    `id_pesanan` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_user` INT UNSIGNED NOT NULL,
    `tanggal_pesanan` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `total_harga` DECIMAL(15,2) NOT NULL,
    `status` ENUM('menunggu','diproses','dikirim','selesai','dibatalkan') NOT NULL DEFAULT 'menunggu',
    `alamat_pengiriman` TEXT NULL,
    `biaya_pengiriman` DECIMAL(15,2) NOT NULL DEFAULT 0,
    PRIMARY KEY (`id_pesanan`),
    KEY `idx_pesanan_user_tanggal` (`id_user`,`tanggal_pesanan`),
    CONSTRAINT `fk_pesanan_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE RESTRICT,
    CONSTRAINT `ck_pesanan_total` CHECK (`total_harga` >= 0),
    CONSTRAINT `ck_pesanan_ongkir` CHECK (`biaya_pengiriman` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `detail_pesanan` (
    `id_detail_pesanan` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_pesanan` INT UNSIGNED NOT NULL,
    `id_produk` INT UNSIGNED NOT NULL,
    `jumlah` INT NOT NULL,
    `harga` DECIMAL(15,2) NOT NULL,
    PRIMARY KEY (`id_detail_pesanan`),
    KEY `idx_detail_pesanan` (`id_pesanan`),
    KEY `idx_detail_produk` (`id_produk`),
    CONSTRAINT `fk_detail_pesanan` FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`) ON DELETE RESTRICT,
    CONSTRAINT `fk_detail_produk` FOREIGN KEY (`id_produk`) REFERENCES `produk` (`id_produk`) ON DELETE RESTRICT,
    CONSTRAINT `ck_detail_jumlah` CHECK (`jumlah` > 0),
    CONSTRAINT `ck_detail_harga` CHECK (`harga` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `pembayaran` (
    `id_pembayaran` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_pesanan` INT UNSIGNED NOT NULL,
    `metode_pembayaran` ENUM('transfer bank','qris','cash') NOT NULL,
    `bukti_pembayaran` VARCHAR(255) NULL,
    `status_pembayaran` ENUM('menunggu','terverifikasi','ditolak') NOT NULL DEFAULT 'menunggu',
    `tanggal_pembayaran` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `nominal_pembayaran` DECIMAL(15,2) NULL,
    PRIMARY KEY (`id_pembayaran`),
    KEY `idx_pembayaran_pesanan` (`id_pesanan`,`id_pembayaran`),
    CONSTRAINT `fk_pembayaran_pesanan` FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`) ON DELETE RESTRICT,
    CONSTRAINT `ck_pembayaran_nominal` CHECK (`nominal_pembayaran` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Initial verification (read-only).
SHOW TABLES;
