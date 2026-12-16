module.exports = {
  ...require('./jest.config.js'),
  rootDir: 'test',
  testRegex: '\\.e2e-spec\\.ts$',
  globalSetup: '<rootDir>/global-setup.ts',
  setupFiles: ['<rootDir>/setup-env.ts'],
  maxWorkers: 1, // every suite shares velora_test
  testTimeout: 30_000, // emptying every table before a test can be slow on a busy CI disk
};
