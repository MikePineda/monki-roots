/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| Loads the .env files of the app root (process.env wins) and validates them
| against start/env_schema.ts at boot.
|
*/

import { Env } from '@adonisjs/core/env'
import { envSchema, requireConnectorAddress } from '#start/env_schema'

const env = await Env.create(new URL('../', import.meta.url), envSchema)
requireConnectorAddress({
  NODE_ENV: env.get('NODE_ENV'),
  MCP_ENABLED: env.get('MCP_ENABLED'),
  APP_URL: env.get('APP_URL'),
})

export default env
