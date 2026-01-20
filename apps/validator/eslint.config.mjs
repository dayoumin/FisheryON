import { FlatCompat } from '@eslint/eslintrc';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    ignores: [
      '.next/**/*',
      'node_modules/**/*',
      'dist/**/*',
      'out/**/*',
      'coverage/**/*',
      '.vercel/**/*',
      'electron-dist/**/*',
      'storybook-static/**/*',
      '*.min.js',
      'public/sw.js',
      'public/workbox-*.js',
      // Build artifacts
      'src-tauri/target/**/*',
      // MCP servers (JavaScript)
      'mcp-servers/**/*.js',
      // Test polyfills
      'jest.polyfills.js',
      // Legacy scripts
      'fix-transparent-bg.js',
      // Temporary analysis scripts
      'temp-*.js',
      // Development/test scripts
      'scripts/**/*',
      // Test files
      '__tests__/**/*',
      // Next.js generated types (triple-slash reference)
      'next-env.d.ts',
    ],
  },
  {
    files: ['**/*.js', '**/*.jsx'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-var-requires': 'off',
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-require-imports': 'off',
      'react/no-unescaped-entities': 'off',
      'prefer-const': 'error',
      'react-hooks/exhaustive-deps': 'warn', // Allow intentional ref usage in cleanup
    },
  },
  {
    files: ['scripts/**/*.js', 'test-*.js', '*.config.js', 'start-electron.js', 'preload.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'no-console': 'off',
    },
  },
];

export default eslintConfig;