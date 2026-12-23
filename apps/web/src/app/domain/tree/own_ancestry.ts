/** How far up "how much we know of their own ancestry" looks: parents to great-grandparents. */
export const OWN_GENERATIONS = 3

/** The places of those generations: 2 + 4 + 8. */
export const OWN_ANCESTOR_PLACES = 2 ** (OWN_GENERATIONS + 1) - 2
