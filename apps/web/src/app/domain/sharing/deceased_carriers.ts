import {
  paternalSurname,
  personIndex,
  surnameThread,
  type Person,
  type TreeGraph,
} from '@monkiroots/shared'

/** Somebody dead whose recorded field begins with the surname of a line. */
export interface DeceasedCarrier {
  person: Person
  /** As recorded for this very person. */
  surname: string
  /** Steps from the first person of the line, who may be alive. */
  step: number
}

/** The dead who carry the surname of this person, from father to father. */
export function deceasedCarriers(graph: TreeGraph, personId: string): DeceasedCarrier[] {
  return (surnameThread(graph, personId)?.steps ?? []).flatMap(({ personId: id }, step) => {
    const person = graph.persons[personIndex(graph, id)]
    const own = person.living ? null : paternalSurname(graph, id)
    return own === null ? [] : { person, surname: own.surname, step }
  })
}
