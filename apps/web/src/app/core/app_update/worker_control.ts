/** Without a service worker in control nobody answers a question to it, and the page came from the server. */
export function isUnderControl(document: Document): boolean {
  return Boolean(document.defaultView?.navigator.serviceWorker?.controller)
}
