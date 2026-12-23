/**
 * pino `redact` settings: cookies and credentials never reach the logs,
 * whether headers are logged alone, inside a request/response object or one
 * level deeper.
 */
const HEADERS = ['cookie', 'authorization', '["set-cookie"]']
const PARENTS = ['', 'headers', 'req.headers', 'res.headers', 'request.headers', '*.headers']

function join(parent: string, header: string): string {
  return parent === '' || header.startsWith('[') ? `${parent}${header}` : `${parent}.${header}`
}

export const LOG_REDACTION = {
  paths: PARENTS.flatMap((parent) => HEADERS.map((header) => join(parent, header))),
  censor: '[redacted]',
}
