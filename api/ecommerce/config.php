<?php

function apiConfig(): array
{
    static $config = null;

    if ($config !== null) {
        return $config;
    }

    $path = getenv('ITPM_DB_CONFIG');

    if (!$path) {
        $path = dirname(__DIR__, 4)
            . '/private/PROJECT_ITPM/database.php';
    }

    if (!is_readable($path)) {
        throw new RuntimeException(
            'Konfigurasi database tidak tersedia'
        );
    }

    $config = require $path;

    if (!is_array($config)) {
        throw new RuntimeException(
            'Konfigurasi database tidak valid'
        );
    }

    return $config;
}