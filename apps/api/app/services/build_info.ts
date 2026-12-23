import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { readFile } from 'node:fs/promises'

export interface BuildInfo {
  version: string
  sha: string
}

export interface BuildInfoSources {
  /** APP_VERSION; a non-blank value overrides the file. */
  versionFromEnv?: string
  /** GIT_SHA; a non-blank value overrides the file. */
  shaFromEnv?: string
  /** `.app-version`, written by the Dockerfile from the root package.json. */
  versionFile: string
  /** `.git-sha`, written by the Dockerfile's `gitsha` stage. */
  shaFile: string
  /** The root package.json, which exists in a source checkout only. */
  packageFile: string
}

async function readTrimmed(path: string): Promise<string | undefined> {
  try {
    const text = await readFile(path, 'utf8')
    return text.trim() || undefined
  } catch {
    return undefined
  }
}

async function readPackageVersion(path: string): Promise<string | undefined> {
  try {
    return (JSON.parse(await readFile(path, 'utf8')) as { version?: string }).version
  } catch {
    return undefined
  }
}

/**
 * Resolves the running build's version and commit: environment variable,
 * then the file baked into the image, then the checkout's package.json
 * (version) or `dev` (sha). Never throws: a health probe must not fail
 * because a file is missing.
 */
export async function readBuildInfo(sources: BuildInfoSources): Promise<BuildInfo> {
  const version =
    sources.versionFromEnv?.trim() ||
    (await readTrimmed(sources.versionFile)) ||
    (await readPackageVersion(sources.packageFile)) ||
    'dev'
  const sha = sources.shaFromEnv?.trim() || (await readTrimmed(sources.shaFile)) || 'dev'
  return { version, sha }
}

let cached: Promise<BuildInfo> | undefined

/** Build info of this process, read once. */
export function currentBuildInfo(): Promise<BuildInfo> {
  cached ??= readBuildInfo({
    versionFromEnv: env.get('APP_VERSION'),
    shaFromEnv: env.get('GIT_SHA'),
    versionFile: app.makePath('.app-version'),
    shaFile: app.makePath('.git-sha'),
    packageFile: app.makePath('../../package.json'),
  })
  return cached
}
