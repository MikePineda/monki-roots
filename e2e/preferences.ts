import type { Page } from '@playwright/test'

export const LANGUAGES = ['es', 'en'] as const
export const THEMES = ['light', 'dark'] as const

/** Chosen before the app starts, as on a later visit. */
export async function prefer(page: Page, language: string, theme: string) {
  await page.addInitScript(
    ([lang, look]) => {
      localStorage.setItem('monkiroots:language', lang)
      localStorage.setItem('monkiroots:theme', look)
    },
    [language, theme]
  )
}
