import type {
  TreeAncestor,
  TreeDrawing,
  TreeMark,
  TreeMarkKind,
} from '../app/shared/ui/family-tree/family-tree-marks'

export function treeMark(id: string, name = `Invented ${id}`, more: Partial<TreeMark> = {}) {
  const mark: TreeMark = {
    ...{ id, key: id, kind: 'person', name, label: name, lines: ['1900–1970'] },
    shortNames: [name],
    ...more,
  }
  return mark
}

/**
 * A drawing for the tests of the ui-kit. Each ancestor is their Ahnentafel number, and a
 * suffix says what stands there: `5?` a gap, `4.` the end of what is known, `6+` an edge, and
 * `7=4` somebody who is drawn in place 4.
 */
export function drawnFamily(
  places: readonly string[],
  family: Partial<Omit<TreeDrawing, 'ancestors'>> = {}
): TreeDrawing {
  const kinds: Record<string, TreeMarkKind> = { '?': 'unknown', '.': 'end', '+': 'more' }
  const numbers = places.map((place) => BigInt(place.split('=')[0].replace(/\D/g, '')))
  const at = new Map(places.map((place, index) => [place, index]))
  const ancestors = places.map((place, index): TreeAncestor => {
    const [, home] = place.split('=')
    const kind = home ? 'reference' : (kinds[place.at(-1)!] ?? 'person')
    const isAbove = kind === 'end' || kind === 'more'
    const number = numbers[index]
    return {
      ...treeMark(isAbove ? place : String(number), undefined, {
        ...{ kind },
        ...(home && { home, key: home, name: `Invented ${home}` }),
      }),
      generation: number.toString(2).length - (isAbove ? 0 : 1),
      child: at.get(String(isAbove ? number : number / 2n)) ?? -1,
    }
  })
  return { ancestors, partners: [], children: [], ...family }
}

/** Every place of so many generations. */
export function fullFamily(generations: number): TreeDrawing {
  return drawnFamily(Array.from({ length: 2 ** (generations + 1) - 1 }, (_, at) => String(at + 1)))
}

/** Father after father, and nobody knows the mothers. */
export function deepFamily(generations: number): TreeDrawing {
  const places = ['1']
  for (let at = 1n, up = 0; up < generations; up++, at *= 2n)
    places.push(`${at * 2n}`, `${at * 2n + 1n}?`)
  return drawnFamily(places)
}

/** Lines of any length: somebody is known or not by chance, and always by the same one. */
export function unevenFamily(generations: number, share: number): TreeDrawing {
  let seed = 7
  const isKnown = () => (seed = (seed * 16807) % 2147483647) / 2147483647 < share
  const places = ['1']
  let row = [1]
  for (let up = 1; up <= generations; up++) {
    const next: number[] = []
    for (const one of row) {
      const parents = [2 * one, 2 * one + 1].map((id) => ({ id, known: up <= 2 || isKnown() }))
      if (parents.every(({ known }) => !known)) places.push(`${one}.`)
      else for (const { id, known } of parents) places.push(known ? `${id}` : `${id}?`)
      next.push(...parents.filter(({ known }) => known).map(({ id }) => id))
    }
    row = next
  }
  return drawnFamily([...places, ...row.map((one) => `${one}+`)])
}
