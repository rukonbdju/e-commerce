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

const districtsOf = (...names) => names.map((district) => ({ district, area: null }));
const DHAKA_AREAS_OUTSIDE_CITY = ['Savar', 'Keraniganj', 'Dhamrai', 'Dohar', 'Nawabganj'];

// All of these districts are in the Dhaka division.
const DELIVERY_ZONES = [
  {
    zone: { name: 'Inside Dhaka City', charge_bdt: 80, estimated_days: '1-2 Business Days' },
    districts: districtsOf('Dhaka'),
  },
  {
    zone: {
      name: 'Dhaka Suburbs (Savar, Gazipur, Narayanganj, Keraniganj)',
      charge_bdt: 100,
      estimated_days: '2-3 Business Days',
    },
    districts: [
      ...districtsOf('Gazipur', 'Narayanganj'),
      ...DHAKA_AREAS_OUTSIDE_CITY.map((area) => ({ district: 'Dhaka', area })),
    ],
  },
  {
    zone: {
      name: 'Outside Dhaka (All Other Districts)',
      charge_bdt: 140,
      estimated_days: '3-5 Business Days',
      is_default_outside: true,
    },
    districts: [],
  },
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

async function isEmpty(queryInterface, table) {
  const [existing] = await queryInterface.sequelize.query(`SELECT 1 FROM \`${table}\` LIMIT 1`);
  return existing.length === 0;
}

/** Only fills an empty table, so rows the admin edited or removed stay that way. */
async function seedIfEmpty(queryInterface, table, rows) {
  if (await isEmpty(queryInterface, table)) await queryInterface.bulkInsert(table, rows);
}

async function seedDeliveryZones(queryInterface) {
  if (!(await isEmpty(queryInterface, 'delivery_zones'))) return;
  await queryInterface.sequelize.transaction(async (transaction) => {
    for (const { zone, districts } of DELIVERY_ZONES) {
      await queryInterface.bulkInsert('delivery_zones', [zone], { transaction });
      const [[{ id }]] = await queryInterface.sequelize.query(
        'SELECT id FROM delivery_zones WHERE name = ?',
        { replacements: [zone.name], transaction },
      );
      if (districts.length === 0) continue;
      await queryInterface.bulkInsert(
        'delivery_zone_districts',
        districts.map((row) => ({ ...row, division: 'Dhaka', delivery_zone_id: id })),
        { transaction },
      );
    }
  });
}

module.exports = {
  // Safe to run again: each part does nothing once its data exists.
  async up(queryInterface) {
    await seedAdmin(queryInterface);
    await seedIfEmpty(queryInterface, 'store_settings', STORE_SETTINGS);
    await seedIfEmpty(queryInterface, 'age_groups', AGE_GROUPS);
    await seedIfEmpty(queryInterface, 'sizes', SIZES);
    await seedDeliveryZones(queryInterface);
  },

  // Keeps everything else: products and orders depend on it.
  async down(queryInterface) {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!email) throw new Error('Set ADMIN_EMAIL to the admin to remove');
    await queryInterface.bulkDelete('users', { email, role: 'ADMIN' });
  },
};
