<?php
require_once __DIR__.'/../api/ecommerce/catalog_service.php';
$actor=catalogWebActor('penjual');
$conn=apiDatabase();
try { $produk=productGet(catalogId($_GET['id']??null),$actor); } catch(AuthInputError $e){ authFormError($e); }
$kategori=catalogQuery('SELECT * FROM kategori ORDER BY nama_kategori');
?>

<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Edit Produk</title>
</head>
<body>

<h2>Edit Produk</h2>

<form action="proses_edit_produk.php" method="POST"
      enctype="multipart/form-data">
    <?= catalogHidden() ?>

    <input type="hidden" name="id_produk"
           value="<?= $produk['id_produk'] ?>">

    <label>Nama Produk</label><br>
    <input type="text" name="nama_produk"
           value="<?= htmlspecialchars($produk['nama_produk']) ?>" required>
    <br><br>

    <label>Kategori</label><br>
    <select name="id_kategori" required>
        <?php while ($k = mysqli_fetch_assoc($kategori)) { ?>
            <option value="<?= $k['id_kategori'] ?>"
                <?= $k['id_kategori'] == $produk['id_kategori'] ? 'selected' : '' ?>>
                <?= htmlspecialchars($k['nama_kategori']) ?>
            </option>
        <?php } ?>
    </select>
    <br><br>

    <label>Deskripsi</label><br>
    <textarea name="deskripsi" rows="5"><?= htmlspecialchars($produk['deskripsi'] ?? '') ?></textarea>
    <br><br>

    <label>Harga</label><br>
    <input type="number" name="harga" min="0"
           value="<?= $produk['harga'] ?>" required>
    <br><br>

    <label>Stok</label><br>
    <input type="number" name="stok" min="0"
           value="<?= $produk['stok'] ?>" required>
    <br><br>

    <label>Foto Produk Saat Ini</label><br>

    <?php if (!empty($produk['gambar'])) { ?>
        <img src="../uploads/produk/<?= htmlspecialchars(basename($produk['gambar'])) ?>"
             width="100" alt="Foto produk">
    <?php } else { ?>
        Belum ada foto
    <?php } ?>

    <br><br>

    <label>Ganti Foto (Opsional)</label><br>
    <input type="file" name="gambar"
           accept="image/jpeg,image/png,image/webp">
    <br><br>

    <button type="submit">Simpan Perubahan</button>
</form>

<br>
<a href="produk.php">Kembali</a>

</body>
</html>