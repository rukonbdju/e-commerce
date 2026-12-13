'use strict';

const options = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
const id = '`id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
const createdAt = '`created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP';
const updatedAt =
  '`updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP';

// In creation order; down() drops them in reverse.
const tables = {
  orders: `
    ${id},
    \`order_number\` VARCHAR(32) NOT NULL,
    \`idempotency_key\` CHAR(36) NOT NULL,
    \`user_id\` BIGINT UNSIGNED NULL,
    \`guest_email\` VARCHAR(191) NULL,
    \`payment_method\` ENUM('COD') NOT NULL DEFAULT 'COD',
    \`status\` ENUM('PENDING','CONFIRMED','PROCESSING','SHIPPED','DELIVERED','CANCELLED','RETURNED','FAILED_DELIVERY') NOT NULL DEFAULT 'PENDING',
    \`subtotal\` DECIMAL(10,2) NOT NULL,
    \`discount_amount\` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    \`delivery_charge\` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    \`total_payable\` DECIMAL(10,2) NOT NULL,
    \`coupon_id\` BIGINT UNSIGNED NULL,
    \`coupon_code_snapshot\` VARCHAR(40) NULL,
    \`delivery_zone_id\` BIGINT UNSIGNED NULL,
    \`customer_note\` VARCHAR(500) NULL,
    \`admin_note\` VARCHAR(500) NULL,
    \`courier_name\` VARCHAR(80) NULL,
    \`tracking_code\` VARCHAR(100) NULL,
    \`stock_restored\` BOOLEAN NOT NULL DEFAULT FALSE,
    \`is_cash_collected\` BOOLEAN NOT NULL DEFAULT FALSE,
    \`cash_collected_amount\` DECIMAL(10,2) NULL,
    \`cash_collected_at\` DATETIME NULL,
    ${createdAt},
    ${updatedAt},
    UNIQUE KEY \`UQ_ord_number\` (\`order_number\`),
    UNIQUE KEY \`UQ_ord_idempotency\` (\`idempotency_key\`),
    KEY \`IDX_ord_status_created\` (\`status\`, \`created_at\`),
    KEY \`IDX_ord_user\` (\`user_id\`),
    KEY \`IDX_ord_cash\` (\`is_cash_collected\`),
    CONSTRAINT \`FK_ord_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL,
    CONSTRAINT \`FK_ord_coupon\` FOREIGN KEY (\`coupon_id\`) REFERENCES \`coupons\` (\`id\`) ON DELETE SET NULL,
    CONSTRAINT \`FK_ord_zone\` FOREIGN KEY (\`delivery_zone_id\`) REFERENCES \`delivery_zones\` (\`id\`) ON DELETE SET NULL`,
  order_items: `
    ${id},
    \`order_id\` BIGINT UNSIGNED NOT NULL,
    \`product_id\` BIGINT UNSIGNED NULL,
    \`variant_id\` BIGINT UNSIGNED NULL,
    \`product_name_snapshot\` VARCHAR(200) NOT NULL,
    \`brand_name_snapshot\` VARCHAR(100) NULL,
    \`sku_snapshot\` VARCHAR(80) NOT NULL,
    \`size_snapshot\` VARCHAR(40) NOT NULL,
    \`color_snapshot\` VARCHAR(50) NOT NULL,
    \`image_url_snapshot\` VARCHAR(500) NULL,
    \`unit_price\` DECIMAL(10,2) NOT NULL,
    \`quantity\` INT NOT NULL,
    \`line_total\` DECIMAL(10,2) NOT NULL,
    KEY \`IDX_oi_order\` (\`order_id\`),
    KEY \`IDX_oi_product\` (\`product_id\`),
    CONSTRAINT \`CK_oi_quantity\` CHECK (\`quantity\` >= 1),
    CONSTRAINT \`FK_oi_order\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE,
    CONSTRAINT \`FK_oi_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`) ON DELETE SET NULL,
    CONSTRAINT \`FK_oi_variant\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\` (\`id\`) ON DELETE SET NULL`,
  order_addresses: `
    ${id},
    \`order_id\` BIGINT UNSIGNED NOT NULL,
    \`recipient_name\` VARCHAR(120) NOT NULL,
    \`phone\` VARCHAR(20) NOT NULL,
    \`division\` VARCHAR(60) NOT NULL,
    \`district\` VARCHAR(60) NOT NULL,
    \`area\` VARCHAR(100) NOT NULL,
    \`street_address\` TEXT NOT NULL,
    \`postal_code\` VARCHAR(20) NULL,
    UNIQUE KEY \`UQ_oa_order\` (\`order_id\`),
    KEY \`IDX_oa_phone\` (\`phone\`),
    CONSTRAINT \`FK_oa_order\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE`,
  order_status_history: `
    ${id},
    \`order_id\` BIGINT UNSIGNED NOT NULL,
    \`from_status\` VARCHAR(30) NULL,
    \`to_status\` VARCHAR(30) NOT NULL,
    \`changed_by\` BIGINT UNSIGNED NULL,
    \`note\` VARCHAR(255) NULL,
    ${createdAt},
    KEY \`IDX_osh_order_created\` (\`order_id\`, \`created_at\`),
    CONSTRAINT \`FK_osh_order\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE,
    CONSTRAINT \`FK_osh_user\` FOREIGN KEY (\`changed_by\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL`,
  notifications: `
    ${id},
    \`order_id\` BIGINT UNSIGNED NULL,
    \`recipient_email\` VARCHAR(191) NOT NULL,
    \`template_type\` VARCHAR(50) NOT NULL,
    \`subject\` VARCHAR(200) NOT NULL,
    \`status\` ENUM('SENT','FAILED') NOT NULL,
    \`error_message\` TEXT NULL,
    ${createdAt},
    KEY \`IDX_notif_status_created\` (\`status\`, \`created_at\`),
    CONSTRAINT \`FK_notif_order\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE SET NULL`,
};

module.exports = {
  async up(queryInterface) {
    for (const [name, body] of Object.entries(tables)) {
      await queryInterface.sequelize.query(`CREATE TABLE \`${name}\` (${body}\n) ${options}`);
    }
    await queryInterface.sequelize.query(
      'ALTER TABLE `inventory_movements` ADD CONSTRAINT `FK_im_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE SET NULL',
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE `inventory_movements` DROP FOREIGN KEY `FK_im_order`',
    );
    for (const name of Object.keys(tables).reverse()) await queryInterface.dropTable(name);
  },
};
