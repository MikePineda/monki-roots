/** How many rows a list for the keeper of a tree has on each page. */
export const LIST_PAGE_SIZE = 50

const NUMBER = /^[1-9][0-9]{0,5}$/

/** The page an address asks for, from 1. Whatever is not a page number is the first. */
export function readPage(value: unknown): number {
  return typeof value === 'string' && NUMBER.test(value) ? Number(value) : 1
}
