<?php
require_once __DIR__.'/auth_service.php';

function userError(string $message,int $code=422): never { throw new AuthInputError($message,$code); }
function userId(mixed $value): int {
    $id=filter_var($value,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>4294967295]]);
    if($id===false) userError('ID pengguna tidak valid');
    return $id;
}
function userPublicColumns(): string { return 'id_user,nama,email,role,nomor_telepon,status_akun,created_at,updated_at'; }
function userAdmin(array $actor): void { if(($actor['role']??'')!=='admin')userError('Akses ditolak',403); }
function userGet(array $actor,int $id): array {
    userAdmin($actor);
    $row=apiDatabase()->execute_query('SELECT '.userPublicColumns().' FROM users WHERE id_user=?',[$id])->fetch_assoc();
    if(!$row)userError('Pengguna tidak ditemukan',404);
    return $row;
}
function userList(array $actor,array $filter): array {
    userAdmin($actor);$db=apiDatabase();$conditions=[];$params=[];
    $q=trim(authString($filter,'q'));$role=authString($filter,'role');$status=authString($filter,'status_akun');
    if(mb_strlen($q)>150)userError('Pencarian terlalu panjang');
    if($q!==''){ $conditions[]='(LOCATE(?,nama)>0 OR LOCATE(?,email)>0)';$params[]=$q;$params[]=$q; }
    if($role!==''){if(!in_array($role,['admin','penjual','user'],true))userError('Role tidak valid');$conditions[]='role=?';$params[]=$role;}
    if($status!==''){if(!in_array($status,['aktif','nonaktif'],true))userError('Status tidak valid');$conditions[]='status_akun=?';$params[]=$status;}
    $page=userId($filter['page']??1);$limit=userId($filter['limit']??20);
    if($limit>100||$page>100000)userError('Pagination tidak valid');
    $where=$conditions?' WHERE '.implode(' AND ',$conditions):'';
    $total=(int)$db->execute_query('SELECT COUNT(*) FROM users'.$where,$params)->fetch_row()[0];
    $items=$db->execute_query('SELECT '.userPublicColumns().' FROM users'.$where.' ORDER BY id_user DESC LIMIT '.$limit.' OFFSET '.(($page-1)*$limit),$params)->fetch_all(MYSQLI_ASSOC);
    return ['items'=>$items,'total'=>$total,'page'=>$page,'limit'=>$limit];
}
function userLocked(mysqli $db,int $id): array {
    $row=$db->execute_query('SELECT '.userPublicColumns().' FROM users WHERE id_user=? FOR UPDATE',[$id])->fetch_assoc();
    if(!$row)userError('Pengguna tidak ditemukan',404);
    if($row['role']==='admin')userError('Akun admin tidak dapat diubah melalui modul ini',403);
    return $row;
}
function userUpdate(array $actor,int $id,array $input): array {
    userAdmin($actor);$db=apiDatabase();$db->begin_transaction();
    try {
        $old=userLocked($db,$id);$allowed=['nama','email','nomor_telepon','role','status_akun'];
        if(!$input||array_diff(array_keys($input),$allowed))userError('Kolom pembaruan tidak valid');
        $name=trim(authString($input+['nama'=>$old['nama']],'nama'));
        $email=authEmail($input+['email'=>$old['email']]);
        $phone=trim(authString($input+['nomor_telepon'=>$old['nomor_telepon']??''],'nomor_telepon'));
        $role=authString($input+['role'=>$old['role']],'role');$status=authString($input+['status_akun'=>$old['status_akun']],'status_akun');
        if($name===''||mb_strlen($name)>150)userError('Nama tidak valid');
        if($phone!==''&&!preg_match('/^\+?[0-9][0-9 ()-]{5,23}$/D',$phone))userError('Nomor telepon tidak valid');
        if(!in_array($role,['user','penjual'],true))userError('Role tidak diizinkan',403);
        if(!in_array($status,['aktif','nonaktif'],true))userError('Status tidak valid');
        if($old['role']==='penjual'&&$role==='user'&&(int)$db->execute_query('SELECT COUNT(*) FROM produk WHERE id_penjual=?',[$id])->fetch_row()[0]>0)userError('Penjual masih memiliki produk',409);
        $db->execute_query('UPDATE users SET nama=?,email=?,nomor_telepon=?,role=?,status_akun=? WHERE id_user=?',[$name,$email,$phone===''?null:$phone,$role,$status,$id]);
        $result=userGet($actor,$id);$db->commit();return $result;
    }catch(Throwable $e){$db->rollback();if($e instanceof mysqli_sql_exception&&$e->getCode()===1062)userError('Email sudah terdaftar',409);throw $e;}
}
function userDelete(array $actor,int $id): void {
    userAdmin($actor);$db=apiDatabase();$db->begin_transaction();
    try {
        userLocked($db,$id);
        if((int)$db->execute_query('SELECT COUNT(*) FROM detail_keranjang d JOIN keranjang k ON k.id_keranjang=d.id_keranjang WHERE k.id_user=?',[$id])->fetch_row()[0]>0)userError('Keranjang masih berisi produk. Nonaktifkan akun saja.',409);
        $db->execute_query('DELETE FROM users WHERE id_user=?',[$id]);$db->commit();
    }catch(Throwable $e){$db->rollback();if($e instanceof mysqli_sql_exception&&$e->getCode()===1451)userError('Akun memiliki relasi transaksi atau produk. Nonaktifkan akun saja.',409);throw $e;}
}
