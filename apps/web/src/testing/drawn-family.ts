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
 * suffix says what stands there: `5?` a gap, `4.` the end of what is known, `6+` an edge.
 */
export function drawnFamily(
  places: readonly string[],
  family: Partial<Pick<TreeDrawing, 'partners' | 'children' | 'generations'>> = {}
): TreeDrawing {
  const kinds: Record<string, TreeMarkKind> = { '?': 'unknown', '.': 'end', '+': 'more' }
  const numbers = places.map((place) => BigInt(place.replace(/\D/g, '')))
  const ancestors = places.map((place, at): TreeAncestor => {
    const kind = kinds[place.at(-1)!] ?? 'person'
    const isAbove = kind === 'end' || kind === 'more'
    const number = numbers[at]
    return {
      ...treeMark(isAbove ? place : String(number), undefined, { kind }),
      generation: number.toString(2).length - (isAbove ? 0 : 1),
      child: numbers.indexOf(isAbove ? number : number / 2n),
    }
  })
  const generations = Math.max(...ancestors.map(({ generation }) => generation), 1)
  return { ancestors, partners: [], children: [], generations, ...family }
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
