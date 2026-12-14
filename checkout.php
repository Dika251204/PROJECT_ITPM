<?php
require_once __DIR__.'/api/ecommerce/cart_service.php';
$actor=cartFormActor();
$cart=cartSnapshot($actor);
$total=$cart['total'];
?>

<!DOCTYPE html>
<html>
<head>
    <title>checkout - uinma merch printhub</title>
</head>
<body>

<nav>
    <a href="index.php">home</a> |
    <a href="produk.php">produk</a> |
    <a href="keranjang.php">keranjang</a> |
    <a href="auth/logout.php">logout</a>
</nav>

<hr>

<h1>checkout</h1>

<p>
    nama:
    <?= htmlspecialchars($actor['nama'], ENT_QUOTES, 'UTF-8') ?>
</p>

<hr>

<h2>pesanan</h2>
<?php if (!$cart['items']) { ?><p>Keranjang masih kosong.</p><a href="produk.php">lihat produk</a><?php exit; } ?>

<?php foreach ($cart['items'] as $item) { ?>

    <?php
    $subtotal = $item['subtotal'];
    ?>

    <p>
        <strong>
            <?= htmlspecialchars($item['nama_produk'], ENT_QUOTES, 'UTF-8') ?>
        </strong>
    </p>

    <p>
        jumlah:
        <?php echo $item['jumlah']; ?>
    </p>

    <p>
        harga:
        rp <?php echo number_format($item['harga'], 2, ',', '.'); ?>
    </p>

    <p>
        subtotal:
        rp <?php echo number_format($subtotal, 2, ',', '.'); ?>
    </p>

    <hr>

<?php } ?>

<h2>
    total pembayaran:
    rp <?php echo number_format($total, 2, ',', '.'); ?>
</h2>

<br>

<form action="proses_checkout.php" method="post">

    <input type="hidden" name="csrf_token" value="<?= cartFormToken() ?>">
    <p>Biaya pengiriman (sementara): Rp0,00</p>
    <label>Alamat pengiriman<br><textarea name="alamat_pengiriman" required maxlength="1000"></textarea></label><br>

    <button type="submit">
        buat pesanan
    </button>

</form>

<br>

<a href="keranjang.php">
    kembali ke keranjang
</a>

</body>
</html>