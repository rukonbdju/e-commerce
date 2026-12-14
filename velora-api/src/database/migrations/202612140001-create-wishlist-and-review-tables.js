'use strict';

const options = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
const id = '`id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
const createdAt = '`created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP';
const updatedAt =
  '`updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP';

// In creation order; down() drops them in reverse.
const tables = {
  wishlists: `
    ${id},
    \`user_id\` BIGINT UNSIGNED NOT NULL,
    ${createdAt},
    UNIQUE KEY \`UQ_wl_user\` (\`user_id\`),
    CONSTRAINT \`FK_wl_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE`,
  wishlist_items: `
    ${id},
    \`wishlist_id\` BIGINT UNSIGNED NOT NULL,
    \`product_id\` BIGINT UNSIGNED NOT NULL,
    ${createdAt},
    UNIQUE KEY \`UQ_wli_wl_prod\` (\`wishlist_id\`, \`product_id\`),
    CONSTRAINT \`FK_wli_wishlist\` FOREIGN KEY (\`wishlist_id\`) REFERENCES \`wishlists\` (\`id\`) ON DELETE CASCADE,
    CONSTRAINT \`FK_wli_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`) ON DELETE CASCADE`,
  reviews: `
    ${id},
    \`product_id\` BIGINT UNSIGNED NOT NULL,
    \`user_id\` BIGINT UNSIGNED NOT NULL,
    \`order_id\` BIGINT UNSIGNED NOT NULL,
    \`rating\` TINYINT NOT NULL,
    \`title\` VARCHAR(120) NULL,
    \`comment\` TEXT NOT NULL,
    \`status\` ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
    \`moderated_at\` DATETIME NULL,
    ${createdAt},
    ${updatedAt},
    UNIQUE KEY \`UQ_rev_user_prod\` (\`user_id\`, \`product_id\`),
    KEY \`IDX_rev_prod_status\` (\`product_id\`, \`status\`),
    CONSTRAINT \`FK_rev_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`) ON DELETE CASCADE,
    CONSTRAINT \`FK_rev_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
    CONSTRAINT \`FK_rev_order\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE,
    CONSTRAINT \`CK_rev_rating\` CHECK (\`rating\` BETWEEN 1 AND 5)`,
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
