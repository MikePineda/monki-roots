import { join, sep } from 'node:path'
import ts from 'typescript'
import type { AppSource } from './app-sources'

/** What dates somebody: the year of an event, and the texts it can be read from. */
const DATE_FIELDS = ['year', 'formal', 'original']

/** The interface of the core whose values are followed wherever they go. */
const EVENT_TYPE = 'LifeEvent'

/** The columns of an encoded tree have those fields too. Reading one is a violation; they are not followed. */
const ENCODED_EVENT_TYPES = ['SnapshotEvents', 'CompactEvents']

const YEAR_FILES = [
  'domain/tree/person_year.ts',
  'domain/tree/event_year.ts',
  'domain/explorer/person_year.ts',
  'domain/explorer/event_year.ts',
]

/** Files that may read a field: the source of years, and who reads how a date was written. */
const READERS: Record<string, readonly string[]> = {
  year: YEAR_FILES,
  formal: [
    ...YEAR_FILES,
    'domain/explorer/life_event_view.ts',
    'domain/timeline/recorded_about.ts',
  ],
  original: ['domain/explorer/life_event_view.ts', 'domain/timeline/recorded_about.ts'],
}

/** What is said about a value that may be used as something else than an event. */
export const DISGUISED = 'an event passed as another type'
export const HELD_BY_A_COMPONENT = 'an event within reach of a template'

export const BY_ANY_NAME = 'the core read by a computed name'

export const readOf = (field: string) => `${field} of an event`

/**
 * Every place where a file dates an event without `domain/tree/person_year.ts`,
 * by the path of the file. The core itself is judged with its own `root`.
 *
 * The compiler tells what a value is, so an alias, a destructuring or a parameter
 * is the same as `person.birth.year`. A value is followed for as long as its type
 * is that of the core. Giving it to a wider type would lose the trace, so that is
 * a violation as well. Templates are not TypeScript: their component may hold no event.
 *
 * What it cannot see: a value that was `any` from the start, a function whose
 * overloads take an event and whose body takes a wider type, and the years that
 * functions of the core work out themselves (`lifeSpans`, `lineEnds`).
 * `living_year.spec.ts` checks what every answer says, however it was made.
 */
export function lifeEventViolations(
  sources: readonly AppSource[],
  root = join(process.cwd(), 'src/app')
): Map<string, string[]> {
  const { program, nameOf } = programOf(sources, root)
  const rule = new LifeEventRule(program)
  return new Map(
    sources
      .filter(({ path }) => path.endsWith('.ts'))
      .map(({ path }) => [path, rule.violations(program.getSourceFile(nameOf(path))!, path)])
  )
}

/** The files as given, whether or not they are on the disk. */
function programOf(sources: readonly AppSource[], root: string) {
  const nameOf = (path: string) => join(root, path).split(sep).join('/')
  const texts = new Map(sources.map(({ path, text }) => [nameOf(path), text]))
  const options: ts.CompilerOptions = {
    strict: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.Preserve,
    experimentalDecorators: true,
    skipLibCheck: true,
    noEmit: true,
    allowImportingTsExtensions: true,
    types: [],
  }
  const host = ts.createCompilerHost(options, true)
  const { getSourceFile, fileExists, readFile } = host
  // A folder that only the given files have would hide them, and what they export would be `any`.
  host.directoryExists = undefined
  host.fileExists = (name) => texts.has(name) || fileExists.call(host, name)
  host.readFile = (name) => texts.get(name) ?? readFile.call(host, name)
  host.getSourceFile = (name, version, ...rest) => {
    const text = texts.get(name)
    return text === undefined
      ? getSourceFile.call(host, name, version, ...rest)
      : ts.createSourceFile(name, text, version, true)
  }
  const files = [...texts.keys()].filter((name) => name.endsWith('.ts'))
  return { program: ts.createProgram(files, options, host), nameOf }
}

class LifeEventRule {
  readonly #checker: ts.TypeChecker
  /** Where the core declares the fields of an event, and those of encoded ones. */
  readonly #eventFields = new Set<ts.Node>()
  readonly #encodedFields = new Set<ts.Node>()
  readonly #carriers = new Map<ts.Type, boolean>()
  readonly #disguises = new Map<ts.Type, Map<ts.Type, boolean>>()
  /** Pairs asked since the outermost question. */
  #open: [ts.Type, ts.Type][] = []

