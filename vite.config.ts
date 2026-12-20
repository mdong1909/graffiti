import { defineConfig } from 'vite-plus';

export default defineConfig({
  staged: {
    '*.{ts,tsx,cts,mts,js,jsx,cjs,mjs,json,css}': 'vp check --fix',
  },
  fmt: {
    printWidth: 120,
    singleQuote: true,
    jsxSingleQuote: false,
    quoteProps: 'as-needed',
    trailingComma: 'all',
    semi: true,
    arrowParens: 'always',
    bracketSpacing: true,
    bracketSameLine: false,
    endOfLine: 'lf',
    sortPackageJson: false,
    // Sort only within blank-line separated blocks so the existing import grouping is kept.
    sortImports: { partitionByNewline: true, newlinesBetween: false },
    ignorePatterns: ['**/*.md', '**/*.mdx', '**/*.toml'],
  },
  lint: {
    plugins: ['eslint', 'typescript', 'unicorn', 'oxc', 'react', 'jsx-a11y', 'nextjs'],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      curly: 'error',
      // Async JSX handlers such as onClick={async () => ...} are an accepted pattern here.
      'typescript/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      'typescript/no-duplicate-enum-values': 'error',
      'typescript/no-floating-promises': 'warn',
      'typescript/no-explicit-any': 'warn',
      'typescript/no-non-null-assertion': 'warn',
      'no-unused-vars': 'warn',
      'require-await': 'warn',
      'no-cond-assign': 'warn',
      'array-callback-return': 'warn',
      'unicorn/prefer-node-protocol': 'warn',
      'react/exhaustive-deps': 'off',
      'react/no-array-index-key': 'off',
      'react/button-has-type': 'warn',
      'react/no-danger': 'warn',
      'react/jsx-no-useless-fragment': 'warn',
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/prefer-tag-over-role': 'warn',
      'jsx-a11y/interactive-supports-focus': 'warn',
      'jsx-a11y/role-has-required-aria-props': 'warn',
      'jsx-a11y/aria-role': 'warn',
      'jsx-a11y/no-static-element-interactions': 'warn',
      'jsx-a11y/img-redundant-alt': 'warn',
      'jsx-a11y/no-redundant-roles': 'warn',
      'jsx-a11y/label-has-associated-control': 'off',
    },
    overrides: [
      {
        files: ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'],
        rules: {
          'prefer-rest-params': 'error',
          'prefer-const': 'error',
          'no-var': 'error',
          'prefer-spread': 'error',
        },
      },
    ],
    options: { typeAware: true },
  },
});
