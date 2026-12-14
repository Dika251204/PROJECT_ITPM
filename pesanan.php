<?php
require_once __DIR__.'/api/ecommerce/order_service.php';
try{$actor=orderWebActor('user','auth/login.php');if(!isset($_GET['id'])){header('Location: user/pesanan.php');exit;}$pesanan=orderDetail($actor,catalogId($_GET['id']));$detail=$pesanan['items'];}catch(Throwable $e){authFormError($e);}
?>

<!DOCTYPE html>
<html>

<head>

    <title>pesanan - uinma merch printhub</title>

</head>

<body>

<nav>

    <a href="index.php">home</a> |
    <a href="produk.php">produk</a> |
    <a href="keranjang.php">keranjang</a> |
    <a href="user/pesanan.php">pesanan saya</a> |
    <a href="auth/logout.php">logout</a>

</nav>

<hr>

<h1>detail pesanan</h1>

<p>
    nomor pesanan:
    <?php echo $pesanan['id_pesanan']; ?>
</p>

<p>
    tanggal:
    <?php echo $pesanan['tanggal_pesanan']; ?>
</p>

<p>
    status:
    <strong>
        <?php echo orderEsc($pesanan['status']); ?>
    </strong>
</p>

<hr>

<h2>detail pesanan</h2>

<?php foreach ($detail as $item) { ?>

    <?php

    $subtotal = $item['harga'] * $item['jumlah'];

    ?>

    <h3>
        <?php echo orderEsc($item['nama_produk']); ?>
    </h3>

    <p>
        jumlah:
        <?php echo $item['jumlah']; ?>
    </p>

    <p>
        harga:
        rp <?php echo number_format($item['harga'], 0, ',', '.'); ?>
    </p>

    <p>
        subtotal:
        rp <?php echo number_format($subtotal, 0, ',', '.'); ?>
    </p>

    <hr>

<?php } ?>

<h2>

    total:
    rp <?php echo number_format($pesanan['total_harga'], 0, ',', '.'); ?>

</h2>

<br>

<a href="produk.php">
    kembali belanja
</a>

<br><br>

<a href="user/pesanan.php">
    lihat pesanan saya
</a>

<?php foreach($pesanan['payments'] as $pay): ?><p>Pembayaran: <?= orderEsc($pay['metode_pembayaran']) ?> — <?= orderEsc($pay['status_pembayaran']) ?></p><?php endforeach; ?>
<?php if ($pesanan['status'] == 'menunggu' && (!$pesanan['payments'] || $pesanan['payments'][0]['status_pembayaran']==='ditolak')) { ?>

    <br><br>

    <a href="pembayaran.php?id=<?php echo $pesanan['id_pesanan']; ?>">
        lakukan pembayaran
    </a>

<?php } ?>

</body>

</html>