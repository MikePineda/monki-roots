import { computed } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { FeedbackNote } from '@monkiroots/shared'
import { UnsentNotes } from './unsent_notes'

const note: FeedbackNote = { personId: 'dad', page: 'person', text: 'Nació en otro año.' }

describe('UnsentNotes', () => {
  let notes: UnsentNotes

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    TestBed.resetTestingModule()
    notes = TestBed.inject(UnsentNotes)
  })

  it('test_a_note_is_kept_for_its_tree_until_it_is_forgotten', () => {
    notes.keep('glim', note)

    expect(notes.read('glim')).toEqual(note)
    expect(notes.read('other')).toBeNull()
    notes.forget('glim')
    expect(notes.read('glim')).toBeNull()
  })

  it('test_whoever_reads_it_follows_what_happens_to_it', () => {
    const shown = computed(() => notes.read('glim')?.text ?? '')

    expect(shown()).toBe('')
    notes.keep('glim', note)
    expect(shown()).toBe('Nació en otro año.')
    notes.forget('glim')
    expect(shown()).toBe('')
  })

  it('test_it_is_kept_in_this_tab_and_in_no_storage', () => {
    notes.keep('glim', note)

    expect(localStorage.length + sessionStorage.length).toBe(0)
    TestBed.resetTestingModule()
    expect(TestBed.inject(UnsentNotes).read('glim')).toBeNull()
  })
})
