/**
 * Every spec file starts on a device that remembers nothing. Files that run in one worker
 * share its storage, so what one leaves (the link that a sheet made, a language) would be
 * found by whichever comes next, and that changes from run to run.
 */
localStorage.clear()
sessionStorage.clear()
