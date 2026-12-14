<?php
require_once __DIR__ . '/../api/ecommerce/auth_service.php';
requireMethod('POST');
try {
    authFormCsrf();
    $user = loginAccount($_POST);
    $target = match($user['role']) {
        'admin' => '../admin/index.php',
        'penjual' => '../penjual/index.php',
        default => '../user/index.php'
    };
    header('Location: '.$target, true, 303);
    exit;
} catch (Throwable $e) { authFormError($e); }
