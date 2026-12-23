import { buildTreeGraph } from '@monkiroots/shared'
import type { ParentLink, Person, TreeData } from '@monkiroots/shared'

/**
 * The links that ancestry follows: at most one father and one mother for each
 * child, as the genealogy core chooses them, cycles included.
 */
export function followedParentLinks({ persons, parentLinks }: TreeData): ParentLink[] {
  const personById = new Map(persons.map((person) => [person.id, person]))
  const linksOf = new Map<string, ParentLink[]>()
  for (const link of parentLinks) {
    if (!link.preferred || !personById.has(link.childId) || !personById.has(link.parentId)) continue
    const links = linksOf.get(link.childId)
    if (links) links.push(link)
    else linksOf.set(link.childId, [link])
  }

  const followed: ParentLink[] = []
  const inDoubt: ParentLink[] = []
  for (const links of linksOf.values()) {
    const target = needNoChoice(links) ? followed : inDoubt
    for (const link of links) target.push(link)
  }
  for (const link of chosenByTheCore(inDoubt, personById)) followed.push(link)
  return followed
}

/** One father, one mother, or two different persons who are one of each. */
function needNoChoice(links: readonly ParentLink[]): boolean {
  const [first, second] = links
  if (links.length > 2 || links.some(({ role }) => role === 'unknown')) return false
  return second === undefined || (first.role !== second.role && first.parentId !== second.parentId)
}

/**
 * The core tells its choice only once the cycles are cut. So it is asked about a
 * tree where everybody is two persons, one as a child and one as a parent:
 * nothing in it can form a cycle, and the choice is the same.
 */
function chosenByTheCore(
  links: readonly ParentLink[],
  personById: ReadonlyMap<string, Person>
): Iterable<ParentLink> {
  const original = new Map<ParentLink, ParentLink>()
  const persons = new Map<string, Person>()
  const copyOf = (id: string, as: 'child' | 'parent') => {
    const copyId = `${as} ${id}`
    if (!persons.has(copyId)) persons.set(copyId, { ...personById.get(id)!, id: copyId })
    return copyId
  }
  for (const link of links) {
    const [childId, parentId] = [copyOf(link.childId, 'child'), copyOf(link.parentId, 'parent')]
    original.set({ ...link, childId, parentId }, link)
  }
  const { alternateParentLinks } = buildTreeGraph({
    ...{ name: '', rootPersonId: '', couples: [], places: [] },
    persons: [...persons.values()],
    parentLinks: [...original.keys()],
  })
  for (const others of alternateParentLinks.values()) {
    for (const link of others) original.delete(link)
  }
  return original.values()
}
