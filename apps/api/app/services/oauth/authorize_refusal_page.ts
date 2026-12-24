export type AuthorizeRefusalCode =
  'E_UNKNOWN_CLIENT' | 'E_UNKNOWN_REDIRECT_URI' | 'E_INVALID_AUTHORIZE_REQUEST'

/** The only words a person reads that the web app does not say: it is not loaded here. */
const TEXTS = {
  es: {
    title: 'No se puede conectar',
    E_UNKNOWN_CLIENT:
      'Este asistente ya no está registrado aquí. Quítalo de tu asistente, agrégalo de nuevo y vuelve a intentar.',
    E_UNKNOWN_REDIRECT_URI:
      'La dirección a la que quiere volver el asistente no es la que registró. No se envió nada.',
    E_INVALID_AUTHORIZE_REQUEST:
      'El asistente hizo una petición que no se entiende. Empieza de nuevo desde el asistente.',
  },
  en: {
    title: 'It cannot be connected',
    E_UNKNOWN_CLIENT:
      'This assistant is no longer registered here. Remove it from your assistant, add it again and retry.',
    E_UNKNOWN_REDIRECT_URI:
      'The address the assistant wants to go back to is not the one it registered. Nothing was sent.',
    E_INVALID_AUTHORIZE_REQUEST:
      'The assistant sent a request that makes no sense. Start again from the assistant.',
  },
}

export function authorizeRefusalPage(code: AuthorizeRefusalCode, language: 'es' | 'en'): string {
  const texts = TEXTS[language]
  return `<!doctype html>
<html lang="${language}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${texts.title}</title>
<style>
:root { color-scheme: light dark }
body { font: 1.125rem/1.5 system-ui, sans-serif; max-width: 26rem; margin: 20vh auto 0; padding: 0 1rem }
h1 { font-size: 1.5rem }
</style>
<h1>${texts.title}</h1>
<p>${texts[code]}</p>
</html>
`
}
