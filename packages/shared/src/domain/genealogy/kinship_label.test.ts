import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Kinship } from './kinship.ts'
import { kinshipLabel } from './kinship_label.ts'
import type { Gender } from './tree_graph.ts'

const ancestor = (generations: number): Kinship => ({
  kind: 'ancestor',
  generations,
  side: 'paternal',
  grandparentBranches: 1,
})
const descendant = (generations: number): Kinship => ({ kind: 'descendant', generations })
const auntOrUncle = (generations: number): Kinship => ({ kind: 'ancestorSibling', generations })
const other = (up: number, down: number): Kinship => ({ kind: 'cousinOrOther', up, down })
const es = (kinship: Kinship, gender: Gender = 'male') => kinshipLabel(kinship, gender, 'es')
const en = (kinship: Kinship, gender: Gender = 'male') => kinshipLabel(kinship, gender, 'en')

for (const [generations, name, he, she] of [
  [1, 'one', 'padre', 'madre'],
  [2, 'two', 'abuelo', 'abuela'],
  [3, 'three', 'bisabuelo', 'bisabuela'],
  [4, 'four', 'tatarabuelo', 'tatarabuela'],
  [5, 'five', 'chozno', 'chozna'],
] as const) {
  test(`test_generation_${name}_is_${he}_or_${she}_in_spanish`, () => {
    assert.equal(es(ancestor(generations)), he)
    assert.equal(es(ancestor(generations), 'female'), she)
  })
}

test('test_generation_six_grandfather_is_quinto_abuelo_in_spanish', () => {
  assert.equal(es(ancestor(6)), '5.º abuelo')
  assert.equal(es(ancestor(6), 'female'), '5.ª abuela')
})

test('test_the_spanish_ordinal_is_always_the_generation_minus_one', () => {
  assert.equal(es(ancestor(10)), '9.º abuelo')
  assert.equal(es(ancestor(201), 'female'), '200.ª abuela')
})

for (const [ordinal, he, she] of [
  [11, '11.º', '11.ª'],
  [13, '13.er', '13.ª'],
  [21, '21.er', '21.ª'],
  [23, '23.er', '23.ª'],
  [101, '101.er', '101.ª'],
  [111, '111.º', '111.ª'],
  [113, '113.er', '113.ª'],
] as const) {
  test(`test_spanish_ordinal_${ordinal}_is_${he}_before_abuelo_and_${she}_before_abuela`, () => {
    assert.equal(es(ancestor(ordinal + 1)), `${he} abuelo`)
    assert.equal(es(ancestor(ordinal + 1), 'female'), `${she} abuela`)
    assert.equal(es(auntOrUncle(ordinal + 1)), `tío ${he} abuelo`)
    assert.equal(es(auntOrUncle(ordinal + 1), 'female'), `tía ${she} abuela`)
  })
}

test('test_spanish_ordinal_3_is_shortened_before_abuelo_and_not_before_abuela', () => {
  assert.equal(es(auntOrUncle(4)), 'tío 3.er abuelo')
  assert.equal(es(auntOrUncle(4), 'female'), 'tía 3.ª abuela')
})

test('test_a_spanish_ordinal_after_the_noun_is_not_shortened', () => {
  assert.equal(es(other(4, 4)), 'primo 3.º')
  assert.equal(es(descendant(14)), '13.er nieto')
})

for (const [generations, name, he, she] of [
  [1, 'one', 'father', 'mother'],
  [2, 'two', 'grandfather', 'grandmother'],
  [3, 'three', 'great-grandfather', 'great-grandmother'],
  [4, 'four', '2nd great-grandfather', '2nd great-grandmother'],
  [5, 'five', '3rd great-grandfather', '3rd great-grandmother'],
  [6, 'six', '4th great-grandfather', '4th great-grandmother'],
] as const) {
  test(`test_generation_${name}_is_${he.replaceAll(' ', '_')}_in_english`, () => {
    assert.equal(en(ancestor(generations)), he)
    assert.equal(en(ancestor(generations), 'female'), she)
  })
}

for (const [ordinal, text] of [
  [11, '11th'],
  [12, '12th'],
  [13, '13th'],
  [20, '20th'],
  [21, '21st'],
  [22, '22nd'],
  [23, '23rd'],
  [101, '101st'],
  [111, '111th'],
  [112, '112th'],
  [113, '113th'],
  [200, '200th'],
  [202, '202nd'],
] as const) {
  test(`test_english_ordinal_${ordinal}_is_${text}`, () => {
    assert.equal(en(ancestor(ordinal + 2)), `${text} great-grandfather`)
  })
}

