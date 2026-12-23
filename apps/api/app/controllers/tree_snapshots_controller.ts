import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import Snapshot from '#models/snapshot'
import Tree from '#models/tree'
import { matchesEtag } from '#domain/etag_match'
import { TreeApiError } from '#exceptions/tree_api_error'
import { decompressPayload } from '#services/payload_compression'
import { UnlockCookie } from '#services/unlock_cookie'

/** Serves the redacted snapshot as it was stored. */
@inject()
export default class TreeSnapshotsController {
  constructor(private readonly cookie: UnlockCookie) {}

  /**
   * Unknown, locked and empty trees get the same answer, headers included.
   * The two encodings are different bytes, so each has its own strong ETag.
   */
  async show(ctx: HttpContext): Promise<void> {
    const { request, response } = ctx
    response.header('Vary', 'Cookie, Accept-Encoding')
    response.header('Cache-Control', 'no-store')
    const served = await this.#servedTo(ctx)
    if (served === null) throw new TreeApiError('E_TREE_NOT_FOUND')

    const isBrotli = request.encoding(['br', 'identity']) === 'br'
    const { id, treeId, version, payloadSha256 } = served
    const etag = `"${treeId}-${version}-${payloadSha256}${isBrotli ? '-br' : ''}"`
    response.header('Cache-Control', 'private, no-cache')
    response.header('ETag', etag)
    if (matchesEtag(request.header('if-none-match'), etag)) {
      response.status(304).send(null)
      return
    }

    const { payloadBr } = await Snapshot.query().where('id', id).select('payload_br').firstOrFail()
    response.header('Content-Type', 'application/json')
    if (isBrotli) response.header('Content-Encoding', 'br')
    response.send(isBrotli ? payloadBr : await decompressPayload(payloadBr))
  }

  /** Without the payload, which a revalidation does not need. */
  async #servedTo(ctx: HttpContext): Promise<Snapshot | null> {
    const tree = await Tree.findBy('slug', ctx.params.slug)
    if (tree === null || tree.currentSnapshotId === null || !this.cookie.has(ctx, tree)) return null
    return Snapshot.query()
      .where('id', tree.currentSnapshotId)
      .select('id', 'tree_id', 'version', 'payload_sha256')
      .first()
  }
}
