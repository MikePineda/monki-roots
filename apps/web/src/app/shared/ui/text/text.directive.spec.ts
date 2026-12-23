import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtTextDirective, TEXT_STYLES } from './text.directive'

@Component({
  selector: 'app-probe',
  imports: [RtTextDirective],
  template: `<p rtText="title">a</p>
    <p rtText="body" rtTextTone="secondary">b</p>
    <p rtText="caption">c</p>`,
})
class Probe {}

describe('RtTextDirective', () => {
  it('test_every_text_style_is_a_token_and_a_class', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
    const tokens = [...read('src/tokens.css').matchAll(/--type-([\w-]+): (?:italic )?\d/g)]
    const classes = [...read('src/styles.css').matchAll(/^ {2}\.type-([\w-]+)/gm)]

    expect(tokens.map((match) => match[1])).toEqual([...TEXT_STYLES])
    expect(classes.map((match) => match[1])).toEqual([...TEXT_STYLES])
  })

  it('test_text_takes_the_ink_of_its_style_unless_a_tone_is_given', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const inks = [...(fixture.nativeElement as HTMLElement).querySelectorAll('p')].map(
      (p) => /text-(ink-\d)/.exec(p.className)?.[1]
    )

    expect(inks).toEqual(['ink-1', 'ink-2', 'ink-3'])
  })
})
