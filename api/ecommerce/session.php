<?php

require_once __DIR__ . '/auth.php';

requireMethod('GET');

header('Cache-Control: no-store');

$user = requireAuth();

apiResponse(
    true,
    'Session pengguna valid',
    $user,
    200
);