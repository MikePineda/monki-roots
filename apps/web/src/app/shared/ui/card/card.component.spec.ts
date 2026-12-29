import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtCardComponent } from './card.component'

@Component({
  imports: [RtCardComponent],
  template: `
    <rt-card><p>Zorvan tuvo 11 hijos.</p></rt-card>
    <rt-card label="Datos curiosos" padding="rows" [level]="3"><p>137 a. C.</p></rt-card>
    <rt-card padding="snug"><p>Yortu</p></rt-card>
  `,
})
class Probe {}

describe('RtCardComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const cards = [...(fixture.nativeElement as HTMLElement).querySelectorAll('rt-card')]
    return cards.map((card) => ({ card, surface: card.querySelector('p')!.parentElement! }))
  }

  it('test_a_card_is_filled_and_soft_without_an_edge_or_a_shadow', async () => {
    for (const { surface } of await render()) {
      expect(surface.classList).toContain('bg-surface-1')
      expect(surface.classList).toContain('rounded-md')
      expect(surface.className).not.toMatch(/\b(?:border|shadow|outline)/)
    }
  })

  it('test_a_card_has_16_px_of_padding_or_14_or_what_a_list_of_rows_needs', async () => {
    const [normal, rows, snug] = (await render()).map(({ surface }) => surface.classList)

    expect(normal).toContain('p-4')
    expect(snug).toContain('p-3.5')
    expect(rows).toContain('px-4')
    expect(rows).toContain('py-1')
  })

  it('test_a_card_with_a_label_is_a_group_named_by_the_heading_above_it', async () => {
    const [plain, labelled] = await render()
    const heading = labelled.card.querySelector('[role="heading"]')!

    expect(heading.textContent.trim()).toBe('Datos curiosos')
    expect(heading.getAttribute('aria-level')).toBe('3')
    expect(heading.hasAttribute('rt-section-label')).toBe(true)
    expect(labelled.card.getAttribute('role')).toBe('group')
    expect(labelled.card.getAttribute('aria-labelledby')).toBe(heading.id)
    // The label is above the card, not in it, and 6px from it.
    expect(labelled.surface.contains(heading)).toBe(false)
    expect(labelled.card.classList).toContain('gap-1.5')
    expect(plain.card.hasAttribute('role')).toBe(false)
    expect(plain.card.querySelector('[role="heading"]')).toBeNull()
  })
})