  constructor(program: ts.Program) {
    this.#checker = program.getTypeChecker()
    for (const file of program.getSourceFiles()) {
      if (!/\/shared\/(?:dist|src)\/domain\/genealogy\//.test(file.fileName)) continue
      for (const node of file.statements) {
        if (!ts.isInterfaceDeclaration(node)) continue
        const { text } = node.name
        if (text !== EVENT_TYPE && !ENCODED_EVENT_TYPES.includes(text)) continue
        const fields = text === EVENT_TYPE ? this.#eventFields : this.#encodedFields
        for (const member of node.members) {
          if (member.name && DATE_FIELDS.includes(member.name.getText())) fields.add(member)
        }
      }
    }
    // Without them every file would pass.
    if (this.#eventFields.size !== DATE_FIELDS.length) throw new Error('The core has no LifeEvent')
    if (this.#encodedFields.size === 0) throw new Error('The core has no encoded events')
  }

  violations(file: ts.SourceFile, path: string): string[] {
    const found = new Set<string>()
    const read = (field: string) => {
      if (!READERS[field].includes(path)) found.add(readOf(field))
    }
    const visit = (node: ts.Node): void => {
      this.#fieldsRead(node).forEach(read)
      if (
        !YEAR_FILES.includes(path) &&
        ((ts.isExpression(node) && this.#isDisguised(node)) || this.#hasAWiderMethod(node))
      ) {
        found.add(DISGUISED)
      }
      if (ts.isElementAccessExpression(node) && this.#isAnyExport(node)) found.add(BY_ANY_NAME)
      if (ts.isClassDeclaration(node) && this.#isComponentWithAnEvent(node)) {
        found.add(HELD_BY_A_COMPONENT)
      }
      ts.forEachChild(node, visit)
    }
    visit(file)
    return [...found]
  }

  #fieldsRead(node: ts.Node): string[] {
    if (ts.isPropertyAccessExpression(node)) {
      return this.#fieldsNamed(node.expression, [node.name.text])
    }
    if (ts.isElementAccessExpression(node)) {
      return this.#fieldsNamed(node.expression, this.#namesIn(node.argumentExpression))
    }
    if (ts.isObjectBindingPattern(node)) {
      return node.elements.flatMap(({ dotDotDotToken, propertyName, name }) =>
        dotDotDotToken ? [] : this.#fieldsNamed(node, this.#namesOf(propertyName ?? name))
      )
    }
    if (ts.isObjectLiteralExpression(node) && isAssigned(node)) {
      const source = this.#assignedTo(node)
      return node.properties.flatMap(({ name }) =>
        source === undefined || name === undefined
          ? []
          : this.#fieldsOf(source, this.#namesOf(name as ts.PropertyName))
      )
    }
    return []
  }

  /** `core[name]` may be a function that dates people, and no other rule would see its name. */
  #isAnyExport({ expression, argumentExpression }: ts.ElementAccessExpression): boolean {
    const core = this.#checker.getTypeAtLocation(expression)
    if (this.#checker.getPropertyOfType(core, 'estimatedYears') === undefined) return false
    const { flags } = this.#checker.getTypeAtLocation(argumentExpression)
    return (flags & ts.TypeFlags.StringLiteral) === 0
  }

  /** The date fields among the properties of a value; `null` stands for any name. */
  #fieldsNamed(value: ts.Node, names: readonly string[] | null): string[] {
    return this.#fieldsOf(this.#checker.getTypeAtLocation(value), names)
  }

  #fieldsOf(type: ts.Type, names: readonly string[] | null): string[] {
    const types = this.#partsOf(type)
    return DATE_FIELDS.filter(
      (field) =>
        (names === null || names.includes(field)) &&
        types.some((type) => {
          const property = this.#checker.getPropertyOfType(type, field)
          return this.#isDateField(property) || isDeclaredIn(property, this.#encodedFields)
        })
    )
  }

  /** The type of what an assignment pattern takes apart. */
  #assignedTo(pattern: ts.Node): ts.Type | undefined {
    const { parent } = pattern
    if (ts.isBinaryExpression(parent)) return this.#checker.getTypeAtLocation(parent.right)
    if (ts.isForOfStatement(parent)) {
      return this.#itemOf(this.#checker.getTypeAtLocation(parent.expression))
    }
    if (ts.isPropertyAssignment(parent)) {
      const source = this.#assignedTo(parent.parent)
      const name = this.#namesOf(parent.name)?.[0]
      if (source === undefined || name === undefined) return undefined
      const property = this.#checker.getPropertyOfType(
        this.#checker.getNonNullableType(source),
        name
      )
      return property && this.#checker.getTypeOfSymbol(property)
    }
    const source = this.#assignedTo(parent)
    return ts.isArrayLiteralExpression(parent) && source ? this.#itemOf(source) : source
  }

  #itemOf(type: ts.Type): ts.Type | undefined {
    return type.getNumberIndexType() ?? this.#argumentsOf(type)[0]
  }

