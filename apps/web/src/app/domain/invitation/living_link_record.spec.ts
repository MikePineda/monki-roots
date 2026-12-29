import { FAKE_SECRET } from '../../../testing/visitor-requests'
import { readLivingLinkRecord, writeLivingLinkRecord } from './living_link_record'

const record = { id: 4, secret: FAKE_SECRET, expiresAt: '2026-12-31T10:00:00.000Z' }
const before = new Date('2026-12-31T09:59:59.999Z')

describe('what a device keeps of its own link', () => {
  it('test_what_is_written_is_read_again_until_its_day_comes', () => {
    const text = writeLivingLinkRecord(record)

    expect(readLivingLinkRecord(text, before)).toEqual(record)
    expect(readLivingLinkRecord(text, new Date(record.expiresAt))).toBeNull()
  })

  it.each([
    ['nothing', null],
    ['no JSON', '{'],
    ['another thing', '[]'],
    ['null', 'null'],
    ['a secret that is none', JSON.stringify({ ...record, secret: 'mr_in_short' })],
    ['a number that is none', JSON.stringify({ ...record, id: '4' })],
    ['a day that is none', JSON.stringify({ ...record, expiresAt: 'soon' })],
  ])('test_whatever_is_not_a_link_is_read_as_none: %s', (_, text) => {
    expect(readLivingLinkRecord(text, before)).toBeNull()
  })
})
