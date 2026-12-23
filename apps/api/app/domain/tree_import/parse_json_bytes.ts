import { TreeOperationError } from '#domain/tree_operation_error'

/** Below the longest string V8 can hold (about 512 MB). */
const MAX_TEXT_BYTES = 256 * 1024 * 1024

const QUOTE = 0x22
const COMMA = 0x2c
const COLON = 0x3a
const BACKSLASH = 0x5c

/**
 * `JSON.parse` for a file of any size: a value too long for one string is
 * split into its members or items, and those are parsed one by one. The error
 * never quotes the file, as the one of `JSON.parse` does.
 */
export function parseJsonBytes(bytes: Uint8Array, maxTextBytes = MAX_TEXT_BYTES): unknown {
  try {
    return parseRange(bytes, maxTextBytes)
  } catch {
    throw new TreeOperationError('E_NOT_JSON', 'The file is not valid JSON')
  }
}

function parseRange(bytes: Uint8Array, maxTextBytes: number): unknown {
  const inner = trim(bytes)
  if (inner.length <= maxTextBytes) return JSON.parse(new TextDecoder().decode(inner))
  const isObject = inner[0] === 0x7b && inner.at(-1) === 0x7d
  const isArray = inner[0] === 0x5b && inner.at(-1) === 0x5d
  if (!isObject && !isArray) throw new SyntaxError('Too long for one value')

  const content = inner.subarray(1, -1)
  if (trim(content).length === 0) return isObject ? {} : []
  const parts = split(content, COMMA)
  if (isArray) return parts.map((part) => parseRange(part, maxTextBytes))
  return Object.fromEntries(
    parts.map((part) => {
      const [key] = split(part, COLON, 1)
      const name: unknown = JSON.parse(new TextDecoder().decode(key))
      if (typeof name !== 'string') throw new SyntaxError('A key is a string')
      return [name, parseRange(part.subarray(key.length + 1), maxTextBytes)]
    })
  )
}

/** Cuts at the separators that are outside every string and every nested value. */
function split(bytes: Uint8Array, separator: number, maxCuts = Infinity): Uint8Array[] {
  const parts: Uint8Array[] = []
  let start = 0
  let depth = 0
  let inString = false
  for (let at = 0; at < bytes.length && parts.length < maxCuts; at++) {
    const byte = bytes[at]
    if (inString) {
      if (byte === BACKSLASH) at++
      else if (byte === QUOTE) inString = false
    } else if (byte === QUOTE) inString = true
    else if (byte === 0x7b || byte === 0x5b) depth++
    else if (byte === 0x7d || byte === 0x5d) depth--
    else if (byte === separator && depth === 0) {
      parts.push(bytes.subarray(start, at))
      start = at + 1
    }
  }
  if (inString || depth !== 0) throw new SyntaxError('A value does not end')
  parts.push(bytes.subarray(start))
  return parts
}

function trim(bytes: Uint8Array): Uint8Array {
  const isSpace = (byte: number) => byte === 0x20 || byte === 0x0a || byte === 0x0d || byte === 0x09
  let start = 0
  let end = bytes.length
  // A byte order mark, as `TextDecoder` drops it.
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3
  while (start < end && isSpace(bytes[start])) start++
  while (end > start && isSpace(bytes[end - 1])) end--
  return bytes.subarray(start, end)
}
