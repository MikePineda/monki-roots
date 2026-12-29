import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import type { AlbumFace, AlbumFamily } from './album-family'
import { RtAlbumComponent } from './album.component'

const person = (name: string, relation: string): AlbumFace => ({
  face: { initials: name[0] },
  ...{ name, relation, link: `/${name}` },
})
const missing = (name: string, note?: string): AlbumFace => ({
  face: { missing: true },
  ...{ name, note },
})
const FAMILY: AlbumFamily = {
  sides: [
    [person('Yortu', 'tu abuelo paterno'), person('Krellia', 'tu abuela paterna')],
    [person('Zorbel', 'tu abuelo materno'), person('Mirvela', 'tu abuela materna')],
  ],
  parents: [person('Quimbo', 'tu papá'), person('Brisella', 'tu mamá')],
  viewer: { ...person('Tú', 'Quorina'), face: { initials: 'Q', you: true } },
}

describe('RtAlbumComponent', () => {
  async function render(family: AlbumFamily = FAMILY, hint?: string) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] })
    const fixture = TestBed.createComponent(RtAlbumComponent)
    fixture.componentRef.setInput('family', family)
    fixture.componentRef.setInput('label', 'Tú y los tuyos')
    fixture.componentRef.setInput('hint', hint)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const items = [...host.querySelectorAll<HTMLElement>('li')]
    // As a reader hears it: the letters of a face and the lines are for the eye.
    const said = items.map((item) => {
      const heard = item.cloneNode(true) as HTMLElement
      for (const hidden of heard.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
      return heard.textContent!.replace(/\s+/g, ' ').trim()
    })
    return { host, items, said }
  }

  it('test_the_album_is_a_named_list_from_the_grandparents_down_to_you', async () => {
    const { host, said } = await render()
    const list = host.querySelector('ul')!

    expect(list.getAttribute('role')).toBe('list')
    expect(list.getAttribute('aria-label')).toBe('Tú y los tuyos')
    // The order of the eye, from the top left.
    expect(said).toEqual([
      'Yortu, tu abuelo paterno',
      'Krellia, tu abuela paterna',
      'Zorbel, tu abuelo materno',
      'Mirvela, tu abuela materna',
      'Quimbo, tu papá',
      'Brisella, tu mamá',
      'Tú, Quorina',
    ])
  })

  it('test_each_face_with_its_name_is_one_link_to_that_person', async () => {
    const { items } = await render()

    for (const item of items) {
      const link = item.querySelector('a')!
      expect(item.querySelectorAll('a')).toHaveLength(1)
      expect(link.querySelector('rt-face')).not.toBeNull()
      expect(link.getAttribute('href')).toBe(
        encodeURI(`/${link.querySelector('[data-part="name"]')!.textContent!.trim()}`)
      )
    }
  })

  it('test_the_lines_are_for_the_eye_alone', async () => {
    const { host } = await render()
    const lines = [...host.querySelectorAll('[data-line]')]

    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) expect(line.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('test_two_grandparents_who_are_not_in_the_tree_share_their_words_under_both_rings', async () => {
    const { items, host } = await render({
      ...FAMILY,
      sides: [FAMILY.sides[0], missing('No están en el árbol')],
      parents: [FAMILY.parents[0], missing('Tu mamá', 'No está en el árbol')],
    })

    expect(items).toHaveLength(6)
    expect(items[2].querySelectorAll('.border-dashed')).toHaveLength(2)
    expect(items[2].textContent!.trim()).toBe('No están en el árbol')
    expect(items[4].textContent!.replace(/\s+/g, ' ').trim()).toBe('Tu mamá No está en el árbol')
    // Nobody to open: nothing to press.
    expect(items[2].querySelector('a')).toBeNull()
    expect(host.querySelectorAll('a')).toHaveLength(4)
  })

  it('test_whoever_is_not_in_the_tree_and_looks_at_it_is_a_face_that_says_so', async () => {
    const { items } = await render({
      ...FAMILY,
      viewer: { face: { initials: 'Tú', you: true }, name: '' },
    })

    expect(items.at(-1)!.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Tú')
    expect(items.at(-1)!.querySelector('[data-part="name"]')).toBeNull()
  })

  it('test_a_couple_over_somebody_in_between_comes_first_in_the_columns_of_their_side', async () => {
    const { items, said } = await render({
      ...FAMILY,
      sides: [missing('No están en el árbol'), missing('No están en el árbol')],
      beyond: {
        ...{ side: 1, child: 0 },
        people: [person('Zorbel', 'tu bisabuelo'), missing('No está en el árbol')],
      },
    })

    expect(said[0]).toContain('Zorbel, tu bisabuelo')
    expect(items[0].classList).toContain('col-start-3')
    // The next row begins at the left again.
    expect(items[2].classList).toContain('col-start-1')
  })

  it('test_the_line_that_says_what_to_do_is_for_a_desktop', async () => {
    expect((await render()).host.querySelector('p')).toBeNull()
    TestBed.resetTestingModule()
    const hint = (await render(FAMILY, 'Haz clic en alguien.')).host.querySelector('p')!

    expect(hint.textContent).toBe('Haz clic en alguien.')
    expect(hint.classList).toContain('max-desktop:hidden')
  })

  it('test_with_large_text_the_words_say_who_is_whose_child_in_place_of_the_lines', async () => {
    const { host, items } = await render()

    for (const line of host.querySelectorAll('[data-line]')) {
      expect(line.closest('.\\@max-words\\:hidden')).not.toBeNull()
    }
    const said = items[0].querySelector('.\\@max-words\\:block')!
    expect(said.textContent!.trim()).toBe('tu abuelo paterno')
    // A reader has it already, in one text with the name.
    expect(said.getAttribute('aria-hidden')).toBe('true')
  })

  it('test_a_long_name_wraps_and_is_never_cut', async () => {
    const { host } = await render()

    for (const name of host.querySelectorAll('[data-part="name"]')) {
      expect(name.classList).toContain('wrap-anywhere')
      expect(name.className).not.toMatch(/truncate|whitespace-nowrap/)
    }
  })
})
