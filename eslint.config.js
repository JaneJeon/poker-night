import eslint from '@eslint/js'
import { defineConfig } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

// The folders of src/app, from the ground up. Each may use the ones before it and none after it (docs/BROWSER.md).
const FOLDERS = [
  'things',
  'pace',
  'draw',
  'layout',
  'talk',
  'state',
  'signs',
  'words',
  'sound',
  'touch',
  'ui',
  'table',
  'room',
  'situations',
  'gallery'
]
const onlyWhatComesBefore = FOLDERS.map((folder, i) => ({
  files: [`src/app/${folder}/**`],
  rules: {
    'no-restricted-imports': [
      'error',
      { patterns: FOLDERS.slice(i + 1).map(later => `../${later}/*`) }
    ]
  }
}))

export default defineConfig(
  {
    ignores: [
      'coverage',
      'dist',
      'dist-gallery',
      'playwright-report',
      'test-results'
    ]
  },
  eslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      'max-lines': [
        'error',
        { max: 400, skipBlankLines: true, skipComments: true }
      ],
      // Playwright's fixtures need it.
      'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }],
      'no-sequences': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true }
      ],
      'one-var': ['error', 'never']
    }
  },
  {
    files: ['src/app/**'],
    extends: [reactHooks.configs.flat.recommended],
    rules: { 'max-lines': ['error', 250] }
  },
  ...onlyWhatComesBefore,
  {
    // Longer than one file should be.
    files: [
      'src/engine.ts',
      'test/engine.test.ts',
      'test/rooms.test.ts',
      'e2e/moments.ts'
    ],
    rules: { 'max-lines': 'off' }
  },
  {
    // What a phone says has no type yet. The rules look at it before they use it.
    files: [
      'src/room.ts',
      'src/hub.ts',
      'src/solo.ts',
      'test/table.ts',
      'test/rooms.test.ts',
      'test/sealing.test.ts'
    ],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off'
    }
  },
  {
    // The same interface as Redis, without anything to wait for.
    files: ['src/store.ts'],
    rules: { '@typescript-eslint/require-await': 'off' }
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
