import type { TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'

/**
 * An invented family for the questions of a first visit: two sides with a surname each,
 * living relatives on both, two living namesakes in different branches and a dead one,
 * couples of several generations whose children the tree does not have, a couple with
 * surnames of several words, and one that could only be the grandparents of somebody alive.
 */
export function visitingFamily(): TreeData {
  const living = true
  return smallTree(
    {
      root: {
        ...{ father: 'dad', mother: 'mum', gender: 'female', living },
        ...{ givenName: 'Zelpha', surname: 'Glimworth Ñandrél' },
      },
      dad: {
        ...{ father: 'grandpa', mother: 'grandma', living },
        ...{ givenName: 'Krellan', surname: 'Glimworth Skrindle' },
      },
      mum: {
        ...{ father: 'mumsDad', mother: 'mumsMum', living },
        ...{ givenName: 'Quorina', surname: 'Ñandrél Vexlantis' },
      },
      uncle: {
        ...{ father: 'grandpa', mother: 'grandma', gender: 'male', living },
        ...{ givenName: 'Tavrik', surname: 'Glimworth Skrindle' },
      },
      aunt: {
        ...{ father: 'mumsDad', mother: 'mumsMum', gender: 'female', living },
        ...{ givenName: 'Ombria Lucía', surname: 'Ñandrél Vexlantis' },
      },
      grandpa: {
        ...{ father: 'greatGrandpa', mother: 'greatGrandma', born: 1920, died: 1990 },
        ...{ givenName: 'Íñigo', surname: 'Glimworth Tarnablix' },
      },
      grandma: { born: 1922, givenName: 'Brisella', surname: 'Skrindle' },
      mumsDad: { born: 1925, died: 2001, givenName: 'Yortu', surname: 'Ñandrél' },
      mumsMum: { born: 1930, givenName: 'Fenna', surname: 'Vexlantis' },
      greatGrandpa: { born: 1890, died: 1960, givenName: 'Quimbo', surname: 'Glimworth' },
      greatGrandma: { born: 1895, givenName: 'Wilmot', surname: 'Tarnablix' },
      // A living namesake of the uncle in a branch that is on no side, and a dead one.
      farCousin: {
        ...{ father: 'farDad', mother: 'farMum', gender: 'male', living },
        ...{ givenName: 'Tavrik', surname: 'Glimworth Skrindle' },
      },
      farDad: { born: 1940, givenName: 'Dorvan', surname: 'Glimworth' },
      farMum: { born: 1942, givenName: 'Ysolde', surname: 'Skrindle' },
      lateTavrik: { born: 1870, died: 1930, givenName: 'Tavrik', surname: 'Glimworth Skrindle' },
      // Surnames of several words, which no relative splits.
      wobPa: { gender: 'male', born: 1950, givenName: 'Bartolo', surname: 'de la Morplington' },
      wobMa: { gender: 'female', born: 1952, givenName: 'Nerea', surname: 'Wobble de Thorn' },
      // Too old for a living child, not for a living grandchild.
      elder: { gender: 'male', born: 1820, givenName: 'Anselm', surname: 'Fizzlemoor' },
      elderWife: { gender: 'female', born: 1825, givenName: 'Petra', surname: 'Krell' },
      // From long before anybody alive, and from before the legend cutoff.
      oldPa: { gender: 'male', born: 1700, givenName: 'Feldrin', surname: 'Ombravel' },
      oldMa: { gender: 'female', born: 1705, givenName: 'Marva', surname: 'Fizzlemoor' },
      mythPa: { gender: 'male', born: 1100, givenName: 'Zorvan', surname: 'Quandrel' },
      mythMa: { gender: 'female', born: 1105, givenName: 'Ilsa', surname: 'Zandrobar' },
    },
    {
      couples: [
        { person1Id: 'wobPa', person2Id: 'wobMa', marriage: null },
        { person1Id: 'elderWife', person2Id: 'elder', marriage: null },
        { person1Id: 'oldPa', person2Id: 'oldMa', marriage: null },
        { person1Id: 'mythPa', person2Id: 'mythMa', marriage: null },
      ],
    }
  )
}
