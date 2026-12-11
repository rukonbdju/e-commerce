'use strict';

const { hash } = require('bcryptjs');

function adminFromEnv() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? '';
  if (!email) throw new Error('Set ADMIN_EMAIL before seeding');
  if (
    password.length < 14 ||
    Buffer.byteLength(password) > 72 ||
    !/\p{L}/u.test(password) ||
    !/\d/.test(password)
  ) {
    throw new Error('ADMIN_PASSWORD needs 14 to 72 characters with a letter and a number');
  }
  return { email, password, fullName: process.env.ADMIN_NAME?.trim() || 'Store Admin' };
}

module.exports = {
  // Safe to run again: does nothing once an admin exists.
  async up(queryInterface) {
    const [admins] = await queryInterface.sequelize.query(
      "SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1",
    );
    if (admins.length > 0) return;

    const { email, password, fullName } = adminFromEnv();
    await queryInterface.bulkInsert('users', [
      { full_name: fullName, email, password_hash: await hash(password, 12), role: 'ADMIN' },
    ]);
  },

  async down(queryInterface) {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!email) throw new Error('Set ADMIN_EMAIL to the admin to remove');
    await queryInterface.bulkDelete('users', { email, role: 'ADMIN' });
  },
};
