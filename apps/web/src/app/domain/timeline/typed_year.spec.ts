import { typedYear } from './typed_year'

describe('a year somebody types', () => {
  it.each<[string, number | null]>([
    ['1650', 1650],
    [' 850 ', 850],
    ['-50', -50],
    ['50 a. C.', -50],
    ['50 a.\u00a0C.', -50],
    ['50 ac', -50],
    ['−50', -50],
    ['50 BC', -50],
    ['50 b.c.e.', -50],
    ['50 BCE', -50],
    ['50 d. C.', 50],
    ['50 AD', 50],
    ['0', null],
    ['', null],
    ['16500', null],
    ['mil', null],
    ['12 Mar 1650', null],
  ])('test_a_typed_year_is_read_with_its_era: %s', (text, year) => {
    expect(typedYear(text)).toBe(year)
  })
})
