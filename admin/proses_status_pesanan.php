<?php
require_once __DIR__.'/../api/ecommerce/order_service.php';
try{requireMethod('POST');$actor=orderWebActor('admin','../auth/login.php');authFormCsrf();$id=catalogId($_POST['id_pesanan']??null);orderChange($actor,$id,authString($_POST,'status'));header('Location: detail_pesanan.php?id='.$id,true,303);exit;}catch(Throwable $e){authFormError($e);}
