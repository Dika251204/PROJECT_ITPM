# Uji penerimaan aplikasi (UAT) — data DEMO lokal

## Akun uji
Jalankan perintah seed satu kali setelah Sprint 8 lulus, server aplikasi dihentikan. Tabel kredensial tercetak di terminal dan disimpan di apps/api/storage/demo-accounts.json. Jangan kirim password ke chat atau Git. Password acak, bukan password bawaan produksi. Jika dijalankan ulang, seed tidak mengubah akun atau mengulang data.

| Email | Peran | Status |
|---|---|---|
| demo.pembeli@mercis.test | Pembeli | Terverifikasi, disetujui |
| demo.merch@mercis.test | Vendor merchandise | Toko disetujui |
| demo.print@mercis.test | Vendor print | Toko disetujui |
| demo.admin@mercis.test | Admin | Terverifikasi |
| demo.pending@mercis.test | Pembeli | Email terverifikasi, menunggu persetujuan |

Gunakan jendela biasa dan incognito berbeda agar dapat berganti peran (session per browser). Semua data bertanda DEMO adalah simulasi, bukan toko nyata. Jangan lakukan pembayaran nyata. Jika seed belum berjalan, akun di atas belum tersedia.

## Skenario penerimaan
| No. | Peran | Tindakan | Hasil yang diharapkan |
|---|---|---|---|
| 1 | Pengunjung | Beranda, katalog, cari Tote, pilih toko, print, dark mode | Semua menu berfungsi; tidak perlu login untuk melihat katalog |
| 2 | Admin | Login, persetujuan akun, setujui demo.pending | Akun pending mendapat persetujuan; perubahan tercatat di audit/notifikasi |
| 3 | Pembeli | Tambah Tote bag Rp25.000, wishlist, keranjang, voucher DEMOHEMAT, tunai, pickup | Diskon Rp2.000, total Rp23.000, pesanan masuk vendor merchandise |
| 4 | Vendor merchandise | Login, kelola produk/varian, lihat pesanan, terima → siap → selesai dengan tunai diterima | Stok dan riwayat benar; pesanan lunas; komisi tercatat sesuai snapshot |
| 5 | Pembeli | Buka riwayat, invoice, review, chat | Invoice lunas, ulasan hanya untuk transaksi selesai, chat dapat dibalas |
| 6 | Pembeli | Print, pilih Cetak A4 hitam putih, unggah apps/api/storage/demo-print.pdf (1 halaman), gunakan DEMOPRINT, periksa tarif | PDF privat, server menghitung diskon 20%, estimasi sesuai jumlah halaman |
| 7 | Vendor print | Buka pesanan, unduh PDF, verifikasi halaman, buka pembayaran bila transfer/QRIS, konfirmasi dan selesaikan | Vendor dapat melihat dokumen pesanannya saja; status dan invoice benar |
| 8 | Pembeli + vendor | Simulasikan transfer/QRIS dengan file apps/api/storage/demo-payment.jpg, verifikasi/tolak bukti | Bukti hanya simulasi; status mengikuti keputusan vendor, jangan membayar uang |
| 9 | Vendor merchandise/print | Profil toko, tarif/produk, voucher, zona pengiriman dan pengaturan pembayaran | Perubahan milik toko sendiri; data toko lain tidak dapat dikelola |
| 10 | Admin | Moderasi produk demo, komisi, pengaduan, laporan CSV, audit | Moderasi berpengaruh pada katalog; tarif baru hanya berlaku transaksi baru; laporan dapat diekspor |
| 11 | Semua | Akses URL dashboard peran lain atau dokumen order lain | Ditolak oleh guard/API; jangan mengubah data pengguna asli |
| 12 | Semua | Ulangi di ponsel/tablet, kembali, refresh deep link, logout | Menu responsif; halaman SPA tetap dapat dibuka; sesi berakhir |

Checklist ini belum otomatis tercentang. Integrasi terisolasi adalah bukti teknis backend, bukan bukti setiap interaksi UI manual. Catat hasil dan screenshot setelah benar-benar diuji. Hindari mengirim kredensial, file .env, identitas pribadi, atau bukti pembayaran nyata ke ClickUp.
