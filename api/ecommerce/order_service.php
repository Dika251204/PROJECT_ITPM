<?php
require_once __DIR__.'/cart_service.php';

function orderActor(array $actor): void {
    if(!in_array($actor['role']??null,['user','admin'],true)) catalogError('Akses ditolak',403);
}
function orderAdmin(array $actor): void {if(($actor['role']??null)!=='admin') catalogError('Akses ditolak',403);}
function orderStatuses(): array {return ['menunggu','diproses','dikirim','selesai','dibatalkan'];}
function orderFind(array $actor,int $id,bool $lock=false): array {
    orderActor($actor);
    $sql='SELECT o.id_pesanan,o.id_user,o.tanggal_pesanan,o.total_harga,o.status,o.alamat_pengiriman,o.biaya_pengiriman,u.nama,u.email FROM pesanan o JOIN users u ON u.id_user=o.id_user WHERE o.id_pesanan=?';$p=[$id];
    if($actor['role']==='user'){$sql.=' AND o.id_user=?';$p[]=(int)$actor['id_user'];}
    return catalogQuery($sql.($lock?' FOR UPDATE':''),$p)->fetch_assoc()?:catalogError('Pesanan tidak ditemukan',404);
}
function orderItems(int $id): array {
    return catalogQuery('SELECT d.id_detail_pesanan,d.id_produk,p.nama_produk,d.jumlah,d.harga,CAST(d.jumlah*d.harga AS DECIMAL(30,2)) AS subtotal FROM detail_pesanan d JOIN produk p ON p.id_produk=d.id_produk WHERE d.id_pesanan=? ORDER BY d.id_detail_pesanan',[$id])->fetch_all(MYSQLI_ASSOC);
}
function paymentPublic(array $row): array {
    $row['has_proof']=!empty($row['bukti_pembayaran']) && preg_match('/^proof_[a-f0-9]{32}\.(?:png|jpg|webp)$/D',$row['bukti_pembayaran'])===1;
    unset($row['bukti_pembayaran']);return $row;
}
function orderPayments(int $id): array {
    return array_map('paymentPublic',catalogQuery('SELECT * FROM pembayaran WHERE id_pesanan=? ORDER BY id_pembayaran DESC',[$id])->fetch_all(MYSQLI_ASSOC));
}
function orderDetail(array $actor,int $id): array {
    $o=orderFind($actor,$id);$o['items']=orderItems($id);$o['payments']=orderPayments($id);return $o;
}
function orderList(array $actor,array $filters=[]): array {
    orderActor($actor);$where=['1=1'];$p=[];
    if($actor['role']==='user'){$where[]='o.id_user=?';$p[]=(int)$actor['id_user'];}
    $status=authString($filters,'status');if($status!==''){if(!in_array($status,orderStatuses(),true))catalogError('Status tidak valid');$where[]='o.status=?';$p[]=$status;}
    $page=catalogId($filters['page']??1,1,100000);$limit=catalogId($filters['limit']??20,1,50);$offset=($page-1)*$limit;
    $from=' FROM pesanan o JOIN users u ON u.id_user=o.id_user WHERE '.implode(' AND ',$where);
    $total=(int)catalogQuery('SELECT COUNT(*)'.$from,$p)->fetch_row()[0];
    $rows=catalogQuery('SELECT o.id_pesanan,o.id_user,o.tanggal_pesanan,o.total_harga,o.status,u.nama,u.email'.$from." ORDER BY o.id_pesanan DESC LIMIT $limit OFFSET $offset",$p)->fetch_all(MYSQLI_ASSOC);
    foreach($rows as &$r){$r['items']=orderItems((int)$r['id_pesanan']);$payments=orderPayments((int)$r['id_pesanan']);$r['payment']=$payments[0]??null;}unset($r);
    return ['items'=>$rows,'page'=>$page,'limit'=>$limit,'total'=>$total,'total_pages'=>(int)ceil($total/$limit)];
}
function orderTx(callable $work): mixed {
    $db=apiDatabase();$db->begin_transaction();try{$r=$work();$db->commit();return $r;}catch(Throwable $e){$db->rollback();throw $e;}
}
function paymentDir(): string {
    $dir=getenv('ITPM_PAYMENT_DIR')?:dirname(__DIR__,4).'/private/PROJECT_ITPM/payment_proofs';
    if(!is_dir($dir)&&!mkdir($dir,0700,true)&&!is_dir($dir))throw new RuntimeException('Folder bukti tidak tersedia');
    $real=realpath($dir);$public=realpath(dirname(__DIR__,2));$doc=realpath($_SERVER['DOCUMENT_ROOT']??'');
    if(!$real||!$public)throw new RuntimeException('Lokasi bukti tidak valid');
    $norm=fn($s)=>strtolower(str_replace('\\','/',rtrim($s,'/\\'))).'/';
    if(str_starts_with($norm($real),$norm($public))||($doc&&str_starts_with($norm($real),$norm($doc))))throw new RuntimeException('Bukti harus di luar document root');
    return $real;
}
function paymentProof(?array $file): ?string {
    if(!$file||($file['error']??null)===UPLOAD_ERR_NO_FILE)return null;
    if(($file['error']??null)!==UPLOAD_ERR_OK||!is_string($file['tmp_name']??null)||!is_uploaded_file($file['tmp_name']))catalogError('Upload bukti gagal');
    $tmp=$file['tmp_name'];$size=filesize($tmp);$mime=(new finfo(FILEINFO_MIME_TYPE))->file($tmp);$info=@getimagesize($tmp);$ext=['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'][$mime]??null;
    if(!$size||$size>2097152||!$ext||!$info||$info['mime']!==$mime||$info[0]>6000||$info[1]>6000)catalogError('Bukti harus berupa JPG, PNG, WebP maksimal 2 MB dan 6000 px');
    $name='proof_'.bin2hex(random_bytes(16)).'.'.$ext;
    if(!move_uploaded_file($tmp,paymentDir().'/'.$name))throw new RuntimeException('Penyimpanan bukti gagal');return $name;
}
function paymentSubmit(array $actor,int $id,array $data,?array $file=null): array {
    if(($actor['role']??null)!=='user')catalogError('Akses khusus pembeli',403);
    $method=authString($data,'metode_pembayaran');if(!in_array($method,['transfer bank','qris','cash'],true))catalogError('Metode tidak valid');
    orderFind($actor,$id);$proof=paymentProof($file);
    if($method!=='cash'&&$proof===null)catalogError('Bukti pembayaran wajib');
    try{return orderTx(function()use($actor,$id,$method,$proof){
        $o=orderFind($actor,$id,true);if($o['status']!=='menunggu')catalogError('Pesanan tidak dapat dibayar',409);
        if(catalogQuery("SELECT id_pembayaran FROM pembayaran WHERE id_pesanan=? AND status_pembayaran IN ('menunggu','terverifikasi') FOR UPDATE",[$id])->num_rows)catalogError('Pembayaran sudah diajukan atau terverifikasi',409);
        catalogQuery("INSERT INTO pembayaran(id_pesanan,metode_pembayaran,bukti_pembayaran,status_pembayaran,nominal_pembayaran) VALUES (?,?,?,'menunggu',?)",[$id,$method,$proof,$o['total_harga']]);
        $payId=(int)apiDatabase()->insert_id;return paymentPublic(catalogQuery('SELECT * FROM pembayaran WHERE id_pembayaran=?',[$payId])->fetch_assoc());
    });}catch(Throwable $e){if($proof!==null)@unlink(paymentDir().'/'.$proof);throw $e;}
}
function paymentReview(array $actor,int $payId,string $decision): array {
    orderAdmin($actor);if(!in_array($decision,['terima','tolak'],true))catalogError('Aksi tidak valid');
    $initial=catalogQuery('SELECT id_pesanan FROM pembayaran WHERE id_pembayaran=?',[$payId])->fetch_assoc()?:catalogError('Pembayaran tidak ditemukan',404);
    $id=(int)$initial['id_pesanan'];
    return orderTx(function()use($actor,$id,$payId,$decision){
        $o=orderFind($actor,$id,true);$p=catalogQuery('SELECT * FROM pembayaran WHERE id_pembayaran=? AND id_pesanan=? FOR UPDATE',[$payId,$id])->fetch_assoc()?:catalogError('Pembayaran tidak ditemukan',404);
        if($o['status']!=='menunggu'||$p['status_pembayaran']!=='menunggu')catalogError('Pembayaran tidak dapat diverifikasi ulang',409);
        if($decision==='terima'&&($p['nominal_pembayaran']===null||(string)$p['nominal_pembayaran']!==(string)$o['total_harga']))catalogError('Nominal tidak sesuai',409);
        catalogQuery('UPDATE pembayaran SET status_pembayaran=? WHERE id_pembayaran=?',[$decision==='terima'?'terverifikasi':'ditolak',$payId]);
        if($decision==='terima')catalogQuery("UPDATE pesanan SET status='diproses' WHERE id_pesanan=?",[$id]);
        return orderDetail($actor,$id);
    });
}
function orderChange(array $actor,int $id,string $status): array {
    orderAdmin($actor);if(!in_array($status,orderStatuses(),true))catalogError('Status tidak valid');
    return orderTx(function()use($actor,$id,$status){
        $o=orderFind($actor,$id,true);$old=$o['status'];
        if(!in_array($status,match($old){'menunggu'=>['dibatalkan'],'diproses'=>['dikirim'],'dikirim'=>['selesai'],default=>[]},true))catalogError('Transisi status tidak diizinkan',409);
        if($status==='dibatalkan'){
            if(catalogQuery("SELECT id_pembayaran FROM pembayaran WHERE id_pesanan=? AND status_pembayaran='terverifikasi' FOR UPDATE",[$id])->num_rows)catalogError('Pesanan terbayar memerlukan proses refund',409);
            // Checkout already deducted stock; restore exactly once under the order lock.
            $items=catalogQuery('SELECT id_produk,SUM(jumlah) AS jumlah FROM detail_pesanan WHERE id_pesanan=? GROUP BY id_produk ORDER BY id_produk',[$id])->fetch_all(MYSQLI_ASSOC);
            foreach($items as $i)catalogQuery('UPDATE produk SET stok=stok+? WHERE id_produk=?',[$i['jumlah'],$i['id_produk']]);
            catalogQuery("UPDATE pembayaran SET status_pembayaran='ditolak' WHERE id_pesanan=? AND status_pembayaran='menunggu'",[$id]);
        }
        catalogQuery('UPDATE pesanan SET status=? WHERE id_pesanan=?',[$status,$id]);return orderDetail($actor,$id);
    });
}
function paymentReadProof(array $actor,int $payId): never {
    $p=catalogQuery('SELECT id_pesanan,bukti_pembayaran FROM pembayaran WHERE id_pembayaran=?',[$payId])->fetch_assoc()?:catalogError('Bukti tidak ditemukan',404);
    orderFind($actor,(int)$p['id_pesanan']);$name=$p['bukti_pembayaran'];
    if(!is_string($name)||!preg_match('/^proof_[a-f0-9]{32}\.(png|jpg|webp)$/D',$name,$m))catalogError('Bukti tidak ditemukan',404);
    $file=paymentDir().'/'.$name;if(!is_file($file))catalogError('Bukti tidak ditemukan',404);
    header('Cache-Control: private, no-store');header('X-Content-Type-Options: nosniff');header('Content-Type: '.['png'=>'image/png','jpg'=>'image/jpeg','webp'=>'image/webp'][$m[1]]);header('Content-Disposition: inline; filename="bukti.'.$m[1].'"');readfile($file);exit;
}
function orderWebActor(string $role,string $login): array {startApiSession();if(empty($_SESSION['id_user'])){header('Location: '.$login);exit;}header('Cache-Control: no-store');return requireRole($role);}
function orderEsc(mixed $v): string{return htmlspecialchars((string)$v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
