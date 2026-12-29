import type { Refusal } from '../../domain/visitor/refusal'
import { PagedRows, type RowsRead } from './paged_rows'

interface Row {
  id: number
  text?: string
}
const PER_PAGE = 3
const rowsFrom = (...ids: number[]): Row[] => ids.map((id) => ({ id }))

describe('PagedRows', () => {
  let server: Row[]
  let refused: Refusal | null
  let asked: number[]
  const shut = vi.fn<() => void>()
  /** While set, an answer waits for it. */
  let held: Promise<void> | null
  let rows: PagedRows<Row>

  beforeEach(() => {
    ;[server, refused, asked, held] = [rowsFrom(8, 7, 6, 5, 4, 3, 2, 1), null, [], null]
    shut.mockClear()
    rows = new PagedRows<Row>(async (page): Promise<RowsRead<Row>> => {
      asked.push(page)
      const answer = refused ?? {
        kind: 'rows' as const,
        rows: server.slice((page - 1) * PER_PAGE, page * PER_PAGE),
        ...{ perPage: PER_PAGE, total: server.length },
      }
      await held
      return answer
    }, shut)
  })
  const ids = () => rows.rows().map(({ id }) => id)

  it('test_the_first_page_is_read_and_says_that_there_are_more', async () => {
    expect(rows.state()).toBe('loading')
    await rows.refresh()

    expect([rows.state(), ids(), rows.count(), rows.hasMore()]).toEqual([
      ...['listed', [8, 7, 6], 8, true],
    ])
  })

  it('test_more_adds_a_page_and_gives_its_first_row', async () => {
    await rows.refresh()
    expect(await rows.more()).toEqual({ id: 5 })
    expect(await rows.more()).toEqual({ id: 2 })

    expect(ids()).toEqual([8, 7, 6, 5, 4, 3, 2, 1])
    expect(rows.hasMore()).toBe(false)
  })

  it('test_rows_that_come_and_go_meanwhile_repeat_none_and_miss_none', async () => {
    await rows.refresh()
    server = rowsFrom(9, 8, 7, 5, 4, 3, 2, 1)
    expect(await rows.more()).toEqual({ id: 5 })
    expect(ids()).toEqual([9, 8, 7, 5, 4, 3])

    rows.drop(8)
    server = server.filter(({ id }) => id !== 8)
    await rows.refresh()
    expect(ids()).toEqual([9, 7, 5, 4, 3, 2])
  })

  it('test_what_was_read_stays_when_the_next_reading_fails', async () => {
    await rows.refresh()
    refused = { kind: 'offline' }
    await rows.refresh()
    expect([rows.state(), rows.problem(), ids()]).toEqual(['listed', 'offline', [8, 7, 6]])

    refused = null
    await rows.refresh()
    expect(rows.problem()).toBeNull()
  })

  it.each<[Refusal, string]>([
    [{ kind: 'offline' }, 'offline'],
    [{ kind: 'failed' }, 'failed'],
    [{ kind: 'tooMany', retryAfterSeconds: 3 }, 'failed'],
  ])('test_a_first_reading_that_fails_says_why: %o', async (why, state) => {
    refused = why
    await rows.refresh()
    expect(rows.state()).toBe(state)
  })

  it.each<Refusal['kind']>(['locked', 'keeperOnly'])(
    'test_a_tree_that_is_closed_to_its_keeper_leaves_no_row: %s',
    async (kind) => {
      await rows.refresh()
      refused = { kind } as Refusal
      await rows.refresh()

      expect(ids()).toEqual([])
      expect(shut).toHaveBeenCalledOnce()
    }
  )

  it('test_an_answer_from_before_a_change_does_not_undo_it', async () => {
    await rows.refresh()
    let answer!: () => void
    held = new Promise((resolve) => (answer = resolve))
    const reading = rows.refresh()
    rows.replace({ id: 7, text: 'visto' })
    rows.drop(8)
    answer()
    await reading

    expect(rows.rows()).toEqual([{ id: 7, text: 'visto' }, { id: 6 }])
    expect(rows.count()).toBe(7)
  })
})