  #namesOf(name: ts.PropertyName | ts.BindingName): string[] | null {
    return ts.isComputedPropertyName(name) ? this.#namesIn(name.expression) : [textOfName(name)]
  }

  /** The names a key may have, or `null` when its type does not tell. */
  #namesIn(key: ts.Expression): string[] | null {
    const type = this.#checker.getTypeAtLocation(key)
    const parts = type.isUnion() ? type.types : [type]
    if (parts.every((part) => (part.flags & ts.TypeFlags.NumberLike) !== 0)) return []
    return parts.every((part) => part.isStringLiteral()) ? parts.map(({ value }) => value) : null
  }

  #isDateField(property: ts.Symbol | undefined): boolean {
    return isDeclaredIn(property, this.#eventFields)
  }

  /** Whether an expression goes where its event would no longer be known as one. */
  #isDisguised(node: ts.Expression): boolean {
    if (ts.isObjectLiteralExpression(node) && isAssigned(node)) return false
    const type = this.#checker.getTypeAtLocation(node)
    const wanted = isDestructured(node) ? undefined : this.#checker.getContextualType(node)
    if (wanted !== undefined && (this.#loses(type, wanted) || this.#takesAsWider(type, wanted))) {
      return true
    }
    if (!this.#carries(type)) return isReflectGet(node)
    const parameter = this.#declaredParameter(node)
    return parameter !== undefined && this.#loses(type, parameter)
  }

  /** A function that is called with events and says it takes something wider. */
  #takesAsWider(own: ts.Type, wanted: ts.Type): boolean {
    const [call] = own.getCallSignatures()
    if (call === undefined) return false
    return this.#partsOf(wanted).some((part) =>
      part.getCallSignatures().some((wantedCall) =>
        wantedCall.getParameters().some((given, at) => {
          const taken = call.getParameters()[at]
          return (
            taken !== undefined &&
            this.#loses(this.#checker.getTypeOfSymbol(given), this.#checker.getTypeOfSymbol(taken))
          )
        })
      )
    )
  }

  /** The same for the methods of an object or of a class, whose bases say what they are given. */
  #hasAWiderMethod(node: ts.Node): boolean {
    let bases: (ts.Type | undefined)[]
    if (ts.isObjectLiteralExpression(node)) bases = [this.#checker.getContextualType(node)]
    else if (ts.isClassLike(node)) {
      bases = (node.heritageClauses ?? [])
        .flatMap(({ types }) => [...types])
        .map((base) => this.#checker.getTypeAtLocation(base))
    } else return false
    const own = this.#checker.getTypeAtLocation(node)
    return bases.some(
      (base) =>
        base !== undefined &&
        own.getProperties().some((method) => {
          const wanted = this.#checker.getPropertyOfType(
            this.#checker.getNonNullableType(base),
            method.name
          )
          return (
            wanted !== undefined &&
            this.#takesAsWider(
              this.#checker.getTypeOfSymbol(method),
              this.#checker.getTypeOfSymbol(wanted)
            )
          )
        })
    )
  }

  /** `T extends { year: number }` reads as `LifeEvent` in the call, and as its bound inside. */
  #declaredParameter(node: ts.Expression): ts.Type | undefined {
    const call = node.parent
    if (!ts.isCallExpression(call) && !ts.isNewExpression(call)) return undefined
    const at = call.arguments?.indexOf(node) ?? -1
    const declaration = this.#checker.getResolvedSignature(call)?.declaration
    if (at === -1 || declaration === undefined || ts.isJSDocSignature(declaration)) return undefined
    const owner = ts.isConstructorDeclaration(declaration) ? declaration.parent : declaration
    if (!owner.typeParameters?.some(({ constraint }) => constraint !== undefined)) return undefined
    const { parameters } = declaration
    const parameter = parameters[Math.min(at, parameters.length - 1)]
    if (parameter === undefined) return undefined
    const type = this.#checker.getTypeAtLocation(parameter)
    const isRest = ts.isParameter(parameter) && parameter.dotDotDotToken !== undefined
    return isRest ? type.getNumberIndexType() : type
  }

  /** Whether events can be reached from a value of this type. */
  #carries(type: ts.Type): boolean {
    const seen = new Set<ts.Type>()
    const carries = this.#reachesAnEvent(type, seen)
    // Without an event at the end, none of the types on the way has one.
    if (!carries) for (const other of seen) this.#carriers.set(other, false)
    return carries
  }

  #reachesAnEvent(type: ts.Type, seen: Set<ts.Type>): boolean {
    const known = this.#carriers.get(type)
    if (known !== undefined) return known
    if (seen.has(type)) return false
    seen.add(type)
    const reaches = (next: ts.Type) => this.#reachesAnEvent(next, seen)
    const found = this.#partsOf(type).some((part) => {
      if ((part.flags & ts.TypeFlags.Object) === 0) return false
      if (this.#argumentsOf(part).some(reaches)) return true
      if (part.getCallSignatures().some((call) => reaches(call.getReturnType()))) return true
      return (
        isOurs(part) &&
        part
          .getProperties()
          .some(
            (property) =>
              this.#isDateField(property) || reaches(this.#checker.getTypeOfSymbol(property))
          )
      )
    })
    if (found) this.#carriers.set(type, true)
    return found
  }

  /** Whether an event in `from` is no longer one when it is used as `to`. */
  #loses(from: ts.Type, to: ts.Type): boolean {
    if (from === to || !this.#carries(from)) return false
    let known = this.#disguises.get(from)
    if (known === undefined) this.#disguises.set(from, (known = new Map<ts.Type, boolean>()))
    const answer = known.get(to)
    if (answer !== undefined) return answer
    // For types that contain themselves: open questions count as "no" until the first one is answered.
    known.set(to, false)
    this.#open.push([from, to])
    const first = this.#open.length === 1
    const loses = this.#partsOf(from).some(
      (part) => this.#carries(part) && this.#partLoses(part, to)
    )
    known.set(to, loses)
    if (first) {
      // A "no" that relied on an open question may be wrong once that one is a "yes".
      if (loses) for (const [a, b] of this.#open.slice(1)) this.#disguises.get(a)?.delete(b)
      this.#open = []
    }
    return loses
  }

  #partLoses(from: ts.Type, to: ts.Type): boolean {
    if (to.flags & ts.TypeFlags.TypeParameter) {
      // Without a bound nothing can be read from it.
      const bound = this.#checker.getBaseConstraintOfType(to)
      return bound !== undefined && !isOpaque(bound) && this.#loses(from, bound)
    }
    if (isOpaque(to)) return true
    const candidates = this.#partsOf(to).filter(
      (part) =>
        (part.flags & ts.TypeFlags.TypeParameter) !== 0 ||
        this.#checker.isTypeAssignableTo(from, part)
    )
    // An assertion can go to a type that the value does not fit.
    const targets = candidates.length === 0 ? this.#partsOf(to) : candidates
    return targets.every((part) =>
      part.flags & ts.TypeFlags.TypeParameter
        ? this.#partLoses(from, part)
        : this.#shapeLoses(from, part)
    )
  }

  #shapeLoses(from: ts.Type, to: ts.Type): boolean {
    if (from === to) return false
    if (isOpaque(to)) return true
    const [item, wantedItem] = [from.getNumberIndexType(), to.getNumberIndexType()]
    if (item && wantedItem) return this.#loses(item, wantedItem)
    const [own, wanted] = [this.#argumentsOf(from), this.#argumentsOf(to)]
    if (own.length > 0 && wanted.length > 0) {
      const isSame = (from as ts.TypeReference).target === (to as ts.TypeReference).target
      return own.some((argument, at) =>
        isSame
          ? this.#loses(argument, wanted[at])
          : this.#carries(argument) && !wanted.some((other) => this.#keeps(argument, other))
      )
    }
    const [call] = from.getCallSignatures()
    const [wantedCall] = to.getCallSignatures()
    if (call && wantedCall) return this.#loses(call.getReturnType(), wantedCall.getReturnType())
    const values = to.getStringIndexType()
    return from.getProperties().some((property) => {
      const type = this.#checker.getTypeOfSymbol(property)
      const target = this.#checker.getPropertyOfType(to, property.name)
      if (this.#isDateField(property)) {
        return target === undefined ? values !== undefined : !this.#isDateField(target)
      }
      const targetType = target ? this.#checker.getTypeOfSymbol(target) : values
      return targetType !== undefined && this.#loses(type, targetType)
    })
  }

  /** Whether the events of `from` may be in this argument of another generic: a `Map` as an `Iterable`. */
  #keeps(from: ts.Type, argument: ts.Type): boolean {
    if (isOpaque(argument)) return false
    if (this.#carries(argument)) return true
    const mayTake =
      (argument.flags & ts.TypeFlags.TypeParameter) !== 0 ||
      this.#checker.isTypeAssignableTo(from, argument)
    return mayTake && !this.#loses(from, argument)
  }

  #isComponentWithAnEvent(node: ts.ClassDeclaration): boolean {
    const isComponent = ts
      .getDecorators(node)
      ?.some(({ expression }) => /^(?:Component|Directive)\b/.test(expression.getText()))
    return (
      isComponent === true &&
      this.#checker
        .getTypeAtLocation(node)
        .getProperties()
        .some((member) => this.#carries(this.#checker.getTypeOfSymbol(member)))
    )
  }

  #argumentsOf(type: ts.Type): readonly ts.Type[] {
    const isReference =
      (type.flags & ts.TypeFlags.Object) !== 0 &&
      ((type as ts.ObjectType).objectFlags & ts.ObjectFlags.Reference) !== 0
    return isReference ? this.#checker.getTypeArguments(type as ts.TypeReference) : []
  }

  /** The members of a union without `null` and `undefined`. */
  #partsOf(type: ts.Type): readonly ts.Type[] {
    const real = this.#checker.getNonNullableType(type)
    return real.isUnion() ? real.types : [real]
  }
}

