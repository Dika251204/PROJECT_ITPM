-- AlterTable
ALTER TABLE `orders` ADD COLUMN `discount_amount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `voucher_code` VARCHAR(30) NULL,
    ADD COLUMN `voucher_id` VARCHAR(36) NULL;

-- CreateTable
CREATE TABLE `vouchers` (
    `id` VARCHAR(36) NOT NULL,
    `vendor_id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `kind` ENUM('FIXED', 'PERCENT') NOT NULL,
    `amount` INTEGER NOT NULL,
    `min_subtotal` INTEGER NOT NULL,
    `max_uses` INTEGER NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `vouchers_vendor_id_created_at_idx`(`vendor_id`, `created_at`),
    UNIQUE INDEX `vouchers_vendor_id_code_key`(`vendor_id`, `code`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `orders_voucher_id_status_buyer_id_idx` ON `orders`(`voucher_id`, `status`, `buyer_id`);

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `vouchers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vouchers` ADD CONSTRAINT `vouchers_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

