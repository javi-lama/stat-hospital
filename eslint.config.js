import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'supabase', 'src/types/database.ts']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    rules: {
      // Logs end up in shared hospital computers: errors only, never patient rows.
      'no-console': ['error', { allow: ['error'] }],
    },
  },
  {
    // Only src/services talks to Supabase.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/services/**'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          regex: '(^@supabase/supabase-js$|services/supabase$)',
          allowTypeImports: false,
          message: 'Use a function from src/services instead.',
        }],
      }],
    },
  },
])
