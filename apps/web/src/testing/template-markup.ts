import {
  type Element as TemplateElement,
  HtmlParser,
  RecursiveVisitor,
  visitAll,
} from '@angular/compiler'

export interface MarkupElement {
  /** Lower case, without a namespace. */
  name: string
  /** Names in lower case, brackets and all: `[class.active]`. */
  attributes: ReadonlyMap<string, string>
}

export interface Markup {
  elements: MarkupElement[]
  /** Pieces of text between the tags, without bindings. */
  texts: string[]
}

/**
 * What a template holds, as its two readers see it: a browser, and Angular,
 * which also knows `@if (a < b) {` and `{{ '<b>' }}`. No pattern looks for
 * tags. An element counts when either reader finds it, comments left in or
 * taken out, so a comment can neither hide nor split one.
 */
export function markupOf(template: string): Markup {
  const readings = [template, without(template, '<!--', '-->')].flatMap((text) => {
    const { markup, isValid } = asAngular(text)
    const page = asBrowser(text)
    // Only a template Angular refuses needs the browser's idea of its text.
    return [markup, isValid ? { ...page, texts: [] } : page]
  })
  return {
    elements: readings.flatMap(({ elements }) => elements),
    texts: readings.flatMap(({ texts }) => texts),
  }
}

function asBrowser(template: string): Markup {
  const markup: Markup = { elements: [], texts: [] }
  const texts: string[] = []
  const visit = (parent: Node) => {
    for (const node of parent.childNodes) {
      if (node instanceof Text) texts.push(node.data)
      if (node instanceof Element) {
        const attributes = [...node.attributes].map(({ name, value }) => ({ name, value }))
        markup.elements.push(element(node.localName, attributes))
      }
      visit(node instanceof HTMLTemplateElement ? node.content : node)
    }
  }
  visit(new DOMParser().parseFromString(template, 'text/html'))
  // Joined first: `{{ '<b>' }}` is two texts around a tag to a browser.
  return { ...markup, texts: withoutBindings(texts.join('\n')).split('\n') }
}

function asAngular(template: string): { markup: Markup; isValid: boolean } {
  const markup: Markup = { elements: [], texts: [] }
  const { rootNodes, errors } = new HtmlParser().parse(template, 'template.html', {
    tokenizeBlocks: true,
    tokenizeLet: true,
  })
  class Collector extends RecursiveVisitor {
    override visitElement(node: TemplateElement, context: unknown) {
      markup.elements.push(element(node.name, node.attrs))
      super.visitElement(node, context)
    }
    override visitText({ value }: { value: string }) {
      markup.texts.push(...withoutBindings(value).split('\n'))
    }
  }
  visitAll(new Collector(), rootNodes)
  return { markup, isValid: errors.length === 0 }
}

function element(name: string, attributes: { name: string; value: string }[]): MarkupElement {
  return {
    // Angular writes the namespace first: `:svg:path`.
    name: name.slice(name.lastIndexOf(':') + 1).toLowerCase(),
    attributes: new Map(attributes.map((each) => [each.name.toLowerCase(), each.value])),
  }
}

const withoutBindings = (text: string) => without(text, '{{', '}}')

/**
 * Takes out everything between two marks, until none is left: taking a piece
 * out can join what was around it into a new one.
 */
function without(text: string, open: string, close: string): string {
  for (;;) {
    // The last opening mark first, so the innermost piece goes before the outer one.
    let start = text.lastIndexOf(open)
    let end = -1
    while (start !== -1) {
      end = text.indexOf(close, start + open.length)
      if (end !== -1 || start === 0) break
      start = text.lastIndexOf(open, start - 1)
    }
    if (start === -1 || end === -1) return text
    text = text.slice(0, start) + text.slice(end + close.length)
  }
}
