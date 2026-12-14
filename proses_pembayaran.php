<?php
require_once __DIR__.'/api/ecommerce/order_service.php';
try{requireMethod('POST');$actor=orderWebActor('user','auth/login.php');authFormCsrf();$id=catalogId($_POST['id_pesanan']??null);paymentSubmit($actor,$id,$_POST,$_FILES['bukti_pembayaran']??null);header('Location: pesanan.php?id='.$id,true,303);exit;}catch(Throwable $e){authFormError($e);}
