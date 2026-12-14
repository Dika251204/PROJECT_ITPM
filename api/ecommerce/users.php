<?php
require_once __DIR__.'/user_service.php';
requireMethod('GET','PATCH','DELETE');header('Cache-Control: no-store');
authApiAction(function(){
    $actor=requireRole('admin');$id=isset($_GET['id'])?userId($_GET['id']):null;
    if($_SERVER['REQUEST_METHOD']==='GET')apiResponse(true,'Data pengguna tersedia',$id===null?userList($actor,$_GET):userGet($actor,$id));
    requireCsrfToken();if($id===null)userError('ID pengguna wajib');
    if($_SERVER['REQUEST_METHOD']==='PATCH')apiResponse(true,'Pengguna diperbarui',userUpdate($actor,$id,readJsonBody()));
    userDelete($actor,$id);apiResponse(true,'Pengguna dihapus');
});
