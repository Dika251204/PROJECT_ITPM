<?php
require_once __DIR__.'/../api/ecommerce/catalog_service.php';
$actor=catalogWebActor('penjual');
$conn=apiDatabase();
try {
    requireMethod('POST'); authFormCsrf();
    productSave($actor,$_POST,catalogId($_POST['id_produk']??null),$_FILES['gambar']??null);
    header('Location: produk.php');exit;
} catch(Throwable $e){authFormError($e);}
