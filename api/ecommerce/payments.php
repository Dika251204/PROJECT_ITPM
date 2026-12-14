<?php
require_once __DIR__.'/order_service.php';requireMethod('GET','POST','PATCH');header('Cache-Control: no-store');
authApiAction(function(){
    $actor=requireRole('user','admin');$m=$_SERVER['REQUEST_METHOD'];
    if($m==='GET'){$id=catalogId($_GET['id_pesanan']??null);orderFind($actor,$id);apiResponse(true,'Pembayaran tersedia',orderPayments($id));}
    requireCsrfToken();
    if($m==='PATCH'){orderAdmin($actor);apiResponse(true,'Pembayaran diperiksa',paymentReview($actor,catalogId($_GET['id']??null),authString(readJsonBody(),'aksi')));}
    $multi=str_starts_with(strtolower($_SERVER['CONTENT_TYPE']??''),'multipart/form-data;');$d=$multi?$_POST:readJsonBody();
    apiResponse(true,'Pembayaran menunggu verifikasi',paymentSubmit($actor,catalogId($d['id_pesanan']??null),$d,$multi?($_FILES['bukti_pembayaran']??null):null),201);
});
