import { relative } from 'node:path'
import app from '@adonisjs/core/services/app'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import StaticMiddleware from '@adonisjs/static/static_middleware'
import staticServerConfig from '#config/static'
import type { StaticEncoding } from '#domain/static_compression'
import { cacheHeadersFor } from '#services/static_cache_policy'
import { COMPRESSED_FOLDER } from '#services/static_compressor'
import { staticEncodingFor } from '#services/static_encoding'

const SERVERS: Record<StaticEncoding, StaticMiddleware> = {
  br: serverOf('br'),
  gzip: serverOf('gzip'),
}

/**
 * Answers with the compressed copy of a static file (`static:compress` makes
 * them) when the request accepts one. A file without a copy, and a request
 * about the exact bytes of a file (a part, a precondition), go on to the
 * static middleware.
 */
export default class CompressedFilesMiddleware {
  handle(ctx: HttpContext, next: NextFn) {
    const { request } = ctx
    const isAboutExactBytes = ['range', 'if-match', 'if-unmodified-since'].some(
      (name) => request.header(name) !== undefined
    )
    const encoding = isAboutExactBytes ? null : staticEncodingFor(request)
    return encoding === null ? next() : SERVERS[encoding].handle(ctx, next)
  }
}

/** The copies have the names of the files, so their type and policy are the same. */
function serverOf(encoding: StaticEncoding): StaticMiddleware {
  const folder = app.makePath(COMPRESSED_FOLDER, encoding)
  return new StaticMiddleware(folder, {
    ...staticServerConfig,
    headers: (path) => ({
      ...cacheHeadersFor(relative(folder, path)),
      'Content-Encoding': encoding,
      'Vary': 'Accept-Encoding',
    }),
  })
}
