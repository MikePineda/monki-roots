import ts from 'typescript'
import type { AppSource } from './app-sources'

/** Files that may date a person: the one place, and the reader of a single event. */
export const YEAR_FILES = ['domain/tree/person_year.ts', 'domain/tree/event_year.ts']

/**
 * Functions of the core that date a person, the living ones included, and those
 * that read a year from the text of a date. With the files that may name them.
 */
const YEAR_FUNCTIONS = new Map<string, readonly string[]>([
  ...['estimatedYear', 'estimatedYears', 'bestKnownYear', 'datedYear', 'resolveYear'].map(
    (name) => [name, YEAR_FILES] as const
  ),
  ['yearFromText', YEAR_FILES],
  ['parseGedcomxDate', [...YEAR_FILES, 'domain/timeline/recorded_about.ts']],
])

/**
 * Every place where a file dates a person without `domain/tree/person_year.ts`,
 * as far as its words tell. `life-event-rules.ts` follows the values themselves.
 */
export function yearViolations({ path, text }: AppSource): string[] {
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    // Any name at all: a namespace, `import()` and a key reach the same function.
    if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) {
      const mayUse = YEAR_FUNCTIONS.get(node.text)
      if (mayUse !== undefined && !mayUse.includes(path)) found.push(node.text)
    }
    if (!YEAR_FILES.includes(path) && readsAYear(node)) found.push('year of a birth or a death')
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile('source.ts', text, ts.ScriptTarget.Latest, true))
  return found
}

/** `birth.year`, `birth?.year`, `person.death!.year`, `birth['year']` and `{ year } = birth`. */
function readsAYear(node: ts.Node): boolean {
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text === 'year' && isLifeEvent(node.expression)
  }
  if (ts.isElementAccessExpression(node)) {
    const { argumentExpression: key, expression } = node
    return ts.isStringLiteralLike(key) && key.text === 'year' && isLifeEvent(expression)
  }
  if (ts.isVariableDeclaration(node) && node.initializer && ts.isObjectBindingPattern(node.name)) {
    return isLifeEvent(node.initializer) && takesYear(node.name)
  }
  // `{ birth: { year } }`
  return (
    ts.isBindingElement(node) &&
    ts.isObjectBindingPattern(node.name) &&
    node.propertyName !== undefined &&
    /^(?:birth|death)$/.test(node.propertyName.getText()) &&
    takesYear(node.name)
  )
}

function takesYear(pattern: ts.ObjectBindingPattern): boolean {
  return pattern.elements.some(
    ({ propertyName, name }) => (propertyName ?? name).getText() === 'year'
  )
}

function isLifeEvent(node: ts.Expression): boolean {
  if (ts.isNonNullExpression(node) || ts.isParenthesizedExpression(node)) {
    return isLifeEvent(node.expression)
  }
  if (ts.isBinaryExpression(node)) return isLifeEvent(node.left) || isLifeEvent(node.right)
  const name = ts.isPropertyAccessExpression(node) ? node.name : node
  return ts.isIdentifier(name) && /^(?:birth|death)$/.test(name.text)
}
