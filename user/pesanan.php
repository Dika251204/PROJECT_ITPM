<?php
require_once __DIR__.'/../api/ecommerce/order_service.php';
try{$actor=orderWebActor('user','../auth/login.php');$list=orderList($actor,$_GET);$query=$list['items'];}catch(Throwable $e){authFormError($e);}
?>

<!DOCTYPE html>
<html>

<head>

    <title>pesanan saya - uinma merch printhub</title>

</head>

<body>

<nav>

    <a href="index.php">akun</a> |
    <a href="../index.php">home</a> |
    <a href="../produk.php">produk</a> |
    <a href="../keranjang.php">keranjang</a> |
    <a href="pesanan.php">pesanan saya</a> |
    <a href="../auth/logout.php">logout</a>

</nav>

<hr>

<h1>pesanan saya</h1>

<p>
    nama:
    <?php echo orderEsc($actor['nama']); ?>
</p>

<hr>

<?php if (count($query) == 0) { ?>

    <p>
        belum ada pesanan.
    </p>

    <a href="../produk.php">
        mulai belanja
    </a>

<?php } else { ?>

    <?php foreach ($query as $pesanan) { ?>

        <div>

            <h2>
                pesanan #<?php echo $pesanan['id_pesanan']; ?>
            </h2>

            <p>
                tanggal:
                <?php echo orderEsc($pesanan['tanggal_pesanan']); ?>
            </p>

            <p>
                total:
                rp <?php echo number_format($pesanan['total_harga'], 0, ',', '.'); ?>
            </p>

            <p>
                status:
                <strong>
                    <?php echo orderEsc($pesanan['status']); ?>
                </strong>
            </p>

            <a href="../pesanan.php?id=<?php echo $pesanan['id_pesanan']; ?>">
                lihat detail
            </a>

        </div>

        <hr>

    <?php } ?>

<?php } ?>

<form method="get"><label>Status <select name="status"><option value="">Semua</option><?php foreach(orderStatuses() as $s): ?><option value="<?= orderEsc($s) ?>" <?= ($s===($_GET['status']??''))?'selected':'' ?>><?= orderEsc($s) ?></option><?php endforeach; ?></select></label><button>Filter</button></form>
<p>Halaman <?= $list['page'] ?> dari <?= max(1,$list['total_pages']) ?></p>
<?php if($list['page']>1): ?><a href="?<?= orderEsc(http_build_query(['status'=>$_GET['status']??'','page'=>$list['page']-1])) ?>">Sebelumnya</a><?php endif; ?>
<?php if($list['page']<$list['total_pages']): ?><a href="?<?= orderEsc(http_build_query(['status'=>$_GET['status']??'','page'=>$list['page']+1])) ?>">Berikutnya</a><?php endif; ?>
</body>

</html>