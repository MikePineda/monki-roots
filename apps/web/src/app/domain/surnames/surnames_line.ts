import type { OrderedSurname } from './surname_order'

/** What people recite: the known surnames in their order, and nothing else. */
export function surnamesLine(surnames: readonly Pick<OrderedSurname, 'surname'>[]): string {
  return surnames.flatMap(({ surname }) => surname ?? []).join(', ')
}
