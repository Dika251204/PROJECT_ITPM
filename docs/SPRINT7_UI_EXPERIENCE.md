# Sprint 7 — Penyempurnaan pengalaman pengguna

## Ruang lingkup
- Beranda baru dengan foto ilustrasi perlengkapan kampus lokal (WebP, 1250 × 833), pencarian langsung ke katalog, dua jalur layanan, dan produk terbaru dari API. Tidak ada produk demo dalam aplikasi, angka transaksi buatan, atau ketergantungan pada gambar eksternal.
- Palet hijau dan emas, font Poppins, tipografi, ruang, tombol, kartu, form, dan tabel yang lebih konsisten. Dark mode tetap tersedia. Layout dirancang untuk desktop, tablet, dan lebar ponsel 320–375 px.
- Sidebar akun berdasarkan role dan status verifikasi: pembeli, vendor merchandise, vendor print, admin. Pada layar kecil, menu dapat dibuka/ditutup. Navigasi bukan pengganti otorisasi: guard halaman dan otorisasi API yang ada tidak berubah.
- Form login menampilkan/sembunyikan password tanpa mengubah autentikasi.
- Filter katalog dapat direset, kondisi kosong dan error dibedakan, foto rusak memiliki fallback.
- Tautan toko print membuka daftar layanan toko terkait; pilihan layanan mengarahkan fokus ke form konfigurasi, dan pengguna dapat kembali ke tombol pilih.
- Ringkasan menambahkan total penghematan voucher pembeli atau penerimaan vendor setelah komisi (bukan laba bersih/payout). Invoice tetap dapat dicetak tanpa sidebar.
- Tidak menambah dependensi atau migrasi database; seluruh logika dan data Sprint 6B dipertahankan.

## Validasi
- pnpm check (Prisma generate dan TypeScript API/web) berhasil.
- pnpm build berhasil; foto hero merupakan aset lokal aplikasi.
- 32 unit test backend berhasil.
- node --test scripts/navigation.test.mjs: 4 test berhasil, meliputi destinasi role, pending/unverified, route aktif dan keberadaan route.
- Prisma validate berhasil.
- Installer memverifikasi schema utama (11 migrasi, 39 FK, InnoDB), menjalankan ulang delapan suite integrasi di database terisolasi, dan memverifikasi schema utama kembali. Tidak menjalankan db:deploy pada database utama.
- Pengujian aktual browser di workspace tidak dapat dijalankan karena Chromium lokal tidak tersedia dan cloud browser tidak dapat mengakses server localhost workspace. scripts/ui-smoke.cjs adalah suite opsional berbasis Playwright dengan mock API, bukan hasil yang sudah lulus. Tidak ada fixture atau data palsu di source runtime. Jika ingin menjalankan suite opsional, gunakan Playwright dan Chromium yang sudah tersedia di environment pengujian, lalu Vite preview pada port 4173 dan node scripts/ui-smoke.cjs. CHROMIUM_PATH dapat diatur ke executable browser; MERCIS_UI_URL untuk URL preview. Jangan menambahkan dependensi produksi untuk uji opsional ini.
- Uji visual dan interaksi pada laptop masih diperlukan.

## Checklist manual
1. Beranda (gambar hero termuat, cari merchandise, klik kedua layanan), layar desktop dan ponsel, tema gelap/terang.
2. Pembeli terverifikasi: masuk, sidebar, wishlist, keranjang, voucher dan pesanan; lihat invoice.
3. Print: buka daftar toko, pilih layanan; pastikan form terfokus, unggah PDF dan periksa tarif, voucher kemudian checkout.
4. Vendor merchandise: kelola produk, pesanan, voucher, pengiriman, pembayaran, ringkasan.
5. Vendor print: layanan, pesanan, voucher, pengiriman, pembayaran, ringkasan.
6. Admin: persetujuan akun, moderasi, tarif komisi, laporan, audit, pengaduan.
7. Akun pending/rejected: menu transaksi tidak tersedia, verifikasi/reapply masih berfungsi.
