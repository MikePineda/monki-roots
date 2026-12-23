import { TestBed } from '@angular/core/testing'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { MainThreadTreeEngine } from './main_thread_tree_engine'
import { TreeEngineLoader } from './tree_engine.loader'
import { TreeRequestHandler } from './tree_request_handler'
import { TREE_WORKER_PROTOCOL } from './tree_worker_protocol'
import { WorkerTreeEngine } from './worker_tree_engine'

const load = (snapshot = fictionalSnapshot()) => TestBed.inject(TreeEngineLoader).load(snapshot)
const summary = { kind: 'summary', viewerId: 'root' } as const
const founder = { kind: 'person', viewerId: 'root', personId: 'founder' } as const

describe('TreeEngineLoader', () => {
  beforeEach(() => (FakeTreeWorker.started.length = 0))
  afterEach(() => vi.unstubAllGlobals())

  it('test_the_engine_runs_without_a_worker', async () => {
    vi.stubGlobal('Worker', undefined)
    const engine = await load()

    expect(engine).toBeInstanceOf(MainThreadTreeEngine)
    expect((await engine.ask<'summary'>(summary)).personCount).toBe(12)

    engine.close()
    await expect(engine.ask<'summary'>(summary)).rejects.toMatchObject({ code: 'E_ENGINE_CLOSED' })
  })

  it('test_the_worker_gives_the_same_answers_as_the_main_thread', async () => {
    const local = await MainThreadTreeEngine.load(fictionalSnapshot())
    vi.stubGlobal('Worker', FakeTreeWorker)
    const remote = await load()

    expect(remote).toBeInstanceOf(WorkerTreeEngine)
    expect(await remote.ask<'person'>(founder)).toEqual(await local.ask<'person'>(founder))
    expect((await remote.ask<'person'>(founder)).pathCount).toBe(2n)
  })

  it('test_closing_a_worker_ends_it_and_rejects_what_was_pending', async () => {
    vi.stubGlobal('Worker', FakeTreeWorker)
    const engine = await load()
    const pending = engine.ask<'summary'>(summary)
    engine.close()

    await expect(pending).rejects.toMatchObject({ code: 'E_ENGINE_CLOSED' })
    expect(FakeTreeWorker.started[0].terminated).toBe(true)
  })

  it('test_an_error_in_the_worker_arrives_as_a_code_without_details', async () => {
    vi.stubGlobal('Worker', FakeTreeWorker)
    const engine = await load()

    await expect(
      engine.ask<'person'>({ kind: 'person', viewerId: 'root', personId: 'Nobody Known' })
    ).rejects.toMatchObject({
      code: 'E_UNKNOWN_PERSON',
      message: 'The tree engine answered E_UNKNOWN_PERSON',
    })
  })

  it.each([
    [
      'cannot be created',
      class {
        constructor() {
          throw new Error('blocked')
        }
      },
    ],
    [
      'does not load',
      class extends FakeTreeWorker {
        override postMessage() {
          setTimeout(() => this.dispatchEvent(new Event('error')))
        }
      },
    ],
  ])('test_a_worker_that_%s_falls_back_to_the_main_thread', async (_, worker) => {
    vi.stubGlobal('Worker', worker)

    expect(await load()).toBeInstanceOf(MainThreadTreeEngine)
  })

  it('test_an_unsupported_snapshot_is_refused_with_and_without_a_worker', async () => {
    const other = { ...fictionalSnapshot(), v: 99 } as unknown as ReturnType<
      typeof fictionalSnapshot
    >
    for (const worker of [undefined, FakeTreeWorker]) {
      vi.stubGlobal('Worker', worker)
      await expect(load(other)).rejects.toMatchObject({ code: 'E_UNSUPPORTED_SNAPSHOT_VERSION' })
    }
    expect(FakeTreeWorker.started[0].terminated).toBe(true)
  })

  it('test_the_worker_refuses_another_protocol_and_questions_without_a_tree', () => {
    const handler = new TreeRequestHandler()

    expect(handler.handle({ protocol: 99, id: 7, type: 'query', query: summary })).toEqual({
      protocol: TREE_WORKER_PROTOCOL,
      id: 7,
      ok: false,
      code: 'E_UNSUPPORTED_PROTOCOL_VERSION',
    })
    expect(
      handler.handle({ protocol: TREE_WORKER_PROTOCOL, id: 8, type: 'query', query: summary })
    ).toMatchObject({ id: 8, ok: false, code: 'E_NO_TREE' })
  })
})
