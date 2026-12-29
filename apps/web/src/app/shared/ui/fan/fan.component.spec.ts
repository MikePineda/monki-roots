import { TestBed } from '@angular/core/testing'
import { FAN_INKS, FAN_SHAPES } from './fan-tones'
import { RtFanComponent, type FanSector } from './fan.component'

const SECTORS: FanSector[] = [2, 3, 4, 9].map((position) => ({
  position,
  key: position === 9 ? 'twice' : String(position),
  tone: 'ramp-5',
  texts: ['Quimbo'],
}))

describe('RtFanComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(RtFanComponent)
    for (const [name, value] of Object.entries({
      ...{
        sectors: SECTORS,
        centre: { initials: 'Tú', you: true },
        label: 'Abanico',
        keysLabel: 'Flechas',
      },
      ...{ zoomInLabel: 'Acercar', zoomOutLabel: 'Alejar', resetLabel: 'Ver todo' },
      wholeScreenLabel: 'Pantalla completa',
    })) {
      fixture.componentRef.setInput(name, value)
    }
    const chosen: number[] = []
    fixture.componentInstance.choose.subscribe((position) => chosen.push(position))
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const stage = host.querySelector<HTMLElement>('[role="application"]')!
    // jsdom knows no pointer that is down.
    stage.setPointerCapture = () => undefined
    const finger = async (type: string, pointerId: number, x: number, y: number) => {
      const event = new MouseEvent(type, {
        ...{ bubbles: true, clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1 },
      })
      Object.defineProperty(event, 'pointerId', { value: pointerId })
      stage.dispatchEvent(event)
      await fixture.whenStable()
    }
    const scale = () =>
      Number(
        /scale\(([\d.]+)\)/.exec(host.querySelector<SVGElement>('svg > g')!.style.transform)?.[1]
      )
    const control = async (name: string) => {
      host.querySelector<HTMLElement>(`[data-testid="fan.${name}"]`)!.click()
      await fixture.whenStable()
    }
    return { fixture, host, stage, chosen, finger, scale, control }
  }

  it('test_the_buttons_enlarge_reduce_and_restore_the_fan', async () => {
    const { scale, control, host } = await render()
    expect([...host.querySelectorAll('button')].map((one) => one.textContent?.trim())).toHaveLength(
      3
    )

    await control('zoomIn')
    await control('zoomIn')
    expect(scale()).toBeCloseTo(2.56)
    await control('zoomOut')
    expect(scale()).toBeCloseTo(1.6)
    await control('reset')
    expect(scale()).toBe(1)
    await control('zoomOut')
    expect(scale()).toBe(1)
  })

  it('test_the_face_in_the_middle_goes_with_the_drawing', async () => {
    const { host, control, fixture } = await render()
    const face = host.querySelector<HTMLElement>('[data-testid="fan.face"]')!
    expect(face.textContent!.trim()).toBe('Tú')
    expect(face.style.transform).toContain('scale(1)')

    fixture.componentRef.setInput('selected', 9)
    await control('zoomIn')

    const [, x, , scale] = /translate\((-?[\d.]+)px(, 0px)?\) scale\(([\d.]+)\)/
      .exec(host.querySelector<SVGElement>('svg > g')!.style.transform)!
      .map(Number)
    // Where the centre of the drawing is now, from the middle of the stage.
    const away = ((180 * scale + x - 180) / 360) * 100
    const [, moved] = /-50% \+ (-?[\d.]+)cqmin/.exec(face.style.transform)!
    expect(Number(moved)).toBeCloseTo(away, 2)
    expect(face.style.transform).toContain(`scale(${scale})`)
  })

  it('test_the_buttons_enlarge_towards_the_selected_sector', async () => {
    const { control, host, fixture } = await render()
    fixture.componentRef.setInput('selected', 9)
    for (let times = 0; times < 4; times++) await control('zoomIn')

    // Up and to the left of the centre: less than half of the drawing is past the edge.
    const { transform } = host.querySelector<SVGElement>('svg > g')!.style
    const [x, y] = [.../translate\((-?[\d.]+)px, (-?[\d.]+)px/.exec(transform)!]
      .slice(1)
      .map(Number)
    expect(x).toBeGreaterThan(-900)
    expect(y).toBeGreaterThan(-900)
    expect(x).toBeLessThan(0)
  })

  it('test_one_finger_scrolls_the_page_until_the_fan_is_enlarged', async () => {
    const { stage, control } = await render()
    expect(stage.className).toContain('touch-pan-y')

    await control('zoomIn')

    expect(stage.className).toContain('touch-none')
  })

  it('test_two_fingers_enlarge_the_fan', async () => {
    const { finger, scale } = await render()
    await finger('pointerdown', 1, 100, 100)
    await finger('pointerdown', 2, 200, 100)
    await finger('pointermove', 2, 300, 100)

    expect(scale()).toBeCloseTo(2)
  })

  it('test_a_drag_is_not_a_tap', async () => {
    const { host, control, finger, chosen } = await render()
    const sector = host.querySelector('[data-position="4"]')!
    const click = () => sector.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await control('zoomIn')
    await finger('pointerdown', 1, 100, 100)
    await finger('pointermove', 1, 160, 100)
    // The browser sends the click right after.
    const up = finger('pointerup', 1, 160, 100)
    click()
    await up
    expect(chosen).toEqual([])

    await finger('pointerdown', 1, 100, 100)
    await finger('pointermove', 1, 103, 100)
    await finger('pointerup', 1, 103, 100)
    click()
    expect(chosen).toEqual([4])
  })

  it('test_a_screen_reader_can_press_a_sector_after_a_drag', async () => {
    const { host, control, finger, chosen } = await render()
    await control('zoomIn')
    await finger('pointerdown', 1, 100, 100)
    await finger('pointermove', 1, 160, 100)
    await finger('pointerup', 1, 160, 100)
    await new Promise((done) => setTimeout(done))

    // Its clicks come without a pointer.
    host
      .querySelector('[data-position="4"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(chosen).toEqual([4])
  })

  it('test_every_tone_has_a_shape_and_an_ink', () => {
    expect(Object.keys(FAN_INKS).sort()).toEqual(Object.keys(FAN_SHAPES).sort())
  })
})
