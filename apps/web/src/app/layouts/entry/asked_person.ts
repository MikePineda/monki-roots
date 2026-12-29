import { computed, inject } from '@angular/core'
import { TreeStore } from '../../core/tree/tree.store'
import { partnersBeside } from '../../domain/tree/partners_beside'
import { EntryVisit } from './entry_visit'

/** Whoever a question of kinship is about, as the tree serves them, and those beside them. */
export function askedPerson() {
  const visit = inject(EntryVisit)
  const sheet = inject(TreeStore).person(() => visit.about()?.personId)
  const person = computed(() => {
    const told = sheet.hasValue() ? sheet.value() : undefined
    return told?.id === visit.about()?.personId ? told : undefined
  })
  return {
    sheet,
    person,
    partners: computed(() => {
      const told = person()
      return told === undefined ? [] : partnersBeside(told)
    }),
  }
}
