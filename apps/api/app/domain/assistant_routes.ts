/**
 * The routes that programs call and no browser session protects: `/mcp`, the
 * discovery documents and the OAuth endpoints. Judged by the pattern of the
 * matched route, never by the address.
 */
export function isMachineRoute(pattern: string | undefined): boolean {
  if (pattern === undefined) return false
  return (
    pattern === '/mcp' ||
    pattern.startsWith('/api/oauth/') ||
    pattern.startsWith('/.well-known/oauth-')
  )
}

/** Those and the ones of the consent page: all of what `MCP_ENABLED` turns on. */
export function isAssistantRoute(pattern: string | undefined): boolean {
  return isMachineRoute(pattern) || (pattern?.startsWith('/api/v1/oauth/') ?? false)
}
