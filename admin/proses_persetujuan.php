<?php
require_once __DIR__.'/../api/ecommerce/catalog_service.php';
$actor=catalogWebActor('admin');
$conn=apiDatabase();
try {
requireMethod('GET','POST');
if($_SERVER['REQUEST_METHOD']==='GET'){ $id=catalogId($_GET['id']??null);$aksi=$_GET['aksi']??'';if(!in_array($aksi,['setuju','tolak'],true)) catalogError('Aksi tidak valid');productGet($id,$actor);catalogConfirm('Konfirmasi persetujuan produk?',['id'=>$id,'aksi'=>$aksi],'produk_masuk.php'); }
authFormCsrf();$aksi=$_POST['aksi']??'';if(!in_array($aksi,['setuju','tolak'],true)) catalogError('Aksi tidak valid');productApprove($actor,catalogId($_POST['id']??null),$aksi==='setuju'?'disetujui':'ditolak');header('Location: produk_masuk.php');exit;
} catch(Throwable $e){authFormError($e);}
