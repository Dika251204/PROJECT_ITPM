<?php
require_once __DIR__ . '/csrf.php';
requireMethod('GET');
header('Cache-Control: no-store');
apiResponse(true,'Token tersedia',['csrf_token'=>csrfToken()]);
