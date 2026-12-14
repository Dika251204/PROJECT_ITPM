<?php
require_once __DIR__.'/../api/ecommerce/catalog_service.php';
$actor=catalogWebActor('admin');
$conn=apiDatabase();
try { $produk=productGet(catalogId($_GET['id']??null),$actor); } catch(AuthInputError $e){ authFormError($e); }
$query_kategori=catalogQuery('SELECT * FROM kategori ORDER BY nama_kategori');
?>

<!DOCTYPE html>
<html>

<head>

    <title>edit produk - uinma merch printhub</title>

</head>

<body>

<nav>

    <a href="index.php">dashboard</a> |
    <a href="pesanan.php">pesanan</a> |
    <a href="produk.php">produk</a> |
    <a href="../auth/logout.php">logout</a>

</nav>

<hr>

<h1>edit produk</h1>

<form action="proses_edit_produk.php" method="post" enctype="multipart/form-data">
    <?= catalogHidden() ?>

    <input
        type="hidden"
        name="id_produk"
        value="<?php echo $produk['id_produk']; ?>"
    >

    <label>kategori</label>

    <br>

    <select name="id_kategori" required>

        <?php while ($kategori = mysqli_fetch_assoc($query_kategori)) { ?>

            <option
                value="<?php echo $kategori['id_kategori']; ?>"
                <?php
                if ($kategori['id_kategori'] == $produk['id_kategori']) {
                    echo "selected";
                }
                ?>
            >
                <?php echo htmlspecialchars($kategori['nama_kategori'], ENT_QUOTES, 'UTF-8'); ?>
            </option>

        <?php } ?>

    </select>

    <br><br>

    <label>nama produk</label>

    <br>

    <input
        type="text"
        name="nama_produk"
        value="<?php echo htmlspecialchars($produk['nama_produk'], ENT_QUOTES, 'UTF-8'); ?>"
        required
    >

    <br><br>

    <label>deskripsi</label>

    <br>

    <textarea
        name="deskripsi"
        rows="5"
        cols="40"
    ><?php echo htmlspecialchars($produk['deskripsi'], ENT_QUOTES, 'UTF-8'); ?></textarea>

    <br><br>

    <label>harga</label>

    <br>

    <input
        type="number"
        name="harga"
        min="0"
        value="<?php echo $produk['harga']; ?>"
        required
    >

    <br><br>

    <label>stok</label>

    <br>

    <input
        type="number"
        name="stok"
        min="0"
        value="<?php echo $produk['stok']; ?>"
        required
    >

    <br><br>

    <label>gambar baru (opsional)</label>

    <br>

    <input
        type="file"
        name="gambar" accept="image/jpeg,image/png,image/webp"
    >

    <br><br>

    <button type="submit">
        simpan perubahan
    </button>

</form>

<br>

<a href="produk.php">
    kembali ke produk
</a>

</body>

</html>