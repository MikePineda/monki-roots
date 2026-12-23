import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { PortraitIndex } from '@monkiroots/shared'
import { matchesEtag } from '#domain/etag_match'
import { isPortraitPersonId } from '#domain/portrait_pack/portrait_person_id'
import { TreeApiError } from '#exceptions/tree_api_error'
import { sha256Of } from '#services/payload_compression'
import { PortraitFiles } from '#services/portrait_files'
import { portraitVersion, ShownPortraits } from '#services/shown_portraits'
import { UnlockedSnapshot } from '#services/unlocked_snapshot'

const REVALIDATED = 'private, no-cache'
const FOR_GOOD = 'private, max-age=31536000, immutable'

/**
 * The portraits of a tree. Whatever may not be shown gets the answer of an
 * unknown tree, headers included.
 */
@inject()
export default class TreePortraitsController {
  constructor(
    private readonly unlocked: UnlockedSnapshot,
    private readonly shown: ShownPortraits,
    private readonly files: PortraitFiles
  ) {}

  async index(ctx: HttpContext): Promise<void> {
    startPrivateAnswer(ctx)
    const served = await this.unlocked.find(ctx)
    if (served === null) throw new TreeApiError('E_TREE_NOT_FOUND')

    const index: PortraitIndex = { portraits: await this.shown.list(served) }
    const body = Buffer.from(JSON.stringify(index))
    if (isFresh(ctx, sha256Of(body), REVALIDATED)) return
    ctx.response.header('Content-Type', 'application/json; charset=utf-8')
    ctx.response.send(body)
  }

  async show(ctx: HttpContext): Promise<void> {
    startPrivateAnswer(ctx)
    const { personId } = ctx.params
    const served = isPortraitPersonId(personId) ? await this.unlocked.find(ctx) : null
    const portrait = served === null ? null : await this.shown.find(served, personId)
    if (portrait === null) throw new TreeApiError('E_TREE_NOT_FOUND')

    const { treeId, sha256 } = portrait
    const bytes = await this.files.read(treeId, sha256)
    if (bytes === null) {
      ctx.logger.error('The file of a portrait is missing: load the portrait pack again')
      throw new TreeApiError('E_TREE_NOT_FOUND')
    }
    const isCurrent = ctx.request.qs().v === portraitVersion(sha256)
    if (isFresh(ctx, sha256, isCurrent ? FOR_GOOD : REVALIDATED)) return
    ctx.response.header('Content-Type', 'image/webp')
    ctx.response.send(bytes)
  }
}

/** Until there is something to show, nobody may keep the answer. */
function startPrivateAnswer({ response }: HttpContext): void {
  response.header('Vary', 'Cookie')
  response.header('Cache-Control', 'no-store')
}

/** Sets the cache headers, and answers 304 when the browser has this content already. */
function isFresh({ request, response }: HttpContext, sha256: string, cache: string): boolean {
  const etag = `"${sha256}"`
  response.header('Cache-Control', cache)
  response.header('ETag', etag)
  if (!matchesEtag(request.header('if-none-match'), etag)) return false
  response.status(304).send(null)
  return true
}
