/*
 * Applies a stored explicit theme before the first paint, so a light or dark
 * choice never flashes the other theme. No stored choice follows the device
 * (src/tokens.css). ThemeService owns the key and the attribute.
 */
;(function () {
  var preference = null
  try {
    preference = window.localStorage.getItem('monkiroots:theme')
  } catch (error) {
    preference = null
  }
  if (preference === 'light' || preference === 'dark') {
    document.documentElement.setAttribute('data-theme', preference)
  }
})()
