<?php
require_once __DIR__.'/api/ecommerce/cart_service.php';
try {
    requireMethod('POST');
    $actor=cartFormActor();
    authFormCsrf();
    $order=checkoutCreate($actor,$_POST);
    header("Location: pesanan.php?id=".$order['id_pesanan']);
    exit;
} catch(Throwable $e){authFormError($e);}
