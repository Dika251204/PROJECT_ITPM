<?php
require_once __DIR__.'/../api/ecommerce/catalog_service.php';
$actor=catalogWebActor('penjual');
$conn=apiDatabase();
try {
    requireMethod('GET','POST');
    if($_SERVER['REQUEST_METHOD']==='GET'){ $id=catalogId($_GET['id']??null);productGet($id,$actor);catalogConfirm('Hapus produk?',['id'=>$id],'produk.php'); }
    authFormCsrf();productDelete($actor,catalogId($_POST['id']??null));header('Location: produk.php');exit;
} catch(Throwable $e){authFormError($e);}
