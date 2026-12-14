<?php
require_once __DIR__.'/api/ecommerce/cart_service.php';
try {
    requireMethod('POST');
    $actor=cartFormActor();
    authFormCsrf();
    cartAdd($actor,$_POST);
    header('Location: keranjang.php');
    exit;
} catch(Throwable $e){authFormError($e);}
