'use strict';

const options = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
const id = '`id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
const createdAt = '`created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP';
const updatedAt =
  '`updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP';

// In creation order; down() drops them in reverse.
const tables = {
  delivery_zones: `
    ${id},
    \`name\` VARCHAR(80) NOT NULL,
    \`charge_bdt\` DECIMAL(10,2) NOT NULL,
    \`estimated_days\` VARCHAR(40) NULL,
    \`is_default_outside\` BOOLEAN NOT NULL DEFAULT FALSE,
    \`is_active\` BOOLEAN NOT NULL DEFAULT TRUE,
    ${createdAt},
    ${updatedAt},
    UNIQUE KEY \`UQ_dz_name\` (\`name\`),
    CONSTRAINT \`CK_dz_charge\` CHECK (\`charge_bdt\` >= 0)`,
  delivery_zone_districts: `
    ${id},
    \`delivery_zone_id\` BIGINT UNSIGNED NOT NULL,
    \`division\` VARCHAR(60) NOT NULL,
    \`district\` VARCHAR(60) NOT NULL,
    \`area\` VARCHAR(100) NULL,
    KEY \`IDX_dzd_district_area\` (\`district\`, \`area\`),
    CONSTRAINT \`FK_dzd_zone\` FOREIGN KEY (\`delivery_zone_id\`) REFERENCES \`delivery_zones\` (\`id\`) ON DELETE CASCADE`,
  coupons: `
    ${id},
    \`code\` VARCHAR(40) NOT NULL,
    \`discount_type\` ENUM('PERCENTAGE','FIXED') NOT NULL,
    \`discount_value\` DECIMAL(10,2) NOT NULL,
    \`min_order_value\` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    \`max_discount_cap\` DECIMAL(10,2) NULL,
    \`max_uses\` INT NULL,
    \`used_count\` INT NOT NULL DEFAULT 0,
    \`starts_at\` DATETIME NOT NULL,
    \`expires_at\` DATETIME NOT NULL,
    \`is_active\` BOOLEAN NOT NULL DEFAULT TRUE,
    ${createdAt},
    ${updatedAt},
    UNIQUE KEY \`UQ_coupon_code\` (\`code\`),
    KEY \`IDX_coupon_active_dates\` (\`is_active\`, \`starts_at\`, \`expires_at\`),
    CONSTRAINT \`CK_coupon_value\` CHECK (\`discount_value\` > 0),
    CONSTRAINT \`CK_coupon_used\` CHECK (\`used_count\` >= 0)`,
};

module.exports = {
  async up(queryInterface) {
    for (const [name, body] of Object.entries(tables)) {
      await queryInterface.sequelize.query(`CREATE TABLE \`${name}\` (${body}\n) ${options}`);
    }
  },

  async down(queryInterface) {
    for (const name of Object.keys(tables).reverse()) await queryInterface.dropTable(name);
  },
};
