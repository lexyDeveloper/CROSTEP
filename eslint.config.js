import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import security from 'eslint-plugin-security';
import globals from 'globals';

export default ts.config(
  { ignores: ['docs', 'dist', 'android', 'node_modules', 'coverage', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  security.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node, __APP_VERSION__: 'readonly' } },
    rules: {
      // 9.3: funciones prohibidas
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'svelte/no-at-html-tags': 'error',
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: '9.3: prohibido' },
        { property: 'outerHTML', message: '9.3: prohibido' },
        { property: 'insertAdjacentHTML', message: '9.3: prohibido' },
        { object: 'document', property: 'write', message: '9.3: prohibido' },
        { object: 'Math', property: 'random', message: '8.6: usar crypto.getRandomValues' },
      ],
      'no-console': ['error', { allow: ['warn'] }],
      // Falsos positivos masivos con índices numéricos tipados.
      'security/detect-object-injection': 'off',
    },
  },
  { files: ['**/*.svelte', '**/*.svelte.ts'], languageOptions: { parserOptions: { parser: ts.parser } } },
  { files: ['scripts/**'], rules: { 'no-console': 'off', 'security/detect-non-literal-fs-filename': 'off' } },
  // Cuantificadores acotados ({1,4}) que el detector heurístico marca por error; el analizador se prueba con fuzz (tests/fuzz).
  { files: ['src/core/notation.ts', 'src/format/legacy.ts', 'src/format/schema.ts'], rules: { 'security/detect-unsafe-regex': 'off' } },
  // En la interfaz se comparan contadores y tokens de carrera, no secretos.
  { files: ['**/*.svelte'], rules: { 'security/detect-possible-timing-attacks': 'off' } },
  // El banco de archivos hostiles contiene a propósito cadenas peligrosas (javascript:, bidi, any de librerías sin tipos).
  { files: ['tests/hostile/**', 'tests/unit/**', 'tests/fuzz/**', 'tests/properties/**'], rules: { 'no-script-url': 'off', '@typescript-eslint/no-explicit-any': 'off', 'security/detect-bidi-characters': 'off', 'security/detect-unsafe-regex': 'off' } },
  { files: ['tests/**'], rules: { 'security/detect-non-literal-fs-filename': 'off', 'no-restricted-properties': 'off' } },
);
