import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DatePoint } from './gedcomx_date.ts'
import { WrittenDates } from './written_date.ts'

const writer = new WrittenDates()
const dateStyleOf = (text: string, date: DatePoint) => writer.styleOf(text, date)
const writtenDate = (style: number, { year, month, day }: DatePoint) =>
  writer.written(style, year, month, day)
const formalDate = ({ year, month, day }: DatePoint, isAbout: boolean) =>
  writer.formal(year, month, day, isAbout)

const at = (year: number, month: number | null = null, day: number | null = null): DatePoint => ({
  ...{ year, month, day },
})

const WRITTEN: [string, DatePoint][] = [
  ['1836', at(1836)],
  ['1836', at(1836, 4, 3)],
  ['50 BC', at(-50)],
  ['AD 33', at(33)],
  ['abt 1650', at(1650)],
  ['cerca de 1650', at(1650)],
  ['April 1836', at(1836, 4)],
  ['3 April 1836', at(1836, 4, 3)],
  ['3 Apr 1836', at(1836, 4, 3)],
  ['03 Apr 1836', at(1836, 4, 3)],
  ['Apr 3, 1836', at(1836, 4, 3)],
  ['about 3 de abril de 1836', at(1836, 4, 3)],
  ['03/04/1836', at(1836, 4, 3)],
  ['1836-04-03', at(1836, 4, 3)],
]
for (const [text, date] of WRITTEN) {
  test(`test_a_usual_way_to_write_a_date_is_a_style (${text}, ${JSON.stringify(date)})`, () => {
    const style = dateStyleOf(text, date)
    assert.ok(style !== null)
    assert.equal(writtenDate(style, date), text)
  })
}

test('test_a_text_that_says_more_or_something_else_has_no_style', () => {
  for (const text of ['', ' 1836', '3 April 1837', '3 april 1836', '3 April 1836, at dawn']) {
    assert.equal(dateStyleOf(text, at(1836, 4, 3)), null, text)
  }
  assert.equal(dateStyleOf('3 April 1836', at(1836)), null)
})

test('test_a_style_that_does_not_exist_or_lacks_its_numbers_writes_nothing', () => {
  const day = dateStyleOf('3 April 1836', at(1836, 4, 3))!
  assert.equal(writtenDate(day, at(1836, 4)), null)
  for (const style of [-1, 31, 32 * 99, Number.MAX_SAFE_INTEGER]) {
    assert.equal(writtenDate(style, at(1836, 4, 3)), null)
  }
})

test('test_a_formal_date_is_as_precise_as_its_numbers', () => {
  assert.equal(formalDate(at(1836, 4, 3), false), '+1836-04-03')
  assert.equal(formalDate(at(-50, 4), false), '-0050-04')
  assert.equal(formalDate(at(33), false), '+0033')
  assert.equal(formalDate(at(1836), true), 'A+1836')
  assert.equal(formalDate(at(10_000), false), null)
})
