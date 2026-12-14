<?php
require_once __DIR__.'/../api/ecommerce/user_service.php';
require_once __DIR__.'/../api/ecommerce/catalog_service.php';
requireMethod('GET','POST');header('Cache-Control: no-store');
$actor=catalogWebActor('admin');
function uh(mixed $v): string { return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8'); }
$error='';
try{
    if($_SERVER['REQUEST_METHOD']==='POST'){
        authFormCsrf();$id=userId($_POST['id']??null);$action=authString($_POST,'action');
        if($action==='delete') { if(($_POST['confirm']??'')!=='yes')userError('Konfirmasi penghapusan wajib');userDelete($actor,$id); }
        elseif($action==='edit')userUpdate($actor,$id,array_intersect_key($_POST,array_flip(['nama','email','nomor_telepon','role','status_akun'])));
        else userError('Aksi tidak valid');
        header('Location: users.php',true,303);exit;
    }
    $list=userList($actor,$_GET);$detail=isset($_GET['id'])?userGet($actor,userId($_GET['id'])):null;
}catch(AuthInputError $e){http_response_code($e->getCode());$error=$e->getMessage();$list=['items'=>[],'total'=>0,'page'=>1,'limit'=>20];$detail=null;}
?>
<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Kelola Pengguna</title></head><body>
<a href="index.php">Kembali ke Dashboard</a><h1>Kelola Pengguna</h1>
<?php if($error!==''): ?><p role="alert"><?=uh($error)?></p><?php endif; ?>
<form method="get"><label>Cari nama/email <input name="q" maxlength="150" value="<?=uh(is_string($_GET['q']??null)?$_GET['q']:'')?>"></label>
<label>Role <select name="role"><option value="">Semua</option><?php foreach(['user','penjual','admin'] as $r): ?><option value="<?=$r?>" <?=($_GET['role']??'')===$r?'selected':''?>><?=$r?></option><?php endforeach;?></select></label>
<label>Status <select name="status_akun"><option value="">Semua</option><?php foreach(['aktif','nonaktif'] as $s): ?><option value="<?=$s?>" <?=($_GET['status_akun']??'')===$s?'selected':''?>><?=$s?></option><?php endforeach;?></select></label><button>Cari</button></form>
<p>Total: <?=uh($list['total'])?></p>
<table border="1" cellpadding="8"><thead><tr><th>ID</th><th>Nama</th><th>Email</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
<?php foreach($list['items'] as $u):?><tr><?php foreach(['id_user','nama','email','role','status_akun'] as $k):?><td><?=uh($u[$k])?></td><?php endforeach;?><td><a href="users.php?id=<?=uh($u['id_user'])?>">Detail</a></td></tr><?php endforeach;?></tbody></table>
<?php $f=array_intersect_key($_GET,array_flip(['q','role','status_akun','limit']));if($list['page']>1):?><a href="?<?=uh(http_build_query($f+['page'=>$list['page']-1]))?>">Sebelumnya</a><?php endif;?>
<?php if($list['page']*$list['limit']<$list['total']):?><a href="?<?=uh(http_build_query($f+['page'=>$list['page']+1]))?>">Berikutnya</a><?php endif;?>
<?php if($detail):?><h2>Detail pengguna #<?=uh($detail['id_user'])?></h2><p><?=uh($detail['nama'])?> | <?=uh($detail['email'])?> | <?=uh($detail['role'])?> | <?=uh($detail['status_akun'])?> | <?=uh($detail['nomor_telepon']??'-')?></p>
<?php if($detail['role']!=='admin'):?><form method="post"><?=catalogHidden()?><input type="hidden" name="id" value="<?=uh($detail['id_user'])?>"><input type="hidden" name="action" value="edit">
<label>Nama <input name="nama" required maxlength="150" value="<?=uh($detail['nama'])?>"></label><br><label>Email <input type="email" name="email" required maxlength="254" value="<?=uh($detail['email'])?>"></label><br><label>Telepon <input name="nomor_telepon" maxlength="25" value="<?=uh($detail['nomor_telepon']??'')?>"></label><br>
<label>Role <select name="role"><?php foreach(['user','penjual'] as $r):?><option value="<?=$r?>" <?=$detail['role']===$r?'selected':''?>><?=$r?></option><?php endforeach;?></select></label><br><label>Status <select name="status_akun"><?php foreach(['aktif','nonaktif'] as $s):?><option value="<?=$s?>" <?=$detail['status_akun']===$s?'selected':''?>><?=$s?></option><?php endforeach;?></select></label><button>Simpan</button></form>
<form method="post"><?=catalogHidden()?><input type="hidden" name="id" value="<?=uh($detail['id_user'])?>"><input type="hidden" name="action" value="delete"><label><input type="checkbox" name="confirm" value="yes" required> Saya konfirmasi penghapusan akun tanpa riwayat/relasi</label><button>Hapus akun</button></form><?php endif;endif;?>
</body></html>
