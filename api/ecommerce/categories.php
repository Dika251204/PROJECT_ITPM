<?php
require_once __DIR__.'/catalog_service.php';
requireMethod('GET','POST','PATCH','DELETE');
authApiAction(function(){
    $m=$_SERVER['REQUEST_METHOD'];$id=isset($_GET['id'])?catalogId($_GET['id']):null;
    if($m==='GET') apiResponse(true,'Kategori tersedia',$id===null?categoryList():categoryGet($id));
    requireRole('admin');requireCsrfToken();
    if($m==='POST') apiResponse(true,'Kategori dibuat',categorySave(readJsonBody()),201);
    if($id===null) catalogError('ID kategori wajib');
    if($m==='PATCH') apiResponse(true,'Kategori diperbarui',categorySave(readJsonBody(),$id));
    categoryDelete($id);apiResponse(true,'Kategori dihapus');
});
