import app from '@adonisjs/core/services/app'
import { buildOAuthProtectedResourceMetadata } from '@modelcontextprotocol/server'
import { SCOPE } from '#domain/oauth/limits'
import { oauthUrls } from '#services/oauth/oauth_urls'

/** How a client finds out where to ask for access. Everything comes from `APP_URL`. */
export default class OauthDiscoveryController {
  /** RFC 8414. */
  authorizationServer() {
    return authorizationServerMetadata()
  }

  /** RFC 9728. */
  protectedResource() {
    return {
      ...buildOAuthProtectedResourceMetadata({
        oauthMetadata: authorizationServerMetadata(),
        resourceServerUrl: new URL(oauthUrls().resource),
        scopesSupported: [SCOPE],
        resourceName: 'monki-roots',
        // `APP_URL` has to be https in production; tests and a laptop use http.
        dangerouslyAllowInsecureIssuerUrl: !app.inProduction,
      }),
      bearer_methods_supported: ['header'],
    }
  }
}

function authorizationServerMetadata() {
  const urls = oauthUrls()
  return {
    issuer: urls.issuer,
    authorization_endpoint: urls.authorize,
    token_endpoint: urls.token,
    registration_endpoint: urls.register,
    revocation_endpoint: urls.revoke,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [SCOPE],
    authorization_response_iss_parameter_supported: true,
  }
}
