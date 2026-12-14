<?php
require_once __DIR__.'/catalog_service.php';
requireMethod('GET','POST','PATCH','DELETE');
authApiAction(function(){
    $m=$_SERVER['REQUEST_METHOD'];$id=isset($_GET['id'])?catalogId($_GET['id']):null;
    if($m==='GET'){
        if(($_GET['scope']??'')==='manage') header('Cache-Control: no-store');
        $actor=($_GET['scope']??'')==='manage'?requireRole('admin','penjual'):null;
        apiResponse(true,'Produk tersedia',$id===null?productList($actor):productGet($id,$actor));
    }
    $actor=requireRole('admin','penjual');requireCsrfToken();
    if($m==='POST'){
        if(isset($_GET['action']) && $_GET['action']==='approve') {
            if($id===null) catalogError('ID produk wajib');
            apiResponse(true,'Status diperbarui',productApprove($actor,$id,authString(readJsonBody(),'status')));
        }
        $multipart=str_starts_with(strtolower($_SERVER['CONTENT_TYPE']??''),'multipart/form-data;');
        $d=$multipart?$_POST:readJsonBody();
        apiResponse(true,$id===null?'Produk dibuat':'Produk diperbarui',productSave($actor,$d,$id,$multipart?($_FILES['gambar']??null):null),$id===null?201:200);
    }
    if($id===null) catalogError('ID produk wajib');
    if($m==='PATCH') apiResponse(true,'Produk diperbarui',productSave($actor,readJsonBody(),$id));
    productDelete($actor,$id);apiResponse(true,'Produk dihapus');
});
