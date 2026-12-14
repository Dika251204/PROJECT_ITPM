<?php
require_once __DIR__.'/catalog_service.php';

function cartActor(array $actor): int {
    if (($actor['role'] ?? '') !== 'user') catalogError('Akses khusus pembeli',403);
    return (int)$actor['id_user'];
}
function cartTransaction(array $actor, callable $work): mixed {
    $uid=cartActor($actor); $db=apiDatabase(); $db->begin_transaction();
    try {
        $user=catalogQuery('SELECT role,status_akun FROM users WHERE id_user=? FOR UPDATE',[$uid])->fetch_assoc();
        if (!$user || $user['status_akun']!=='aktif') catalogError('Akun tidak aktif',401);
        if ($user['role']!=='user') catalogError('Akses khusus pembeli',403);
        $result=$work($uid); $db->commit(); return $result;
    } catch (Throwable $e) { $db->rollback(); throw $e; }
}
function cartHeader(int $uid, bool $create=false): ?int {
    if ($create) catalogQuery('INSERT INTO keranjang(id_user) VALUES (?) ON DUPLICATE KEY UPDATE id_keranjang=id_keranjang',[$uid]);
    $row=catalogQuery('SELECT id_keranjang FROM keranjang WHERE id_user=? FOR UPDATE',[$uid])->fetch_assoc();
    return $row?(int)$row['id_keranjang']:null;
}
function cartSnapshot(array $actor): array {
    $uid=cartActor($actor);
    $items=catalogQuery('SELECT d.id_detail_keranjang,d.id_produk,d.jumlah,p.nama_produk,p.harga,p.stok,p.status,CAST(d.jumlah*p.harga AS DECIMAL(30,2)) AS subtotal FROM keranjang k JOIN detail_keranjang d ON k.id_keranjang=d.id_keranjang JOIN produk p ON p.id_produk=d.id_produk WHERE k.id_user=? ORDER BY d.id_detail_keranjang DESC',[$uid])->fetch_all(MYSQLI_ASSOC);
    $total=catalogQuery('SELECT COALESCE(SUM(d.jumlah*p.harga),0.00) AS total FROM keranjang k JOIN detail_keranjang d ON k.id_keranjang=d.id_keranjang JOIN produk p ON p.id_produk=d.id_produk WHERE k.id_user=?',[$uid])->fetch_assoc()['total'];
    return ['items'=>$items,'total'=>$total];
}
function cartItem(int $cartId,int $detailId): array {
    return catalogQuery('SELECT id_detail_keranjang,id_produk,jumlah FROM detail_keranjang WHERE id_keranjang=? AND id_detail_keranjang=? FOR UPDATE',[$cartId,$detailId])->fetch_assoc() ?: catalogError('Item keranjang tidak ditemukan',404);
}
function cartStock(int $productId,int $qty): void {
    $p=catalogQuery('SELECT stok,status FROM produk WHERE id_produk=? FOR UPDATE',[$productId])->fetch_assoc();
    if (!$p || $p['status']!=='disetujui') catalogError('Produk tidak tersedia',404);
    if ($qty>(int)$p['stok']) catalogError('Stok tidak mencukupi',409);
}
function cartAdd(array $actor,array $data): array {
    $productId=catalogId($data['id_produk']??null); $qty=catalogId($data['jumlah']??1,1,2147483647);
    return cartTransaction($actor,function(int $uid) use($productId,$qty,$actor){
        $cartId=cartHeader($uid,true);
        $old=catalogQuery('SELECT jumlah FROM detail_keranjang WHERE id_keranjang=? AND id_produk=? FOR UPDATE',[$cartId,$productId])->fetch_assoc();
        $newQty=(int)($old['jumlah']??0)+$qty;
        cartStock($productId,$newQty);
        catalogQuery('INSERT INTO detail_keranjang(id_keranjang,id_produk,jumlah) VALUES (?,?,?) ON DUPLICATE KEY UPDATE jumlah=?',[$cartId,$productId,$newQty,$newQty]);
        return cartSnapshot($actor);
    });
}
function cartUpdate(array $actor,int $detailId,array $data): array {
    return cartTransaction($actor,function(int $uid) use($detailId,$data,$actor){
        $cartId=cartHeader($uid); if($cartId===null) catalogError('Item keranjang tidak ditemukan',404);
        $item=cartItem($cartId,$detailId);
        if (isset($data['aksi'])) {
            if (!in_array($data['aksi'],['tambah','kurang'],true)) catalogError('Aksi tidak valid');
            $qty=(int)$item['jumlah']+($data['aksi']==='tambah'?1:-1);
        } else $qty=catalogId($data['jumlah']??null,1,2147483647);
        if ($qty===0) catalogQuery('DELETE FROM detail_keranjang WHERE id_detail_keranjang=? AND id_keranjang=?',[$detailId,$cartId]);
        else {
            if ($qty>(int)$item['jumlah']) cartStock((int)$item['id_produk'],$qty);
            catalogQuery('UPDATE detail_keranjang SET jumlah=? WHERE id_detail_keranjang=? AND id_keranjang=?',[$qty,$detailId,$cartId]);
        }
        return cartSnapshot($actor);
    });
}
function cartRemove(array $actor,int $detailId): array {
    return cartTransaction($actor,function(int $uid) use($detailId,$actor){
        $cartId=cartHeader($uid); if($cartId===null) catalogError('Item keranjang tidak ditemukan',404);
        cartItem($cartId,$detailId);
        catalogQuery('DELETE FROM detail_keranjang WHERE id_detail_keranjang=? AND id_keranjang=?',[$detailId,$cartId]);
        return cartSnapshot($actor);
    });
}
function checkoutCreate(array $actor,array $data): array {
    $address=catalogText($data,'alamat_pengiriman',1000);
    // Local prototype: free delivery, no tariff or courier integration yet.
    $shipping='0.00';
    return cartTransaction($actor,function(int $uid) use($address,$shipping){
        $cartId=cartHeader($uid); if($cartId===null) catalogError('Keranjang masih kosong',409);
        $items=catalogQuery('SELECT d.id_produk,d.jumlah,p.harga,p.stok,p.status FROM detail_keranjang d JOIN produk p ON p.id_produk=d.id_produk WHERE d.id_keranjang=? ORDER BY p.id_produk FOR UPDATE',[$cartId])->fetch_all(MYSQLI_ASSOC);
        if (!$items) catalogError('Keranjang masih kosong',409);
        foreach($items as $item){
            if($item['status']!=='disetujui') catalogError('Produk tidak tersedia untuk checkout',409);
            if((int)$item['jumlah']>(int)$item['stok']) catalogError('Stok tidak mencukupi',409);
        }
        $totals=catalogQuery('SELECT SUM(d.jumlah*p.harga) AS subtotal, SUM(d.jumlah*p.harga)+CAST(? AS DECIMAL(15,2)) AS total FROM detail_keranjang d JOIN produk p ON p.id_produk=d.id_produk WHERE d.id_keranjang=?',[$shipping,$cartId])->fetch_assoc();
        $total=(string)$totals['total'];
        if (!preg_match('/^[0-9]{1,13}\.[0-9]{2}$/D',$total)) catalogError('Total pesanan melebihi batas',422);
        $db=apiDatabase();
        catalogQuery("INSERT INTO pesanan(id_user,total_harga,status,alamat_pengiriman,biaya_pengiriman) VALUES (?,?,'menunggu',?,?)",[$uid,$total,$address,$shipping]);
        $orderId=(int)$db->insert_id;
        foreach($items as $item){
            catalogQuery('INSERT INTO detail_pesanan(id_pesanan,id_produk,jumlah,harga) VALUES (?,?,?,?)',[$orderId,(int)$item['id_produk'],(int)$item['jumlah'],$item['harga']]);
            catalogQuery("UPDATE produk SET stok=stok-? WHERE id_produk=? AND stok>=? AND status='disetujui'",[(int)$item['jumlah'],(int)$item['id_produk'],(int)$item['jumlah']]);
            if($db->affected_rows!==1) catalogError('Stok tidak mencukupi',409);
        }
        catalogQuery('DELETE FROM detail_keranjang WHERE id_keranjang=?',[$cartId]);
        return ['id_pesanan'=>$orderId,'subtotal'=>$totals['subtotal'],'biaya_pengiriman'=>$shipping,'total_harga'=>$total,'status'=>'menunggu'];
    });
}
function cartFormActor(): array {
    startApiSession();
    if(empty($_SESSION['id_user'])) {header('Location: auth/login.php');exit;}
    return requireRole('user');
}
function cartFormToken(): string {return htmlspecialchars(csrfToken(),ENT_QUOTES,'UTF-8');}
