import ts from 'typescript'

/** A source file and where it is, relative to whatever is judged. */
export interface JudgedSource {
  path: string
  text: string
}

export interface YearRule {
  /** Files that may date a person: the one place, and the reader of a single event. */
  yearFiles: readonly string[]
  /** Files that may read how a date was written, besides those. */
  dateReaders?: readonly string[]
}

/** Functions of the core that date a person, the living ones included. */
const YEAR_FUNCTIONS = [
  'estimatedYear',
  'estimatedYears',
  'bestKnownYear',
  'datedYear',
  'credibleYears',
  'credibleEventYear',
  'recordedCredibleYear',
  'resolveYear',
  'yearFromText',
]
/** Reads a year from the text of a date. */
const DATE_READER = 'parseGedcomxDate'

/**
 * Every place where a file dates a person without `person_year.ts`, as far as
 * its words tell. The web follows the values themselves too: `life-event-rules.ts`.
 */
export function yearViolations(
  { path, text }: JudgedSource,
  { yearFiles, dateReaders = [] }: YearRule
): string[] {
  if (yearFiles.includes(path)) return []
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    // Any name at all: a namespace, `import()` and a key reach the same function.
    if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) {
      const isForbidden =
        YEAR_FUNCTIONS.includes(node.text) ||
        (node.text === DATE_READER && !dateReaders.includes(path))
      if (isForbidden) found.push(node.text)
    }
    if (readsAYear(node)) found.push('year of a birth or a death')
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
