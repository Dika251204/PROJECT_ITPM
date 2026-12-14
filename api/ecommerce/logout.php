<?php
require_once __DIR__ . '/auth_service.php';
requireMethod('POST');
header('Cache-Control: no-store');
requireCsrfToken();
authApiAction(function (): void {
    requireAuth();
    endAccountSession();
    apiResponse(true,'Logout berhasil');
});
