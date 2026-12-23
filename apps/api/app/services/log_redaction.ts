/**
 * pino `redact` settings: cookies, credentials, passphrases and the names,
 * titles and occupations of persons never reach the logs, whether they are logged alone, inside a
 * request/response object or one level deeper.
 */
const HEADERS = ['cookie', 'authorization', '["set-cookie"]', '["cf-connecting-ip"]']
const HEADER_PARENTS = ['', 'headers', 'req.headers', 'res.headers', 'request.headers', '*.headers']

const FIELDS = [
  'passphrase',
  'passphraseHash',
  'passphrase_hash',
  'TREE_PASSPHRASE',
  'givenName',
  'surname',
  'displayName',
  'fullText',
  'otherNames',
  'titles',
  'occupations',
]
const FIELD_PARENTS = ['', '*', '*.*', 'persons[*]', '*.persons[*]']

/** What failed queries and body parsers attach to their errors. */
const ERROR_DETAILS = ['err.body', 'err.bindings', 'error.body', 'error.bindings']

function join(parent: string, field: string): string {
  return parent === '' || field.startsWith('[') ? `${parent}${field}` : `${parent}.${field}`
}

function pathsOf(parents: readonly string[], fields: readonly string[]): string[] {
  return parents.flatMap((parent) => fields.map((field) => join(parent, field)))
}

export const LOG_REDACTION = {
  paths: [...pathsOf(HEADER_PARENTS, HEADERS), ...pathsOf(FIELD_PARENTS, FIELDS), ...ERROR_DETAILS],
  censor: '[redacted]',
}
