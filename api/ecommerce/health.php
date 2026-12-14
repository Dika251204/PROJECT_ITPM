
<?php

require_once __DIR__ . '/response.php';
require_once __DIR__ . '/request.php';
require_once __DIR__ . '/database.php';

ini_set('display_errors', '0');

requireMethod('GET');

try {
    $conn = apiDatabase();

    $conn->query('SELECT 1');

    apiResponse(
        true,
        'Backend E-Commerce berjalan dengan baik',
        [
            'service' => 'UINMA E-Commerce API',
            'version' => '1.0.0',
            'database' => 'connected'
        ],
        200
    );

} catch (Throwable $e) {
    error_log($e->getMessage());

    apiResponse(
        false,
        'Backend mengalami gangguan',
        null,
        503
    );
}
