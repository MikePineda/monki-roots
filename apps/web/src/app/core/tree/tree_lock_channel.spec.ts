import { BroadcastTreeLockChannel, TREE_LOCK_CHANNEL_NAME } from './tree_lock_channel'

describe('BroadcastTreeLockChannel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('test_a_lock_reaches_the_other_tabs_and_not_its_own', async () => {
    const [here, there] = [new BroadcastTreeLockChannel(), new BroadcastTreeLockChannel()]
    const heard: string[] = []
    here.listen((slug) => heard.push(`here ${slug}`))
    there.listen((slug) => heard.push(`there ${slug}`))
    here.announce('glim')

    await vi.waitFor(() => expect(heard).toEqual(['there glim']))
    here.close()
    there.close()
  })

  it('test_a_message_that_is_no_slug_is_ignored', async () => {
    const stranger = new BroadcastChannel(TREE_LOCK_CHANNEL_NAME)
    const tab = new BroadcastTreeLockChannel()
    const heard: unknown[] = []
    tab.listen((slug) => heard.push(slug))
    stranger.postMessage({ slug: 'glim' })
    stranger.postMessage('glim')

    await vi.waitFor(() => expect(heard).toEqual(['glim']))
    stranger.close()
    tab.close()
  })

  it('test_a_browser_without_channels_still_closes_trees', () => {
    vi.stubGlobal('BroadcastChannel', undefined)
    const tab = new BroadcastTreeLockChannel()
    tab.listen(() => undefined)

    expect(() => tab.announce('glim')).not.toThrow()
  })
})