function isDeclaredIn(property: ts.Symbol | undefined, places: ReadonlySet<ts.Node>): boolean {
  return property?.declarations?.some((declaration) => places.has(declaration)) ?? false
}

/** Declared by the app or the core, not by Angular or the browser. */
function isOurs(type: ts.Type): boolean {
  const declarations = type.symbol?.declarations ?? []
  return declarations.every((declaration) => {
    const { fileName } = declaration.getSourceFile()
    return /\/shared\/dist\//.test(fileName) || !/\/node_modules\//.test(fileName)
  })
}

/** Says nothing of what it holds: `unknown`, `any`, `object` or `{}`. */
function isOpaque(type: ts.Type): boolean {
  if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.NonPrimitive))
    return true
  return (
    (type.flags & ts.TypeFlags.Object) !== 0 &&
    type.getProperties().length === 0 &&
    type.getCallSignatures().length === 0 &&
    type.getStringIndexType() === undefined &&
    type.getNumberIndexType() === undefined
  )
}

/** Its type is that of the property, so nothing else would see it. */
function isReflectGet(node: ts.Expression): boolean {
  return ts.isPropertyAccessExpression(node) && node.expression.getText() === 'Reflect'
}

/** `({ year } = …)`, at any depth, and `for ({ year } of …)`. */
function isAssigned(node: ts.Node): boolean {
  const { parent } = node
  if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    return parent.left === node
  }
  if (ts.isForOfStatement(parent)) return parent.initializer === node
  if (ts.isPropertyAssignment(parent)) return isAssigned(parent.parent)
  const isInside =
    ts.isParenthesizedExpression(parent) ||
    ts.isArrayLiteralExpression(parent) ||
    ts.isSpreadElement(parent)
  return isInside && isAssigned(parent)
}

/** `const { … } = value`: the names are checked where they are read, and the pattern has no type of its own. */
function isDestructured(node: ts.Node): boolean {
  const { parent } = node
  if (ts.isVariableDeclaration(parent) || ts.isParameter(parent) || ts.isBindingElement(parent)) {
    const hasType = !ts.isBindingElement(parent) && parent.type !== undefined
    return parent.initializer === node && !ts.isIdentifier(parent.name) && !hasType
  }
  const isPart =
    ts.isParenthesizedExpression(parent) ||
    ts.isNonNullExpression(parent) ||
    ts.isAwaitExpression(parent) ||
    ts.isConditionalExpression(parent) ||
    ts.isBinaryExpression(parent)
  return isPart && isDestructured(parent)
}

function textOfName(name: ts.Node): string {
  return ts.isIdentifier(name) || ts.isStringLiteralLike(name) ? name.text : name.getText()
}
