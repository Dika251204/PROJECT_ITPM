# Sprint 6B — Voucher dan komisi

## Fitur
- Vendor merchandise dan print yang terverifikasi dapat membuat voucher toko, meninjau penggunaan, serta mengaktifkan/nonaktifkannya. Kode huruf besar (3–30 karakter) dibagikan vendor kepada pembeli. Batas 100 kode per toko; kode tidak dapat dihapus atau dipakai ulang dengan ketentuan berbeda.
- Potongan nominal atau persen (1–90), minimum subtotal, kuota penggunaan (1–100.000), tanggal akhir opsional (maksimal 366 hari). Satu penggunaan per pembeli untuk setiap kode, satu kode per pesanan. Pesanan batal tidak menghabiskan kuota. Voucher tidak memotong ongkir dan tidak boleh menjadikan subtotal netto nol.
- Pembeli memasukkan kode pada checkout toko atau formulir print. Preview tidak menjamin kuota; checkout memvalidasi ulang harga, diskon dan kuota dalam transaksi Serializable dengan row lock. Idempotency menyertakan kode dan jumlah diskon. Stok, voucher dan pesanan tersimpan secara atomik.
- Admin mengatur komisi dalam persen (0–100, dua desimal), disimpan sebagai basis points pada app_settings. Sebelum pengaturan pertama, fallback COMMISSION_BPS (0 bila tidak ditetapkan). Tarif disalin saat pesanan dibuat, nominal komisi saat lunas dan selesai = floor((subtotal - diskon) × bps / 10000).
- Ringkasan transaksi dan ekspor CSV memuat diskon. Vendor melihat penerimaan setelah komisi (total dibayar termasuk ongkir, dikurangi komisi); bukan laba, bukan bukti pencairan atau penagihan. Pembeli tidak melihat komisi vendor. Invoice menampilkan potongan.
- Migrasi 20261219061000_vouchers_commission menambahkan satu tabel InnoDB, dua FK, dan tiga kolom order. discount_amount lama default 0; harga, tarif komisi dan status historis tidak dihitung ulang.

## Pengujian
- Typecheck frontend/API, production build, validasi Prisma, dan 32 unit test berhasil di workspace pengembangan.
- scripts/test-integration.ps1 menjalankan delapan suite menggunakan DB lokal terisolasi pusat_mercis_uinma_test_innodb; suite promo juga menguji akses, kode antar toko, kuota/kedaluwarsa, diskon klien yang dimanipulasi, idempotency, invoice, komisi snapshot dan checkout simultan. Pengujian MySQL nyata harus lulus di laptop; belum dijalankan di workspace ini.
- Installer memeriksa sumber Sprint 6A, mem-backup file yang diubah, menjalankan check/build/test dan validasi, memverifikasi kondisi database utama (10 migrasi, 37 FK, semua InnoDB), menjalankan integrasi terisolasi, lalu migrasi utama dan verifikasi 11 migrasi, 39 FK. Jangan reset database.
- Uji manual UI setelah installer: buat voucher di vendor masing-masing, lakukan checkout merchandise dan print, cek diskon di riwayat dan invoice, perbarui tarif admin dan verifikasi pesanan lama tidak berubah; cek ekspor laporan.
- Belum mencakup pembayaran gateway, penagihan komisi, payout vendor, publikasi promo otomatis atau rekap biaya produksi.
