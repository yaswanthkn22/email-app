import type { D1Database, KVNamespace } from '@cloudflare/workers-types'

/**
 * Cloudflare Worker Environment Bindings
 */
export type EnvBindings = {
  DB: D1Database
  API_KEY_KV: KVNamespace
  ENVIRONMENT?: string
  API_BASE_URL?: string
  ZONE_MTA_URL?: string
  INTERNAL_MTA_SECRET?: string
  FIREBASE_PROJECT_ID?: string
  TRACKING_DOMAIN?: string
}

/**
 * Variables injected into Hono context per request by middlewares
 */
export type AppVariables = {
  tenantId?: string
  apiKeyId?: string
  apiKeyScopes?: string[]
  firebaseUser?: {
    uid: string
    email: string
    name?: string
  }
}

/**
 * Combined Hono App Environment
 */
export type AppEnv = {
  Bindings: EnvBindings
  Variables: AppVariables
}
