<?php
require_once __DIR__ . '/auth_service.php';

function catalogError(string $message, int $status=422): never { throw new AuthInputError($message,$status); }
function catalogId(mixed $value, int $min=1, int $max=4294967295): int {
    if ((!is_int($value) && !is_string($value)) || !preg_match('/^[0-9]+$/D',(string)$value)) catalogError('ID atau jumlah tidak valid');
    $v=filter_var($value,FILTER_VALIDATE_INT,['options'=>['min_range'=>$min,'max_range'=>$max]]);
    if($v===false) catalogError('ID atau jumlah tidak valid');
    return $v;
}
function catalogText(array $d,string $key,int $max,bool $required=true): string {
    $s=trim(authString($d,$key));
    if(($required && $s==='') || mb_strlen($s)>$max || str_contains($s,"\0")) catalogError('Input '.$key.' tidak valid');
    return $s;
}
function catalogQuery(string $sql,array $params=[]): mysqli_result|bool {
    try { return apiDatabase()->execute_query($sql,$params); }
    catch(mysqli_sql_exception $e) {
        if($e->getCode()===1062) catalogError('Data sudah tersedia',409);
        if($e->getCode()===1451) catalogError('Data masih digunakan',409);
        if($e->getCode()===1452) catalogError('Relasi data tidak valid',422);
        throw $e;
    }
}
function categoryList(): array { return catalogQuery('SELECT id_kategori,nama_kategori FROM kategori ORDER BY nama_kategori')->fetch_all(MYSQLI_ASSOC); }
function categoryGet(int $id): array {
    return catalogQuery('SELECT * FROM kategori WHERE id_kategori=?',[$id])->fetch_assoc() ?: catalogError('Kategori tidak ditemukan',404);
}
function categorySave(array $data,?int $id=null): array {
    $name=catalogText($data,'nama_kategori',100);
    if($id===null) { catalogQuery('INSERT INTO kategori(nama_kategori) VALUES (?)',[$name]); $id=(int)apiDatabase()->insert_id; }
    else { categoryGet($id); catalogQuery('UPDATE kategori SET nama_kategori=? WHERE id_kategori=?',[$name,$id]); }
    return categoryGet($id);
}
function categoryDelete(int $id): void { categoryGet($id); catalogQuery('DELETE FROM kategori WHERE id_kategori=?',[$id]); }
function catalogActor(array $actor): void { if(!in_array($actor['role']??null,['admin','penjual'],true)) catalogError('Akses ditolak',403); }
function productGet(int $id,?array $actor=null): array {
    $sql='SELECT p.*, k.nama_kategori FROM produk p JOIN kategori k ON k.id_kategori=p.id_kategori WHERE p.id_produk=?'; $p=[$id];
    if($actor===null) $sql.=" AND p.status='disetujui'";
    else { catalogActor($actor); if($actor['role']==='penjual') {$sql.=' AND p.id_penjual=?';$p[]=(int)$actor['id_user'];} }
    return catalogQuery($sql,$p)->fetch_assoc() ?: catalogError('Produk tidak ditemukan',404);
}
function productList(?array $actor=null): array {
    $sql='SELECT p.*, k.nama_kategori FROM produk p JOIN kategori k ON k.id_kategori=p.id_kategori';$p=[];
    if($actor===null) $sql.=" WHERE p.status='disetujui'";
    else { catalogActor($actor);if($actor['role']==='penjual'){$sql.=' WHERE p.id_penjual=?';$p[]=(int)$actor['id_user'];} }
    return catalogQuery($sql.' ORDER BY p.id_produk DESC LIMIT 100',$p)->fetch_all(MYSQLI_ASSOC);
}
function productImage(?array $file): ?string {
    if($file===null || ($file['error']??null)===UPLOAD_ERR_NO_FILE) return null;
    if(($file['error']??null)!==UPLOAD_ERR_OK || !is_string($file['tmp_name']??null) || !is_uploaded_file($file['tmp_name'])) catalogError('Upload gambar gagal');
    $tmp=$file['tmp_name']; $size=filesize($tmp);
    if($size===false || $size<1 || $size>2097152) catalogError('Ukuran gambar maksimal 2 MB');
    $mime=(new finfo(FILEINFO_MIME_TYPE))->file($tmp); $info=@getimagesize($tmp);
    $ext=['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'][$mime]??null;
    if(!$ext || !$info || $info['mime']!==$mime || $info[0]>6000 || $info[1]>6000) catalogError('Gambar harus JPG, PNG atau WebP, maksimal 6000 px');
    $dir=dirname(__DIR__,2).'/uploads/produk';
    if(!is_dir($dir) && !mkdir($dir,0755,true)) throw new RuntimeException('Folder gambar gagal dibuat');
    $name='produk_'.bin2hex(random_bytes(16)).'.'.$ext;
    if(!move_uploaded_file($tmp,$dir.'/'.$name)) throw new RuntimeException('Gambar gagal disimpan');
    return $name;
}
function productSave(array $actor,array $data,?int $id=null,?array $file=null): array {
    catalogActor($actor); $old=$id===null?null:productGet($id,$actor);
    $cat=catalogId($data['id_kategori']??null); categoryGet($cat);
    $name=catalogText($data,'nama_produk',150); $desc=catalogText($data,'deskripsi',10000,false);
    $price=$data['harga']??null;
    if((!is_string($price)&&!is_int($price)&&!is_float($price)) || !preg_match('/^[0-9]{1,13}(?:\.[0-9]{1,2})?$/D',(string)$price)) catalogError('Harga tidak valid');
    $price=(string)$price;$stock=catalogId($data['stok']??null,0,2147483647);
    $new=productImage($file);$image=$new??$old['gambar']??'';
    $seller=$actor['role']==='penjual'?(int)$actor['id_user']:null;
    $status=$seller!==null?'menunggu':($old['status']??'disetujui');
    try {
        if($id===null){catalogQuery('INSERT INTO produk(id_kategori,id_penjual,nama_produk,deskripsi,harga,stok,gambar,status) VALUES (?,?,?,?,?,?,?,?)',[$cat,$seller,$name,$desc,$price,$stock,$image,$status]);$id=(int)apiDatabase()->insert_id;}
        else {
            $sql='UPDATE produk SET id_kategori=?,nama_produk=?,deskripsi=?,harga=?,stok=?,gambar=?,status=? WHERE id_produk=?';$params=[$cat,$name,$desc,$price,$stock,$image,$status,$id];
            if($seller!==null){$sql.=' AND id_penjual=?';$params[]=$seller;} catalogQuery($sql,$params);
        }
    } catch(Throwable $e){if($new!==null) @unlink(dirname(__DIR__,2).'/uploads/produk/'.$new);throw $e;}
    // Old images retained to avoid deleting shared or historically referenced files.
    return productGet($id,$actor);
}
function productDelete(array $actor,int $id): void {
    productGet($id,$actor);$sql='DELETE FROM produk WHERE id_produk=?';$p=[$id];
    if($actor['role']==='penjual'){$sql.=' AND id_penjual=?';$p[]=(int)$actor['id_user'];} catalogQuery($sql,$p);
}
function productApprove(array $actor,int $id,string $status): array {
    if(($actor['role']??null)!=='admin') catalogError('Akses ditolak',403);
    if(!in_array($status,['disetujui','ditolak'],true)) catalogError('Status tidak valid');
    productGet($id,$actor);catalogQuery("UPDATE produk SET status=? WHERE id_produk=? AND status='menunggu'",[$status,$id]);
    if(apiDatabase()->affected_rows!==1) catalogError('Produk tidak sedang menunggu persetujuan',409);
    return productGet($id,$actor);
}
function catalogWebActor(string $role): array {
    startApiSession();if(empty($_SESSION['id_user'])){header('Location: ../auth/login.php');exit;}
    return requireRole($role);
}
function catalogHidden(): string { return '<input type="hidden" name="csrf_token" value="'.htmlspecialchars(csrfToken(),ENT_QUOTES,'UTF-8').'">'; }
function catalogConfirm(string $title,array $fields,string $back): never {
    header('Content-Type: text/html; charset=utf-8');header('Cache-Control: no-store');
    echo '<!doctype html><html lang="id"><meta charset="utf-8"><title>Konfirmasi</title><h2>'.htmlspecialchars($title).'</h2><form method="post">'.catalogHidden();
    foreach($fields as $k=>$v) echo '<input type="hidden" name="'.htmlspecialchars($k,ENT_QUOTES).'" value="'.htmlspecialchars((string)$v,ENT_QUOTES).'">';
    echo '<button type="submit">Konfirmasi</button></form><a href="'.htmlspecialchars($back,ENT_QUOTES).'">Batal</a></html>';exit;
}
