<?php
require_once __DIR__.'/../api/ecommerce/catalog_service.php';
$actor=catalogWebActor('admin');
$conn=apiDatabase();
try {
requireMethod('GET','POST');if($_SERVER['REQUEST_METHOD']==='GET'){ $id=catalogId($_GET['id']??null);categoryGet($id);catalogConfirm('Hapus kategori?',['id'=>$id],'kategori.php'); }
authFormCsrf();categoryDelete(catalogId($_POST['id']??null));
header('Location: kategori.php');exit;
} catch(Throwable $e){authFormError($e);}
