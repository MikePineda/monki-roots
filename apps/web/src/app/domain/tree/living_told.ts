import type { TreeData } from '@monkiroots/shared'

/**
 * Whether the tree that was served tells anything of somebody living beyond their name,
 * gender and place in the family. Only the policy that shows them in full lets any of it
 * through (`redactLiving`), so one such fact says that nothing was withheld from anybody,
 * and what a living person lacks is not recorded.
 *
 * Without one, the data of the living was withheld, or nobody wrote any: the snapshot does
 * not say which of the two. It is asked of the served tree, never of one with a viewer of
 * the device in it.
 */
export function tellsOfTheLiving({
  persons,
  parentLinks,
  couples,
}: Pick<TreeData, 'persons' | 'parentLinks' | 'couples'>): boolean {
  const living = new Set(persons.flatMap((person) => (person.living ? [person.id] : [])))
  return (
    persons.some(
      ({ living: isLiving, birth, death, sourceCount, titles, occupations, otherNames }) =>
        isLiving &&
        (birth !== null ||
          death !== null ||
          sourceCount !== null ||
          [titles, occupations, otherNames].some(
            (texts) => texts !== undefined && texts.length > 0
          ))
    ) ||
    parentLinks.some(({ childId, lineage }) => living.has(childId) && lineage !== 'unknown') ||
    couples.some(
      ({ person1Id, person2Id, marriage }) =>
        marriage !== null && (living.has(person1Id) || living.has(person2Id))
    )
  )
}
