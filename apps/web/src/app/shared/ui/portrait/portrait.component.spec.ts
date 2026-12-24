import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TestBed } from '@angular/core/testing'
import { RtPortraitComponent, type PortraitSize } from './portrait.component'

const source = (name: string) => ({ src: `/faces/${name}.webp`, width: 400, height: 500 })

describe('RtPortraitComponent', () => {
  async function render(size: PortraitSize = 'small', alt = '') {
    const fixture = TestBed.createComponent(RtPortraitComponent)
    const set = async (name: string, value: unknown) => {
      fixture.componentRef.setInput(name, value)
      await fixture.whenStable()
    }
    fixture.componentRef.setInput('size', size)
    fixture.componentRef.setInput('alt', alt)
    await set('source', source('one'))
    const host = fixture.nativeElement as HTMLElement
    const image = () => host.querySelector('img')
    const fail = async () => {
      image()!.dispatchEvent(new Event('error'))
      await fixture.whenStable()
    }
    return { fixture, host, image, fail, set }
  }

  it.each(['small', 'medium', 'large', 'full'] as const)(
    'test_every_size_is_a_fixed_box_of_4_to_5_from_a_token: %s',
    async (size) => {
      const { host, image } = await render(size)
      const tokens = readFileSync(join(process.cwd(), 'src/tokens.css'), 'utf8')

      expect(host.className).toContain(`w-(--portrait-${size})`)
      expect(tokens).toMatch(new RegExp(`--portrait-${size}: \\d+px;`))
      expect(image()!.classList).toContain('aspect-4/5')
      expect(image()!.classList).toContain('object-cover')
    }
  )

  it('test_nothing_moves_when_it_loads_and_it_waits_until_it_is_near', async () => {
    const image = (await render()).image()!

    expect([image.getAttribute('width'), image.getAttribute('height')]).toEqual(['400', '500'])
    expect(image.getAttribute('loading')).toBe('lazy')
    expect(image.getAttribute('decoding')).toBe('async')
    // `loading` counts only when it is there before the address.
    const names = image.getAttributeNames()
    expect(names.indexOf('loading')).toBeLessThan(names.indexOf('src'))
  })

  it('test_next_to_a_name_it_is_decorative_and_alone_it_says_who_it_is', async () => {
    expect((await render('small', '')).image()!.getAttribute('alt')).toBe('')
    expect((await render('large', 'Retrato de Aldara')).image()!.alt).toBe('Retrato de Aldara')
  })

  it('test_an_image_that_fails_takes_its_frame_with_it_and_is_not_asked_for_again', async () => {
    const { fixture, host, image, fail, set } = await render()
    const lost = vi.fn()
    fixture.componentInstance.lost.subscribe(lost)
    await fail()

    expect(image()).toBeNull()
    expect(host.className).toBe('hidden')
    expect(host.textContent?.trim()).toBe('')
    expect(lost).toHaveBeenCalledTimes(1)
    // The index was read again and says the same.
    await set('source', source('one'))
    expect(image()).toBeNull()

    await set('source', source('two'))
    expect(image()!.getAttribute('src')).toBe('/faces/two.webp')
  })

  it('test_initials_stand_in_the_frame_where_everybody_has_one', async () => {
    const { host, image, fail, set } = await render('medium')
    await set('initials', 'ZG')
    expect(host.textContent.trim()).toBe('')
    await fail()

    const frame = () => host.querySelector('span')!
    expect(frame().textContent.trim()).toBe('ZG')
    expect(frame().getAttribute('aria-hidden')).toBe('true')
    expect(frame().className).toContain('aspect-4/5')
    expect(frame().className).toContain('text-ink-2')
    expect(host.className).toContain('w-(--portrait-medium)')
    await set('source', null)
    expect(image()).toBeNull()
    await set('alt', 'Retrato de Zelpha')
    expect(frame().getAttribute('aria-label')).toBe('Retrato de Zelpha')
  })

  it('test_another_person_never_has_the_face_of_the_one_before', async () => {
    const { image, set } = await render()
    const before = image()
    await set('source', source('two'))

    // The browser would show the old image in the same element until the new one is there.
    expect(image()).not.toBe(before)
  })
})
