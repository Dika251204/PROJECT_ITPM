# Sprint 5 — Dashboard, komunikasi, dan operasional

## Fitur
- Dashboard pembeli, vendor merchandise, vendor print dan administrator. Ringkasan menurut jenis/status pesanan; hanya pesanan COMPLETED + PAID masuk nilai transaksi selesai. Vendor hanya melihat tokonya. Admin melihat agregat platform. Semua periode, CSV memakai pemisah titik koma, tidak berisi PII atau data bank. Komisi merupakan kewajiban tercatat, bukan settlement platform.
- Notifikasi privat (akun, moderasi, status pesanan, bukti pembayaran, pemeriksaan PDF, chat, pengaduan). Tombol baca satu/semua, badge diperbarui tiap 15 detik. Peristiwa baru dicatat atomik bersama transaksi, tanpa backfill data lama.
- Chat teks pembeli-vendor berdasarkan pesanan merchandise/print, termasuk pesanan selesai. Peserta harus disetujui dan email terverifikasi. Admin tidak dapat membuka chat. Polling 8 detik untuk halaman terakhir, 50 pesan per halaman, maksimal 1000 karakter, 15 pesan per menit per pengirim per pesanan. Tidak mendukung lampiran atau chat sebelum pemesanan.
- Pengaduan untuk akun dengan email terverifikasi, termasuk yang menunggu persetujuan. Opsional terhubung ke pesanan milik sendiri. Maksimal lima tiket terbuka per akun. Admin dapat menanggapi dan menutup; penutupan tidak otomatis mengubah pesanan/pembayaran. Pengguna dapat melihat tanggapan. Tidak ada pengembalian dana otomatis.
- Audit keputusan administrator dari Sprint 5: persetujuan akun, moderasi produk, penyelesaian tiket. Tidak menyimpan isi chat, dokumen, password, atau bukti pembayaran. Audit bukan log keamanan lengkap atau penyimpanan immutable; retensi produksi perlu disepakati. Riwayat pesanan tetap di tabel Sprint 3/4.

## Perubahan database
Migrasi 20261217050000_operations menambah empat tabel: order_messages, notifications, support_tickets, audit_entries. Tidak menghapus/mengubah struktur data sebelumnya. Gunakan migrate deploy, tidak reset. Cadangkan database lokal sebelum migrasi sebagaimana biasa.

## Cara uji manual
1. Masuk pembeli yang sudah approved, buka akun → Dashboard & laporan. Cek angka sesuai pesanan sendiri, ekspor CSV dan buka dengan Excel.
2. Pesan merchandise dan cetak menggunakan akun dummy. Masuk vendor yang benar dan periksa badge notifikasi, buka pesanan, kemudian balas chat. Akun lain harus tidak dapat membuka chat dengan URL yang sama. Periksa juga tombol chat dan pengaduan pada masing-masing kartu pesanan.
3. Uji perubahan status pesanan (termasuk verifikasi bayar digital) dan notifikasi kepada pihak yang berhak. Tandai satu notifikasi dan semua.
4. Pembeli ajukan pengaduan dari pesanan. Admin buka Pusat Bantuan, jawab dan selesaikan, lalu pembeli lihat tanggapan. Pengguna lain tidak boleh melihat tiket tersebut.
5. Admin moderasi produk dummy atau setujui akun dummy, periksa audit. Dashboard admin menampilkan laporan gabungan; vendor lain tidak boleh melihat transaksi toko lain.
6. Uji tampilan seluler dan mode gelap. Jangan gunakan dokumen, data bank, atau data akademik pribadi dalam fixture.

## Verifikasi teknis
Installer memeriksa git develop bersih, port dev berhenti, file .env tersedia dan hash seluruh patch sesuai baseline Sprint 4B (termasuk perbaikan tipe choices di routes print). Installer menjalankan check/build/unit tests, prisma validate, db:deploy, dan enam integration suite (auth, marketplace, commerce, payments, print, operations). Integration suite menggunakan MySQL lokal pusat_mercis_uinma dan data fixture acak yang dibersihkan. Jangan menjalankan integration test pada database produksi.
