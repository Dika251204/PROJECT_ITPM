<?php
require_once __DIR__ . '/../api/ecommerce/auth_service.php';
requireMethod('GET','POST');
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        authFormCsrf();
        endAccountSession();
        header('Location: login.php',true,303);
        exit;
    } catch (Throwable $e) { authFormError($e); }
}
$csrf = htmlspecialchars(csrfToken(), ENT_QUOTES, 'UTF-8');
?>
<!doctype html><html lang="id"><meta charset="utf-8"><title>Logout</title>
<p>Keluar dari akun?</p><form method="post"><input type="hidden" name="csrf_token" value="<?= $csrf ?>"><button type="submit">Logout</button></form><a href="../index.php">Batal</a></html>
