import { isDescendantLine, lineCode, linesTo, readLineCode } from './descendant_line'

describe('the way from somebody outside the tree up to a person of it', () => {
  it('test_a_line_is_written_with_a_letter_for_each_step_and_read_back', () => {
    for (const line of [1, 2, 3].flatMap((steps) => linesTo('unknown', steps as 1 | 2 | 3))) {
      expect(readLineCode(lineCode(line))).toEqual(line)
    }
    expect(lineCode(['mother', 'father'])).toBe('mf')
    expect(readLineCode('fmm')).toEqual(['father', 'mother', 'mother'])
  })

  it.each([undefined, null, '', 'x', 'mfmf', 'M', 'm f', ' m', 2, ['m'], {}])(
    'test_what_is_not_one_to_three_steps_is_no_line: %j',
    (code) => {
      expect(readLineCode(code)).toBeNull()
    }
  )

  it.each([[[]], [['mother', 'aunt']], [['mother', 'father', 'mother', 'father']], ['mf'], [null]])(
    'test_only_one_to_three_mothers_and_fathers_are_a_line: %j',
    (value) => {
      expect(isDescendantLine(value)).toBe(false)
    }
  )

  it('test_a_woman_is_at_the_end_of_one_two_and_four_lines', () => {
    expect(linesTo('female', 1).map(lineCode)).toEqual(['m'])
    expect(linesTo('female', 2).map(lineCode)).toEqual(['mm', 'fm'])
    expect(linesTo('female', 3).map(lineCode)).toEqual(['mmm', 'mfm', 'fmm', 'ffm'])
    expect(linesTo('male', 2).map(lineCode)).toEqual(['mf', 'ff'])
  })

  it('test_somebody_whose_gender_the_tree_does_not_know_may_be_the_mother_or_the_father', () => {
    expect(linesTo('unknown', 1).map(lineCode)).toEqual(['m', 'f'])
    expect(linesTo('unknown', 2).map(lineCode)).toEqual(['mm', 'mf', 'fm', 'ff'])
    expect(linesTo('unknown', 3)).toHaveLength(8)
  })
})
