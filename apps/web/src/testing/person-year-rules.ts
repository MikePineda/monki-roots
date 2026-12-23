import ts from 'typescript'
import type { AppSource } from './app-sources'

/** Functions of the core that date a person, the living ones included. */
const YEAR_FUNCTIONS = ['estimatedYear', 'estimatedYears', 'bestKnownYear', 'datedYear']

/** Files that may: the rule itself, and the reader of a single event. */
export const YEAR_FILES = ['domain/tree/person_year.ts', 'domain/tree/event_year.ts']

/** Every place where a file dates a person without `domain/tree/person_year.ts`. */
export function yearViolations({ path, text }: AppSource): string[] {
  if (YEAR_FILES.includes(path)) return []
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isImportSpecifier(node) || ts.isExportSpecifier(node)) {
      const name = (node.propertyName ?? node.name).text
      if (YEAR_FUNCTIONS.includes(name)) found.push(name)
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
