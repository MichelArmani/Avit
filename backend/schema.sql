CREATE DATABASE IF NOT EXISTS `avit`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `avit`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `phone_number` VARCHAR(20) UNIQUE NOT NULL,
    `full_name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(100) NULL,
    `password` VARCHAR(255) NOT NULL,
    `is_verified` TINYINT(1) DEFAULT 0,
    `is_driver` TINYINT(1) DEFAULT 0,
    `profile_image` VARCHAR(500) NULL,
    `rating` DECIMAL(3,2) DEFAULT 5.00,
    `total_trips` INT DEFAULT 0,
    `wallet_balance` DECIMAL(10,2) DEFAULT 0.00,
    `token` VARCHAR(500) UNIQUE NULL,
    `referral_code` VARCHAR(20) UNIQUE NULL,
    `fav` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_phone` (`phone_number`),
    INDEX `idx_token` (`token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `verification_codes`;
CREATE TABLE `verification_codes` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `phone_number` VARCHAR(20) NOT NULL,
    `code` VARCHAR(10) NOT NULL,
    `expires_at` TIMESTAMP NOT NULL,
    `used` TINYINT(1) DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_phone_code` (`phone_number`, `code`),
    INDEX `idx_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `drivers`;
CREATE TABLE `drivers` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNIQUE NOT NULL,
    `license_number` VARCHAR(50) UNIQUE NOT NULL,
    `license_expiry` DATE NOT NULL,
    `vehicle_make` VARCHAR(50) NOT NULL,
    `vehicle_model` VARCHAR(50) NOT NULL,
    `vehicle_year` INT NOT NULL,
    `vehicle_plate` VARCHAR(20) UNIQUE NOT NULL,
    `vehicle_color` VARCHAR(30) NOT NULL,
    `is_online` TINYINT(1) DEFAULT 0,
    `current_lat` DECIMAL(10,8) NULL,
    `current_lng` DECIMAL(11,8) NULL,
    `rating` DECIMAL(3,2) DEFAULT 5.00,
    `total_trips` INT DEFAULT 0,
    `acceptance_rate` DECIMAL(5,2) DEFAULT 100.00,
    `cancellation_rate` DECIMAL(5,2) DEFAULT 0.00,
    `pagomovil_phone` VARCHAR(20) NULL,
    `pagomovil_ci` VARCHAR(20) NULL,
    `pagomovil_bank` VARCHAR(100) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    INDEX `idx_online` (`is_online`),
    INDEX `idx_location` (`current_lat`, `current_lng`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `trips`;
CREATE TABLE `trips` (
    `id` VARCHAR(50) PRIMARY KEY,
    `passenger_id` INT NOT NULL,
    `driver_id` INT NULL,
    `origin_lat` DECIMAL(10,8) NOT NULL,
    `origin_lng` DECIMAL(11,8) NOT NULL,
    `dest_lat` DECIMAL(10,8) NOT NULL,
    `dest_lng` DECIMAL(11,8) NOT NULL,
    `origin_address` VARCHAR(500) NOT NULL,
    `dest_address` VARCHAR(500) NOT NULL,
    `status` VARCHAR(30) DEFAULT 'searching',
    `vehicle_type` VARCHAR(20) DEFAULT 'economy',
    `payment_method` VARCHAR(20) DEFAULT 'cash',
    `estimated_price` DECIMAL(10,2) DEFAULT 0.00,
    `final_price` DECIMAL(10,2) NULL,
    `estimated_distance` DECIMAL(10,2) DEFAULT 0.00,
    `estimated_duration` INT DEFAULT 0,
    `passenger_rating` INT NULL,
    `driver_rating` INT NULL,
    `passenger_comment` TEXT NULL,
    `driver_comment` TEXT NULL,
    `cancellation_reason` VARCHAR(500) NULL,
    `cancelled_by` VARCHAR(20) NULL DEFAULT NULL,
    `rejected_drivers` LONGTEXT NULL DEFAULT NULL,
    `driver_assigned_at` TIMESTAMP NULL DEFAULT NULL,
    `driver_arrived_at` TIMESTAMP NULL DEFAULT NULL,
    `started_at` TIMESTAMP NULL DEFAULT NULL,
    `completed_at` TIMESTAMP NULL DEFAULT NULL,
    `cancelled_at` TIMESTAMP NULL DEFAULT NULL,
    `actual_end_time` TIMESTAMP NULL DEFAULT NULL,
    `passenger_payment_confirmed` TINYINT(1) DEFAULT 0,
    `driver_payment_confirmed` TINYINT(1) DEFAULT 0,
    `passenger_payment_confirmed_at` TIMESTAMP NULL DEFAULT NULL,
    `driver_payment_confirmed_at` TIMESTAMP NULL DEFAULT NULL,
    `payment_confirmed_at` TIMESTAMP NULL DEFAULT NULL,
    `passenger_rated_at` TIMESTAMP NULL DEFAULT NULL,
    `driver_rated_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `cancelled` CHAR(1) NULL DEFAULT NULL,
    INDEX `idx_passenger` (`passenger_id`),
    INDEX `idx_driver` (`driver_id`),
    INDEX `idx_status` (`status`),
    INDEX `idx_created` (`created_at`),
    INDEX `idx_passenger_status` (`passenger_id`, `status`),
    INDEX `idx_driver_status` (`driver_id`, `status`),
    FOREIGN KEY (`passenger_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`driver_id`) REFERENCES `drivers`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `payment_methods`;
CREATE TABLE `payment_methods` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `payment_type` VARCHAR(20) NOT NULL,
    `card_number` VARCHAR(20) NULL,
    `card_brand` VARCHAR(20) NULL,
    `card_expiry` VARCHAR(10) NULL,
    `is_default` TINYINT(1) DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    INDEX `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `wallet_transactions`;
CREATE TABLE `wallet_transactions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `amount` DECIMAL(10,2) NOT NULL,
    `transaction_type` VARCHAR(30) NOT NULL,
    `status` VARCHAR(20) DEFAULT 'pending',
    `reference_id` VARCHAR(50) NULL,
    `trip_id` VARCHAR(50) NULL,
    `description` VARCHAR(500) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    INDEX `idx_user_status` (`user_id`, `status`),
    INDEX `idx_created` (`created_at`),
    INDEX `idx_trip` (`trip_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `notifications`;
CREATE TABLE `notifications` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `message` TEXT NOT NULL,
    `is_read` TINYINT(1) DEFAULT 0,
    `notification_type` VARCHAR(50) NULL,
    `related_id` VARCHAR(50) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    INDEX `idx_user_read` (`user_id`, `is_read`),
    INDEX `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `device_tokens`;
CREATE TABLE `device_tokens` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `device_token` VARCHAR(500) NOT NULL,
    `device_type` VARCHAR(50) NULL,
    `app_version` VARCHAR(20) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    UNIQUE KEY `unique_user_device` (`user_id`, `device_token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `saved_places`;
CREATE TABLE `saved_places` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `address` VARCHAR(500) NOT NULL,
    `lat` DECIMAL(10,8) NOT NULL,
    `lng` DECIMAL(11,8) NOT NULL,
    `place_type` VARCHAR(20) DEFAULT 'favorite',
    `icon` VARCHAR(50) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    INDEX `idx_user_type` (`user_id`, `place_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `driver_earnings`;
CREATE TABLE `driver_earnings` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `driver_id` INT NOT NULL,
    `trip_id` VARCHAR(50) NOT NULL,
    `amount` DECIMAL(10,2) NOT NULL,
    `platform_fee` DECIMAL(10,2) NOT NULL,
    `total_amount` DECIMAL(10,2) NOT NULL,
    `status` VARCHAR(20) DEFAULT 'pending',
    `paid_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`driver_id`) REFERENCES `drivers`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE CASCADE,
    INDEX `idx_driver_status` (`driver_id`, `status`),
    INDEX `idx_trip` (`trip_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TRIGGER IF EXISTS `update_driver_rating_after_trip`;
DELIMITER $$
CREATE TRIGGER `update_driver_rating_after_trip`
AFTER UPDATE ON `trips`
FOR EACH ROW
BEGIN
    IF NEW.passenger_rating IS NOT NULL AND OLD.passenger_rating IS NULL THEN
        UPDATE drivers d
        SET d.rating = (
            SELECT AVG(passenger_rating)
            FROM trips
            WHERE driver_id = d.id AND passenger_rating IS NOT NULL
        )
        WHERE d.id = NEW.driver_id;
    END IF;
END$$
DELIMITER ;

DROP TRIGGER IF EXISTS `update_passenger_rating_after_trip`;
DELIMITER $$
CREATE TRIGGER `update_passenger_rating_after_trip`
AFTER UPDATE ON `trips`
FOR EACH ROW
BEGIN
    IF NEW.driver_rating IS NOT NULL AND OLD.driver_rating IS NULL THEN
        UPDATE users u
        SET u.rating = (
            SELECT AVG(driver_rating)
            FROM trips
            WHERE passenger_id = u.id AND driver_rating IS NOT NULL
        )
        WHERE u.id = NEW.passenger_id;
    END IF;
END$$
DELIMITER ;

DROP TRIGGER IF EXISTS `complete_trip_when_both_rate`;

SET FOREIGN_KEY_CHECKS = 1;
