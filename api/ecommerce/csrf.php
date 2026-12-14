<?php

require_once __DIR__ . '/auth.php';

function csrfToken(): string
{
    startApiSession();

    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(
            random_bytes(32)
        );
    }

    return $_SESSION['csrf_token'];
}

function requireCsrfToken(): void
{
    startApiSession();

    $expected = $_SESSION['csrf_token'] ?? '';
    $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';

    if (
        $expected === '' ||
        $provided === '' ||
        !hash_equals($expected, $provided)
    ) {
        apiResponse(
            false,
            'CSRF token tidak valid',
            null,
            403
        );
    }
}