import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import type { EnvironmentProviders, Provider } from '@angular/core'

/** The shape of the secret of a link, with nothing secret in it. */
export const FAKE_SECRET = `mr_in_${'aB3-_'.repeat(8)}xyz`

/** The address of a route of the tree `glim`, as the visitor services ask for it. */
export const route = (path: string) => `/api/v1/trees/glim${path}`

/** A page load whose requests are answered by the test. */
export function visitWithServer(
  providers: (Provider | EnvironmentProviders)[] = []
): HttpTestingController {
  TestBed.resetTestingModule()
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), ...providers],
  })
  return TestBed.inject(HttpTestingController)
}

/** What the server says when it refuses: a code, a status and perhaps how long to wait. */
export function refusal(status: number, code: string, retryAfter?: number) {
  return [
    { code, message: 'A message that no screen shows.' },
    {
      status,
      statusText: 'Refused',
      ...(retryAfter !== undefined && { headers: { 'Retry-After': String(retryAfter) } }),
    },
  ] as const
}

/** Lets what was started reach its next request. */
export const settled = () => new Promise<void>((resolve) => setTimeout(resolve))
