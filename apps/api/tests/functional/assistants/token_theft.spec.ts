import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { TreeFactory } from '#database/factories/tree_factory'
import { RateLimiter } from '#domain/rate_limiter'
import { Clock } from '#services/clock'
import { TokenService } from '#services/oauth/token_service'
import type { TokenResponse } from '#services/oauth/token_service'
import { connect } from '#tests/support/assistants'

const SECOND = 1000
const MINUTE = 60 * SECOND
const DAY = 24 * 60 * MINUTE
const RETRY = 10 * SECOND

/** The same numbers for the same seed (mulberry32), so a failure can be run again. */
function randomFrom(seed: number) {
  let state = seed
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
  return {
    below: (limit: number) => Math.floor(next() * limit),
    one: <T>(items: readonly T[]) => items[Math.floor(next() * items.length)],
  }
}

test.group('Assistants: an owner and a thief with the same refresh token', (group) => {
  const time = { now: 0 }

  group.each.setup(() => {
    time.now = Date.UTC(2026, 11, 24)
    app.container.swap(Clock, () => ({ now: () => new Date(time.now) }))
    // The limit of an address is not what this is about.
    app.container.swap(RateLimiter, () => new RateLimiter(() => 0))
    return () => app.container.restoreAll([Clock, RateLimiter])
  })

  test('test_whatever_the_order_there_is_one_chain_or_none', async ({ assert, client }) => {
    const seen = { retries: 0, thefts: 0, floods: 0, refreshes: 0 }
    for (let seed = 1; seed <= 50; seed++) {
      const tree = await TreeFactory.merge({ assistantsAllowed: true }).create()
      const { clientId, refreshToken, accessToken } = await connect(client, tree)
      await play(seed, { clientId, refreshToken, accessToken })
    }
    // Each of them happened, or this says nothing.
    for (const [what, times] of Object.entries(seen)) assert.isAbove(times, 20, what)

    async function play(
      seed: number,
      start: { clientId: string; refreshToken: string; accessToken: string }
    ) {
      const random = randomFrom(seed)
      const tokens = await app.container.make(TokenService)
      const { id: grantId } = await db.from('oauth_grants').orderBy('id', 'desc').first()
      const used = new Map<string, { at: number; gave: TokenResponse }>()
      const accesses = [start.accessToken]
      const steps: string[] = []
      const where = () => `seed ${seed}: ${steps.join(', ')}`
      const owner = { held: [start.refreshToken] }
      const thief = { held: [start.refreshToken] }

      const opens = async () => {
        const answers = await Promise.allSettled(accesses.map((one) => tokens.authenticate(one)))
        return answers.some(({ status }) => status === 'fulfilled')
      }

      /** Refreshes, and compares the answer with the rule. `null` when it is refused. */
      const refresh = async (refreshToken: string) => {
        const before = used.get(refreshToken)
        const answer = await tokens
          .exchange({
            grant_type: 'refresh_token',
            client_id: start.clientId,
            refresh_token: refreshToken,
          })
          .catch(() => null)
        if (answer === null) {
          // Nobody is turned away while somebody else goes on.
          assert.isFalse(await opens(), where())
          if (before) seen.thefts += 1
          return null
        }
        seen.refreshes += 1
        if (before === undefined) {
          used.set(refreshToken, { at: time.now, gave: answer })
          accesses.push(answer.access_token)
        } else {
          assert.isBelow(time.now - before.at, RETRY, where())
          assert.equal(answer.refresh_token, before.gave.refresh_token, where())
          assert.isFalse(used.has(answer.refresh_token), where())
        }
        return answer.refresh_token
      }
      const go = async (who: typeof owner, refreshToken = who.held.at(-1)!) => {
        const next = await refresh(refreshToken)
        if (next !== null) who.held.push(next)
        return next
      }

      const moves = {
        'owner refreshes': () => go(owner),
        'thief refreshes': () => go(thief),
        'thief tries an old one': () => go(thief, random.one(thief.held)),
        'owner loses an answer': async () => {
          const lost = await refresh(owner.held.at(-1)!)
          if (lost === null) return
          time.now += random.below(RETRY)
          seen.retries += 1
          assert.equal(await go(owner), lost, where())
        },
        'thief floods': async () => {
          seen.floods += 1
          const pause = random.one([0, SECOND, 2 * MINUTE])
          for (let n = 0; n < 70 && (await go(thief)) !== null; n++) time.now += pause
        },
        'a moment': async () => void (time.now += random.below(2 * RETRY)),
        'hours': async () => void (time.now += random.below(5 * 60) * MINUTE),
        'days': async () => void (time.now += random.below(70) * DAY),
      }
      const names = Object.keys(moves) as (keyof typeof moves)[]
      for (let n = 0; n < 25; n++) {
        const name = random.one(names)
        steps.push(name)
        await moves[name]()

        const live = await db
          .from('oauth_tokens')
          .where({ oauth_grant_id: grantId, kind: 'refresh' })
          .where('expires_at', '>', time.now)
        assert.isAtMost(live.length, 1, where())
      }
    }
  }).timeout(60_000)
})
