import hash from '@adonisjs/core/services/hash'
import Factory from '@adonisjs/lucid/factories'
import Tree from '#models/tree'
import { newPassphraseGeneration } from '#services/passphrase_generation'

/** The passphrase of every tree the factory makes. */
export const FACTORY_PASSPHRASE = 'quimbo drinks fizzy tea'

let made = 0

/** An empty tree rooted at the first person of `syntheticTree`. */
export const TreeFactory = Factory.define(Tree, async () => ({
  slug: `fizz-${++made}`,
  name: `The Fizzlemoor tree ${made}`,
  rootPersonId: 'S000001',
  passphraseHash: await hash.make(FACTORY_PASSPHRASE),
  passphraseVersion: 1,
  passphraseGeneration: newPassphraseGeneration(),
  livingPolicy: 'name_only' as const,
  livingPortraitsShown: false,
  legendCutoffYear: 1500,
  currentSnapshotId: null,
}))
  .state('hidden', (tree) => {
    tree.livingPolicy = 'hidden'
  })
  .state('full', (tree) => {
    tree.livingPolicy = 'full'
  })
  .build()
