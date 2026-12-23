import env from '#start/env'

/** Removes an optional variable. `env.set` alone would leave the text "undefined" behind. */
export function unsetEnv(name: 'TREE_PASSPHRASE' | 'TRUSTED_PROXY'): void {
  env.set(name, undefined)
  delete process.env[name]
}
