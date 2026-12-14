<?php
require_once __DIR__ . '/auth_service.php';
requireMethod('POST');
header('Cache-Control: no-store');
requireCsrfToken();
authApiAction(function (): void {
    $user = loginAccount(readJsonBody());
    apiResponse(true,'Login berhasil',['user'=>$user,'csrf_token'=>csrfToken()]);
});
