import vine from '@vinejs/vine'

/** Only what makes the body usable; the rest is a wrong passphrase like any other. */
export const unlockTreeValidator = vine.create({
  passphrase: vine.string().maxLength(1024),
})
