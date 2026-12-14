# API E-Commerce — PROJECT_ITPM

Base URL local: `http://localhost/PROJECT_ITPM/api/ecommerce/`.
PHP Native + MySQLi, PHP Session. JSON response: `success`, `message`, `data`.
Use a cookie jar for session. Get `csrf_token.php` before registration/login and send `X-CSRF-Token` for mutations. Login returns a fresh token in `data.csrf_token`. Never publish session IDs, passwords or tokens. File uploads use multipart/form-data; regular mutations use application/json. All IDs below are examples.

| Method | Path | Access / input |
|---|---|---|
| GET | health.php | Public; DB health |
| GET | csrf_token.php | Public session token |
| POST | register.php | Public + CSRF; nama, email, password, role (user/penjual), nomor_telepon optional |
| POST | login.php | Public + CSRF; email, password |
| POST | logout.php | Auth + CSRF |
| GET | session.php | Auth |
| GET | admin_session.php | Admin |
| GET | categories.php[?id=1] | Public |
| POST | categories.php | Admin; nama_kategori |
| PATCH / DELETE | categories.php?id=1 | Admin; nama_kategori for PATCH |
| GET | products.php[?id=1] | Public approved products |
| GET | products.php?scope=manage | Admin/penjual (own products for penjual) |
| POST | products.php | Admin/penjual; product data, optional multipart gambar |
| PATCH / DELETE | products.php?id=1 | Admin/owner |
| POST | products.php?id=1&action=approve | Admin; status |
| GET | cart.php[?id=1] | User |
| POST | cart.php | User; id_produk, jumlah |
| PATCH / DELETE | cart.php?id=1 | User; jumlah for PATCH; ID detail keranjang |
| GET | checkout.php | User; summary |
| POST | checkout.php | User; alamat_pengiriman; totals computed by server |
| GET | payments.php?id_pesanan=1 | User owner/admin |
| POST | payments.php | User owner; id_pesanan, metode_pembayaran; multipart bukti_pembayaran when required |
| PATCH | payments.php?id=1 | Admin; aksi (terima/tolak) |
| GET | payment_proof.php?id=1 | User owner/admin; binary image or file, not JSON on success |
| GET | orders.php[?id=1] | User owner/admin |
| PATCH | orders.php?id=1 | Admin; status |
| GET | history.php[?id=1] | User; filter and pagination |
| GET | users.php[?id=1] | Admin; q, role, status_akun, pagination |
| PATCH / DELETE | users.php?id=1 | Admin; edit nama/email/nomor_telepon/role/status_akun; protected admin accounts |

HTTP outcomes: 200 success, 201 created, 400 malformed request, 401 unauthenticated, 403 forbidden/CSRF, 404 missing or inaccessible resource, 405 invalid method, 409 conflict, 413 oversized request, 415 wrong content type, 422 invalid field, 500 server error, 503 health unavailable.

## Limits and pending integration
- Shipping fee is currently zero; manual payment verification, not a payment gateway; refund flow not implemented.
- UI prototypes logiin.php, registerr.php, authentication_ui.php and other standalone mockups are not verified as integrated.
- Legacy user/seller dashboards must be audited for current account status, role and output escaping; do not infer system-wide security from API tests.
- Production hardening: HTTPS, rate limiting, least-privilege DB credentials, secret handling in legacy koneksi.php, backup/restore, concurrent checkout testing and manual browser end-to-end checks.
- No GitHub push is performed by final regression script. Keep private configs, backup dumps, evidence logs and payment proofs outside the repository.
