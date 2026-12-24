import type { AssistantRequest } from '@monkiroots/shared'
import { whoAsks } from './who_asks'

const request: AssistantRequest = {
  ...{ trust: 'known', name: 'Quimbo', host: 'chat.example.com', expiresAt: '', trees: [] },
}

describe('who asks to read a tree', () => {
  it('test_only_a_known_app_is_called_by_its_name', () => {
    expect(whoAsks(request).params).toEqual({ name: 'Quimbo' })
    expect(whoAsks({ ...request, trust: 'local' }).params).toEqual({})
    expect(whoAsks({ ...request, trust: 'unknown' })).toEqual({
      ...{ key: 'connect.who.unknown', params: { host: 'chat.example.com' }, isUnknown: true },
    })
  })
})
