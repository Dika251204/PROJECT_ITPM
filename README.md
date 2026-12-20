# Pusat Mercis UINMA V3

Marketplace multi-vendor untuk civitas akademika UIN Mataram. Merchandise dan layanan print memiliki checkout terpisah. Aplikasi menggunakan React + TypeScript + Tailwind, Node.js + Express, Prisma 7 dan MySQL/InnoDB.

## Menjalankan di Windows
Dari folder repository, gunakan Node.js 24 dan pnpm 10.24.0:
```powershell
npx.cmd --yes pnpm@10.24.0 install --frozen-lockfile
npx.cmd --yes pnpm@10.24.0 check
npx.cmd --yes pnpm@10.24.0 build
npx.cmd --yes pnpm@10.24.0 test
npx.cmd --yes pnpm@10.24.0 test:navigation
```
Pengembang baru: mulai MySQL lokal, pastikan default engine InnoDB dan foreign_key_checks aktif, lalu gunakan scripts/setup-db.ps1. Script menggunakan database lokal pusat_mercis_uinma_innodb; tidak menimpa .env atau mereset database. Pengembang yang telah menyelesaikan pemulihan InnoDB tidak perlu setup ulang. Simpan konfigurasi privat dalam apps/api/.env.

```powershell
npx.cmd --yes pnpm@10.24.0 dev
```
Buka http://127.0.0.1:5173. API lokal di 3001. Endpoint /api/v1/health (liveness) dan /api/v1/ready (readiness). Untuk uji hasil build tanpa Vite dev server, hentikan dev server lalu gunakan pnpm start:local dan buka http://127.0.0.1:3001.

## Demo dan pengujian
```powershell
npx.cmd --yes pnpm@10.24.0 --filter @mercis/api demo:seed --confirm-local-demo
```
Seed hanya mengizinkan database InnoDB lokal pengembangan. Membuat empat peran dan satu pembeli pending, produk, layanan, voucher serta file bukti dummy; password acak dicetak lokal dan disimpan privat di apps/api/storage/demo-accounts.json. Tidak mengubah akun nyata. Jangan mengimpor database demo ke produksi.

Jalankan semua suite integrasi dengan scripts/test-integration.ps1 (database test lokal terpisah). Untuk alur manual gunakan docs/QA_ACCEPTANCE.md.

## Deployment
Lihat docs/DEPLOYMENT.md untuk VPS/hosting Node.js + MySQL, HTTPS, SMTP, database baru yang bersih, dan langkah verifikasi. Build frontend disajikan oleh Express pada origin yang sama dengan API. Secret, dependency, output build, dan storage lokal tidak masuk Git. Seluruh versi dan keputusan sprint terdokumentasi pada docs/.
