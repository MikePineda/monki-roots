/** The slug in what somebody types or pastes as the address of a tree: `glim`, `/t/glim` or all of it. */
export function typedTree(text: string): string {
  const typed = text.trim()
  const [, slug = typed] = /(?:^|\/)t\/([^/?#]+)/.exec(typed) ?? []
  return slug.toLowerCase()
}
