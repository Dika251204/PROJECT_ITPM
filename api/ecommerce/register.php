<?php
require_once __DIR__ . '/auth_service.php';
requireMethod('POST');
header('Cache-Control: no-store');
requireCsrfToken();
authApiAction(function (): void {
    $user = registerAccount(readJsonBody());
    apiResponse(true,'Registrasi berhasil',$user,201);
});
