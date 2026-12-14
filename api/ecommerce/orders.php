<?php
require_once __DIR__.'/order_service.php';
requireMethod('GET','PATCH');header('Cache-Control: no-store');
authApiAction(function(){
    $actor=requireRole('user','admin');$id=isset($_GET['id'])?catalogId($_GET['id']):null;
    if($_SERVER['REQUEST_METHOD']==='GET')apiResponse(true,'Pesanan tersedia',$id===null?orderList($actor,$_GET):orderDetail($actor,$id));
    orderAdmin($actor);requireCsrfToken();if($id===null)catalogError('ID pesanan wajib');apiResponse(true,'Status diperbarui',orderChange($actor,$id,authString(readJsonBody(),'status')));
});
