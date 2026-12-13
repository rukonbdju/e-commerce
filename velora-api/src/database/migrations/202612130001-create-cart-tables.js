'use strict';

const options = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
const id = '`id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
const createdAt = '`created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP';
const updatedAt =
  '`updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP';

// In creation order; down() drops them in reverse.
const tables = {
  carts: `
    ${id},
    \`user_id\` BIGINT UNSIGNED NULL,
    \`cart_token\` CHAR(36) NULL,
    \`expires_at\` DATETIME NULL,
    ${createdAt},
    ${updatedAt},
    UNIQUE KEY \`UQ_cart_user\` (\`user_id\`),
    UNIQUE KEY \`UQ_cart_token\` (\`cart_token\`),
    KEY \`IDX_cart_expires\` (\`expires_at\`),
    CONSTRAINT \`FK_cart_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE`,
  cart_items: `
    ${id},
    \`cart_id\` BIGINT UNSIGNED NOT NULL,
    \`variant_id\` BIGINT UNSIGNED NOT NULL,
    \`quantity\` INT NOT NULL,
    ${createdAt},
    ${updatedAt},
    UNIQUE KEY \`UQ_ci_cart_variant\` (\`cart_id\`, \`variant_id\`),
    CONSTRAINT \`FK_ci_cart\` FOREIGN KEY (\`cart_id\`) REFERENCES \`carts\` (\`id\`) ON DELETE CASCADE,
    CONSTRAINT \`FK_ci_variant\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\` (\`id\`) ON DELETE CASCADE,
    CONSTRAINT \`CK_ci_quantity\` CHECK (\`quantity\` >= 1)`,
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
