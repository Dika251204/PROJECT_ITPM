CREATE TABLE `users` (
 `id` VARCHAR(36) NOT NULL, `name` VARCHAR(120) NOT NULL, `email` VARCHAR(191) NOT NULL,
 `password_hash` VARCHAR(255) NOT NULL, `role` ENUM('BUYER','MERCH_VENDOR','PRINT_VENDOR','ADMIN') NOT NULL,
 `email_verified_at` DATETIME(3) NULL, `active` BOOLEAN NOT NULL DEFAULT true,
 `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE INDEX `users_email_key` (`email`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `campus_profiles` (
 `user_id` VARCHAR(36) NOT NULL, `identity_type` VARCHAR(20) NOT NULL, `identity_number` VARCHAR(50) NOT NULL,
 `approval` ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING', `reason` VARCHAR(255) NULL,
 UNIQUE INDEX `campus_profiles_identity_type_identity_number_key` (`identity_type`,`identity_number`), PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `vendors` (
 `id` VARCHAR(36) NOT NULL, `user_id` VARCHAR(36) NOT NULL, `name` VARCHAR(120) NOT NULL,
 `address` VARCHAR(255) NOT NULL, `phone` VARCHAR(30) NOT NULL,
 `approval` ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING', `reason` VARCHAR(255) NULL,
 UNIQUE INDEX `vendors_user_id_key` (`user_id`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `sessions` (
 `token_hash` CHAR(64) NOT NULL, `user_id` VARCHAR(36) NOT NULL, `expires_at` DATETIME(3) NOT NULL,
 INDEX `sessions_user_id_idx` (`user_id`), INDEX `sessions_expires_at_idx` (`expires_at`), PRIMARY KEY (`token_hash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `verification_tokens` (
 `token_hash` CHAR(64) NOT NULL, `user_id` VARCHAR(36) NOT NULL,
 `purpose` ENUM('VERIFY_EMAIL','RESET_PASSWORD') NOT NULL, `expires_at` DATETIME(3) NOT NULL,
 INDEX `verification_tokens_user_id_purpose_idx` (`user_id`,`purpose`), INDEX `verification_tokens_expires_at_idx` (`expires_at`), PRIMARY KEY (`token_hash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `campus_profiles` ADD CONSTRAINT `campus_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `vendors` ADD CONSTRAINT `vendors_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `verification_tokens` ADD CONSTRAINT `verification_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
