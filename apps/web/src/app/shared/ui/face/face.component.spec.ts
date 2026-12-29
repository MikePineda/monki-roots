import { TestBed } from '@angular/core/testing'
import type { Face } from './face'
import { RtFaceComponent, type FaceSize } from './face.component'

const image = (name: string) => ({ src: `/faces/${name}.webp`, width: 400, height: 500 })

describe('RtFaceComponent', () => {
  async function render(face: Face, size: FaceSize = 'small', alt = '') {
    const fixture = TestBed.createComponent(RtFaceComponent)
    const set = async (name: string, value: unknown) => {
      fixture.componentRef.setInput(name, value)
      await fixture.whenStable()
    }
    fixture.componentRef.setInput('size', size)
    fixture.componentRef.setInput('alt', alt)
    await set('face', face)
    const host = fixture.nativeElement as HTMLElement
    const picture = () => host.querySelector('img')
    const circle = () => host.firstElementChild as HTMLElement
    const fail = async () => {
      picture()!.dispatchEvent(new Event('error'))
      await fixture.whenStable()
    }
    return { fixture, host, picture, circle, fail, set }
  }

  it.each([
    ['small', 'size-11'],
    ['medium', 'size-14'],
    ['large', 'size-19'],
    ['xl', 'size-42'],
    ['fill', 'w-full'],
  ] as const)('test_a_face_is_always_a_circle_of_its_size: %s', async (size, box) => {
    const { host, circle } = await render({ initials: 'ZG' }, size)

    expect(host.classList).toContain(box)
    expect(host.classList).toContain('aspect-square')
    expect(host.classList).toContain('shrink-0')
    expect(circle().classList).toContain('rounded-full')
  })

  it('test_a_large_face_grows_on_a_desktop', async () => {
    const { host } = await render({ initials: 'ZG' }, 'large')

    expect(host.classList).toContain('lg:size-24')
  })

  it('test_a_portrait_fills_the_circle_without_an_edge_and_waits_as_a_flat_block', async () => {
    const { picture } = await render({ portrait: image('one'), initials: 'ZG' })
    const classes = picture()!.classList

    expect(classes).toContain('object-cover')
    expect(classes).toContain('rounded-full')
    expect(classes).toContain('bg-surface-2')
    expect([...classes].filter((name) => name.startsWith('border'))).toEqual([])
  })

  it('test_nothing_moves_when_a_portrait_loads_and_it_waits_until_it_is_near', async () => {
    const picture = (await render({ portrait: image('one') })).picture()!

    expect([picture.getAttribute('width'), picture.getAttribute('height')]).toEqual(['400', '500'])
    expect(picture.getAttribute('loading')).toBe('lazy')
    expect(picture.getAttribute('decoding')).toBe('async')
    // `loading` counts only when it is there before the address.
    const names = picture.getAttributeNames()
    expect(names.indexOf('loading')).toBeLessThan(names.indexOf('src'))
  })

  it.each([
    [1, 'bg-branch-1-soft'],
    [2, 'bg-branch-2-soft'],
    [3, 'bg-branch-3-soft'],
    [4, 'bg-branch-4-soft'],
    [undefined, 'bg-warm-soft'],
  ] as const)(
    'test_without_a_portrait_the_initials_stand_in_ink_on_the_tint_of_the_branch: %s',
    async (branch, tint) => {
      const { circle, picture } = await render({ initials: 'YT', branch })

      expect(picture()).toBeNull()
      expect(circle().textContent.trim()).toBe('YT')
      expect(circle().classList).toContain(tint)
      expect(circle().classList).toContain('text-ink-1')
      expect(circle().classList).toContain('type-face')
    }
  )

  it('test_the_initials_are_as_large_as_the_face_says', async () => {
    const { host } = await render({ initials: 'YT' }, 'xl')

    // `type-face` is 38 % of the container around it.
    expect(host.classList).toContain('@container')
  })

  it('test_somebody_who_is_not_in_the_tree_is_an_empty_dashed_ring', async () => {
    const { circle, picture, host } = await render({
      ...{ missing: true, initials: 'ZG', branch: 1 },
      portrait: image('one'),
    })

    expect(picture()).toBeNull()
    expect(host.textContent.trim()).toBe('')
    for (const edge of ['border-2', 'border-dashed', 'border-hairline-strong']) {
      expect(circle().classList, edge).toContain(edge)
    }
    expect(circle().className).not.toMatch(/\bbg-/)
  })

  it('test_whoever_looks_has_a_ring_of_ink_with_paper_inside_it', async () => {
    const you = (await render({ initials: 'QT', you: true })).host.classList
    const other = (await render({ initials: 'QT' })).host.classList

    for (const ring of ['outline-2', 'outline-offset-2', 'outline-ink-1']) {
      expect(you, ring).toContain(ring)
      expect(other, ring).not.toContain(ring)
    }
  })

  it('test_beside_a_name_it_is_decorative_and_alone_it_says_whose_it_is', async () => {
    expect((await render({ portrait: image('one') })).picture()!.getAttribute('alt')).toBe('')
    expect(
      (await render({ portrait: image('one') }, 'large', 'Retrato de Zelpha')).picture()!.alt
    ).toBe('Retrato de Zelpha')

    const beside = (await render({ initials: 'ZG' })).circle()
    expect(beside.getAttribute('aria-hidden')).toBe('true')
    expect(beside.hasAttribute('role')).toBe(false)
    const alone = (await render({ initials: 'ZG' }, 'large', 'Zelpha Glimworth')).circle()
    expect(alone.getAttribute('role')).toBe('img')
    expect(alone.getAttribute('aria-label')).toBe('Zelpha Glimworth')
    expect(alone.hasAttribute('aria-hidden')).toBe(false)
    const missing = (await render({ missing: true })).circle()
    expect(missing.getAttribute('aria-hidden')).toBe('true')
  })

  it('test_an_image_that_fails_gives_way_to_the_initials_and_is_not_asked_for_again', async () => {
    const { fixture, picture, circle, fail, set } = await render({
      ...{ initials: 'ZG', branch: 3 },
      portrait: image('one'),
    })
    const lost = vi.fn()
    fixture.componentInstance.lost.subscribe(lost)
    await fail()

    expect(picture()).toBeNull()
    expect(circle().textContent.trim()).toBe('ZG')
    expect(circle().classList).toContain('bg-branch-3-soft')
    expect(lost).toHaveBeenCalledTimes(1)
    // The index was read again and says the same.
    await set('face', { initials: 'ZG', branch: 3, portrait: image('one') })
    expect(picture()).toBeNull()

    await set('face', { initials: 'ZG', branch: 3, portrait: image('two') })
    expect(picture()!.getAttribute('src')).toBe('/faces/two.webp')
  })

  it('test_another_person_never_has_the_face_of_the_one_before', async () => {
    const { picture, set } = await render({ portrait: image('one') })
    const before = picture()
    await set('face', { portrait: image('two') })

    // The browser would show the old image in the same element until the new one is there.
    expect(picture()).not.toBe(before)
  })
})
