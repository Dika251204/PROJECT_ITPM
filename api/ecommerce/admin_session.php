<?php
require_once __DIR__ . '/auth.php';
requireMethod('GET');
header('Cache-Control: no-store');
apiResponse(true,'Akses admin valid',requireRole('admin'));
