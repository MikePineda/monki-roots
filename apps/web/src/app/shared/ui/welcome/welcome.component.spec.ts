import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtWelcomeComponent } from './welcome.component'

@Component({
  imports: [RtWelcomeComponent],
  template: `
    <rt-welcome>
      <p rtWelcomeMore>What it means</p>
      <button rtWelcomeWay type="button">Come in</button>
      <p rtWelcomeNotice>It may have mistakes</p>
      <h1 rtWelcomeTitle>The tree of your family</h1>
    </rt-welcome>
  `,
})
class Host {}

describe('rt-welcome', () => {
  async function draw(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    return fixture.nativeElement as HTMLElement
  }

  it('test_it_is_read_from_the_title_to_what_coming_in_means', async () => {
    const parts = [...(await draw()).querySelectorAll('h1, p, button')]

    expect(parts.map((part) => part.textContent)).toEqual([
      ...['The tree of your family', 'It may have mistakes', 'Come in', 'What it means'],
    ])
  })

  it('test_its_mark_says_nothing_and_nothing_in_it_can_be_pressed', async () => {
    const mark = (await draw()).querySelector('[data-part="mark"]')!

    expect(mark.getAttribute('aria-hidden')).toBe('true')
    expect(mark.textContent.trim()).toBe('')
    expect(mark.querySelector('a, button')).toBeNull()
  })
})
