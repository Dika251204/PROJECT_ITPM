# Setup Backend E-Commerce

## Requirements

- PHP 8.3 atau lebih baru
- MySQL 8.4
- Apache / WAMP Server
- PHP extensions: mysqli, mbstring, fileinfo

## Database

Untuk instalasi database baru dan kosong:

1. Import database/01_schema_ecommerce.sql.
2. Pastikan tabel keranjang masih kosong.
3. Import database/02_normalisasi_keranjang.sql
   pada database uinma_merch_printhub.
4. Verifikasi 8 tabel aktif, 8 PK dan 9 FK.

Migrasi hanya dijalankan satu kali.
Jangan import ulang pada database yang sudah dimigrasikan.
Untuk database lama, lakukan backup dan audit migrasi dahulu.

## Private Configuration

Buat file konfigurasi PHP di luar document root:

C:/wamp64/private/PROJECT_ITPM/database.php

Contoh isi:

    <?php
    return [
        'host' => 'localhost',
        'username' => 'YOUR_DB_USER',
        'password' => 'YOUR_DB_PASSWORD',
        'database' => 'uinma_merch_printhub',
        'port' => 3306,
        'charset' => 'utf8mb4'
    ];

Sesuaikan username dan password dengan MySQL lokal.
Lokasi alternatif dapat diatur melalui ITPM_DB_CONFIG.

Halaman legacy yang menggunakan koneksi.php juga harus
diarahkan ke database lokal yang sama.

Jangan commit konfigurasi privat atau kredensial asli.

## Payment Proof Storage

Bukti pembayaran disimpan di luar document root:

C:/wamp64/private/PROJECT_ITPM/payment_proofs

Lokasi alternatif: ITPM_PAYMENT_DIR.

## Verification

Buka:

http://localhost/PROJECT_ITPM/api/ecommerce/health.php

Pastikan HTTP 200 dan database connected.

Lihat API_ECOMMERCE.md untuk dokumentasi endpoint.

## Known Limitations

- Pembayaran menggunakan verifikasi manual.
- Ongkos kirim sementara Rp0.
- Refund belum tersedia.
- Integrasi frontend masih memerlukan pengujian browser.
- Production security hardening masih diperlukan.
- Regression testing telah lulus di lingkungan WAMP lokal.
- Skrip regression testing disimpan terpisah dari repository.
