<?php
require_once __DIR__.'/../api/ecommerce/order_service.php';
try{$actor=orderWebActor('admin','../auth/login.php');if(!isset($_GET['id'])){header('Location: pesanan.php');exit;}$pesanan=orderDetail($actor,catalogId($_GET['id']));$detail=$pesanan['items'];$data_pembayaran=$pesanan['payments'][0]??null;}catch(Throwable $e){authFormError($e);}
?>

<!DOCTYPE html>
<html>

<head>

    <title>detail pesanan admin</title>

</head>

<body>

<nav>

    <a href="index.php">dashboard</a> |
    <a href="pesanan.php">pesanan</a> |
    <a href="../auth/logout.php">logout</a>

</nav>

<hr>

<h1>detail pesanan</h1>

<h2>
    pesanan #<?php echo $pesanan['id_pesanan']; ?>
</h2>

<p>
    nama:
    <?php echo orderEsc($pesanan['nama']); ?>
</p>

<p>
    email:
    <?php echo orderEsc($pesanan['email']); ?>
</p>

<p>
    tanggal:
    <?php echo orderEsc($pesanan['tanggal_pesanan']); ?>
</p>

<p>
    status pesanan:
    <?php echo orderEsc($pesanan['status']); ?>
</p>
<?php if ($pesanan['status'] != 'selesai' && $pesanan['status'] != 'dibatalkan') { ?>

    <form action="proses_status_pesanan.php" method="post">
<?= catalogHidden() ?>

        <input
            type="hidden"
            name="id_pesanan"
            value="<?php echo $pesanan['id_pesanan']; ?>"
        >

        <label>ubah status pesanan</label>

        <br>

        <select name="status"><?php foreach(match($pesanan['status']){'menunggu'=>['dibatalkan'],'diproses'=>['dikirim'],'dikirim'=>['selesai'],default=>[]} as $next): ?><option value="<?= orderEsc($next) ?>"><?= orderEsc($next) ?></option><?php endforeach; ?></select>

        <button type="submit">
            ubah status
        </button>

    </form>

<?php } ?>
<hr>

<h2>produk yang dipesan</h2>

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

<hr>

<h2>pembayaran</h2>

<?php if (!$data_pembayaran) { ?>

    <p>
        belum ada pembayaran.
    </p>

<?php } else { ?>

    <p>
        metode:
        <?php echo $data_pembayaran['metode_pembayaran']; ?>
    </p>

    <p>
        tanggal pembayaran:
        <?php echo $data_pembayaran['tanggal_pembayaran']; ?>
    </p>

    <p>
        status pembayaran:
        <?php echo $data_pembayaran['status_pembayaran']; ?>
    </p>
<?php if ($data_pembayaran['status_pembayaran'] == 'menunggu') { ?>

    <br>

    <form action="proses_pembayaran.php" method="post">
<?= catalogHidden() ?>

        <input
            type="hidden"
            name="id_pembayaran"
            value="<?php echo $data_pembayaran['id_pembayaran']; ?>"
        >

        <button
            type="submit"
            name="aksi"
            value="terima"
        >
            terima pembayaran
        </button>

        <button
            type="submit"
            name="aksi"
            value="tolak"
        >
            tolak pembayaran
        </button>

    </form>

<?php } ?>
    <p>
        bukti pembayaran:
    </p>

    <p>
        <?php if($data_pembayaran['has_proof']): ?><img src="../api/ecommerce/payment_proof.php?id=<?= (int)$data_pembayaran['id_pembayaran'] ?>" width="300"><?php else: ?>Tidak tersedia (cash atau bukti lama).<?php endif; ?>
    </p>

<?php } ?>

<br>

<a href="pesanan.php">
    kembali ke daftar pesanan
</a>

</body>

</html>