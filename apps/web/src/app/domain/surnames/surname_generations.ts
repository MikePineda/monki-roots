import { surnamesByGeneration, unsharedSurnames, type TreeGraph } from '@monkiroots/shared'

/** The surnames of the ancestors of one generation, each of them once, in their nearest one. */
export interface SurnameGeneration {
  /** 1 for the parents. */
  generation: number
  ancestors: number
  withSurname: number
  distinct: number
  /** Ancestors with a surname that nobody else in this generation carries. */
  unshared: number
}

export function surnameGenerations(graph: TreeGraph, viewerId: string): SurnameGeneration[] {
  const unshared = unsharedSurnames(graph, viewerId)
  return surnamesByGeneration(graph, viewerId).map(
    ({ generation, ancestors, withSurname, distinct }, at) => ({
      ...{ generation, ancestors, withSurname, distinct },
      unshared: unshared[at],
    })
  )
}
