import eslint from '@eslint/js'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['coverage', 'dist', 'playwright-report', 'test-results'] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-expressions': [
        'error',
        { allowTernary: true }
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { ignoreRestSiblings: true }
      ]
    }
  },
  {
    // One statement a line, so that a line says one thing.
    files: ['src/app/**', 'test/app/**'],
    rules: { 'one-var': ['error', 'never'] }
  },
  {
    // Tests give the rules things that no type would allow.
    files: ['dev/**', 'e2e/**', 'test/**'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' }
  },
  {
    // What the client breaks today. These go when it's split into modules (issue #16).
    files: ['src/client.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'no-empty': 'off',
      'prefer-const': 'off'
    }
  }
)
