-- AlterTable
ALTER TABLE `order_payments` ADD COLUMN `proof_revision` VARCHAR(36) NULL;

-- CreateTable
CREATE TABLE `payment_submissions` (
    `id` VARCHAR(36) NOT NULL,
    `order_id` VARCHAR(36) NOT NULL,
    `proof` MEDIUMBLOB NOT NULL,
    `status` ENUM('NONE', 'SUBMITTED', 'REJECTED', 'VERIFIED') NOT NULL,
    `submitted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewed_at` DATETIME(3) NULL,
    `reviewer_id` VARCHAR(36) NULL,
    `rejection_reason` VARCHAR(255) NULL,

    INDEX `payment_submissions_order_id_submitted_at_idx`(`order_id`, `submitted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payment_submissions` ADD CONSTRAINT `payment_submissions_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `order_payments`(`order_id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Preserve the latest existing proof without fabricating earlier history.
UPDATE order_payments SET proof_revision = UUID() WHERE proof IS NOT NULL;
INSERT INTO payment_submissions (id,order_id,proof,status,submitted_at,reviewed_at,rejection_reason)
SELECT proof_revision,order_id,proof,proof_status,COALESCE(submitted_at,CURRENT_TIMESTAMP(3)),verified_at,rejection_reason
FROM order_payments WHERE proof_revision IS NOT NULL;
