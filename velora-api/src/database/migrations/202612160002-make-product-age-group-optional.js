'use strict';

const change = (queryInterface, nullable) =>
  queryInterface.sequelize.query(
    `ALTER TABLE \`products\` MODIFY \`age_group_id\` BIGINT UNSIGNED ${nullable}`,
  );

module.exports = {
  up: (queryInterface) => change(queryInterface, 'NULL'),

  async down(queryInterface) {
    const [rows] = await queryInterface.sequelize.query(
      'SELECT 1 FROM `products` WHERE `age_group_id` IS NULL LIMIT 1',
    );
    if (rows.length > 0) {
      throw new Error('Some products have no age group. Give each of them one, then undo this.');
    }
    await change(queryInterface, 'NOT NULL');
  },
};
