const js = require('@eslint/js');
const ts = require('typescript-eslint');
const angular = require('angular-eslint');
const globals = require('globals');

module.exports = ts.config(
  { ignores: ['dist/**', 'node_modules/**', '.angular/**'] },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...ts.configs.recommended, ...angular.configs.tsRecommended],
    languageOptions: { globals: { ...globals.browser, ...globals.node, ...globals.jest } },
    processor: angular.processInlineTemplates,
    // Preserve the application's constructor injection and zone-based change detection.
    // These architectural migrations are separate from correctness linting.
    rules: {
      '@angular-eslint/prefer-inject': 'off',
      '@angular-eslint/prefer-on-push-component-change-detection': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended],
  },
);
