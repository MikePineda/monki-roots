// @ts-check
import eslint from '@eslint/js'
import tseslint from 'typescript-eslint'
import angular from 'angular-eslint'

export default tseslint.config(
  { ignores: ['dist/', '.angular/', 'coverage/', 'public/'] },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...tseslint.configs.stylistic,
      ...angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // `app` for the application, `rt` for the ui-kit (shared/ui).
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: ['app', 'rt'], style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        [
          { type: 'element', prefix: ['app', 'rt'], style: 'kebab-case' },
          { type: 'attribute', prefix: ['app', 'rt'], style: 'kebab-case' },
        ],
      ],
      '@angular-eslint/prefer-standalone': 'error',
      '@angular-eslint/prefer-signals': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
    rules: {
      // Static inline styles are banned (tokens through classes); data-driven bindings are allowed.
      '@angular-eslint/template/no-inline-styles': ['error', { allowBindToStyle: 'dynamic' }],
      // These ui-kit components fill their own <a> or <button> from their inputs.
      '@angular-eslint/template/elements-content': [
        'error',
        {
          allowList: [
            'rt-message-row',
            'rt-branch-bar',
            'rt-disclosure',
            'rt-door',
            'rt-list-row',
            'rt-numbered-row',
            'rt-option',
            'rt-people-option',
            'rt-person-chip',
            'rt-person-row',
            'rt-ranked-bar',
            'rt-ranked-line',
            'rt-round-button',
            'rt-stat-row',
            'rt-table-person',
          ],
        },
      ],
      '@angular-eslint/template/prefer-control-flow': 'error',
    },
  }
)
