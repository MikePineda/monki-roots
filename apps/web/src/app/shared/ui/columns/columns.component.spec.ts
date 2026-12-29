import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtColumnsComponent, type ColumnCount, type ColumnGap } from './columns.component'

@Component({
  imports: [RtColumnsComponent],
  template: `
    <rt-columns [count]="count()" [gap]="gap()">
      <section id="who"><a href="/">Cambiar</a></section>
      <section id="help"><a href="/">Ver el recorrido</a></section>
      <section id="advanced"><a href="/">Cerrar este árbol</a></section>
    </rt-columns>
    <ul rt-columns id="list">
      <li>Inicio</li>
      <li>Mi gente</li>
    </ul>
  `,
})
class Host {
  readonly count = signal<ColumnCount>(2)
  readonly gap = signal<ColumnGap>('groups')
}

describe('RtColumnsComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { fixture, host, columns: host.querySelector<HTMLElement>('rt-columns')! }
  }

  it('test_the_columns_are_what_it_is_given_in_the_order_it_is_given', async () => {
    const { host, columns } = await render()

    // Nothing is wrapped or moved: left to right on a desktop is top to bottom on a phone.
    expect([...columns.children].map((column) => column.id)).toEqual(['who', 'help', 'advanced'])
    expect([...host.querySelectorAll('rt-columns a')].map((stop) => stop.textContent)).toEqual([
      'Cambiar',
      'Ver el recorrido',
      'Cerrar este árbol',
    ])
  })

  it.each<ColumnCount>([2, 3])(
    'test_%s_equal_columns_from_a_desktop_on_and_one_below',
    async (count) => {
      const { fixture, columns } = await render()

      fixture.componentInstance.count.set(count)
      await fixture.whenStable()

      const tracks = [...columns.classList].filter((name) => name.includes('grid-cols-'))
      expect(tracks.sort()).toEqual([`desktop:grid-cols-${count}`, 'grid-cols-1'])
      expect(columns.getAttribute('data-count')).toBe(String(count))
    }
  )

  it('test_cards_stand_closer_than_groups', async () => {
    const { fixture, columns } = await render()
    const gaps = () => [...columns.classList].filter((name) => name.includes('gap-')).sort()
    const groups = gaps()

    fixture.componentInstance.gap.set('cards')
    await fixture.whenStable()

    expect(groups).toHaveLength(2)
    expect(gaps()).toHaveLength(2)
    expect(gaps()).not.toEqual(groups)
  })

  it('test_a_list_in_columns_is_still_a_list_and_anything_else_has_no_role', async () => {
    const { host, columns } = await render()

    // Safari drops the list from a `ul` without bullets.
    expect(host.querySelector('#list')?.getAttribute('role')).toBe('list')
    expect(host.querySelectorAll('#list > li')).toHaveLength(2)
    expect(columns.hasAttribute('role')).toBe(false)
  })
})
