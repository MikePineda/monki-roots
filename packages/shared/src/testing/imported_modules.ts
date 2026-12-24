/** What may stand between the words of an import: space and comments. */
const GAP = String.raw`(?:\s|/\*[\s\S]*?\*/|//.*\n)*`

const IMPORT = new RegExp(
  String.raw`(?:\b(?:from|import)${GAP}['"]|\b(?:import|require)${GAP}\(${GAP}['"\`])([^'"\`\n]+)`,
  'g'
)

/**
 * What a source file imports: `from 'x'`, `import 'x'`, `import('x')` and `require('x')`,
 * for the guards. It reads the text, so a module whose name is worked out is not seen.
 * Comments are skipped where they stand and not taken out first: a `/*` inside a text would
 * hide what comes after it.
 */
export function importedModules(source: string): string[] {
  return [...source.matchAll(IMPORT)].map(([, from]) => from!)
}
