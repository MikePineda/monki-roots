import ts from 'typescript'

/** What the guards ask of a TypeScript file, answered by the compiler's own parser. */
export interface TypeScriptSource {
  /** Every module named by an import, an export or `import()`. */
  imports: string[]
  /** Every `name: value` of an object literal. `text` is `null` when the value is not a text. */
  properties: { name: string; text: string | null }[]
}

export function readTypeScript(text: string): TypeScriptSource {
  const found: TypeScriptSource = { imports: [], properties: [] }
  const visit = (node: ts.Node): void => {
    const specifier = moduleOf(node)
    if (specifier) found.imports.push(textOf(specifier) ?? '')
    if (ts.isPropertyAssignment(node)) {
      const { name } = node
      const isNamed = ts.isIdentifier(name) || ts.isStringLiteralLike(name)
      found.properties.push({
        name: isNamed ? name.text : name.getText(),
        text: textOf(node.initializer),
      })
    }
    if (ts.isShorthandPropertyAssignment(node)) {
      found.properties.push({ name: node.name.text, text: null })
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile('source.ts', text, ts.ScriptTarget.Latest, true))
  return found
}

function moduleOf(node: ts.Node): ts.Node | undefined {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return node.moduleSpecifier
  if (ts.isImportTypeNode(node)) return node.argument
  const isImport = ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
  return isImport ? node.arguments[0] : undefined
}

/** The text of a literal, or of the literal parts of an expression that builds one. */
function textOf(node: ts.Node): string | null {
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isLiteralTypeNode(node)) return textOf(node.literal)
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map(({ literal }) => literal.text).join('')
  }
  if (ts.isBinaryExpression(node)) {
    const parts = [textOf(node.left), textOf(node.right)].filter((part) => part !== null)
    return parts.length === 0 ? null : parts.join('')
  }
  return ts.isParenthesizedExpression(node) ? textOf(node.expression) : null
}
