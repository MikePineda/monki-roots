import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'
import { RtRailComponent } from './rail.component'

@Component({ selector: 'app-blank', template: '' })
class Blank {}

@Component({
  imports: [RtRailComponent],
  template: `
    <rt-rail
      label="Principal"
      treeLabel="El árbol de la familia"
      treeName="Glimworth"
      note="Privado: solo la familia"
      [items]="items"
    >
      <a href="#tour" id="foot">Ver el recorrido</a>
    </rt-rail>
  `,
})
class Host {
  readonly items = [
    { id: 'home', path: '/', label: 'Inicio', icon: 'house', exact: true },
    { id: 'people', path: '/gente', label: 'Mi gente', icon: 'users', question: 'Quiénes son' },
  ] as const
}

describe('RtRailComponent', () => {
  async function render(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', component: Blank },
          { path: 'gente', children: [{ path: '**', component: Blank }] },
        ]),
      ],
    })
    const fixture = TestBed.createComponent(Host)
    await TestBed.inject(Router).navigateByUrl(url)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const nav = host.querySelector('nav')!
    return { host, nav, links: [...nav.querySelectorAll('a')] }
  }

  it('test_the_rail_names_the_tree_and_is_a_named_landmark_with_words', async () => {
    const { host, nav, links } = await render('/')

    expect(host.querySelector('[data-testid="rail.tree"]')?.textContent).toContain('Glimworth')
    expect(nav.getAttribute('aria-label')).toBe('Principal')
    expect(links.map((link) => link.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Inicio',
      'Mi gente Quiénes son',
    ])
  })

  it('test_the_rail_marks_only_the_current_destination_also_on_its_inner_pages', async () => {
    const current = async (url: string) =>
      (await render(url)).links.map((link) => link.getAttribute('aria-current'))

    expect(await current('/')).toEqual(['page', null])
    TestBed.resetTestingModule()
    expect(await current('/gente/abanico')).toEqual([null, 'page'])
  })

  it('test_the_current_row_has_three_cues_and_the_others_none', async () => {
    const [home, people] = (await render('/gente')).links

    for (const cue of ['bg-accent-soft', 'text-accent', 'font-bold']) {
      expect([home.classList.contains(cue), people.classList.contains(cue)]).toEqual([false, true])
    }
  })

  it('test_the_narrow_rail_keeps_every_word_for_a_screen_reader', async () => {
    const { host, links } = await render('/')
    const question = links[1].querySelector('.type-caption')!

    // Not displayed is not read: the words leave the eye only.
    expect(question.classList).toContain('max-wide:sr-only')
    expect(host.querySelector('[data-testid="rail.tree"]')?.classList).toContain('max-wide:sr-only')
    expect(links[1].classList).toContain('max-wide:flex-col')
  })

  it('test_the_foot_holds_what_it_is_given_and_one_quiet_line', async () => {
    const { host } = await render('/')

    expect(host.querySelector('#foot')).not.toBeNull()
    expect(host.querySelector('[data-testid="rail.note"]')?.textContent?.trim()).toBe(
      'Privado: solo la familia'
    )
  })
})
