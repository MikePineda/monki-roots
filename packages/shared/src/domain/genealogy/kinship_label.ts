import type { Kinship } from './kinship.ts'
import type { Gender } from './tree_graph.ts'

export type KinshipLocale = 'es' | 'en'

/** Names what the person (of that gender) is to the root, such as "abuela" or "2nd great-uncle". */
export function kinshipLabel(kinship: Kinship, gender: Gender, locale: KinshipLocale): string {
  return locale === 'es' ? spanishLabel(kinship, gender) : englishLabel(kinship, gender)
}

// Spanish -----------------------------------------------------------------

type KnownGender = Exclude<Gender, 'unknown'>

function spanishLabel(kinship: Kinship, gender: Gender): string {
  switch (kinship.kind) {
    case 'self':
      return 'tú'
    case 'ancestor':
      return inSpanish(gender, (known) => spanishAncestor(kinship.generations, known))
    case 'descendant':
      return inSpanish(gender, (known) => spanishDescendant(kinship.generations, known))
    case 'sibling':
      return inSpanish(gender, (known) =>
        kinship.half
          ? byGender(known, 'medio hermano', 'media hermana')
          : byGender(known, 'hermano', 'hermana')
      )
    case 'ancestorSibling':
      return inSpanish(gender, (known) => spanishAuntOrUncle(kinship.generations, known))
    case 'spouse':
      return spanishSpouse(gender)
    case 'spouseOfAncestor': {
      const ancestor = inSpanish('unknown', (known) => spanishAncestor(kinship.generations, known))
      return `${spanishSpouse(gender)} de tu ${ancestor}`
    }
    case 'cousinOrOther':
      return inSpanish(gender, (known) => spanishCousin(kinship.up, kinship.down, known))
    case 'unrelated':
      return 'sin parentesco conocido'
  }
}

/** Spanish has no neutral form for most of these, so an unknown gender names both. */
function inSpanish(gender: Gender, name: (known: KnownGender) => string): string {
  return gender === 'unknown' ? `${name('male')} o ${name('female')}` : name(gender)
}

function byGender(gender: KnownGender, male: string, female: string): string {
  return gender === 'male' ? male : female
}

function spanishOrdinal(value: number, gender: KnownGender): string {
  return `${value}.${byGender(gender, 'º', 'ª')}`
}

/** 3.er abuelo, 21.er abuelo, but 11.º abuelo and 3.ª abuela: primero and tercero lose their o. */
function ordinalBeforeNoun(value: number, gender: KnownGender): string {
  const isShortened = gender === 'male' && [1, 3].includes(value % 10) && value % 100 !== 11
  return isShortened ? `${value}.er` : spanishOrdinal(value, gender)
}

function spanishSpouse(gender: Gender): string {
  return gender === 'unknown' ? 'cónyuge' : byGender(gender, 'esposo', 'esposa')
}

function spanishAncestor(generations: number, gender: KnownGender): string {
  if (generations === 1) return byGender(gender, 'padre', 'madre')
  const ending = byGender(gender, 'o', 'a')
  const prefix = ['', 'bis', 'tatar'][generations - 2]
  if (prefix !== undefined) return `${prefix}abuel${ending}`
  if (generations === 5) return `chozn${ending}`
  return `${ordinalBeforeNoun(generations - 1, gender)} abuel${ending}`
}

/** "Chozno" also names a descendant in dictionaries; the ordinal avoids the clash. */
function spanishDescendant(generations: number, gender: KnownGender): string {
  const ending = byGender(gender, 'o', 'a')
  if (generations === 1) return `hij${ending}`
  const prefix = ['', 'bis', 'tatara'][generations - 2]
  if (prefix !== undefined) return `${prefix}niet${ending}`
  return `${ordinalBeforeNoun(generations - 1, gender)} niet${ending}`
}

function spanishAuntOrUncle(generations: number, gender: KnownGender): string {
  const base = byGender(gender, 'tío', 'tía')
  if (generations === 1) return base
  const ending = byGender(gender, 'o', 'a')
  if (generations === 2) return `${base} abuel${ending}`
  if (generations === 3) return `${base} bisabuel${ending}`
  return `${base} ${ordinalBeforeNoun(generations - 1, gender)} abuel${ending}`
}

