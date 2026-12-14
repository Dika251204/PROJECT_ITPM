-- Run only through apply_task02.php after its preflight and backup checks.
-- Original cart must be empty. Stop other application activity during migration.
CREATE TABLE keranjang_v2 (
    id_keranjang INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_user INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_keranjang),
    UNIQUE KEY uq_keranjang_v2_user (id_user),
    CONSTRAINT fk_keranjang_v2_user FOREIGN KEY (id_user)
        REFERENCES users(id_user) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE detail_keranjang_v2 (
    id_detail_keranjang INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_keranjang INT UNSIGNED NOT NULL,
    id_produk INT UNSIGNED NOT NULL,
    jumlah INT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id_detail_keranjang),
    UNIQUE KEY uq_detail_keranjang_produk (id_keranjang, id_produk),
    KEY idx_detail_keranjang_produk (id_produk),
    CONSTRAINT fk_detail_keranjang_header FOREIGN KEY (id_keranjang)
        REFERENCES keranjang_v2(id_keranjang) ON DELETE CASCADE,
    CONSTRAINT fk_detail_keranjang_produk FOREIGN KEY (id_produk)
        REFERENCES produk(id_produk) ON DELETE CASCADE,
    CONSTRAINT ck_detail_keranjang_jumlah CHECK (jumlah > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

RENAME TABLE keranjang TO keranjang_legacy_v1,
    keranjang_v2 TO keranjang,
    detail_keranjang_v2 TO detail_keranjang;
