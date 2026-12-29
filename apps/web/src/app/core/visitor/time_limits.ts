/**
 * How long the services of a visit wait before they give up. Neither limit says how fast
 * something should be: they end what would never end, and are long enough for a slow phone.
 */

/**
 * Any request of these services. They carry a few lines of JSON: one that has no answer
 * by then never gets one, and ends as `offline`. Without it a request that hangs would
 * hold whatever waits for it, such as the turn of every tab to send an answer.
 */
export const REQUEST_LIMIT_MS = 30_000

/**
 * Taking a link out of the address, with the navigation that is on its way when somebody
 * asks to come in. A part of the app that never loads would hold the button for ever.
 */
export const ADDRESS_LIMIT_MS = 15_000
