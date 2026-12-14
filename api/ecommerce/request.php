<?php

require_once __DIR__ . '/response.php';

function requireMethod(string ...$allowedMethods): void
{
    $method = $_SERVER['REQUEST_METHOD'] ?? '';

    if (!in_array($method, $allowedMethods, true)) {
        header('Allow: ' . implode(', ', $allowedMethods));

        apiResponse(
            false,
            'Method tidak diizinkan',
            null,
            405
        );
    }
}

function readJsonBody(): array
{
    $contentType = strtolower(
        trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])
    );

    if ($contentType !== 'application/json') {
        apiResponse(
            false,
            'Content-Type harus application/json',
            null,
            415
        );
    }

    $raw = file_get_contents(
        'php://input',
        false,
        null,
        0,
        1048577
    );

    if ($raw === false || trim($raw) === '') {
        apiResponse(false, 'Request body kosong', null, 400);
    }

    if (strlen($raw) > 1048576) {
        apiResponse(false, 'Request body terlalu besar', null, 413);
    }

    try {
        $data = json_decode(
            $raw,
            false,
            512,
            JSON_THROW_ON_ERROR
        );
    } catch (JsonException $e) {
        apiResponse(
            false,
            'Format JSON tidak valid',
            null,
            400
        );
    }

    if (!$data instanceof stdClass) {
        apiResponse(
            false,
            'Request harus berupa JSON object',
            null,
            400
        );
    }

    return (array) $data;
}