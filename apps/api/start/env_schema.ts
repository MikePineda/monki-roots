/*
|--------------------------------------------------------------------------
| Environment schema
|--------------------------------------------------------------------------
|
| Every variable the app reads, validated at boot (start/env.ts), so a
| missing or malformed value stops the process instead of failing at request
| time. Secrets use `Env.schema.secret()` so they never leak through logs. No
| variable is typed as a list or an object. Every key is documented in
| `.env.example`; a unit test fails when one is missing.
|
*/

import { Env } from '@adonisjs/core/env'

/** Optional whole number from 1 up. Zero or less would ask for no backups at all. */
function optionalDays(name: string, value?: string): number | undefined {
  const days = Env.schema.number.optional()(name, value)
  if (days !== undefined && (!Number.isInteger(days) || days < 1)) {
    throw new Error(`Value for environment variable "${name}" must be a whole number from 1 up`)
  }
  return days
}

/** Optional address people type to open the app: scheme and host, nothing behind them. */
function optionalOrigin(name: string, value?: string): string | undefined {
  if (!value) return undefined
  if (!/^https?:\/\//.test(value) || !URL.canParse(value) || !isOrigin(new URL(value))) {
    throw new Error(
      `Value for environment variable "${name}" must be an address without a path, like https://trees.example.com`
    )
  }
  return new URL(value).origin
}

function isOrigin({ href, origin }: URL): boolean {
  return href === `${origin}/`
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '[::1]', 'localhost'])

/**
 * What one variable asks of another. Everything an assistant reads about where to
 * go is made from `APP_URL`, and a token must not travel in the clear.
 */
export function requireConnectorAddress(env: {
  NODE_ENV: string
  MCP_ENABLED?: boolean
  APP_URL?: string
}): void {
  if (!env.MCP_ENABLED) return
  if (env.APP_URL === undefined) {
    throw new Error('Invalid environment variables:\n- MCP_ENABLED=true needs APP_URL')
  }
  const { protocol, hostname } = new URL(env.APP_URL)
  // What never leaves the machine needs no encryption.
  const isSafe = protocol === 'https:' || LOOPBACK_HOSTS.has(hostname)
  if (env.NODE_ENV === 'production' && !isSafe) {
    throw new Error('Invalid environment variables:\n- MCP_ENABLED=true needs an https APP_URL')
  }
}

export const envSchema = {
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  HOST: Env.schema.string({ format: 'host' }),
  PORT: Env.schema.number(),
  APP_KEY: Env.schema.secret(),
  LOG_LEVEL: Env.schema.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const),
  DB_PATH: Env.schema.string(),
  MIGRATE_ON_START: Env.schema.boolean(),
  BACKUP_DIR: Env.schema.string.optional(),
  BACKUP_KEEP_DAYS: optionalDays,
  TRUSTED_PROXY: Env.schema.enum.optional(['cloudflare'] as const),
  MCP_ENABLED: Env.schema.boolean.optional(),
  APP_URL: optionalOrigin,
  TREE_PASSPHRASE: Env.schema.secret.optional(),
  APP_VERSION: Env.schema.string.optional(),
  GIT_SHA: Env.schema.string.optional(),
}

type EnvSchema = typeof envSchema
type ValidatedEnv = { [K in keyof EnvSchema]: ReturnType<EnvSchema[K]> }

/**
 * Validates exactly the given raw values with the rules `Env.create` applies
 * at boot and throws one error naming every bad variable. Unlike
 * `Env.rules().validate()`, it never falls back to `process.env`, so a test
 * can check an isolated set of values.
 */
export function validateEnv(values: Record<string, string | undefined>): ValidatedEnv {
  const problems: string[] = []
  const validated: Record<string, unknown> = {}
  for (const [name, rule] of Object.entries(envSchema)) {
    try {
      validated[name] = (rule as (key: string, value?: string) => unknown)(name, values[name])
    } catch (error) {
      problems.push(`- ${(error as Error).message}`)
    }
  }
  if (problems.length > 0) {
    throw new Error(`Invalid environment variables:\n${problems.join('\n')}`)
  }
  requireConnectorAddress(validated as ValidatedEnv)
  return validated as ValidatedEnv
}
