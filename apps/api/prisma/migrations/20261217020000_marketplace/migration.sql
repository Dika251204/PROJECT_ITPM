ALTER TABLE `vendors` ADD COLUMN `description` VARCHAR(1000) NULL;
CREATE TABLE `categories` (
 `id` VARCHAR(36) NOT NULL, `name` VARCHAR(100) NOT NULL, `slug` VARCHAR(100) NOT NULL, UNIQUE INDEX `categories_slug_key` (`slug`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `products` (
 `id` VARCHAR(36) NOT NULL, `vendor_id` VARCHAR(36) NOT NULL, `category_id` VARCHAR(36) NOT NULL,
 `name` VARCHAR(150) NOT NULL, `description` TEXT NOT NULL, `active` BOOLEAN NOT NULL DEFAULT true,
 `moderated` BOOLEAN NOT NULL DEFAULT false, `moderation_reason` VARCHAR(255) NULL,
 `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL,
 INDEX `products_vendor_id_idx` (`vendor_id`), INDEX `products_category_id_idx` (`category_id`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `product_images` (
 `product_id` VARCHAR(36) NOT NULL, `data` MEDIUMBLOB NOT NULL, PRIMARY KEY (`product_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `product_variants` (
 `id` VARCHAR(36) NOT NULL, `product_id` VARCHAR(36) NOT NULL, `name` VARCHAR(100) NOT NULL,
 `price` INTEGER NOT NULL, `stock` INTEGER NOT NULL DEFAULT 0, `active` BOOLEAN NOT NULL DEFAULT true, `version` INTEGER NOT NULL DEFAULT 0,
 UNIQUE INDEX `product_variants_product_id_name_key` (`product_id`,`name`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `inventory_movements` (
 `id` VARCHAR(36) NOT NULL, `variant_id` VARCHAR(36) NOT NULL, `delta` INTEGER NOT NULL, `balance` INTEGER NOT NULL,
 `reason` VARCHAR(50) NOT NULL, `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX `inventory_movements_variant_id_idx` (`variant_id`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `products` ADD CONSTRAINT `products_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `product_images` ADD CONSTRAINT `product_images_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `product_variants` ADD CONSTRAINT `product_variants_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_variant_id_fkey` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
INSERT INTO `categories` (`id`,`name`,`slug`) VALUES
 ('cat-pakaian','Pakaian','pakaian'),('cat-aksesori','Aksesori','aksesori'),('cat-alat-tulis','Alat tulis','alat-tulis'),('cat-buku','Buku & perlengkapan belajar','buku'),('cat-suvenir','Suvenir kampus','suvenir'),('cat-lainnya','Lainnya','lainnya');
