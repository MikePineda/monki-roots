/**
 * Persons that exist on this device only: whoever looks at a tree they are not in, and the
 * relatives between them and the nearest person the tree does have. Nothing about them is
 * stored with the tree or sent anywhere.
 *
 * Their ids begin with a space. Every import refuses or trims such an id: a document is
 * read without the spaces around each id, and a pack with an id that has them is refused
 * (`imported_person_id.ts` in the API). A tree that was stored before the packs were
 * checked could still serve one: `takesOutsiders` then says that it is drawn from nobody
 * outside it. Nothing that leaves the device may carry one: `shareablePersonId` is the
 * way to an address.
 */
const RESERVED_START = ' '

/** Whoever looks at the tree, when the tree does not have them. */
export const DEVICE_VIEWER_ID = `${RESERVED_START}device:you`

/** How many relatives can stand between that viewer and somebody of the tree. */
export type StepsBetween = 1 | 2

/** The relative that many generations above the viewer: 1 is a parent, 2 a grandparent. */
export function relativeBetweenId(generation: StepsBetween): string {
  return `${RESERVED_START}device:between:${generation}`
}

/** `viewer` is "you"; `between` is a relative nobody recorded, who is never named. */
export type DeviceOnlyKind = 'viewer' | 'between'

/** `null` for a person of the tree. Any id that no import can give counts as reserved. */
export function deviceOnlyKind(personId: string): DeviceOnlyKind | null {
  if (!personId.startsWith(RESERVED_START)) return null
  return personId === DEVICE_VIEWER_ID ? 'viewer' : 'between'
}

export function isDeviceOnly(personId: string): boolean {
  return deviceOnlyKind(personId) !== null
}

/**
 * The id as an address, a share card or the share sheet of the device may carry it: `null`
 * for somebody who exists here only, so that a link means the same on every device.
 */
export function shareablePersonId(personId: string): string | null {
  return isDeviceOnly(personId) ? null : personId
}
