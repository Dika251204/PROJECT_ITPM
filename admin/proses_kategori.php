<?php
require_once __DIR__.'/../api/ecommerce/catalog_service.php';
$actor=catalogWebActor('admin');
$conn=apiDatabase();
try {
requireMethod('POST');authFormCsrf();categorySave($_POST,null);
header('Location: kategori.php');exit;
} catch(Throwable $e){authFormError($e);}
