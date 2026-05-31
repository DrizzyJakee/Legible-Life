import config from '@legible/config/eslint';

export default [
  ...config,
  {
    ignores: ['.expo/**', 'expo-env.d.ts', 'metro.config.js', 'babel.config.js', 'jest.config.js'],
  },
  {
    files: ['scripts/**/*.ts'],
    rules: {
      // CLI scripts use console.log as their primary output channel.
      'no-console': 'off',
    },
  },
  {
    files: ['jest.setup.ts'],
    rules: {
      // Jest setup uses require() for module mocks and broad `any` types
      // for the mocked module shapes; both are acceptable in test plumbing.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
];
