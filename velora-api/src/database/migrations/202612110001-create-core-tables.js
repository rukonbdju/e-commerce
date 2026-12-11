'use strict';

const options = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
const id = '`id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
const createdAt = '`created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP';
const updatedAt =
  '`updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP';

// In creation order; down() drops them in reverse.
const tables = {
  users: `
    ${id},
    \`full_name\` VARCHAR(120) NOT NULL,
    \`email\` VARCHAR(191) NOT NULL,
    \`phone\` VARCHAR(20) NULL,
    \`password_hash\` VARCHAR(255) NOT NULL,
    \`role\` ENUM('CUSTOMER','ADMIN') NOT NULL DEFAULT 'CUSTOMER',
    \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
    \`last_login_at\` DATETIME NULL,
    ${createdAt},
    ${updatedAt},
    UNIQUE KEY \`UQ_users_email\` (\`email\`),
    KEY \`IDX_users_phone\` (\`phone\`),
    KEY \`IDX_users_role\` (\`role\`)`,
  refresh_tokens: `
    ${id},
    \`user_id\` BIGINT UNSIGNED NOT NULL,
    \`token_hash\` CHAR(64) NOT NULL,
    \`user_agent\` VARCHAR(255) NULL,
    \`ip_address\` VARCHAR(45) NULL,
    \`expires_at\` DATETIME NOT NULL,
    \`revoked_at\` DATETIME NULL,
    ${createdAt},
    UNIQUE KEY \`UQ_rt_hash\` (\`token_hash\`),
    KEY \`IDX_rt_user_expires\` (\`user_id\`, \`expires_at\`),
    CONSTRAINT \`FK_rt_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE`,
  password_reset_tokens: `
    ${id},
    \`user_id\` BIGINT UNSIGNED NOT NULL,
    \`token_hash\` CHAR(64) NOT NULL,
    \`expires_at\` DATETIME NOT NULL,
    \`used_at\` DATETIME NULL,
    ${createdAt},
    UNIQUE KEY \`UQ_prt_hash\` (\`token_hash\`),
    KEY \`IDX_prt_user\` (\`user_id\`),
    CONSTRAINT \`FK_prt_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE`,
  addresses: `
    ${id},
    \`user_id\` BIGINT UNSIGNED NOT NULL,
    \`label\` VARCHAR(40) NULL,
    \`recipient_name\` VARCHAR(120) NOT NULL,
    \`phone\` VARCHAR(20) NOT NULL,
    \`division\` VARCHAR(60) NOT NULL,
    \`district\` VARCHAR(60) NOT NULL,
    \`area\` VARCHAR(100) NOT NULL,
    \`street_address\` TEXT NOT NULL,
    \`postal_code\` VARCHAR(20) NULL,
    \`is_default\` TINYINT(1) NOT NULL DEFAULT 0,
    ${createdAt},
    ${updatedAt},
    KEY \`IDX_addresses_user\` (\`user_id\`),
    CONSTRAINT \`FK_addresses_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE`,
  blacklisted_phones: `
    ${id},
    \`phone\` VARCHAR(20) NOT NULL,
    \`reason\` VARCHAR(255) NOT NULL,
    \`created_by\` BIGINT UNSIGNED NOT NULL,
    ${createdAt},
    UNIQUE KEY \`UQ_blacklist_phone\` (\`phone\`),
    KEY \`IDX_blacklist_created_by\` (\`created_by\`),
    CONSTRAINT \`FK_blacklist_user\` FOREIGN KEY (\`created_by\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT`,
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
