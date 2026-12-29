/** What was painted: the state of the pen at each stroke. */
export interface Stroke {
  text?: string
  font: string
  colour: string
}

/**
 * jsdom draws nothing and has no fonts. This records what a card paints, and
 * gives the tokens of the theme each element is in.
 */
export function installFakeCanvas(): { strokes: Stroke[]; fontsAsked: string[] } {
  const strokes: Stroke[] = []
  const fontsAsked: string[] = []
  const pen = {
    font: '',
    fillStyle: '',
    strokeStyle: '',
    measureText: (text: string) => ({ width: text.length * parseFloat(pen.font.slice(4)) * 0.45 }),
    fillRect: () => strokes.push({ font: '', colour: pen.fillStyle }),
    fillText: (text: string) => strokes.push({ text, font: pen.font, colour: pen.fillStyle }),
    beginPath: () => undefined,
    ellipse: () => undefined,
    strokeText: () => undefined,
    fill: (shape?: object) => shape && strokes.push({ font: '', colour: pen.fillStyle }),
    ...Object.fromEntries(
      [
        ...['rect', 'moveTo', 'lineTo', 'clip', 'save', 'restore', 'translate', 'scale'],
        ...['arc', 'clearRect', 'drawImage', 'setLineDash', 'setTransform'],
      ].map((name) => [name, () => undefined])
    ),
    stroke: () => strokes.push({ font: '', colour: pen.strokeStyle }),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
    done(new Blob(['png'], { type: 'image/png' }))
  )
  // jsdom has no paths either.
  vi.stubGlobal('Path2D', class {})
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
      ready: Promise.resolve(),
      // Whether they are there without waiting: a spec that says so replaces it.
      check: () => false,
      load: async (font: string) => {
        fontsAsked.push(font)
        return [{}]
      },
    },
  })
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
    const theme = element.closest<HTMLElement>('[data-theme]')?.dataset['theme']
    return {
      ...{ fontWeight: '500', fontSize: '20px', lineHeight: '26px' },
      get color() {
        return element.isConnected ? `${theme} ${(element as HTMLElement).style.color}` : ''
      },
      // As in a browser: no style outside the page.
      getPropertyValue: (name: string) => (element.isConnected ? ` ${name} ` : ''),
    } as CSSStyleDeclaration
  })
  URL.createObjectURL = vi.fn(() => 'blob:card')
  URL.revokeObjectURL = vi.fn()
  return { strokes, fontsAsked }
}

/** Undoes what `vi.restoreAllMocks` does not know of. */
export function removeFakeCanvas(): void {
  Reflect.deleteProperty(globalThis, 'Path2D')
  Reflect.deleteProperty(document, 'fonts')
  Reflect.deleteProperty(URL, 'createObjectURL')
  Reflect.deleteProperty(URL, 'revokeObjectURL')
}
