// sequelize-cli settings. Every --env uses the same DB_* variables; real environment
// variables (Plesk, CI, tests) override .env.
require('dotenv').config({ quiet: true });

const config = {
  dialect: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),
  database: process.env.DB_NAME,
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  timezone: '+00:00',
  define: { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
  logging: false,
};

module.exports = { development: config, test: config, production: config };
