import eslint from '@eslint/js'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['coverage', 'dist', 'playwright-report', 'test-results'] },
  eslint.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      'max-lines': [
        'error',
        { max: 400, skipBlankLines: true, skipComments: true }
      ],
      'no-sequences': 'error',
      'one-var': ['error', 'never']
    }
  },
  {
    // Longer than one file should be.
    files: ['src/engine.ts', 'src/server.ts', 'test/engine.test.ts'],
    rules: { 'max-lines': 'off' }
  },
  {
    // What a phone says has no type yet.
    files: ['src/server.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off'
    }
  },
  {
    // One function of 1,400 lines, until it's split (#16).
    files: ['src/client.ts'],
    extends: [tseslint.configs.disableTypeChecked],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'max-lines': 'off',
      'no-empty': 'off',
      'no-sequences': 'off',
      'one-var': 'off',
      'prefer-const': 'off'
    }
  }
)
