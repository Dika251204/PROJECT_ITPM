CREATE TABLE `print_services` (
 `id` VARCHAR(36) NOT NULL, `vendor_id` VARCHAR(36) NOT NULL, `name` VARCHAR(120) NOT NULL, `paper` VARCHAR(30) NOT NULL, `price_per_page` INTEGER NOT NULL, `binding_fee` INTEGER NOT NULL, `active` BOOLEAN NOT NULL DEFAULT TRUE,
 PRIMARY KEY (`id`), UNIQUE INDEX `print_services_vendor_id_name_key` (`vendor_id`,`name`), CONSTRAINT `print_services_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `print_order_details` (
 `order_id` VARCHAR(36) NOT NULL, `service_id` VARCHAR(36) NOT NULL, `service_name` VARCHAR(120) NOT NULL, `paper` VARCHAR(30) NOT NULL, `pages` INTEGER NOT NULL, `copies` INTEGER NOT NULL, `binding` BOOLEAN NOT NULL, `price_per_page` INTEGER NOT NULL, `binding_fee` INTEGER NOT NULL,
 PRIMARY KEY (`order_id`), CONSTRAINT `print_order_details_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `print_documents` (
 `order_id` VARCHAR(36) NOT NULL, `filename` VARCHAR(150) NOT NULL, `size` INTEGER NOT NULL, `sha256` CHAR(64) NOT NULL, `data` MEDIUMBLOB NULL,
 PRIMARY KEY (`order_id`), CONSTRAINT `print_documents_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
