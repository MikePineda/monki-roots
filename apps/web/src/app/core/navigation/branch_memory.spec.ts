import { TestBed } from '@angular/core/testing'
import { signal } from '@angular/core'
import { TreeStore } from '../tree/tree.store'
import { BranchMemory } from './branch_memory'

describe('BranchMemory', () => {
  const slug = signal<string | null>('family')

  beforeEach(() => {
    slug.set('family')
    localStorage.clear()
    TestBed.configureTestingModule({ providers: [{ provide: TreeStore, useValue: { slug } }] })
  })

  it('test_no_branch_is_remembered_until_one_is_chosen', () => {
    expect(TestBed.inject(BranchMemory).branch()).toBeNull()
  })

  it('test_the_branch_chosen_on_one_page_is_the_branch_of_the_next', () => {
    const memory = TestBed.inject(BranchMemory)

    memory.remember('mothersFather')
    memory.remember('fathersMother')

    expect(memory.branch()).toBe('fathersMother')
  })

  it('test_the_branch_of_one_tree_is_not_the_branch_of_another', () => {
    const memory = TestBed.inject(BranchMemory)
    memory.remember('mothersFather')

    slug.set('other')
    expect(memory.branch()).toBeNull()
    slug.set('family')
    expect(memory.branch()).toBe('mothersFather')
  })

  it('test_without_a_tree_nothing_is_remembered', () => {
    const memory = TestBed.inject(BranchMemory)
    slug.set(null)

    memory.remember('mothersFather')
    slug.set('family')

    expect(memory.branch()).toBeNull()
  })

  it('test_the_choice_is_written_nowhere_on_the_device', () => {
    const kept = () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])
    const before = kept()

    TestBed.inject(BranchMemory).remember('mothersFather')

    expect(kept()).toBe(before)
  })
})
