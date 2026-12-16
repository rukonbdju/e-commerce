'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      CREATE TABLE \`banners\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(160) NOT NULL,
        \`link\` VARCHAR(500) NOT NULL,
        \`image_url\` VARCHAR(500) NULL,
        \`imagekit_file_id\` VARCHAR(120) NULL,
        \`mobile_image_url\` VARCHAR(500) NULL,
        \`mobile_imagekit_file_id\` VARCHAR(120) NULL,
        \`sort_order\` INT NOT NULL DEFAULT 0,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('banners');
  },
};
