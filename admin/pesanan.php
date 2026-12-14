<?php
require_once __DIR__.'/../api/ecommerce/order_service.php';
try{$actor=orderWebActor('admin','../auth/login.php');$list=orderList($actor,$_GET);$query=$list['items'];}catch(Throwable $e){authFormError($e);}
?>

<!DOCTYPE html>
<html>

<head>

    <title>pesanan admin - uinma merch printhub</title>

</head>

<body>

<nav>

    <a href="index.php">dashboard</a> |
    <a href="pesanan.php">pesanan</a> |
    <a href="../auth/logout.php">logout</a>

</nav>

<hr>

<h1>daftar pesanan</h1>

<?php if (count($query) == 0) { ?>

    <p>belum ada pesanan.</p>

<?php } else { ?>

    <?php foreach ($query as $pesanan) { ?>

        <div>

            <h3>
                pesanan #<?php echo $pesanan['id_pesanan']; ?>
            </h3>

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
                total:
                rp <?php echo number_format($pesanan['total_harga'], 0, ',', '.'); ?>
            </p>

            <p>
                status:
                <?php echo orderEsc($pesanan['status']); ?>
            </p>

            <a href="detail_pesanan.php?id=<?php echo $pesanan['id_pesanan']; ?>">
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