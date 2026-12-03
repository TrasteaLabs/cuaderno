// ESLint de Cuaderno. Lo importante son las reglas de los hooks de React (react-hooks 7, con las del
// compilador); los tipos los comprueba `tsc -b`. Se pasa con `npm run lint` y entra en `npm run check`.
//
// Cada `eslint-disable` lleva su porqué detrás de `--`, y uno que ya no haga falta es un error.
// `refs` y `set-state-in-effect` señalan patrones de antes del compilador (la última función en un ref
// durante el render, estado fijado en un efecto) repartidos por las piezas de gestos y movimiento: se
// quedan en aviso con el tope MAX_WARNINGS de scripts/lint.mjs, que solo puede bajar. Se arreglan
// al entrar el React Compiler en la 2.0, que los necesita limpios.

import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  // `.claude/worktrees`: los worktrees de las fases viven dentro de la carpeta y ESLint los contaría dos veces.
  globalIgnores(['dist', 'dist-web', 'android', 'entregas', '.fakedrive', '.fakegithub', 'docs', '.claude/worktrees']),
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat['recommended-latest']],
    languageOptions: { globals: globals.browser },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['*.config.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    // Los scripts de Node; album-pdf.mjs, además, ejecuta código en la página (window).
    files: ['scripts/**/*.mjs', '.claude/hooks/**/*.mjs', '*.config.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
])
