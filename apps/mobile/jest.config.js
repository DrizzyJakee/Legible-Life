/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.ts'],
  testMatch: ['**/__tests__/**/*.test.(ts|tsx|js|jsx)'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  // pnpm workspaces: map @legible/* to source so jest resolves TS files
  // without going through the `main` lookup that some pnpm/jest combos miss.
  moduleNameMapper: {
    '^@legible/ui$': '<rootDir>/../../packages/ui/src/index.ts',
    '^@legible/ui/(.*)$': '<rootDir>/../../packages/ui/src/$1',
    '^@legible/types$': '<rootDir>/../../packages/types/src/index.ts',
    '^@legible/types/(.*)$': '<rootDir>/../../packages/types/src/$1',
    '^@legible/validators$': '<rootDir>/../../packages/validators/src/index.ts',
    '^@legible/validators/(.*)$': '<rootDir>/../../packages/validators/src/$1',
    '^@legible/analytics$': '<rootDir>/../../packages/analytics/src/index.ts',
    '^@legible/analytics/(.*)$': '<rootDir>/../../packages/analytics/src/$1',
    // Defensive: strip `.js` from relative imports. Packages currently
    // use extensionless imports (Bundler resolution) so this is a no-op
    // today, but it makes the resolver tolerant if any future NodeNext-
    // style `.js` import lands in `packages/*`.
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  // pnpm uses node_modules/.pnpm/<scope+pkg>@<version>/node_modules/<scope/pkg>.
  transformIgnorePatterns: [
    'node_modules/(?!(\\.pnpm/)?(@?(react-native|expo|tanstack|supabase)[^/]*|expo|jest-expo|expo-router|expo-modules-core|expo-status-bar|expo-image|expo-font|expo-linking|expo-constants|expo-system-ui|expo-splash-screen|expo-apple-authentication|react-native-svg|react-native-safe-area-context|react-native-screens|react-native-gesture-handler|react-native-reanimated|react-native-url-polyfill)(\\+|/))',
  ],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', 'app/**/*.{ts,tsx}'],
};
