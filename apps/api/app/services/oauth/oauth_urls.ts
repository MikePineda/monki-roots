import env from '#start/env'

/** The switch of everything an assistant can reach. Off unless the owner turns it on. */
export function assistantsEnabled(): boolean {
  return env.get('MCP_ENABLED') ?? false
}

/** Every public address, from `APP_URL`: no domain is written in the code. */
export function oauthUrls() {
  const { origin } = new URL(env.get('APP_URL')!)
  return {
    origin,
    issuer: origin,
    resource: `${origin}/mcp`,
    resourceMetadata: `${origin}/.well-known/oauth-protected-resource/mcp`,
    authorize: `${origin}/api/oauth/authorize`,
    token: `${origin}/api/oauth/token`,
    register: `${origin}/api/oauth/register`,
    revoke: `${origin}/api/oauth/revoke`,
    consent: `${origin}/connect`,
  }
}
