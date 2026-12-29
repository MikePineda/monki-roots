import { TestBed } from '@angular/core/testing'
import { DeviceSharing } from './device_sharing'

const file = new File(['png'], 'dato-familiar.png', { type: 'image/png' })

describe('DeviceSharing', () => {
  const device = () => TestBed.inject(DeviceSharing)
  const offer = (what: object) => vi.stubGlobal('navigator', what)
  const failWith = (name: string) => () => Promise.reject(new DOMException('no', name))

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each<[string, object, boolean]>([
    ['nothing', {}, false],
    ['links only', { share: vi.fn(), canShare: () => false }, false],
    ['an old one without canShare', { share: vi.fn() }, false],
    [
      'one that throws',
      {
        share: vi.fn(),
        canShare: () => {
          throw new TypeError('files')
        },
      },
      false,
    ],
    ['files', { share: vi.fn(), canShare: () => true }, true],
  ])('test_sharing_is_offered_only_for_files: %s', (_, navigator, expected) => {
    offer(navigator)

    expect(device().canShare([file])).toBe(expected)
  })

  it('test_only_the_image_is_shared', async () => {
    const share = vi.fn(async () => undefined)
    offer({ share })

    expect(await device().share([file])).toBe('shared')
    expect(share).toHaveBeenCalledExactlyOnceWith({ files: [file] })
  })

  it('test_a_text_goes_beside_the_image_and_never_as_a_link', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    const canShare = vi.fn(({ text }: ShareData) => text === undefined)
    offer({ share, canShare })
    const text = 'Mira.\nhttps://tree.example.com/t/glimworth'

    expect(device().canShare([file], text)).toBe(false)
    expect(device().canShare([file])).toBe(true)
    await device().share([file, file], text)
    expect(share).toHaveBeenCalledExactlyOnceWith({ files: [file, file], text })
    expect(share.mock.calls[0][0]).not.toHaveProperty('url')
  })

  it('test_a_text_alone_goes_without_a_list_of_files', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    // A device that takes a text alone, and no list without files.
    const canShare = vi.fn(({ files }: ShareData) => files === undefined)
    offer({ share, canShare })
    const text = 'Ven.\nhttps://tree.example.com/t/glimworth?you=p1'

    expect(device().canShare([], text)).toBe(true)
    expect(await device().share([], text)).toBe('shared')
    expect(share).toHaveBeenCalledExactlyOnceWith({ text })
  })

  it('test_a_dismissed_share_is_not_an_error', async () => {
    offer({ share: failWith('AbortError') })
    expect(await device().share([file])).toBe('dismissed')

    offer({ share: failWith('NotAllowedError') })
    expect(await device().share([file])).toBe('failed')
  })

  it('test_a_second_press_while_the_sheet_of_the_device_is_open_is_not_an_error', async () => {
    offer({ share: failWith('InvalidStateError') })
    expect(await device().share([file])).toBe('dismissed')
  })

  it('test_a_text_that_cannot_be_copied_is_told', async () => {
    const writeText = vi.fn(async () => undefined)
    offer({ clipboard: { writeText } })
    expect(await device().copy('hola')).toBe(true)
    expect(writeText).toHaveBeenCalledWith('hola')

    offer({ clipboard: { writeText: failWith('NotAllowedError') } })
    expect(await device().copy('hola')).toBe(false)
    offer({})
    expect(await device().copy('hola')).toBe(false)
  })
})
