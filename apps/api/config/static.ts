import type { Stats } from 'node:fs'
import { relative } from 'node:path'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/static'
import { staticHeadersFor } from '#services/static_headers'

/**
 * Serves `public/` (the Angular build inside the image and in E2E). Caching
 * per file comes from `cacheHeadersFor`: the PWA control files are never
 * cached and hashed bundles are immutable. The compressed copies are served
 * by `compressed_files_middleware.ts` with these same options.
 */
const staticServerConfig = defineConfig({
  enabled: true,
  etag: true,
  lastModified: true,
  dotFiles: 'ignore',
  headers: (path: string, { size }: Stats) =>
    staticHeadersFor(relative(app.publicPath(), path), size),
})

export default staticServerConfig