for (const [generations, he, she] of [
  [1, 'tío', 'tía'],
  [2, 'tío abuelo', 'tía abuela'],
  [3, 'tío bisabuelo', 'tía bisabuela'],
  [4, 'tío 3.er abuelo', 'tía 3.ª abuela'],
  [9, 'tío 8.º abuelo', 'tía 8.ª abuela'],
] as const) {
  test(`test_sibling_of_a_generation_${generations}_ancestor_is_${he.replaceAll(' ', '_')}_in_spanish`, () => {
    assert.equal(es(auntOrUncle(generations)), he)
    assert.equal(es(auntOrUncle(generations), 'female'), she)
  })
}

for (const [generations, he, she] of [
  [1, 'uncle', 'aunt'],
  [2, 'great-uncle', 'great-aunt'],
  [3, 'great-great-uncle', 'great-great-aunt'],
  [4, '3rd great-uncle', '3rd great-aunt'],
  [12, '11th great-uncle', '11th great-aunt'],
] as const) {
  test(`test_sibling_of_a_generation_${generations}_ancestor_is_${he.replaceAll(' ', '_')}_in_english`, () => {
    assert.equal(en(auntOrUncle(generations)), he)
    assert.equal(en(auntOrUncle(generations), 'female'), she)
  })
}

test('test_descendants_have_labels_in_both_languages', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((generations) => es(descendant(generations))),
    ['hijo', 'nieto', 'bisnieto', 'tataranieto', '4.º nieto']
  )
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((generations) => en(descendant(generations), 'female')),
    [
      'daughter',
      'granddaughter',
      'great-granddaughter',
      '2nd great-granddaughter',
      '3rd great-granddaughter',
    ]
  )
})

test('test_siblings_and_half_siblings_have_labels_in_both_languages', () => {
  assert.equal(es({ kind: 'sibling', half: false }, 'female'), 'hermana')
  assert.equal(es({ kind: 'sibling', half: true }), 'medio hermano')
  assert.equal(es({ kind: 'sibling', half: true }, 'female'), 'media hermana')
  assert.equal(en({ kind: 'sibling', half: false }), 'brother')
  assert.equal(en({ kind: 'sibling', half: true }, 'female'), 'half-sister')
})

test('test_spouses_and_spouses_of_ancestors_have_labels_in_both_languages', () => {
  assert.equal(es({ kind: 'spouse' }), 'esposo')
  assert.equal(en({ kind: 'spouse' }, 'female'), 'wife')
  const stepGrandmother: Kinship = { kind: 'spouseOfAncestor', generations: 2 }
  assert.equal(es(stepGrandmother, 'female'), 'esposa de tu abuelo o abuela')
  assert.equal(en(stepGrandmother, 'female'), "grandparent's wife")
})

test('test_cousins_and_nephews_have_labels_in_both_languages', () => {
  assert.equal(es(other(2, 2)), 'primo hermano')
  assert.equal(es(other(3, 3), 'female'), 'prima 2.ª')
  assert.equal(es(other(2, 3)), 'primo hermano con 1 generación de diferencia')
  assert.equal(es(other(5, 3)), 'primo 2.º con 2 generaciones de diferencia')
  assert.equal(es(other(1, 2), 'female'), 'sobrina')
  assert.equal(es(other(1, 3)), 'sobrino nieto')
  assert.equal(en(other(2, 2)), '1st cousin')
  assert.equal(en(other(2, 3)), '1st cousin once removed')
  assert.equal(en(other(5, 3)), '2nd cousin twice removed')
  assert.equal(en(other(6, 3)), '2nd cousin 3 times removed')
  assert.equal(en(other(1, 2), 'female'), 'niece')
  assert.equal(en(other(1, 3)), 'great-nephew')
})

test('test_self_and_unrelated_have_labels_in_both_languages', () => {
  assert.equal(es({ kind: 'self' }), 'tú')
  assert.equal(en({ kind: 'self' }), 'you')
  assert.equal(es({ kind: 'unrelated' }), 'sin parentesco conocido')
  assert.equal(en({ kind: 'unrelated' }), 'no known relationship')
})

test('test_an_unknown_gender_names_both_or_uses_the_neutral_word', () => {
  assert.equal(es(ancestor(1), 'unknown'), 'padre o madre')
  assert.equal(es(ancestor(6), 'unknown'), '5.º abuelo o 5.ª abuela')
  assert.equal(es({ kind: 'spouse' }, 'unknown'), 'cónyuge')
  assert.equal(en(ancestor(4), 'unknown'), '2nd great-grandparent')
  assert.equal(en(auntOrUncle(2), 'unknown'), 'great-uncle or great-aunt')
  assert.equal(en({ kind: 'sibling', half: false }, 'unknown'), 'sibling')
})