function spanishNieceOrNephew(generations: number, gender: KnownGender): string {
  const ending = byGender(gender, 'o', 'a')
  const base = `sobrin${ending}`
  if (generations === 1) return base
  if (generations === 2) return `${base} niet${ending}`
  if (generations === 3) return `${base} bisniet${ending}`
  return `${base} ${ordinalBeforeNoun(generations - 1, gender)} niet${ending}`
}

function spanishCousin(up: number, down: number, gender: KnownGender): string {
  if (up === 1 && down === 1) return byGender(gender, 'hermano', 'hermana')
  if (down === 1) return spanishAuntOrUncle(up - 1, gender)
  if (up === 1) return spanishNieceOrNephew(down - 1, gender)
  const degree = Math.min(up, down) - 1
  const removed = Math.abs(up - down)
  const base = byGender(gender, 'primo', 'prima')
  const cousin =
    degree === 1
      ? `${base} ${byGender(gender, 'hermano', 'hermana')}`
      : `${base} ${spanishOrdinal(degree, gender)}`
  if (removed === 0) return cousin
  return `${cousin} con ${removed} ${removed === 1 ? 'generación' : 'generaciones'} de diferencia`
}

// English -----------------------------------------------------------------

function englishLabel(kinship: Kinship, gender: Gender): string {
  switch (kinship.kind) {
    case 'self':
      return 'you'
    case 'ancestor':
      return englishGrand(kinship.generations, inEnglish(gender, 'father', 'mother', 'parent'))
    case 'descendant':
      return englishGrand(kinship.generations, inEnglish(gender, 'son', 'daughter', 'child'))
    case 'sibling':
      return `${kinship.half ? 'half-' : ''}${inEnglish(gender, 'brother', 'sister', 'sibling')}`
    case 'ancestorSibling':
      return englishAuntOrUncle(kinship.generations, gender)
    case 'spouse':
      return englishSpouse(gender)
    case 'spouseOfAncestor':
      return `${englishGrand(kinship.generations, 'parent')}'s ${englishSpouse(gender)}`
    case 'cousinOrOther':
      return englishCousin(kinship.up, kinship.down, gender)
    case 'unrelated':
      return 'no known relationship'
  }
}

function inEnglish(gender: Gender, male: string, female: string, unknown: string): string {
  return gender === 'male' ? male : gender === 'female' ? female : unknown
}

function englishOrdinal(value: number): string {
  const lastTwo = value % 100
  const isTeen = lastTwo >= 11 && lastTwo <= 13
  const suffix = isTeen ? 'th' : (['th', 'st', 'nd', 'rd'][value % 10] ?? 'th')
  return `${value}${suffix}`
}

function englishSpouse(gender: Gender): string {
  return inEnglish(gender, 'husband', 'wife', 'spouse')
}

/** father, grandfather, great-grandfather, 2nd great-grandfather… */
function englishGrand(generations: number, base: string): string {
  if (generations === 1) return base
  if (generations === 2) return `grand${base}`
  if (generations === 3) return `great-grand${base}`
  return `${englishOrdinal(generations - 2)} great-grand${base}`
}

/** uncle, great-uncle, great-great-uncle, 3rd great-uncle… */
function englishGreat(generations: number, name: string): string {
  if (generations === 1) return name
  if (generations === 2) return `great-${name}`
  if (generations === 3) return `great-great-${name}`
  return `${englishOrdinal(generations - 1)} great-${name}`
}

function englishAuntOrUncle(generations: number, gender: Gender): string {
  if (gender === 'unknown') {
    return `${englishGreat(generations, 'uncle')} or ${englishGreat(generations, 'aunt')}`
  }
  return englishGreat(generations, gender === 'male' ? 'uncle' : 'aunt')
}

function englishNieceOrNephew(generations: number, gender: Gender): string {
  if (gender === 'unknown') {
    return `${englishGreat(generations, 'nephew')} or ${englishGreat(generations, 'niece')}`
  }
  return englishGreat(generations, gender === 'male' ? 'nephew' : 'niece')
}

function englishCousin(up: number, down: number, gender: Gender): string {
  if (up === 1 && down === 1) return inEnglish(gender, 'brother', 'sister', 'sibling')
  if (down === 1) return englishAuntOrUncle(up - 1, gender)
  if (up === 1) return englishNieceOrNephew(down - 1, gender)
  const cousin = `${englishOrdinal(Math.min(up, down) - 1)} cousin`
  const removed = Math.abs(up - down)
  if (removed === 0) return cousin
  const times = removed === 1 ? 'once' : removed === 2 ? 'twice' : `${removed} times`
  return `${cousin} ${times} removed`
}
