import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isWrittenAsAfter, isWrittenInDoubt } from './written_doubt.ts'

test('test_a_date_written_with_doubts_is_told_from_one_with_an_era', () => {
  for (const text of ['abt 1650', 'c. 1650', 'hacia 1650', 'entre 1480 y 1520', '1650?']) {
    assert.equal(isWrittenInDoubt(text), true, text)
  }
  for (const text of ['1650', '12 Dec 1650', '50 a. C.', '50 antes de Cristo', '50 C.E.', '']) {
    assert.equal(isWrittenInDoubt(text), false, text)
  }
})

test('test_only_a_date_with_an_open_end_is_written_as_after', () => {
  for (const text of ['aft 1480', 'After 1480', 'después de 1480', 'despues de 1480']) {
    assert.equal(isWrittenAsAfter(text), true, text)
  }
  for (const text of ['before 1480', 'abt 1480', '50 después de Cristo', '50 after Christ']) {
    assert.equal(isWrittenAsAfter(text), false, text)
  }
})
