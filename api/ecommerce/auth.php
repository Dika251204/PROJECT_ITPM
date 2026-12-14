<?php

require_once __DIR__ . '/bootstrap.php';

function startApiSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => !empty($_SERVER['HTTPS'])
            && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    session_start();
}

function requireAuth(): array
{
    startApiSession();

    $idUser = filter_var(
        $_SESSION['id_user'] ?? null,
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );

    if (!$idUser) {
        apiResponse(
            false,
            'Silakan login terlebih dahulu',
            null,
            401
        );
    }

    $conn = apiDatabase();

    $stmt = $conn->prepare(
        'SELECT id_user, nama, email, role, status_akun
         FROM users
         WHERE id_user = ?
         LIMIT 1'
    );

    $stmt->bind_param('i', $idUser);
    $stmt->execute();

    $user = $stmt->get_result()->fetch_assoc();

    $stmt->close();

    if (!$user || $user['status_akun'] !== 'aktif') {
        $_SESSION = [];

        session_destroy();

        apiResponse(
            false,
            'Akun tidak tersedia atau tidak aktif',
            null,
            401
        );
    }

    return $user;
}

function requireRole(string ...$allowedRoles): array
{
    $user = requireAuth();

    if (!in_array($user['role'], $allowedRoles, true)) {
        apiResponse(
            false,
            'Anda tidak memiliki hak akses',
            null,
            403
        );
    }

    return $user;
}