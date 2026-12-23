import { defineConfig } from '@adonisjs/core/app'

export default defineConfig({
  commands: [() => import('@adonisjs/core/commands'), () => import('@adonisjs/lucid/commands')],

  providers: [
    () => import('@adonisjs/core/providers/app_provider'),
    () => import('@adonisjs/core/providers/hash_provider'),
    {
      file: () => import('@adonisjs/core/providers/repl_provider'),
      environment: ['repl', 'test'],
    },
    () => import('@adonisjs/core/providers/vinejs_provider'),
    () => import('@adonisjs/lucid/database_provider'),
    () => import('@adonisjs/static/static_provider'),
  ],

  preloads: [() => import('#start/routes'), () => import('#start/kernel')],

  /**
   * `unit` never touches the database; `functional` gets the migrated test
   * database and a global transaction per test (tests/bootstrap.ts).
   */
  tests: {
    suites: [
      { name: 'unit', files: ['tests/unit/**/*.spec.{ts,js}'], timeout: 5000 },
      { name: 'functional', files: ['tests/functional/**/*.spec.{ts,js}'], timeout: 30000 },
    ],
    forceExit: false,
  },

  /** Copied to the build folder by `node ace build`. */
  metaFiles: [
    { pattern: 'public/**', reloadServer: false },
    // Keeps the migrations folder in the build while it holds no migration.
    { pattern: 'database/migrations/.gitkeep', reloadServer: false },
  ],
})
