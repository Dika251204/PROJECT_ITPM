<?php
require_once __DIR__ . '/../api/ecommerce/auth_service.php';
requireMethod('POST');
try {
    authFormCsrf();
    registerAccount($_POST);
    echo 'Registrasi berhasil! <a href="login.php">Login sekarang</a>';
} catch (Throwable $e) { authFormError($e); }
