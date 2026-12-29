import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtBranchPickerComponent, type BranchOption } from './branch-picker.component'

@Component({
  imports: [RtBranchPickerComponent],
  template: `
    <rt-branch-picker
      label="Qué rama se ve"
      testId="thread.grandparent"
      [options]="options"
      [summary]="summary()"
      [(value)]="value"
    />
  `,
})
class Host {
  readonly options: BranchOption[] = [
    { value: 'ff', label: 'Yortu', detail: '76 generaciones', branch: 1 },
    { value: 'fm', label: 'Krellia', detail: '31 generaciones', branch: 2 },
    { value: 'mf', label: 'Krellan', detail: '22 generaciones', branch: 3 },
    { value: 'mm', label: 'Abuela materna', detail: 'No se sabe', branch: 4, disabled: true },
  ]
  readonly value = signal<string | null>('ff')
  readonly summary = signal<string | undefined>('Por Yortu · 76 generaciones')
}

describe('RtBranchPickerComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const find = (id: string) =>
      host.querySelector<HTMLButtonElement>(`[data-testid="thread.grandparent${id}"]`)!
    const press = async (id: string) => {
      find(id).click()
      await fixture.whenStable()
    }
    const group = host.querySelector<HTMLElement>('[role="group"]')!
    return { fixture, host, find, press, group, page: fixture.componentInstance }
  }

  it('test_the_four_grandparents_are_a_named_group_and_the_chosen_one_says_so', async () => {
    const { group } = await render()
    const tiles = [...group.querySelectorAll('button')]

    expect(group.getAttribute('aria-label')).toBe('Qué rama se ve')
    expect(tiles.map((tile) => tile.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
      'false',
    ])
    expect(tiles[0].textContent?.replace(/\s+/g, ' ').trim()).toBe('Yortu 76 generaciones')
  })

  it('test_each_tile_stands_on_the_tint_of_its_branch_with_its_marker_and_the_chosen_one_has_an_edge_of_ink', async () => {
    const { group } = await render()
    const tiles = [...group.querySelectorAll('button')]

    expect(
      tiles.map((tile) => [1, 2, 3, 4].find((n) => tile.classList.contains(`bg-branch-${n}-soft`)))
    ).toEqual([1, 2, 3, 4])
    expect(tiles.every((tile) => tile.querySelector('rt-branch-marker') !== null)).toBe(true)
    expect(tiles.map((tile) => tile.classList.contains('border-ink-1'))).toEqual([
      true,
      false,
      false,
      false,
    ])
    expect(tiles.every((tile) => tile.classList.contains('min-h-(--control)'))).toBe(true)
  })

  it('test_a_phone_has_one_pill_that_says_the_chosen_branch_and_opens_the_four', async () => {
    const { find, press, group } = await render()
    const pill = find('.open')

    expect(pill.textContent?.trim()).toBe('Por Yortu · 76 generaciones')
    expect(pill.classList).toContain('bg-branch-1-soft')
    expect(pill.classList).toContain('desktop:hidden')
    expect([pill.getAttribute('aria-expanded'), pill.getAttribute('aria-controls')]).toEqual([
      'false',
      group.id,
    ])
    // Closed on a phone, and always there on a desktop.
    expect(group.classList).toContain('hidden')
    expect(group.classList).toContain('desktop:grid')

    await press('.open')

    expect(pill.getAttribute('aria-expanded')).toBe('true')
    expect(group.classList).not.toContain('hidden')
  })

  it('test_choosing_a_branch_tells_the_page_and_closes_the_four_again', async () => {
    const { press, find, group, page } = await render()
    await press('.open')

    await press('.fm')

    expect(page.value()).toBe('fm')
    expect(find('.fm').getAttribute('aria-pressed')).toBe('true')
    expect(group.classList).toContain('hidden')
    expect(find('.open').classList).toContain('bg-branch-2-soft')
  })

  it('test_a_grandparent_nobody_knows_is_shown_and_cannot_be_chosen', async () => {
    const { find, press, page } = await render()

    await press('.mm')

    expect(find('.mm').disabled).toBe(true)
    expect(page.value()).toBe('ff')
  })

  it('test_while_none_is_chosen_the_four_are_shown_and_there_is_no_pill', async () => {
    const { fixture, host, group, page } = await render()
    page.value.set(null)
    await fixture.whenStable()

    expect(host.querySelector('[data-testid="thread.grandparent.open"]')).toBeNull()
    expect(group.classList).not.toContain('hidden')
  })

  it('test_without_a_sentence_the_pill_says_the_name', async () => {
    const { fixture, find, page } = await render()
    page.summary.set(undefined)
    await fixture.whenStable()

    expect(find('.open').textContent?.trim()).toBe('Yortu')
  })
})
