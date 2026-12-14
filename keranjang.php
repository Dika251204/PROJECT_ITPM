<?php
require_once __DIR__.'/api/ecommerce/cart_service.php';
$actor=cartFormActor();
$cart=cartSnapshot($actor);
$total=$cart['total'];
?>

<!DOCTYPE html>
<html>
<head>
    <title>keranjang - uinma merch printhub</title>
</head>
<body>

<nav>
    <a href="index.php">home</a> |
    <a href="produk.php">produk</a> |
    <a href="keranjang.php">keranjang</a> |
    <a href="auth/logout.php">logout</a>
</nav>

<hr>

<h1>keranjang belanja</h1>

<p>
    selamat datang, <?= htmlspecialchars($actor['nama'], ENT_QUOTES, 'UTF-8') ?>
</p>

<?php if (empty($cart['items'])) { ?>

    <p>keranjang masih kosong.</p>

    <a href="produk.php">lihat produk</a>

<?php } else { ?>



    <?php foreach ($cart['items'] as $item) { ?>

        <?php
        $subtotal = $item['subtotal'];
        ?>

        <div>

            <h3>
                <?= htmlspecialchars($item['nama_produk'], ENT_QUOTES, 'UTF-8') ?>
            </h3>

            <p>
                harga:
                rp <?php echo number_format($item['harga'], 2, ',', '.'); ?>
            </p>

            <?php if ($item['status'] !== 'disetujui' || $item['jumlah'] > $item['stok']) { ?><p>Produk tidak tersedia atau stok kurang. Sesuaikan keranjang.</p><?php } ?>
            <p>
                jumlah:
            </p>

            <form method="post" action="update_keranjang.php" style="display:inline">
<input type="hidden" name="csrf_token" value="<?= cartFormToken() ?>">
<input type="hidden" name="id" value="<?= (int)$item['id_detail_keranjang'] ?>"><input type="hidden" name="aksi" value="kurang">
<button type="submit">-</button>
</form>

            <?php echo $item['jumlah']; ?>

            <form method="post" action="update_keranjang.php" style="display:inline">
<input type="hidden" name="csrf_token" value="<?= cartFormToken() ?>">
<input type="hidden" name="id" value="<?= (int)$item['id_detail_keranjang'] ?>"><input type="hidden" name="aksi" value="tambah">
<button type="submit">+</button>
</form>

            <p>
                subtotal:
                rp <?php echo number_format($subtotal, 2, ',', '.'); ?>
            </p>

            <form method="post" action="hapus_keranjang.php" style="display:inline">
<input type="hidden" name="csrf_token" value="<?= cartFormToken() ?>">
<input type="hidden" name="id" value="<?= (int)$item['id_detail_keranjang'] ?>">
<button type="submit">hapus</button>
</form>

        </div>

        <hr>

    <?php } ?>

    <h2>
        total:
        rp <?php echo number_format($total, 2, ',', '.'); ?>
    </h2>

    <br>

    <a href="checkout.php">
        checkout
    </a>

<?php } ?>

</body>
</html>