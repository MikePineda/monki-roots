import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TestBed } from '@angular/core/testing'
import { THEME_STORAGE_KEY, ThemeService } from './theme.service'

const root = document.documentElement

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear()
    root.removeAttribute('data-theme')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    root.removeAttribute('data-theme')
  })

  it('test_theme_follows_the_system_by_default', () => {
    expect(TestBed.inject(ThemeService).theme()).toBe('system')
    expect(root.hasAttribute('data-theme')).toBe(false)
  })

  it('test_an_explicit_theme_is_applied_and_persisted', () => {
    const service = TestBed.inject(ThemeService)

    service.choose('dark')

    expect(service.theme()).toBe('dark')
    expect(root.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('test_a_stored_theme_is_restored_on_start', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light')

    expect(TestBed.inject(ThemeService).theme()).toBe('light')
    expect(root.getAttribute('data-theme')).toBe('light')
  })

  it('test_choosing_system_forgets_the_explicit_theme', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')

    TestBed.inject(ThemeService).choose('system')

    expect(root.hasAttribute('data-theme')).toBe(false)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  })

  it('test_an_unknown_stored_theme_is_ignored', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'neon')

    expect(TestBed.inject(ThemeService).theme()).toBe('system')
  })

  it('test_theme_still_changes_when_storage_is_blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    TestBed.inject(ThemeService).choose('dark')

    expect(root.getAttribute('data-theme')).toBe('dark')
  })

  it('test_boot_script_applies_the_theme_the_service_stored', () => {
    TestBed.inject(ThemeService).choose('dark')
    root.removeAttribute('data-theme')

    new Function(readFileSync(join(process.cwd(), 'public/theme-boot.js'), 'utf8'))()

    expect(root.getAttribute('data-theme')).toBe('dark')
  })
})
