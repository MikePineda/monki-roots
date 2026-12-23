import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'
import { RtBottomNavComponent } from './bottom-nav.component'

@Component({ selector: 'app-blank', template: '' })
class Blank {}

describe('RtBottomNavComponent', () => {
  async function render(url: string, more?: { expanded: boolean }) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', component: Blank },
          { path: 'mapa', children: [{ path: '**', component: Blank }] },
        ]),
      ],
    })
    const fixture = TestBed.createComponent(RtBottomNavComponent)
    fixture.componentRef.setInput('label', 'Principal')
    fixture.componentRef.setInput('items', [
      { path: '/', label: 'Inicio', icon: 'house' },
      { path: '/mapa', label: 'Mapa', icon: 'map' },
      ...(more ? [{ action: 'more', label: 'Más', icon: 'ellipsis', ...more }] : []),
    ])
    const acted: string[] = []
    fixture.componentInstance.act.subscribe((action) => acted.push(action))
    await TestBed.inject(Router).navigateByUrl(url)
    await fixture.whenStable()
    const nav = (fixture.nativeElement as HTMLElement).querySelector('nav')!
    return {
      nav,
      links: [...nav.querySelectorAll('a')],
      button: nav.querySelector('button')!,
      acted,
    }
  }
  const current = (links: Element[]) => links.map((link) => link.getAttribute('aria-current'))

  it('test_bottom_nav_is_a_named_landmark_with_words', async () => {
    const { nav, links } = await render('/')

    expect(nav.getAttribute('aria-label')).toBe('Principal')
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Inicio', 'Mapa'])
  })

  it('test_bottom_nav_marks_only_the_current_destination', async () => {
    expect(current((await render('/')).links)).toEqual(['page', null])
  })

  it('test_bottom_nav_keeps_a_destination_current_on_its_inner_pages', async () => {
    expect(current((await render('/mapa/pueblo')).links)).toEqual([null, 'page'])
  })

  it('test_an_action_is_a_button_that_says_whether_it_is_open', async () => {
    const { button, acted } = await render('/', { expanded: false })
    expect(button.textContent?.trim()).toBe('Más')
    expect(button.getAttribute('aria-expanded')).toBe('false')

    button.click()

    expect(acted).toEqual(['more'])
  })

  it('test_an_open_action_takes_the_mark_from_the_current_page', async () => {
    const { button, links } = await render('/', { expanded: true })

    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.classList).toContain('border-accent')
    expect(links[0].classList).not.toContain('border-accent')
    expect(current(links)).toEqual(['page', null])
  })
})
