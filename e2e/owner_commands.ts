import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const API_BUILD = fileURLToPath(new URL('../apps/api/build', import.meta.url))

/**
 * Runs `node ace …` as whoever keeps the server does: in a process of its own, on the
 * database that the server under test is using. Rejects when the command fails.
 */
export async function ace(...argv: string[]): Promise<string> {
  const { stdout } = await promisify(execFile)(process.execPath, ['ace.js', ...argv], {
    cwd: API_BUILD,
  })
  return stdout
}
