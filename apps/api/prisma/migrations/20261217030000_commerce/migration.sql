CREATE TABLE `cart_items` (
 `buyer_id` VARCHAR(36) NOT NULL, `variant_id` VARCHAR(36) NOT NULL, `quantity` INTEGER NOT NULL,
 PRIMARY KEY (`buyer_id`,`variant_id`), INDEX `cart_items_variant_id_idx` (`variant_id`),
 CONSTRAINT `cart_items_buyer_id_fkey` FOREIGN KEY (`buyer_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT `cart_items_variant_id_fkey` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `orders` (
 `id` VARCHAR(36) NOT NULL, `buyer_id` VARCHAR(36) NOT NULL, `vendor_id` VARCHAR(36) NOT NULL, `request_key` VARCHAR(36) NOT NULL,
 `kind` ENUM('MERCHANDISE','PRINT') NOT NULL DEFAULT 'MERCHANDISE',
 `status` ENUM('PENDING','CONFIRMED','READY','COMPLETED','CANCELLED') NOT NULL DEFAULT 'PENDING',
 `payment_method` ENUM('CASH','BANK_TRANSFER','QRIS') NOT NULL DEFAULT 'CASH', `payment_status` ENUM('UNPAID','PAID') NOT NULL DEFAULT 'UNPAID',
 `subtotal` INTEGER NOT NULL, `shipping_fee` INTEGER NOT NULL DEFAULT 0, `total` INTEGER NOT NULL,
 `pickup_address` VARCHAR(255) NOT NULL, `vendor_name` VARCHAR(120) NOT NULL, `note` VARCHAR(500) NOT NULL DEFAULT '',
 `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL,
 PRIMARY KEY (`id`), UNIQUE INDEX `orders_buyer_id_request_key_key` (`buyer_id`,`request_key`),
 INDEX `orders_buyer_id_created_at_idx` (`buyer_id`,`created_at`), INDEX `orders_vendor_id_created_at_idx` (`vendor_id`,`created_at`),
 CONSTRAINT `orders_buyer_id_fkey` FOREIGN KEY (`buyer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT `orders_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `order_items` (
 `id` VARCHAR(36) NOT NULL, `order_id` VARCHAR(36) NOT NULL, `variant_id` VARCHAR(36) NOT NULL,
 `product_name` VARCHAR(150) NOT NULL, `variant_name` VARCHAR(100) NOT NULL, `unit_price` INTEGER NOT NULL, `quantity` INTEGER NOT NULL, `subtotal` INTEGER NOT NULL,
 PRIMARY KEY (`id`), INDEX `order_items_order_id_idx` (`order_id`), INDEX `order_items_variant_id_idx` (`variant_id`),
 CONSTRAINT `order_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT `order_items_variant_id_fkey` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `order_status_histories` (
 `id` VARCHAR(36) NOT NULL, `order_id` VARCHAR(36) NOT NULL, `status` ENUM('PENDING','CONFIRMED','READY','COMPLETED','CANCELLED') NOT NULL,
 `actor_id` VARCHAR(36) NOT NULL, `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (`id`), INDEX `order_status_histories_order_id_idx` (`order_id`),
 CONSTRAINT `order_status_histories_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
