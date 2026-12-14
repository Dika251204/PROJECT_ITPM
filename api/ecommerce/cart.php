<?php
require_once __DIR__.'/cart_service.php';
requireMethod('GET','POST','PATCH','DELETE');
header('Cache-Control: no-store');
authApiAction(function(){
    $actor=requireRole('user'); $method=$_SERVER['REQUEST_METHOD'];
    if($method==='GET') {
        $cart=cartSnapshot($actor);
        if(isset($_GET['id'])) {
            $id=catalogId($_GET['id']);
            foreach($cart['items'] as $item) if((int)$item['id_detail_keranjang']===$id) apiResponse(true,'Item tersedia',$item);
            catalogError('Item keranjang tidak ditemukan',404);
        }
        apiResponse(true,'Keranjang tersedia',$cart);
    }
    requireCsrfToken();
    if($method==='POST') apiResponse(true,'Produk ditambahkan',cartAdd($actor,readJsonBody()),200);
    $id=catalogId($_GET['id']??null);
    if($method==='PATCH') apiResponse(true,'Keranjang diperbarui',cartUpdate($actor,$id,readJsonBody()));
    apiResponse(true,'Item dihapus',cartRemove($actor,$id));
});
