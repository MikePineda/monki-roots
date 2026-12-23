export interface RequestOrigin {
  /** `Sec-Fetch-Site`: browsers set it and pages cannot. */
  secFetchSite: string | undefined
  origin: string | undefined
  /** Host the request was made to, with its port. */
  host: string | null
}

/**
 * Whether another site's page made this request. Without either header it does
 * not come from a page (curl, a smoke test) and carries no visitor's cookies.
 * A sibling subdomain counts as another site.
 */
export function isCrossSiteRequest({ secFetchSite, origin, host }: RequestOrigin): boolean {
  if (secFetchSite !== undefined) return !['same-origin', 'none'].includes(secFetchSite)
  if (origin === undefined) return false
  return !URL.canParse(origin) || new URL(origin).host !== host?.toLowerCase()
}
