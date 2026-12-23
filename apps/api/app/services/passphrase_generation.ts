import { randomBytes } from 'node:crypto'

/** Names one passphrase of one tree: 128 random bits, never derived from it. */
export function newPassphraseGeneration(): string {
  return randomBytes(16).toString('hex')
}
