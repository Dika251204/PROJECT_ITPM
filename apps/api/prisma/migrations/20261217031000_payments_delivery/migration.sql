ALTER TABLE `orders` ADD COLUMN `fulfillment` ENUM('PICKUP','DELIVERY') NOT NULL DEFAULT 'PICKUP', ADD COLUMN `delivery_address` VARCHAR(500) NULL, ADD COLUMN `delivery_zone_id` VARCHAR(36) NULL, ADD COLUMN `delivery_zone_name` VARCHAR(100) NULL, ADD COLUMN `expires_at` DATETIME(3) NULL, ADD COLUMN `commission_bps` INTEGER NOT NULL DEFAULT 0, ADD COLUMN `commission_amount` INTEGER NOT NULL DEFAULT 0, ADD INDEX `orders_status_expires_at_idx` (`status`,`expires_at`);
CREATE TABLE `vendor_checkout_settings` (
 `vendor_id` VARCHAR(36) NOT NULL, `bank_instructions` VARCHAR(500) NOT NULL DEFAULT '', `qris_instructions` VARCHAR(500) NOT NULL DEFAULT '', `qris_image` MEDIUMBLOB NULL,
 PRIMARY KEY (`vendor_id`), CONSTRAINT `vendor_checkout_settings_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `delivery_zones` (
 `id` VARCHAR(36) NOT NULL, `vendor_id` VARCHAR(36) NOT NULL, `name` VARCHAR(100) NOT NULL, `fee` INTEGER NOT NULL, `active` BOOLEAN NOT NULL DEFAULT TRUE,
 PRIMARY KEY (`id`), UNIQUE INDEX `delivery_zones_vendor_id_name_key` (`vendor_id`,`name`), CONSTRAINT `delivery_zones_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `order_payments` (
 `order_id` VARCHAR(36) NOT NULL, `instructions` VARCHAR(500) NOT NULL, `qris_image` MEDIUMBLOB NULL, `proof` MEDIUMBLOB NULL, `proof_status` ENUM('NONE','SUBMITTED','REJECTED','VERIFIED') NOT NULL DEFAULT 'NONE', `rejection_reason` VARCHAR(255) NULL, `submitted_at` DATETIME(3) NULL, `verified_at` DATETIME(3) NULL,
 PRIMARY KEY (`order_id`), CONSTRAINT `order_payments_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
