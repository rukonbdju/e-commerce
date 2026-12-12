'use strict';

const { hash } = require('bcryptjs');

const AGE_GROUPS = [
  ['Baby', 'baby', '0-2 Years'],
  ['Kids', 'kids', '2-12 Years'],
  ['Teens', 'teens', '13-19 Years'],
  ['Adults', 'adults', '20+ Years'],
].map(([name, slug, age_range_label], index) => ({
  name,
  slug,
  age_range_label,
  sort_order: index + 1,
}));

const SIZES = Object.entries({
  BABY_APPAREL: ['0-3M', '3-6M', '6-12M', '12-24M'],
  KIDS_APPAREL: ['2-3Y', '4-5Y', '6-8Y', '9-12Y'],
  ADULT_APPAREL: ['S', 'M', 'L', 'XL'],
  FOOTWEAR: ['EU 24', 'EU 30', 'EU 40', 'EU 42'],
}).flatMap(([size_group, names]) =>
  names.map((name, index) => ({ name, size_group, sort_order: index + 1 })),
);

// Everything else uses the column defaults.
const STORE_SETTINGS = [
  { id: 1, support_email: 'support@velorashop.com', support_phone: '01700000000' },
];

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

async function seedAdmin(queryInterface) {
  const [admins] = await queryInterface.sequelize.query(
    "SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1",
  );
  if (admins.length > 0) return;

  const { email, password, fullName } = adminFromEnv();
  await queryInterface.bulkInsert('users', [
    { full_name: fullName, email, password_hash: await hash(password, 12), role: 'ADMIN' },
  ]);
}

/** Only fills an empty table, so rows the admin edited or removed stay that way. */
async function seedIfEmpty(queryInterface, table, rows) {
  const [existing] = await queryInterface.sequelize.query(`SELECT 1 FROM \`${table}\` LIMIT 1`);
  if (existing.length === 0) await queryInterface.bulkInsert(table, rows);
}

module.exports = {
  // Safe to run again: each part does nothing once its data exists.
  async up(queryInterface) {
    await seedAdmin(queryInterface);
    await seedIfEmpty(queryInterface, 'store_settings', STORE_SETTINGS);
    await seedIfEmpty(queryInterface, 'age_groups', AGE_GROUPS);
    await seedIfEmpty(queryInterface, 'sizes', SIZES);
  },

  // Keeps the store's settings, age groups and sizes: products depend on them.
  async down(queryInterface) {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!email) throw new Error('Set ADMIN_EMAIL to the admin to remove');
    await queryInterface.bulkDelete('users', { email, role: 'ADMIN' });
  },
};
