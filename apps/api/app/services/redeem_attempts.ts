import { inject } from '@adonisjs/core'
import { RedeemLimiter } from '#domain/redeem_limiter'
import { UnlockAttempts } from '#services/unlock_attempts'

/** One count of the links a client tries, by the rules of the passphrases and apart from them. */
@inject()
export class RedeemAttempts extends UnlockAttempts {
  constructor(limiter: RedeemLimiter) {
    super(limiter)
  }
}
