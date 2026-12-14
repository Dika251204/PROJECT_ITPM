<?php
require_once __DIR__.'/../api/ecommerce/order_service.php';
try{requireMethod('POST');$actor=orderWebActor('admin','../auth/login.php');authFormCsrf();$r=paymentReview($actor,catalogId($_POST['id_pembayaran']??null),authString($_POST,'aksi'));$id=$r['id_pesanan'];header('Location: detail_pesanan.php?id='.$id,true,303);exit;}catch(Throwable $e){authFormError($e);}
