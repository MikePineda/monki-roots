import type { IncomingMessage, ServerResponse } from 'node:http'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/core/http'
import { isPortraitAddress } from '#domain/portrait_address'
import { refuseRequest } from '#services/http_refusal'

export const http = defineConfig({
  /** A unique id per request, to correlate log lines. */
  generateRequestId: true,

  /** No `_method` spoofing: the web app speaks real HTTP verbs. */
  allowMethodSpoofing: false,

  useAsyncLocalStorage: false,

  /** An address that does not decode is refused before any middleware runs. */
  onBadUrl: ({ url = '' }: IncomingMessage, response: ServerResponse) =>
    refuseRequest(response, isPortraitAddress(url) ? 404 : 400),

  /**
   * X-Forwarded-* is believed from loopback and private networks only (the
   * reverse proxy in front of the container).
   */
  trustProxy: (address) =>
    address === '127.0.0.1' ||
    address === '::1' ||
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|f[cd][0-9a-f]{2}:)/i.test(address),

  cookie: {
    domain: '',
    path: '/',
    maxAge: '2h',
    httpOnly: true,
    secure: app.inProduction,
    sameSite: 'lax',
  },
})
