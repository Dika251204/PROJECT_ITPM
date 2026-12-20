# Sprint 3A — Keranjang dan pesanan merchandise

## Scope
Pembeli yang email dan identitas kampusnya disetujui dapat menambah varian ke keranjang. Keranjang lintas vendor, checkout per toko. Saat ini pickup di alamat toko dan pembayaran CASH saat serah terima, ongkir 0. Pesanan berisi snapshot nama produk, varian, harga, alamat dan toko. Checkout mengurangi stok dalam transaksi, kunci idempotensi per pembeli, perubahan versi stok atomik. Pembeli dapat membatalkan saat PENDING. Vendor yang disetujui hanya melihat/mengelola pesanan tokonya, dapat mengonfirmasi, menandai siap, menyelesaikan setelah uang diterima, atau membatalkan sebelum selesai. Pembatalan memulihkan stok satu kali dan mencatat histori. Tidak ada pembayaran online sungguhan.

## API /api/v1
GET /cart; PUT /cart/items/:id {quantity,mode?:add|set}; DELETE /cart/items/:id (JSON {}); POST /checkout {vendorId,expectedTotal,requestKey:UUID,note?}; GET /orders; PATCH /orders/:id/cancel; GET /vendor/orders; PATCH /vendor/orders/:id/status {status,cashReceived?}. Cookie sesi dan pemeriksaan Origin menggunakan Sprint 1. Pesanan terakhir maksimal 100. Konflik bersamaan harus dicoba lagi setelah memuat ulang, gunakan kunci checkout sama untuk retry pesanan yang sama.

## Uji
pnpm check, build, test, db:deploy, test:auth, test:marketplace, test:commerce. Uji integrasi hanya pada DB lokal pusat_mercis_uinma, fixture acak dengan cleanup. Uji manual: daftar buyer/vendor, buka kotak keluar email privat, verifikasi dan persetujuan admin, vendor buat produk, pembeli checkout, vendor konfirmasi/siap/selesai, pembatalan dan stok. Jangan bagikan token atau password.

## Batas
Belum ada delivery zones, rekening/QRIS, upload bukti pembayaran, invoice komisi, voucher, otomatisasi expiry stok, atau alur print. Stok berkurang ketika order dibuat dan kembali saat dibatalkan; pesanan tidak otomatis kedaluwarsa. Status pembayaran CASH hanya konfirmasi vendor, bukan verifikasi sistem eksternal. Batas 30 varian per keranjang, 99 unit/varian, total maksimal Rp2 miliar. Uji paralel di MySQL lokal diperlukan sebelum dianggap siap; audit keamanan, retry transaksi dan pengujian browser lebih luas sebelum produksi. File .env dan storage/mail tetap privat. Rate/cadence komisi belum ditentukan. Admin demo yang passwordnya pernah terungkap harus direset.
