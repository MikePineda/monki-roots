/**
 * The key that stops at every control. In WebKit on a Mac, as in Safari, Tab alone stops
 * at text fields and passes buttons and links by.
 */
export const tabKey = (browserName: string) =>
  browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab'
