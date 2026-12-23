import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtPersonChipComponent } from './person-chip.component'

@Component({
  selector: 'app-probe',
  imports: [RtPersonChipComponent],
  template: `
    <button
      rt-person-chip
      type="button"
      name="Aldara Montefrío"
      years="1712–1780"
      [branch]="{ slot: 1, name: 'Aurelio' }"
    ></button>
    <button rt-person-chip type="button" name="Fermín Valdeluna" [pressed]="true"></button>
    <a rt-person-chip href="#o" name="Orsavio de Monteniebla" legendaryLabel="Legendario"></a>
  `,
})
class Probe {}

describe('RtPersonChipComponent', () => {
  async function chips() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('[rt-person-chip]')]
  }

  it('test_person_chip_shows_name_and_years_in_tabular_figures', async () => {
    const [chip] = await chips()

    expect(chip.textContent).toContain('Aldara Montefrío')
    expect(chip.querySelector('.type-year')?.textContent).toContain('1712–1780')
  })

  it('test_person_chip_names_its_branch_besides_colouring_it', async () => {
    const [withBranch, without] = await chips()

    expect(withBranch.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Aurelio')
    expect(without.querySelector('rt-branch-marker')).toBeNull()
  })

  it('test_selected_person_chip_is_announced_and_underlined', async () => {
    const [plain, selected] = await chips()

    expect(plain.hasAttribute('aria-pressed')).toBe(false)
    expect(selected.getAttribute('aria-pressed')).toBe('true')
    expect(selected.classList.contains('line-selected')).toBe(true)
  })

  it('test_legendary_person_chip_is_dashed_italic_and_says_so', async () => {
    const [recorded, , legendary] = await chips()

    expect(legendary.classList.contains('border-dashed')).toBe(true)
    expect(legendary.querySelector('.type-name-legendary')?.textContent).toContain('Orsavio')
    expect(legendary.querySelector('.sr-only')?.textContent).toContain('Legendario')
    expect(recorded.classList.contains('border-dashed')).toBe(false)
  })
})
