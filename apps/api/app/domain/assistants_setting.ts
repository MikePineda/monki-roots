import { TreeOperationError } from '#domain/tree_operation_error'

const CHOICES = { allowed: true, refused: false } as const

/** What the owner typed for the setting: whether an assistant may read the tree. */
export function parseAssistants(value: string): boolean {
  if (value === 'allowed' || value === 'refused') return CHOICES[value]
  throw new TreeOperationError(
    'E_INVALID_ASSISTANTS',
    `Assistants are one of: ${Object.keys(CHOICES).join(', ')}`
  )
}

/** For the owner, e.g. `allowed, 2 connected`. */
export function describeAssistants(tree: {
  assistantsAllowed: boolean
  assistantCount: number
}): string {
  if (!tree.assistantsAllowed) return 'refused'
  return `allowed, ${tree.assistantCount} connected`
}
