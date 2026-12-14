<?php
require_once __DIR__.'/cart_service.php';
requireMethod('GET','POST');
header('Cache-Control: no-store');
authApiAction(function(){
    $actor=requireRole('user');
    if($_SERVER['REQUEST_METHOD']==='GET') {
        $cart=cartSnapshot($actor);
        apiResponse(true,'Ringkasan checkout',['items'=>$cart['items'],'subtotal'=>$cart['total'],'biaya_pengiriman'=>'0.00','total_harga'=>$cart['total']]);
    }
    requireCsrfToken();
    apiResponse(true,'Pesanan berhasil dibuat',checkoutCreate($actor,readJsonBody()),201);
});
