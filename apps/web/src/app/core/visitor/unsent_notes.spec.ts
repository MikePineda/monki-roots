import { computed } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { FeedbackNote } from '@monkiroots/shared'
import { UnfinishedWork } from '../app_update/unfinished_work'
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

  it('test_a_note_that_may_have_arrived_stays_so_until_it_is_forgotten', () => {
    notes.keep('glim', note)
    expect(notes.mayHaveArrived('glim')).toBe(false)

    notes.keep('glim', note, true)
    // Edited, or refused for another reason since: the one before may still be there.
    notes.keep('glim', { ...note, text: 'Nació antes.' })
    expect(notes.mayHaveArrived('glim')).toBe(true)
    expect(notes.mayHaveArrived('other')).toBe(false)

    notes.forget('glim')
    notes.keep('glim', note)
    expect(notes.mayHaveArrived('glim')).toBe(false)
  })

  it('test_whoever_reads_it_follows_what_happens_to_it', () => {
    const shown = computed(() => notes.read('glim')?.text ?? '')

    expect(shown()).toBe('')
    notes.keep('glim', note)
    expect(shown()).toBe('Nació en otro año.')
    notes.forget('glim')
    expect(shown()).toBe('')
  })

  it('test_a_new_build_does_not_load_the_page_while_a_note_is_kept', () => {
    const work = TestBed.inject(UnfinishedWork)
    notes.keep('glim', note)
    notes.keep('glim', note)
    notes.keep('other', note)
    notes.forget('glim')
    expect(work.isAny()).toBe(true)

    notes.forget('other')
    expect(work.isAny()).toBe(false)
  })

  it('test_it_is_kept_in_this_tab_and_in_no_storage', () => {
    notes.keep('glim', note)

    expect(localStorage.length + sessionStorage.length).toBe(0)
    TestBed.resetTestingModule()
    expect(TestBed.inject(UnsentNotes).read('glim')).toBeNull()
  })
})
