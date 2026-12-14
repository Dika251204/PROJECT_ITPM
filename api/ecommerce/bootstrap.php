<?php

ini_set('display_errors', '0');
ini_set('log_errors', '1');

require_once __DIR__ . '/response.php';
require_once __DIR__ . '/request.php';
require_once __DIR__ . '/database.php';

set_exception_handler(function (Throwable $e): void {
    error_log($e->getMessage());

    apiResponse(
        false,
        'Terjadi kesalahan pada server',
        null,
        500
    );
});