module.exports = {
  ...require('./jest.config.js'),
  rootDir: 'test',
  testRegex: '\\.e2e-spec\\.ts$',
  globalSetup: '<rootDir>/global-setup.ts',
  setupFiles: ['<rootDir>/setup-env.ts'],
  maxWorkers: 1, // every suite shares velora_test
};
