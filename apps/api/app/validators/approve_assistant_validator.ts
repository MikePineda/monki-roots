import vine from '@vinejs/vine'

/** Without a passphrase the tree has to be one this browser unlocked. */
export const approveAssistantValidator = vine.create({
  tree: vine.string().trim().maxLength(200),
  passphrase: vine.string().maxLength(1024).optional(),
})
