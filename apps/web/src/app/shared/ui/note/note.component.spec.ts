import { TestBed } from '@angular/core/testing'
import { RtNoteComponent } from './note.component'

describe('RtNoteComponent', () => {
  it('test_a_note_is_a_sentence_beside_a_decorative_icon', async () => {
    const fixture = TestBed.createComponent(RtNoteComponent)
    fixture.componentRef.setInput('icon', 'lock')
    fixture.componentRef.setInput('text', 'Este árbol es privado.')
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement

    expect(host.textContent?.trim()).toBe('Este árbol es privado.')
    expect(host.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })
})
