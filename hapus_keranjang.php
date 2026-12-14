<?php
require_once __DIR__.'/api/ecommerce/cart_service.php';
try {
    requireMethod('POST');
    $actor=cartFormActor();
    authFormCsrf();
    cartRemove($actor,catalogId($_POST['id']??null));
    header('Location: keranjang.php');
    exit;
} catch(Throwable $e){authFormError($e);}
