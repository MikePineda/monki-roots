import { UnlockLimiter } from '#domain/unlock_limiter'

/**
 * Counts the links that opened nothing, by the rules of the wrong passphrases and
 * apart from them: whoever ran out of one still has the other.
 */
export class RedeemLimiter extends UnlockLimiter {}
