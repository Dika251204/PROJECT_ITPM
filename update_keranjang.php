<?php
require_once __DIR__.'/api/ecommerce/cart_service.php';
try {
    requireMethod('POST');
    $actor=cartFormActor();
    authFormCsrf();
    cartUpdate($actor,catalogId($_POST['id']??null),$_POST);
    header('Location: keranjang.php');
    exit;
} catch(Throwable $e){authFormError($e);}
