import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { surnameThread } from './surname_thread.ts'
import { surnameThreadsOfGrandparents } from './surname_threads_of_grandparents.ts'

const graph = buildTreeGraph(
  smallTree({
    me: { surname: 'Glimworth Fizz', father: 'dad', mother: 'mum', born: smallEvent('+1990') },
    dad: { surname: 'GLIMWORTH Tarn', father: 'gramps', mother: 'granny' },
    gramps: { surname: 'Glimwórth', father: 'old', born: smallEvent('+1920-02-01') },
    old: { surname: 'Glimworth', father: 'older', died: smallEvent('+1899') },
    older: { surname: 'Glimworth Skrindle', father: 'oldest', born: smallEvent('A+1830') },
    oldest: { surname: 'Vexlantis', father: 'beyond' },
    beyond: { surname: 'Glimworth' },
    granny: { surname: '' },
    mum: { surname: 'Fizz', father: 'abuelo' },
    abuelo: { surname: 'Fizz', father: 'nameless' },
    nameless: { surname: '' },
  })
)

test('test_a_surname_thread_stops_where_the_father_carries_another', () => {
  const thread = surnameThread(graph, 'me')!

  assert.deepEqual(
    thread.steps.map(({ personId, generation }) => [personId, generation]),
    [
      ['me', 0],
      ['dad', 1],
      ['gramps', 2],
      ['old', 3],
      ['older', 4],
    ]
  )
  assert.deepEqual(thread.end, {
    reason: 'other_surname',
    fatherId: 'oldest',
    surname: 'Vexlantis',
  })
  assert.equal(thread.generations, 5)
  assert.deepEqual([thread.surname, thread.key], ['Glimworth', 'glimworth'])
  assert.deepEqual(thread.spellings, ['Glimworth', 'GLIMWORTH', 'Glimwórth'])
})

test('test_the_year_of_a_thread_is_never_a_guess', () => {
  const thread = surnameThread(graph, 'me')!

  assert.equal(thread.earliest.personId, 'older')
  assert.equal(thread.earliest.year, null)
  assert.equal(thread.earliestDated?.personId, 'old')
  assert.deepEqual(thread.earliestDated?.year, { year: 1899, event: 'death' })
  assert.deepEqual(thread.steps[2].year, { year: 1920, event: 'birth' })
  // Only typed: nothing tells whether its writer had doubts.
  const typed = buildTreeGraph(smallTree({ me: { surname: 'Fizz', born: 1900 } }))
  assert.equal(surnameThread(typed, 'me')?.earliestDated, null)
})

test('test_a_surname_thread_says_why_it_stops', () => {
  assert.deepEqual(surnameThread(graph, 'beyond')?.end, { reason: 'no_father' })
  assert.deepEqual(surnameThread(graph, 'mum')?.end, {
    reason: 'father_without_surname',
    fatherId: 'nameless',
  })
  assert.equal(surnameThread(graph, 'granny'), null)
  assert.throws(() => surnameThread(graph, 'nobody'), UnknownPersonError)
})

test('test_a_surname_thread_ends_where_a_cycle_was_cut', () => {
  const looped = buildTreeGraph(
    smallTree({
      a: { surname: 'Glim', father: 'b' },
      b: { surname: 'Glim', father: 'c' },
      c: { surname: 'Glim', father: 'a' },
    })
  )
  const thread = surnameThread(looped, 'a')!
  assert.equal(thread.generations, 3)
  assert.deepEqual(thread.end, { reason: 'cycle_cut' })
})

test('test_the_cut_father_of_a_thread_is_told_by_his_gender', () => {
  const endOf = (links: { father?: string; mother?: string }, gender: 'male' | 'female') => {
    const looped = buildTreeGraph(
      smallTree({
        a: { surname: 'Glim', father: 'b' },
        b: { surname: 'Glim', gender: 'male', ...links },
        // A parent and a child of the same person.
        a2: { surname: 'Glim', gender, father: 'b' },
      })
    )
    assert.equal(looped.cycleWarnings.length, 1)
    return surnameThread(looped, 'a')!.end.reason
  }
  assert.equal(endOf({ mother: 'a2' }, 'male'), 'cycle_cut')
  assert.equal(endOf({ father: 'a2' }, 'female'), 'no_father')
  // Two women: the one recorded as the father had his place.
  assert.equal(endOf({ father: 'a2', mother: 'other' }, 'female'), 'cycle_cut')
})

test('test_each_grandparent_has_a_thread_of_their_own', () => {
  const threads = surnameThreadsOfGrandparents(graph, 'me')

  assert.equal(threads.fathersFather.thread?.generations, 3)
  assert.equal(threads.fathersFather.thread?.steps[0].generation, 2)
  assert.deepEqual(threads.fathersMother, { grandparentId: 'granny', thread: null })
  assert.equal(threads.mothersFather.thread?.earliest.personId, 'abuelo')
  assert.deepEqual(threads.mothersMother, { grandparentId: null, thread: null })
})
