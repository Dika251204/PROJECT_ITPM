# Persiapan deployment Mercis — VPS/hosting kampus

Status: build dan paket rilis siap diuji. Belum diunggah ke hosting. Tentukan domain/subdomain, kemampuan Node.js 24, lokasi/version MySQL, akses SSH/panel, sertifikat HTTPS, SMTP, dan mekanisme backup bersama PM/pengelola hosting. Tidak perlu membagikan password server di chat.

## Arsitektur yang disarankan
Satu domain HTTPS melalui reverse proxy kampus ke Node.js (bind loopback). Express menyajikan build React dan API /api/v1 pada origin yang sama. Gunakan DB MySQL/InnoDB terpisah yang tidak terbuka ke internet. File PDF dan bukti pembayaran disimpan sebagai blob DB dengan batas ukuran; backup database mencakup data tersebut dan harus diperlakukan privat. Satu proses aplikasi untuk rilis awal (rate limit lokal per proses; scheduler periodik).

Jika hosting hanya mendukung PHP, project ini memerlukan hosting yang mendukung runtime Node.js dan MySQL. Untuk database jarak jauh, siapkan TLS terverifikasi serta parameter sertifikat yang benar untuk driver Prisma CLI maupun adapter runtime; pastikan dengan pengelola server. Jangan menonaktifkan verifikasi sertifikat. Rekomendasi awal: MySQL pada host yang sama/localhost dengan akun aplikasi non-root.

## Sebelum menyalakan produksi
1. Selesaikan UAT lokal dan simpan bukti hasil. Pastikan repo tidak berisi .env, storage, kredensial, node_modules, dist, atau data demo.
2. Buat database produksi **baru** dengan default storage engine InnoDB, foreign_key_checks aktif, charset utf8mb4, user khusus aplikasi ber-password. Jangan restore database lokal/demo. Migrasi saja schema awal. Pisahkan kredensial migrasi (DDL) dan runtime (DML + baca metadata) jika pengelola mendukung.
3. Siapkan environment privat di apps/api/.env atau environment service:
   - NODE_ENV=production
   - HOST=127.0.0.1
   - PORT=3001 (atau port yang ditetapkan server)
   - TRUST_PROXY=loopback hanya jika reverse proxy tepercaya berada pada loopback yang sama dan menimpa header forwarding dari klien. Default none; reverse proxy dan rate limiting harus dikonfigurasi sesuai topologi.
   - APP_ORIGIN=https://subdomain-yang-disetujui (tepat tanpa trailing slash)
   - DATABASE_URL=mysql://mercis_app:password-yang-di-URL-encode@127.0.0.1:3306/database_produksi
   - SMTP_HOST, SMTP_PORT (465 atau 587), SMTP_USER, SMTP_PASSWORD, SMTP_FROM sesuai kredensial pengirim yang disetujui
   - DB_TLS=1 jika DB remote, opsional DB_TLS_CA_FILE untuk CA privat. Jangan salin contoh password ke produksi.
4. Dari root repo dengan Node 24/pnpm 10.24.0:
   - pnpm install --frozen-lockfile
   - pnpm check
   - pnpm build
   - pnpm test
   - pnpm test:navigation
   - pnpm --filter @mercis/api db:preflight (read-only, default InnoDB + FK)
   - pnpm db:deploy (migrasi non-destruktif, gunakan akun migrasi)
   - pnpm --filter @mercis/api db:verify --production (gunakan konfigurasi runtime; 11 migrasi, 39 FK, tanpa marker demo)
5. Buat administrator produksi dengan email pengelola yang benar menggunakan pnpm --filter @mercis/api admin:create EMAIL --confirm-production. Password acak dicetak sekali; simpan privat. Jangan seed demo.
6. Dengan environment produksi aktif, jalankan pnpm start sebagai service yang memiliki restart terkontrol (systemd/process manager/panel hosting). API otomatis menyajikan build web. Pasang reverse proxy HTTPS ke port internal, batasi public access ke port Node/MySQL, batasi ukuran request sesuai kebutuhan PDF base64 (API membatasi 7 MB, proxy dapat membatasi sekitar 8 MB). Terapkan kebijakan firewall dan backup pengelola.
7. Pastikan /api/v1/health dan /api/v1/ready HTTP 200 melalui domain HTTPS, frontend root dan deep link berhasil. Lakukan smoke test email verifikasi dan reset dengan akun pengelola; jangan memakai kredensial demo. Validasi secure cookie, rate-limit sebenarnya, PDF, order tunai/transfer simulasi yang disepakati, dan akses role.
8. Tetapkan backup terjadwal (termasuk blob PDF dan bukti pembayaran), uji restore terisolasi, rotasi credential dan aturan retensi/penghapusan sesuai kebijakan kampus. PDF aplikasi dihapus dari database aktif 7 hari setelah selesai/batal; salinan backup memiliki retensi terpisah. Pemeriksaan PDF dasar bukan antivirus; pertimbangkan scanning sebelum produksi publik.

## Catatan batasan
Integrasi MySQL nyata dilakukan di laptop, bukan hosting. Pratinjau UI lokal diuji manual oleh kelompok. SMTP, sertifikat reverse proxy, pemulihan backup, kemampuan paket hosting dan performa beban harus diverifikasi pada server. Tidak ada payment gateway, penarikan dana atau settlement otomatis; platform mencatat komisi transaksi selesai. Jangan mengklaim siap menerima transaksi publik sampai semua pemeriksaan lingkungan produksi lulus.
