/** How people write that they are not sure of a date, in Spanish and in English. */
const DOUBT =
  /(?<!\p{L})(?:abt|about|around|approx|aprox|ca?\.|ca|circa|cal|est|hacia|alrededor|bef|before|antes|aft|after|despu[eé]s|bet|between|entre)(?!\p{L})|~|\?/iu
const OPEN_END = /(?<!\p{L})(?:aft|after|despu[eé]s)(?!\p{L})/iu
const OPEN_START = /(?<!\p{L})(?:bef|before|antes)(?!\p{L})/iu
/** "50 a. C." is an era, not a doubt. */
const ERA =
  /(?:antes|despu[eé]s) de (?:cristo|christ)|(?:before|after) christ|[abd]\. ?c\.|c\. ?e\.?/giu

/** Whether whoever wrote a date had doubts: "abt 1650", "between 1480 and 1520". */
export function isWrittenInDoubt(text: string): boolean {
  return DOUBT.test(withoutEra(text))
}

/** Whether it only says what the date came after: "after 1480". */
export function isWrittenAsAfter(text: string): boolean {
  return OPEN_END.test(withoutEra(text))
}

/** Whether it only says what the date came before: "before 1480". */
export function isWrittenAsBefore(text: string): boolean {
  return OPEN_START.test(withoutEra(text))
}

function withoutEra(text: string): string {
  return text.slice(0, 100).replace(ERA, '')
}
